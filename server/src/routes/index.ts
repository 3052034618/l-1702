import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { UserController } from '../controllers/UserController';
import { FireworkController } from '../controllers/FireworkController';
import { TournamentController } from '../controllers/TournamentController';
import { TradeController } from '../controllers/TradeController';
import { GuildController } from '../controllers/GuildController';
import { ReportController } from '../controllers/ReportController';
import { authMiddleware, requireRank } from '../middleware/auth';

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 2000,
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
});

const router = Router();

router.use(apiLimiter);

router.post('/auth/register', authLimiter, UserController.register);
router.post('/auth/login', authLimiter, UserController.login);

router.use(authMiddleware);

router.get('/user/profile', UserController.getProfile);
router.get('/user/materials', UserController.getMaterials);
router.post('/user/collect', UserController.collectMaterials);

router.get('/fireworks/config', FireworkController.getCraftingConfig);
router.post('/fireworks/craft', FireworkController.craft);
router.post('/fireworks/preview', FireworkController.preview);
router.get('/fireworks/my', FireworkController.getUserFireworks);
router.get('/fireworks/:id', FireworkController.getFireworkDetail);
router.get('/recipes', FireworkController.getRecipes);
router.post('/recipes/review', requireRank('grandmaster'), FireworkController.reviewRecipe);
router.post('/recipes/promote', requireRank('chief'), FireworkController.promoteApprentice);

router.get('/tournament/daily', TournamentController.getDailyTournament);
router.post('/tournament/register', TournamentController.register);
router.post('/tournament/matchmaking/join', TournamentController.joinMatchmaking);
router.post('/tournament/matchmaking/leave', TournamentController.leaveMatchmaking);
router.post('/tournament/submit', TournamentController.submitFirework);
router.post('/tournament/skill', TournamentController.useSkill);
router.get('/tournament/match/:matchId', TournamentController.getMatch);
router.get('/tournament/my-matches', TournamentController.getUserMatches);
router.get('/tournament/skills', TournamentController.getSkills);

router.get('/trade/price-suggestion', TradeController.getPriceSuggestion);
router.post('/trade/listings', TradeController.createListing);
router.delete('/trade/listings/:listingId', TradeController.cancelListing);
router.post('/trade/listings/:listingId/buy', TradeController.buyListing);
router.get('/trade/listings', TradeController.getListings);
router.get('/trade/my-listings', TradeController.getUserListings);
router.get('/trade/blueprints', TradeController.getBlueprints);

router.post('/guild', GuildController.createGuild);
router.post('/guild/join', GuildController.joinGuild);
router.post('/guild/leave', GuildController.leaveGuild);
router.get('/guild/me', GuildController.getMyGuild);
router.post('/guild/upgrade', GuildController.upgradeBuilding);
router.post('/guild/contribute/gold', GuildController.contributeGold);
router.post('/guild/contribute/material', GuildController.contributeMaterial);
router.post('/guild/rank', GuildController.setMemberRank);
router.get('/guild/leaderboard', GuildController.getGuildLeaderboard);
router.get('/guild/search', GuildController.searchGuilds);

router.get('/reports/industry', ReportController.generateIndustryReport);
router.get('/reports/industry/pdf', ReportController.downloadReportPDF);
router.get('/reports/radar/:userId?', ReportController.getRadarChartData);
router.get('/leaderboard', ReportController.getLeaderboard);
router.get('/festival/active', ReportController.getActiveFestival);
router.get('/announcements', ReportController.getAnnouncements);

export default router;
