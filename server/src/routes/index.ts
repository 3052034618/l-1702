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

router.post('/users/register', authLimiter, UserController.register);
router.post('/users/login', authLimiter, UserController.login);
router.post('/auth/register', authLimiter, UserController.register);
router.post('/auth/login', authLimiter, UserController.login);

router.use(authMiddleware);

router.get('/users/profile', UserController.getProfile);
router.get('/user/profile', UserController.getProfile);
router.get('/users/inventory', UserController.getMaterials);
router.get('/user/materials', UserController.getMaterials);
router.post('/users/gather/:materialId', UserController.collectMaterials);
router.post('/user/collect', UserController.collectMaterials);

router.get('/fireworks/config', FireworkController.getCraftingConfig);
router.post('/fireworks/craft', FireworkController.craft);
router.post('/fireworks/preview', FireworkController.preview);
router.get('/fireworks/my', FireworkController.getUserFireworks);
router.get('/fireworks/mine', FireworkController.getUserFireworks);
router.get('/fireworks/:id', FireworkController.getFireworkDetail);
router.get('/recipes', FireworkController.getRecipes);
router.get('/fireworks/recipes', FireworkController.getRecipes);
router.post('/recipes/review', requireRank('grandmaster'), FireworkController.reviewRecipe);
router.post('/recipes/promote', requireRank('chief'), FireworkController.promoteApprentice);

router.get('/tournaments/daily', TournamentController.getTournaments);
router.get('/tournament/daily', TournamentController.getTournaments);
router.get('/tournaments', TournamentController.getTournaments);
router.post('/tournaments/register', TournamentController.registerTournament);
router.post('/tournament/register', TournamentController.registerTournament);
router.post('/tournaments/:tournamentId/register', TournamentController.registerTournament);
router.post('/tournament/:tournamentId/register', TournamentController.registerTournament);

router.post('/tournaments/matchmaking/join', TournamentController.joinQueue);
router.post('/tournaments/matchmaking/leave', TournamentController.leaveQueue);
router.post('/tournament/matchmaking/join', TournamentController.joinQueue);
router.post('/tournament/matchmaking/leave', TournamentController.leaveQueue);

router.post('/tournaments/submit', TournamentController.submitFirework);
router.post('/tournament/submit', TournamentController.submitFirework);
router.post('/tournaments/matches/:matchId/submit', TournamentController.submitFirework);
router.post('/tournament/match/:matchId/submit', TournamentController.submitFirework);

router.post('/tournaments/skill', TournamentController.useSkill);
router.post('/tournament/skill', TournamentController.useSkill);
router.post('/tournaments/matches/:matchId/skill', TournamentController.useSkill);
router.post('/tournament/match/:matchId/skill', TournamentController.useSkill);

router.get('/tournaments/matches/:matchId', TournamentController.getMatchState);
router.get('/tournament/match/:matchId', TournamentController.getMatchState);
router.get('/tournaments/matches/:matchId/events', TournamentController.getMatchEvents);
router.get('/tournament/match/:matchId/events', TournamentController.getMatchEvents);
router.get('/tournaments/matches/:matchId/logs', TournamentController.getMatchEvents);
router.get('/tournament/match/:matchId/logs', TournamentController.getMatchEvents);

router.get('/tournaments/my-matches', TournamentController.getMatchHistory);
router.get('/tournament/my-matches', TournamentController.getMatchHistory);
router.get('/tournaments/history', TournamentController.getMatchHistory);
router.get('/tournament/history', TournamentController.getMatchHistory);

router.get('/tournaments/skills', TournamentController.getSkills);
router.get('/tournament/skills', TournamentController.getSkills);

router.get('/trades/price-suggestion', TradeController.getPriceSuggestion);
router.get('/trade/price-suggestion', TradeController.getPriceSuggestion);
router.post('/trades/listings', TradeController.createListing);
router.post('/trade/listings', TradeController.createListing);
router.delete('/trades/listings/:listingId', TradeController.cancelListing);
router.delete('/trade/listings/:listingId', TradeController.cancelListing);
router.post('/trades/listings/:listingId/buy', TradeController.buyListing);
router.post('/trade/listings/:listingId/buy', TradeController.buyListing);
router.get('/trades/listings', TradeController.getListings);
router.get('/trade/listings', TradeController.getListings);
router.get('/trades/my-listings', TradeController.getUserListings);
router.get('/trade/my-listings', TradeController.getUserListings);
router.get('/trades/blueprints', TradeController.getBlueprints);
router.get('/trade/blueprints', TradeController.getBlueprints);

router.post('/guilds', GuildController.createGuild);
router.post('/guild', GuildController.createGuild);
router.post('/guilds/join', GuildController.joinGuild);
router.post('/guild/join', GuildController.joinGuild);
router.post('/guilds/leave', GuildController.leaveGuild);
router.post('/guild/leave', GuildController.leaveGuild);
router.get('/guilds/mine', GuildController.getMyGuild);
router.get('/guild/me', GuildController.getMyGuild);
router.get('/guilds/search', GuildController.searchGuilds);
router.get('/guild/search', GuildController.searchGuilds);
router.post('/guilds/upgrade/:buildingType', GuildController.upgradeBuilding);
router.post('/guild/upgrade', GuildController.upgradeBuilding);
router.post('/guilds/contribute/gold', GuildController.contributeGold);
router.post('/guild/contribute/gold', GuildController.contributeGold);
router.post('/guilds/contribute/material', GuildController.contributeMaterial);
router.post('/guild/contribute/material', GuildController.contributeMaterial);
router.post('/guilds/rank', GuildController.setMemberRank);
router.post('/guild/rank', GuildController.setMemberRank);
router.get('/guilds/leaderboard', GuildController.getGuildLeaderboard);
router.get('/guild/leaderboard', GuildController.getGuildLeaderboard);

router.get('/reports/industry', ReportController.getIndustryReport);
router.get('/reports/industry/pdf', ReportController.exportReport);
router.get('/reports/industry/export', ReportController.exportReport);
router.get('/reports/pdf', ReportController.exportReport);
router.get('/reports/personal', ReportController.getPersonalReport);
router.get('/reports/radar/:userId?', ReportController.getPersonalReport);
router.get('/reports/leaderboard', ReportController.getLeaderboard);
router.get('/leaderboard', ReportController.getLeaderboard);
router.get('/reports/festival-status', ReportController.getActiveFestival);
router.get('/festival/active', ReportController.getActiveFestival);
router.get('/reports/announcements', ReportController.getAnnouncements);
router.get('/announcements', ReportController.getAnnouncements);

export default router;
