import { v4 as uuidv4 } from 'uuid';
import { MATERIAL_CONFIG, FESTIVAL_CONFIG } from '../config';
import { MaterialQuality, MaterialType } from '../types';
import { UserModel } from '../models/User';
import { UserMaterialModel } from '../models/Material';
import { BlueprintModel, TradeListingModel, TradeHistoryModel, ITradeListing } from '../models/Trade';
import { FireworkRecipeModel } from '../models/Firework';
import { redis, CACHE_KEYS } from '../utils/redis';

export interface PriceSuggestion {
  suggestedMin: number;
  suggestedMax: number;
  avgPrice: number;
  recentPrices: Array<{ date: string; price: number }>;
}

export class TradeService {
  static async calculatePriceSuggestion(
    itemType: 'material' | 'recipe' | 'blueprint',
    itemMaterialType?: MaterialType,
    itemQuality?: MaterialQuality
  ): Promise<PriceSuggestion> {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const query: any = {
      itemType,
      status: 'sold',
      tradeDate: { $gte: sevenDaysAgo },
    };
    if (itemMaterialType) query.itemMaterialType = itemMaterialType;
    if (itemQuality) query.itemQuality = itemQuality;

    const history = await TradeHistoryModel.find(query).sort({ tradeDate: 1 }).limit(100);

    let avgPrice = 0;
    const recentPrices: Array<{ date: string; price: number }> = [];

    if (history.length > 0) {
      const prices = history.map(h => h.price);
      avgPrice = prices.reduce((a, b) => a + b, 0) / prices.length;
      prices.sort((a, b) => a - b);
      const lower = prices[Math.floor(prices.length * 0.1)];
      const upper = prices[Math.floor(prices.length * 0.9)];
      recentPrices.push(...history.slice(-10).map(h => ({ date: h.tradeDate.toISOString().slice(0, 10), price: h.price })));
      return {
        suggestedMin: Math.round(lower * 0.95),
        suggestedMax: Math.round(upper * 1.05),
        avgPrice: Math.round(avgPrice),
        recentPrices,
      };
    }

    let basePrice = 50;
    if (itemType === 'material' && itemMaterialType && itemQuality) {
      const base = MATERIAL_CONFIG[itemMaterialType];
      const qualityMult: Record<MaterialQuality, number> = { common: 1, uncommon: 1.5, rare: 2.5, epic: 4, legendary: 8 };
      basePrice = base.basePrice * (qualityMult[itemQuality] || 1);
    } else if (itemType === 'blueprint' && itemQuality) {
      const blueprintPrices: Record<MaterialQuality, number> = { common: 200, uncommon: 500, rare: 1500, epic: 5000, legendary: 20000 };
      basePrice = blueprintPrices[itemQuality] || 500;
    }

    return {
      suggestedMin: Math.round(basePrice * 0.85),
      suggestedMax: Math.round(basePrice * 1.15),
      avgPrice: basePrice,
      recentPrices: [],
    };
  }

  static async createListing(
    sellerId: string,
    itemType: 'material' | 'recipe' | 'blueprint',
    itemId: string,
    quantity: number,
    price: number
  ): Promise<{ success: boolean; message?: string; listing?: ITradeListing }> {
    const seller = await UserModel.findById(sellerId);
    if (!seller) return { success: false, message: '卖家不存在' };

    let itemName = '';
    let itemMaterialType: MaterialType | undefined;
    let itemQuality: MaterialQuality | undefined;

    if (itemType === 'material') {
      const userMat = await UserMaterialModel.findOne({ userId: sellerId, _id: itemId });
      if (!userMat || userMat.quantity < quantity) return { success: false, message: '材料数量不足' };
      itemMaterialType = userMat.materialType;
      itemQuality = userMat.quality;
      itemName = `${MATERIAL_CONFIG[itemMaterialType].displayName}(${itemQuality})`;
    } else if (itemType === 'recipe') {
      const recipe = await FireworkRecipeModel.findById(itemId);
      if (!recipe) return { success: false, message: '配方不存在' };
      if (recipe.createdBy.toString() !== sellerId) return { success: false, message: '只能出售自己的配方' };
      if (!recipe.isPublic || recipe.approvalStatus !== 'approved') return { success: false, message: '配方未公开或未审批' };
      itemName = recipe.name;
      itemQuality = recipe.rarity;
    } else {
      const blueprint = await BlueprintModel.findOne({ id: itemId, ownerId: sellerId });
      if (!blueprint) return { success: false, message: '图纸不存在' };
      if (!blueprint.isTradeable) return { success: false, message: '此图纸不可交易' };
      itemName = blueprint.name;
      itemQuality = blueprint.rarity;
    }

    if (quantity < 1) return { success: false, message: '数量必须大于0' };
    if (price < 1) return { success: false, message: '价格必须大于0' };

    const suggestion = await this.calculatePriceSuggestion(itemType, itemMaterialType, itemQuality);

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    const listing = new TradeListingModel({
      sellerId,
      sellerName: seller.username,
      itemType,
      itemId,
      itemName,
      itemMaterialType,
      itemQuality,
      quantity,
      price,
      suggestedPriceMin: suggestion.suggestedMin,
      suggestedPriceMax: suggestion.suggestedMax,
      status: 'listed',
      expiresAt,
    });
    await listing.save();

    if (itemType === 'material') {
      await UserMaterialModel.findOneAndUpdate(
        { userId: sellerId, _id: itemId },
        { $inc: { quantity: -quantity } }
      );
    } else if (itemType === 'recipe') {
    } else if (itemType === 'blueprint') {
      await BlueprintModel.findOneAndUpdate(
        { id: itemId },
        { $unset: { ownerId: 1 } }
      );
    }

    return { success: true, listing };
  }

  static async cancelListing(listingId: string, userId: string): Promise<{ success: boolean; message?: string }> {
    const listing = await TradeListingModel.findById(listingId);
    if (!listing) return { success: false, message: '挂牌不存在' };
    if (listing.sellerId.toString() !== userId) return { success: false, message: '只能取消自己的挂牌' };
    if (listing.status !== 'listed') return { success: false, message: '此挂牌无法取消' };

    listing.status = 'cancelled';
    await listing.save();

    if (listing.itemType === 'material') {
      await UserMaterialModel.findOneAndUpdate(
        { userId: userId, materialType: listing.itemMaterialType, quality: listing.itemQuality },
        { $inc: { quantity: listing.quantity } },
        { upsert: true }
      );
    } else if (listing.itemType === 'blueprint') {
      await BlueprintModel.findOneAndUpdate(
        { id: listing.itemId },
        { ownerId: userId }
      );
    }

    return { success: true };
  }

  static async buyListing(
    listingId: string,
    buyerId: string,
    quantity: number
  ): Promise<{ success: boolean; message?: string; triggeredFestival?: boolean }> {
    const listing = await TradeListingModel.findById(listingId);
    if (!listing) return { success: false, message: '挂牌不存在' };
    if (listing.status !== 'listed') return { success: false, message: '此挂牌已出售或取消' };
    if (listing.sellerId.toString() === buyerId) return { success: false, message: '不能购买自己的挂牌' };

    const actualQty = Math.min(quantity, listing.quantity);
    const totalPrice = actualQty * listing.price;

    const buyer = await UserModel.findById(buyerId);
    const seller = await UserModel.findById(listing.sellerId);
    if (!buyer || !seller) return { success: false, message: '用户不存在' };
    if (buyer.gold < totalPrice) return { success: false, message: '金币不足' };

    buyer.gold -= totalPrice;
    seller.gold += Math.round(totalPrice * 0.95);
    await buyer.save();
    await seller.save();

    if (listing.itemType === 'material') {
      await UserMaterialModel.findOneAndUpdate(
        { userId: buyerId, materialType: listing.itemMaterialType, quality: listing.itemQuality },
        { $inc: { quantity: actualQty } },
        { upsert: true, new: true }
      );
    } else if (listing.itemType === 'recipe') {
      await FireworkRecipeModel.findByIdAndUpdate(listing.itemId, { $inc: { uses: 1 } });
    } else if (listing.itemType === 'blueprint') {
      await BlueprintModel.findOneAndUpdate({ id: listing.itemId }, { ownerId: buyerId });
    }

    listing.status = 'sold';
    listing.buyerId = buyerId;
    listing.buyerName = buyer.username;
    listing.soldAt = new Date();
    await listing.save();

    await TradeHistoryModel.create({
      itemType: listing.itemType,
      itemMaterialType: listing.itemMaterialType,
      itemQuality: listing.itemQuality,
      itemName: listing.itemName,
      price: listing.price,
      quantity: actualQty,
      sellerId: listing.sellerId,
      buyerId,
      tradeDate: new Date(),
    });

    let triggeredFestival = false;
    if (totalPrice >= FESTIVAL_CONFIG.minTradeValue) {
      const activeFestival = await redis.get(CACHE_KEYS.activeFestival);
      if (!activeFestival) {
        const festivalData = {
          id: uuidv4(),
          name: '烟花节',
          type: 'firework_festival',
          startTime: new Date(),
          endTime: new Date(Date.now() + FESTIVAL_CONFIG.duration),
          effects: FESTIVAL_CONFIG.effects,
          triggeredBy: { type: 'trade' as const, tradeId: listing._id.toString() },
          isActive: true,
        };
        await redis.set(
          CACHE_KEYS.activeFestival,
          JSON.stringify(festivalData),
          Math.floor(FESTIVAL_CONFIG.duration / 1000)
        );
        triggeredFestival = true;

        await redis.publish('announcements', JSON.stringify({
          type: 'festival',
          title: '🎉 烟花节开启！',
          content: `${seller.username}与${buyer.username}的巨额交易触发了全服烟花节！制作暴击率+15%，金币收益+20%，经验+30%！`,
          data: festivalData,
          timestamp: new Date(),
        }));
      }
    } else {
      await redis.publish('announcements', JSON.stringify({
        type: 'trade',
        title: '交易达成',
        content: `${buyer.username}以${totalPrice}金币购买了${seller.username}的${listing.itemName} x${actualQty}`,
        timestamp: new Date(),
      }));
    }

    await redis.del(CACHE_KEYS.user(buyerId));
    await redis.del(CACHE_KEYS.user(listing.sellerId.toString()));
    await redis.del(CACHE_KEYS.userMaterials(buyerId));

    return { success: true, triggeredFestival };
  }

  static async getListings(
    filters: {
      itemType?: 'material' | 'recipe' | 'blueprint';
      itemMaterialType?: MaterialType;
      itemQuality?: MaterialQuality;
      minPrice?: number;
      maxPrice?: number;
      sortBy?: 'price_asc' | 'price_desc' | 'newest' | 'oldest';
    } = {},
    page: number = 1,
    limit: number = 50
  ): Promise<{ listings: ITradeListing[]; total: number; page: number; pages: number }> {
    const query: any = { status: 'listed' };
    if (filters.itemType) query.itemType = filters.itemType;
    if (filters.itemMaterialType) query.itemMaterialType = filters.itemMaterialType;
    if (filters.itemQuality) query.itemQuality = filters.itemQuality;
    if (filters.minPrice !== undefined) query.price = { ...query.price, $gte: filters.minPrice };
    if (filters.maxPrice !== undefined) query.price = { ...query.price, $lte: filters.maxPrice };

    const sort: any = { createdAt: -1 };
    if (filters.sortBy === 'price_asc') Object.assign(sort, { price: 1 });
    if (filters.sortBy === 'price_desc') Object.assign(sort, { price: -1 });
    if (filters.sortBy === 'oldest') Object.assign(sort, { createdAt: 1 });

    const skip = (page - 1) * limit;
    const [listings, total] = await Promise.all([
      TradeListingModel.find(query).sort(sort).skip(skip).limit(limit),
      TradeListingModel.countDocuments(query),
    ]);

    return {
      listings,
      total,
      page,
      pages: Math.ceil(total / limit),
    };
  }

  static async getUserListings(userId: string, status?: string): Promise<ITradeListing[]> {
    const query: any = { sellerId: userId };
    if (status) query.status = status;
    return TradeListingModel.find(query).sort({ createdAt: -1 });
  }

  static async getUserBlueprints(userId: string): Promise<any[]> {
    return BlueprintModel.find({ ownerId: userId });
  }
}
