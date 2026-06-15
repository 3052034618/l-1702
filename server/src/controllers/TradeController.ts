import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { TradeService } from '../services/TradeService';
import { QUALITY_CONFIG } from '../config';

export class TradeController {
  static async getPriceSuggestion(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { itemId, itemType, itemMaterialType, itemQuality } = req.query;
      const suggestion = await TradeService.calculatePriceSuggestion(
        itemType as any,
        itemId as string,
        (itemMaterialType || itemId) as string,
        itemQuality as any
      );
      res.json({
        success: true,
        data: suggestion,
        ...suggestion,
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async createListing(req: AuthRequest, res: Response): Promise<void> {
    try {
      const sellerId = req.user!.id;
      const {
        itemType,
        itemId,
        itemMaterialType,
        materialType,
        quality,
        itemQuality,
        quantity,
        price,
      } = req.body;

      const result = await TradeService.createListing(
        sellerId,
        itemType,
        itemId || materialType || itemMaterialType,
        itemMaterialType || materialType || itemId,
        itemQuality || quality,
        quantity,
        price
      );

      if (!result.success) {
        res.status(400).json(result);
        return;
      }

      res.json(result);
    } catch (error: any) {
      console.error('[Trade] createListing error:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async cancelListing(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const { id, listingId } = req.params;
      const realId = listingId || id;
      const result = await TradeService.cancelListing(realId, userId);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async buyListing(req: AuthRequest, res: Response): Promise<void> {
    try {
      const buyerId = req.user!.id;
      const { id, listingId } = req.params;
      const realId = listingId || id;
      const { quantity } = req.body;
      const result = await TradeService.buyListing(realId, buyerId, quantity || 1);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getListings(req: AuthRequest, res: Response): Promise<void> {
    try {
      const filters: any = {
        itemType: req.query.itemType as any,
        itemMaterialType: req.query.itemMaterialType as string,
        itemQuality: req.query.quality as any || req.query.itemQuality as any,
        minPrice: req.query.minPrice ? parseInt(req.query.minPrice as string) : undefined,
        maxPrice: req.query.maxPrice ? parseInt(req.query.maxPrice as string) : undefined,
        sortBy: (req.query.sortBy as string) || (req.query.sort as string) || 'newest',
        search: req.query.search as string || req.query.q as string,
      };
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 50;

      const result = await TradeService.getListings(filters, page, limit);

      res.json({
        success: true,
        data: result.listings,
        listings: result.listings,
        total: result.total,
        page: result.page,
        pages: result.pages,
      });
    } catch (error: any) {
      console.error('[Trade] getListings error:', error);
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
        data: listings,
        listings,
      });
    } catch (error: any) {
      console.error('[Trade] getUserListings error:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getBlueprints(req: AuthRequest, res: Response): Promise<void> {
    try {
      res.json({
        success: true,
        blueprints: [],
        data: [],
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }
}
