import { v4 as uuidv4 } from 'uuid';
import { MATERIAL_CONFIG, FESTIVAL_CONFIG, QUALITY_CONFIG } from '../config';
import { MaterialQuality, MaterialType } from '../types';
import { UserModel } from '../models/User';
import { UserMaterialModel } from '../models/Material';
import { BlueprintModel, TradeListingModel, TradeHistoryModel, ITradeListing } from '../models/Trade';
import { FireworkRecipeModel } from '../models/Firework';
import { redis, CACHE_KEYS } from '../utils/redis';

export interface PriceSuggestion {
  avgPrice: number;
  minPrice: number;
  maxPrice: number;
  suggestedMin: number;
  suggestedMax: number;
  last24hVolume: number;
  trend: number;
}

const QUALITY_LEVELS: MaterialQuality[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

function normalizeQuality(q: string | number | undefined): MaterialQuality {
  if (typeof q === 'number') {
    return QUALITY_LEVELS[Math.min(Math.max(q - 1, 0), 4)] || 'common';
  }
  if (typeof q === 'string') {
    if (QUALITY_LEVELS.includes(q as MaterialQuality)) return q as MaterialQuality;
    return 'common';
  }
  return 'common';
}

function qualityToNumber(q: MaterialQuality | string): number {
  return QUALITY_LEVELS.indexOf(q as MaterialQuality) + 1;
}

export class TradeService {
  static async calculatePriceSuggestion(
    itemType: 'material' | 'recipe' | 'blueprint',
    itemId?: string,
    itemMaterialType?: MaterialType | string,
    itemQuality?: string | number
  ): Promise<PriceSuggestion> {
    const quality = normalizeQuality(itemQuality);
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const oneDayAgo = new Date();
    oneDayAgo.setDate(oneDayAgo.getDate() - 1);

    const query: any = {
      itemType,
      status: 'sold',
      tradeDate: { $gte: sevenDaysAgo },
    };
    if (itemMaterialType) query.itemMaterialType = itemMaterialType;
    if (quality) query.itemQuality = quality;

    const history = await TradeHistoryModel.find(query).sort({ tradeDate: 1 }).limit(200);
    const last24h = history.filter(h => new Date(h.tradeDate) >= oneDayAgo);

    let avgPrice = 0;
    let minPrice = 0;
    let maxPrice = 0;
    let suggestedMin = 0;
    let suggestedMax = 0;
    let trend = 0;

    if (history.length > 0) {
      const prices = history.map(h => h.price);
      avgPrice = Math.round(prices.reduce((a, b) => a + b, 0) / prices.length);
      minPrice = Math.min(...prices);
      maxPrice = Math.max(...prices);
      prices.sort((a, b) => a - b);
      const lower = prices[Math.floor(prices.length * 0.15)];
      const upper = prices[Math.floor(prices.length * 0.85)];
      suggestedMin = Math.round(lower * 0.95);
      suggestedMax = Math.round(upper * 1.05);

      if (last24h.length > 0) {
        const last24hAvg = last24h.reduce((a, b) => a + b.price, 0) / last24h.length;
        trend = Math.round(((last24hAvg - avgPrice) / avgPrice) * 100);
      }
    } else {
      let basePrice = 50;
      if (itemType === 'material' && itemMaterialType) {
        const matConfig = MATERIAL_CONFIG[itemMaterialType as keyof typeof MATERIAL_CONFIG];
        if (matConfig) {
          const qMult = QUALITY_CONFIG[quality]?.multiplier || 1;
          basePrice = Math.round(matConfig.basePrice * qMult);
        }
      } else if (itemType === 'blueprint') {
        const bpPrices: Record<string, number> = { common: 200, uncommon: 500, rare: 1500, epic: 5000, legendary: 20000 };
        basePrice = bpPrices[quality] || 500;
      }

      avgPrice = basePrice;
      minPrice = Math.round(basePrice * 0.7);
      maxPrice = Math.round(basePrice * 1.3);
      suggestedMin = Math.round(basePrice * 0.85);
      suggestedMax = Math.round(basePrice * 1.15);
      trend = 0;
    }

    return {
      avgPrice,
      minPrice,
      maxPrice,
      suggestedMin,
      suggestedMax,
      last24hVolume: last24h.length,
      trend,
    };
  }

  static async createListing(
    sellerId: string,
    itemType: 'material' | 'recipe' | 'blueprint',
    itemId: string,
    itemMaterialType: string | undefined,
    itemQuality: string | number | undefined,
    quantity: number,
    price: number
  ): Promise<{ success: boolean; message?: string; listing?: any }> {
    const seller = await UserModel.findById(sellerId);
    if (!seller) return { success: false, message: '卖家不存在' };

    let itemName = '';
    let itemIcon = '';
    let realMaterialType: MaterialType | undefined;
    let realQuality: MaterialQuality | undefined;
    let userMaterialId = '';

    if (itemType === 'material') {
      const matType = (itemMaterialType || itemId) as MaterialType;
      const quality = normalizeQuality(itemQuality);
      realMaterialType = matType;
      realQuality = quality;

      const userMat = await UserMaterialModel.findOne({
        userId: sellerId,
        materialType: matType,
        quality,
      });
      if (!userMat || userMat.quantity < quantity) {
        return { success: false, message: '材料数量不足' };
      }
      userMaterialId = userMat._id.toString();

      const matConfig = MATERIAL_CONFIG[matType];
      itemName = matConfig?.displayName || matType;
      itemIcon = matConfig?.icon || '📦';
    } else if (itemType === 'blueprint') {
      const blueprint = await BlueprintModel.findOne({ id: itemId, ownerId: sellerId });
      if (!blueprint) return { success: false, message: '图纸不存在' };
      if (!blueprint.isTradeable) return { success: false, message: '此图纸不可交易' };
      itemName = blueprint.name;
      itemIcon = '📜';
      realQuality = blueprint.rarity;
    } else {
      return { success: false, message: '不支持的物品类型' };
    }

    if (quantity < 1) return { success: false, message: '数量必须大于0' };
    if (price < 1) return { success: false, message: '价格必须大于0' };

    const suggestion = await this.calculatePriceSuggestion(
      itemType,
      itemId,
      realMaterialType,
      realQuality
    );

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    const listing = new TradeListingModel({
      sellerId,
      sellerName: seller.username,
      itemType,
      itemId,
      itemName,
      itemIcon,
      itemMaterialType: realMaterialType,
      itemQuality: realQuality,
      quantity,
      price,
      totalPrice: quantity * price,
      suggestedPriceMin: suggestion.suggestedMin,
      suggestedPriceMax: suggestion.suggestedMax,
      status: 'listed',
      expiresAt,
    });
    await listing.save();

    if (itemType === 'material' && userMaterialId) {
      await UserMaterialModel.findByIdAndUpdate(
        userMaterialId,
        { $inc: { quantity: -quantity } }
      );
    }

    await redis.del(CACHE_KEYS.userMaterials(sellerId));

    return {
      success: true,
      listing: {
        id: listing._id,
        sellerId: listing.sellerId,
        sellerName: listing.sellerName,
        itemType: listing.itemType,
        itemId: listing.itemId,
        itemName: listing.itemName,
        itemIcon: listing.itemIcon,
        quantity: listing.quantity,
        quality: listing.itemQuality,
        qualityLevel: qualityToNumber(listing.itemQuality || 'common'),
        price: listing.price,
        totalPrice: listing.totalPrice,
        status: listing.status,
        createdAt: listing.createdAt,
        expiresAt: listing.expiresAt,
      },
    };
  }

  static async cancelListing(listingId: string, userId: string): Promise<{ success: boolean; message?: string }> {
    const listing = await TradeListingModel.findById(listingId);
    if (!listing) return { success: false, message: '挂牌不存在' };
    if (listing.sellerId.toString() !== userId) return { success: false, message: '只能取消自己的挂牌' };
    if (listing.status !== 'listed') return { success: false, message: '此挂牌无法取消' };

    listing.status = 'cancelled';
    await listing.save();

    if (listing.itemType === 'material' && listing.itemMaterialType && listing.itemQuality) {
      await UserMaterialModel.findOneAndUpdate(
        { userId, materialType: listing.itemMaterialType, quality: listing.itemQuality },
        { $inc: { quantity: listing.quantity } },
        { upsert: true }
      );
    }

    await redis.del(CACHE_KEYS.userMaterials(userId));
    return { success: true };
  }

  static async buyListing(
    listingId: string,
    buyerId: string,
    quantity: number = 1
  ): Promise<{ success: boolean; message?: string; triggeredFestival?: boolean; order?: any }> {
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

    if (listing.itemType === 'material' && listing.itemMaterialType && listing.itemQuality) {
      await UserMaterialModel.findOneAndUpdate(
        { userId: buyerId, materialType: listing.itemMaterialType, quality: listing.itemQuality },
        { $inc: { quantity: actualQty } },
        { upsert: true, new: true }
      );
    }

    listing.status = 'sold';
    listing.buyerId = buyerId as any;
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
      totalPrice: actualQty * listing.price,
      sellerId: listing.sellerId,
      sellerName: listing.sellerName,
      buyerId,
      buyerName: buyer.username,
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
          triggeredBy: { type: 'trade' as const, playerName: seller.username },
          isActive: true,
        };
        await redis.set(
          CACHE_KEYS.activeFestival,
          JSON.stringify(festivalData),
          Math.floor(FESTIVAL_CONFIG.duration / 1000)
        );
        triggeredFestival = true;

        await redis.publish('announcements', JSON.stringify({
          id: uuidv4(),
          type: 'festival',
          title: '🎉 烟花节开启！',
          message: `${seller.username}与${buyer.username}的巨额交易触发了全服烟花节！制作暴击率大幅提升！`,
          data: festivalData,
          timestamp: Date.now(),
        }));
      }
    }

    await redis.publish('announcements', JSON.stringify({
      id: uuidv4(),
      type: 'trade',
      title: '📢 成交公告',
      message: `${buyer.username}以${totalPrice}金币购买了${listing.itemName} x${actualQty}`,
      timestamp: Date.now(),
    }));

    await redis.del(CACHE_KEYS.user(buyerId));
    await redis.del(CACHE_KEYS.user(listing.sellerId.toString()));
    await redis.del(CACHE_KEYS.userMaterials(buyerId));
    await redis.del(CACHE_KEYS.userMaterials(listing.sellerId.toString()));

    return {
      success: true,
      triggeredFestival,
      order: {
        id: listing._id,
        itemName: listing.itemName,
        quantity: actualQty,
        totalPrice,
      },
    };
  }

  static async getListings(
    filters: {
      itemType?: 'material' | 'recipe' | 'blueprint';
      itemMaterialType?: string;
      itemQuality?: string | number;
      minPrice?: number;
      maxPrice?: number;
      sortBy?: 'price_asc' | 'price_desc' | 'newest' | 'oldest';
      search?: string;
    } = {},
    page: number = 1,
    limit: number = 50
  ): Promise<{ listings: any[]; total: number; page: number; pages: number }> {
    const query: any = { status: 'listed' };
    if (filters.itemType) query.itemType = filters.itemType;
    if (filters.itemMaterialType) query.itemMaterialType = filters.itemMaterialType;
    if (filters.itemQuality !== undefined) {
      query.itemQuality = normalizeQuality(filters.itemQuality);
    }
    if (filters.minPrice !== undefined) query.price = { ...query.price, $gte: filters.minPrice };
    if (filters.maxPrice !== undefined) query.price = { ...query.price, $lte: filters.maxPrice };
    if (filters.search) query.itemName = { $regex: filters.search, $options: 'i' };

    const sort: any = { createdAt: -1 };
    if (filters.sortBy === 'price_asc') sort.price = 1;
    if (filters.sortBy === 'price_desc') sort.price = -1;
    if (filters.sortBy === 'oldest') sort.createdAt = 1;

    const skip = (page - 1) * limit;
    const [listings, total] = await Promise.all([
      TradeListingModel.find(query).sort(sort).skip(skip).limit(limit),
      TradeListingModel.countDocuments(query),
    ]);

    const formattedListings = listings.map(l => ({
      _id: l._id,
      id: l._id,
      sellerId: l.sellerId,
      sellerName: l.sellerName,
      itemType: l.itemType,
      itemId: l.itemId,
      itemName: l.itemName,
      itemIcon: l.itemIcon || (l.itemType === 'blueprint' ? '📜' : '✨'),
      itemMaterialType: l.itemMaterialType,
      itemQuality: l.itemQuality,
      quality: l.itemQuality,
      qualityLevel: qualityToNumber(l.itemQuality || 'common'),
      quantity: l.quantity,
      price: l.price,
      totalPrice: l.totalPrice || l.quantity * l.price,
      status: l.status,
      createdAt: l.createdAt,
      expiresAt: l.expiresAt,
    }));

    return {
      listings: formattedListings,
      total,
      page,
      pages: Math.ceil(total / limit),
    };
  }

  static async getUserListings(userId: string, status?: string): Promise<any[]> {
    const query: any = { sellerId: userId };
    if (status) query.status = status;
    const listings = await TradeListingModel.find(query).sort({ createdAt: -1 });
    return listings.map(l => ({
      _id: l._id,
      id: l._id,
      itemType: l.itemType,
      itemId: l.itemId,
      itemName: l.itemName,
      itemIcon: l.itemIcon,
      status: l.status,
      quantity: l.quantity,
      price: l.price,
      totalPrice: l.totalPrice || l.quantity * l.price,
      quality: l.itemQuality,
      qualityLevel: qualityToNumber(l.itemQuality || 'common'),
      buyerName: l.buyerName,
      soldAt: l.soldAt,
      createdAt: l.createdAt,
      expiresAt: l.expiresAt,
    }));
  }
}

export { QUALITY_LEVELS, normalizeQuality, qualityToNumber };
