import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { TradeService } from '../services/TradeService';
import { QUALITY_CONFIG } from '../config';

export class TradeController {
  static async getPriceSuggestion(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { itemType, itemMaterialType, itemQuality } = req.query;
      const suggestion = await TradeService.calculatePriceSuggestion(
        itemType as any,
        itemMaterialType as any,
        itemQuality as any
      );
      res.json({ success: true, suggestion });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async createListing(req: AuthRequest, res: Response): Promise<void> {
    try {
      const sellerId = req.user!.id;
      const { itemType, itemId, quantity, price } = req.body;
      const result = await TradeService.createListing(sellerId, itemType, itemId, quantity, price);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async cancelListing(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const { listingId } = req.params;
      const result = await TradeService.cancelListing(listingId, userId);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async buyListing(req: AuthRequest, res: Response): Promise<void> {
    try {
      const buyerId = req.user!.id;
      const { listingId } = req.params;
      const { quantity } = req.body;
      const result = await TradeService.buyListing(listingId, buyerId, quantity || 1);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getListings(req: AuthRequest, res: Response): Promise<void> {
    try {
      const filters = {
        itemType: req.query.itemType as any,
        itemMaterialType: req.query.itemMaterialType as any,
        itemQuality: req.query.itemQuality as any,
        minPrice: req.query.minPrice ? parseInt(req.query.minPrice as string) : undefined,
        maxPrice: req.query.maxPrice ? parseInt(req.query.maxPrice as string) : undefined,
        sortBy: req.query.sortBy as any,
      };
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 50;

      const result = await TradeService.getListings(filters, page, limit);

      res.json({
        success: true,
        listings: result.listings.map(l => ({
          id: l._id,
          sellerName: l.sellerName,
          itemType: l.itemType,
          itemName: l.itemName,
          itemMaterialType: l.itemMaterialType,
          itemQuality: l.itemQuality,
          itemQualityLabel: l.itemQuality ? QUALITY_CONFIG[l.itemQuality]?.label : undefined,
          itemQualityColor: l.itemQuality ? QUALITY_CONFIG[l.itemQuality]?.color : undefined,
          quantity: l.quantity,
          price: l.price,
          totalPrice: l.quantity * l.price,
          suggestedPriceMin: l.suggestedPriceMin,
          suggestedPriceMax: l.suggestedPriceMax,
          createdAt: l.createdAt,
          expiresAt: l.expiresAt,
        })),
        total: result.total,
        page: result.page,
        pages: result.pages,
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getUserListings(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const status = req.query.status as string;
      const listings = await TradeService.getUserListings(userId, status);

      res.json({
        success: true,
        listings: listings.map(l => ({
          id: l._id,
          itemType: l.itemType,
          itemName: l.itemName,
          status: l.status,
          quantity: l.quantity,
          price: l.price,
          buyerName: l.buyerName,
          soldAt: l.soldAt,
          createdAt: l.createdAt,
        })),
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getBlueprints(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const blueprints = await TradeService.getUserBlueprints(userId);

      res.json({
        success: true,
        blueprints: blueprints.map(b => ({
          id: b.id,
          name: b.name,
          rarity: b.rarity,
          rarityLabel: QUALITY_CONFIG[b.rarity]?.label || b.rarity,
          rarityColor: QUALITY_CONFIG[b.rarity]?.color || '#999',
          description: b.description,
          isTradeable: b.isTradeable,
          recipeTemplate: b.recipeTemplate,
        })),
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }
}
