import React, { useEffect, useState, useCallback } from 'react';
import { useAuthStore } from '../store/authStore';
import { tradeAPI } from '../api';
import StatCard from '../components/common/StatCard';
import type { TradeListing, PriceSuggestion } from '../types';

const MATERIAL_ICONS: Record<string, string> = {
  magic_powder: '🔥',
  stardust: '✨',
  mana_crystal: '💎',
  flame_core: '⚡',
  thunder_stone: '🌩️',
  dream_dust: '🌈',
};

const MATERIAL_NAMES: Record<string, string> = {
  magic_powder: '魔法火药',
  stardust: '星光粉',
  mana_crystal: '魔力结晶',
  flame_core: '烈焰核心',
  thunder_stone: '雷霆石',
  dream_dust: '梦幻之尘',
};

const MarketPage: React.FC = () => {
  const { user, refreshProfile } = useAuthStore();
  const [activeTab, setActiveTab] = useState<'buy' | 'sell' | 'mine'>('buy');
  const [itemType, setItemType] = useState<'all' | 'material' | 'blueprint'>('all');
  const [listings, setListings] = useState<TradeListing[]>([]);
  const [myListings, setMyListings] = useState<TradeListing[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'price' | 'newest'>('newest');
  const [showSellModal, setShowSellModal] = useState(false);
  const [priceSuggestion, setPriceSuggestion] = useState<PriceSuggestion | null>(null);

  const [sellType, setSellType] = useState<'material' | 'blueprint'>('material');
  const [sellItemId, setSellItemId] = useState('magic_powder');
  const [sellQuantity, setSellQuantity] = useState(1);
  const [sellQuality, setSellQuality] = useState(1);
  const [sellPrice, setSellPrice] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadListings = useCallback(async () => {
    try {
      const res = await tradeAPI.getListings({
        itemType: itemType === 'all' ? undefined : itemType,
        sort: sortBy,
      });
      setListings(res.data?.listings || res.data || res || []);
    } catch (e) {
      console.error(e);
    }
  }, [itemType, sortBy]);

  const loadMyListings = useCallback(async () => {
    try {
      const res = await tradeAPI.getMyListings();
      setMyListings(res.data?.listings || res.data || res || []);
    } catch (e) {
      console.error(e);
    }
  }, []);

  useEffect(() => {
    loadListings();
    if (activeTab === 'mine') loadMyListings();
  }, [activeTab, loadListings, loadMyListings]);

  useEffect(() => {
    if (showSellModal) {
      loadPriceSuggestion();
    }
  }, [showSellModal, sellItemId, sellType]);

  const loadPriceSuggestion = async () => {
    try {
      const res = await tradeAPI.getPriceSuggestion(sellItemId, sellType);
      const data = res.data || res;
      setPriceSuggestion(data);
      if (!sellPrice && data) {
        setSellPrice(Math.round(data.avgPrice || 100));
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleBuy = async (listing: TradeListing) => {
    if (!confirm(`确定购买 ${listing.itemName} x${listing.quantity}，总价 ${listing.totalPrice} 金币？`)) return;
    try {
      await tradeAPI.buyListing(listing._id);
      alert('购买成功！');
      loadListings();
      refreshProfile();
    } catch (e: any) {
      alert(e.message || '购买失败');
    }
  };

  const handleCancelListing = async (id: string) => {
    if (!confirm('确定取消挂牌？')) return;
    try {
      await tradeAPI.cancelListing(id);
      loadMyListings();
    } catch (e: any) {
      alert(e.message || '取消失败');
    }
  };

  const handleCreateListing = async () => {
    if (sellQuantity <= 0 || sellPrice <= 0) {
      setError('请输入有效的数量和价格');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await tradeAPI.createListing({
        itemType: sellType,
        itemId: sellItemId,
        itemName: sellType === 'material' ? MATERIAL_NAMES[sellItemId] || sellItemId : '图纸',
        itemIcon: sellType === 'material' ? MATERIAL_ICONS[sellItemId] : '📜',
        quantity: sellQuantity,
        quality: sellQuality,
        price: sellPrice,
      });
      setShowSellModal(false);
      setSellQuantity(1);
      alert('挂牌成功！');
      loadMyListings();
      setActiveTab('mine');
    } catch (e: any) {
      setError(e.message || '挂牌失败');
    } finally {
      setLoading(false);
    }
  };

  const filteredListings = listings.filter((l) =>
    searchQuery
      ? l.itemName.toLowerCase().includes(searchQuery.toLowerCase())
      : true
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <span className="animate-sparkle">🏪</span>
            交易市场
          </h1>
          <p className="text-slate-400 mt-1">买卖魔法材料和稀有图纸，支持交易系统智能报价</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="card px-4 py-2 flex items-center gap-2">
            <span className="text-xl">💰</span>
            <span className="font-bold text-yellow-400">{user?.coins?.toLocaleString()}</span>
            <span className="text-sm text-slate-400">金币</span>
          </div>
          <button
            onClick={() => setShowSellModal(true)}
            className="btn-primary"
          >
            💰 我要出售
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard icon="📋" label="在售商品" value={listings.length} color="purple" />
        <StatCard icon="🛒" label="今日成交" value="2,384" color="amber" />
        <StatCard icon="📈" label="24h均价" value={priceSuggestion?.avgPrice || '-'} trend={priceSuggestion?.trend || 0} color="green" />
        <StatCard icon="🎉" label="我的挂牌" value={myListings.length} color="blue" />
      </div>

      <div className="card p-6">
        <div className="flex flex-wrap items-center gap-4 mb-6">
          <div className="flex gap-2 bg-slate-800/50 rounded-lg p-1">
            <button
              onClick={() => setActiveTab('buy')}
              className={`px-4 py-2 rounded-md font-medium transition-all ${
                activeTab === 'buy' ? 'bg-gradient-to-r from-purple-600 to-pink-600' : 'text-slate-400'
              }`}
            >
              🛒 购买
            </button>
            <button
              onClick={() => setActiveTab('sell')}
              className={`px-4 py-2 rounded-md font-medium transition-all ${
                activeTab === 'sell' ? 'bg-gradient-to-r from-purple-600 to-pink-600' : 'text-slate-400'
              }`}
            >
              💎 热门
            </button>
            <button
              onClick={() => {
                setActiveTab('mine');
                loadMyListings();
              }}
              className={`px-4 py-2 rounded-md font-medium transition-all ${
                activeTab === 'mine' ? 'bg-gradient-to-r from-purple-600 to-pink-600' : 'text-slate-400'
              }`}
            >
              📦 我的挂牌 ({myListings.length})
            </button>
          </div>

          <div className="flex-1" />

          {activeTab === 'buy' && (
            <>
              <div className="flex gap-1 bg-slate-800/50 rounded-lg p-1">
                <button
                  onClick={() => setItemType('all')}
                  className={`px-3 py-1.5 rounded text-sm ${itemType === 'all' ? 'bg-slate-700' : 'text-slate-400'}`}
                >
                  全部
                </button>
                <button
                  onClick={() => setItemType('material')}
                  className={`px-3 py-1.5 rounded text-sm ${itemType === 'material' ? 'bg-slate-700' : 'text-slate-400'}`}
                >
                  材料
                </button>
                <button
                  onClick={() => setItemType('blueprint')}
                  className={`px-3 py-1.5 rounded text-sm ${itemType === 'blueprint' ? 'bg-slate-700' : 'text-slate-400'}`}
                >
                  图纸
                </button>
              </div>
              <input
                type="text"
                placeholder="搜索商品..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="input-field !w-48 !py-2"
              />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="input-field !w-32 !py-2"
              >
                <option value="newest">最新发布</option>
                <option value="price">价格排序</option>
              </select>
            </>
          )}
        </div>

        {activeTab === 'mine' ? (
          myListings.length === 0 ? (
            <div className="text-center py-16">
              <span className="text-6xl opacity-20">📦</span>
              <p className="text-slate-400 mt-4">暂无挂牌商品</p>
              <button onClick={() => setShowSellModal(true)} className="btn-primary mt-4">
                立即挂牌
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {myListings.map((listing) => (
                <div
                  key={listing._id}
                  className="flex items-center gap-4 p-4 bg-slate-900/40 rounded-xl border border-slate-700/50"
                >
                  <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-amber-500/20 to-orange-500/20 flex items-center justify-center text-3xl">
                    {listing.itemIcon || (listing.itemType === 'blueprint' ? '📜' : '✨')}
                  </div>
                  <div className="flex-1">
                    <div className="font-bold">{listing.itemName}</div>
                    <div className="text-xs text-slate-400">
                      {listing.quality ? `品质: ${'⭐'.repeat(listing.quality)} · ` : ''}
                      数量: x{listing.quantity}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xl font-bold text-amber-400">💰 {listing.price.toLocaleString()}</div>
                    <div className="text-xs text-slate-500">
                      共 {listing.totalPrice.toLocaleString()} 金币
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      过期: {new Date(listing.expiresAt).toLocaleDateString('zh-CN')}
                    </div>
                  </div>
                  <button
                    onClick={() => handleCancelListing(listing._id)}
                    className="px-4 py-2 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/30 transition-all"
                  >
                    取消
                  </button>
                </div>
              ))}
            </div>
          )
        ) : filteredListings.length === 0 ? (
          <div className="text-center py-16">
            <span className="text-6xl opacity-20">🔍</span>
            <p className="text-slate-400 mt-4">暂无商品</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredListings.map((listing) => (
              <div
                key={listing._id}
                className="card p-5 hover:border-purple-500/30 transition-all"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-purple-500/20 to-pink-500/20 flex items-center justify-center text-3xl">
                      {listing.itemIcon || (listing.itemType === 'blueprint' ? '📜' : '✨')}
                    </div>
                    <div>
                      <div className="font-bold text-lg">{listing.itemName}</div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs badge bg-slate-700">
                          {listing.itemType === 'material' ? '材料' : '图纸'}
                        </span>
                        {listing.quality && (
                          <span className="text-xs text-amber-400">
                            {'⭐'.repeat(listing.quality)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-slate-500">数量</div>
                    <div className="text-lg font-bold text-purple-400">x{listing.quantity}</div>
                  </div>
                </div>

                <div className="flex items-center justify-between mb-4 pt-4 border-t border-slate-700/50">
                  <div>
                    <div className="text-xs text-slate-400">卖家</div>
                    <div className="text-sm font-medium">{listing.sellerName}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-slate-400">单价</div>
                    <div className="text-lg font-bold text-amber-400">💰 {listing.price.toLocaleString()}</div>
                  </div>
                </div>

                <div className="flex items-center justify-between mb-4 py-3 bg-slate-900/50 rounded-lg px-4">
                  <span className="text-slate-400">总价</span>
                  <span className="text-xl font-bold text-yellow-400">
                    💰 {listing.totalPrice.toLocaleString()}
                  </span>
                </div>

                <button
                  onClick={() => handleBuy(listing)}
                  disabled={(user?.coins || 0) < listing.totalPrice}
                  className="w-full btn-success py-3"
                >
                  🛒 立即购买
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {showSellModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="card max-w-lg w-full p-6">
            <h2 className="text-xl font-bold mb-5 flex items-center gap-2">
              <span>💰</span> 挂牌出售
            </h2>

            <div className="space-y-4">
              <div>
                <label className="block text-sm text-slate-400 mb-2">商品类型</label>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      setSellType('material');
                      setSellItemId('magic_powder');
                    }}
                    className={`flex-1 py-2.5 rounded-lg border transition-all ${
                      sellType === 'material'
                        ? 'bg-purple-500/20 border-purple-500 text-white'
                        : 'bg-slate-900/50 border-slate-700 text-slate-400'
                    }`}
                  >
                    🌟 材料
                  </button>
                  <button
                    onClick={() => {
                      setSellType('blueprint');
                      setSellItemId('blueprint_1');
                    }}
                    className={`flex-1 py-2.5 rounded-lg border transition-all ${
                      sellType === 'blueprint'
                        ? 'bg-purple-500/20 border-purple-500 text-white'
                        : 'bg-slate-900/50 border-slate-700 text-slate-400'
                    }`}
                  >
                    📜 图纸
                  </button>
                </div>
              </div>

              {sellType === 'material' ? (
                <div>
                  <label className="block text-sm text-slate-400 mb-2">选择材料</label>
                  <div className="grid grid-cols-3 gap-2">
                    {Object.entries(MATERIAL_NAMES).map(([id, name]) => (
                      <button
                        key={id}
                        onClick={() => setSellItemId(id)}
                        className={`p-3 rounded-lg border transition-all text-center ${
                          sellItemId === id
                            ? 'bg-amber-500/20 border-amber-500'
                            : 'bg-slate-900/50 border-slate-700 hover:border-slate-600'
                        }`}
                      >
                        <div className="text-2xl">{MATERIAL_ICONS[id]}</div>
                        <div className="text-xs mt-1">{name}</div>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-sm text-slate-400 mb-2">选择图纸</label>
                  <select
                    value={sellItemId}
                    onChange={(e) => setSellItemId(e.target.value)}
                    className="input-field"
                  >
                    <option value="blueprint_1">📜 基础烟花图纸</option>
                    <option value="blueprint_2">📜 球形绽放图纸</option>
                    <option value="blueprint_3">📜 流星雨配方</option>
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-slate-400 mb-2">数量</label>
                  <input
                    type="number"
                    min={1}
                    value={sellQuantity}
                    onChange={(e) => setSellQuantity(Math.max(1, Number(e.target.value)))}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-sm text-slate-400 mb-2">品质</label>
                  <select
                    value={sellQuality}
                    onChange={(e) => setSellQuality(Number(e.target.value))}
                    className="input-field"
                  >
                    {[1, 2, 3, 4, 5].map((q) => (
                      <option key={q} value={q}>
                      {'⭐'.repeat(q)} 品质
                    </option>
                    ))}
                  </select>
                </div>
              </div>

              {priceSuggestion && (
                <div className="p-4 bg-slate-900/50 rounded-lg border border-emerald-500/30">
                  <div className="text-xs text-slate-400 mb-2">📊 系统价格建议</div>
                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div>
                      <div className="text-slate-500">最低</div>
                      <div className="font-bold text-red-400">{priceSuggestion.suggestedMin?.toLocaleString()}</div>
                    </div>
                    <div>
                      <div className="text-slate-500">均价</div>
                      <div className="font-bold text-emerald-400">{priceSuggestion.avgPrice?.toLocaleString()}</div>
                    </div>
                    <div>
                      <div className="text-slate-500">最高</div>
                      <div className="font-bold text-amber-400">{priceSuggestion.suggestedMax?.toLocaleString()}</div>
                    </div>
                  </div>
                  <div className="mt-2 text-xs text-slate-500">
                    24h 成交 {priceSuggestion.last24hVolume || 0} 笔 ·
                    趋势 {priceSuggestion.trend ? `${priceSuggestion.trend}%` : '-'}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-sm text-slate-400 mb-2">单价 (金币)</label>
                <input
                  type="number"
                  min={1}
                  value={sellPrice}
                  onChange={(e) => setSellPrice(Math.max(1, Number(e.target.value)))}
                  className="input-field text-lg font-bold text-amber-400"
                />
              </div>

              <div className="flex items-center justify-between p-4 bg-gradient-to-r from-amber-500/10 to-orange-500/10 rounded-lg border border-amber-500/20">
                <span className="text-slate-300">总价</span>
                <span className="text-2xl font-bold text-amber-400">
                  💰 {(sellPrice * sellQuantity).toLocaleString()} 金币
                </span>
              </div>

              {error && (
                <div className="text-red-400 text-sm text-center">{error}</div>
              )}
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowSellModal(false)}
                disabled={loading}
                className="flex-1 btn-secondary"
              >
                取消
              </button>
              <button
                onClick={handleCreateListing}
                disabled={loading}
                className="flex-1 btn-primary"
              >
                {loading ? '处理中...' : '确认挂牌'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MarketPage;
