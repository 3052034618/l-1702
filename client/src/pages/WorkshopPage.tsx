import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useWorkshopStore } from '../store/workshopStore';
import { userAPI, fireworkAPI } from '../api';
import MaterialCard from '../components/common/MaterialCard';
import FireworkCard from '../components/common/FireworkCard';
import StatCard from '../components/common/StatCard';
import type { MaterialConfig, MaterialInventory, RecipeMaterial, FireworkAttributes } from '../types';

const DEFAULT_MATERIALS: MaterialConfig[] = [
  { id: 'magic_powder', name: '魔法火药', icon: '🔥', description: '基础燃烧材料，提供升空动力', baseWeight: 10, basePower: 15, baseColor: '#FF6B6B', baseHeight: 80, baseRadius: 20, baseParticles: 50, rarity: 1 },
  { id: 'stardust', name: '星光粉', icon: '✨', description: '增添闪耀效果，提升视觉评分', baseWeight: 5, basePower: 10, baseColor: '#FFD93D', baseHeight: 60, baseRadius: 30, baseParticles: 100, rarity: 2 },
  { id: 'mana_crystal', name: '魔力结晶', icon: '💎', description: '核心能量来源，增加绽放半径', baseWeight: 15, basePower: 25, baseColor: '#6BCB77', baseHeight: 100, baseRadius: 50, baseParticles: 80, rarity: 3 },
  { id: 'flame_core', name: '烈焰核心', icon: '⚡', description: '提升升空高度和爆发力', baseWeight: 20, basePower: 35, baseColor: '#FF4500', baseHeight: 150, baseRadius: 25, baseParticles: 60, rarity: 3 },
  { id: 'thunder_stone', name: '雷霆石', icon: '🌩️', description: '触发特效概率提升', baseWeight: 12, basePower: 20, baseColor: '#8B5CF6', baseHeight: 90, baseRadius: 35, baseParticles: 120, rarity: 4 },
  { id: 'dream_dust', name: '梦幻之尘', icon: '🌈', description: '创造稀有特效的神秘材料', baseWeight: 8, basePower: 30, baseColor: '#EC4899', baseHeight: 120, baseRadius: 45, baseParticles: 150, rarity: 5 },
];

const SHAPES = [
  { id: 'sphere', name: '球形', icon: '⭕', desc: '经典绽放' },
  { id: 'ring', name: '环形', icon: '💍', desc: '圆环扩散' },
  { id: 'heart', name: '心形', icon: '❤️', desc: '浪漫之形' },
  { id: 'star', name: '星形', icon: '⭐', desc: '闪耀星光' },
  { id: 'flower', name: '花形', icon: '🌸', desc: '花瓣绽放' },
  { id: 'chrysanthemum', name: '菊花', icon: '🌼', desc: '菊花盛开' },
  { id: 'willow', name: '柳树', icon: '🌿', desc: '垂柳飘落' },
];

const WorkshopPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, refreshProfile } = useAuthStore();
  const {
    selectedMaterials,
    launchAngle,
    selectedShape,
    previewAttributes,
    myFireworks,
    isCrafting,
    config,
    setLaunchAngle,
    setSelectedShape,
    addMaterial,
    removeMaterial,
    clearMaterials,
    preview,
    craft,
    loadMyFireworks,
    loadConfig,
  } = useWorkshopStore();

  const [inventory, setInventory] = useState<MaterialInventory[]>([]);
  const [activeTab, setActiveTab] = useState<'craft' | 'my'>('craft');
  const [showCraftModal, setShowCraftModal] = useState(false);
  const [fireworkName, setFireworkName] = useState('');
  const [fireworkDesc, setFireworkDesc] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [selectedQuality, setSelectedQuality] = useState<Record<string, number>>({});
  const [craftResult, setCraftResult] = useState<any>(null);

  const materials = config?.MATERIALS || DEFAULT_MATERIALS;

  useEffect(() => {
    loadConfig();
    loadMyFireworks();
    loadInventory();
  }, []);

  const loadInventory = async () => {
    try {
      const res = await userAPI.getInventory();
      setInventory(res.data?.inventory || res.data || res || []);
    } catch (e) {
      console.error(e);
    }
  };

  const handleAddMaterial = (material: MaterialConfig) => {
    const quality = selectedQuality[material.id] || 1;
    const alreadyAdded = selectedMaterials.filter((m) => m.materialId === material.id).length;
    const inv = inventory.find((i) => i.materialId === material.id);

    if (!inv || inv.quantity <= alreadyAdded) {
      alert('材料数量不足');
      return;
    }

    addMaterial({
      materialId: material.id,
      materialName: material.name,
      quality,
      order: selectedMaterials.length + 1,
      quantity: 1,
    });
  };

  const handlePreview = async () => {
    if (selectedMaterials.length === 0) return;
    await preview();
  };

  const handleCraftConfirm = async () => {
    if (!fireworkName.trim()) {
      alert('请输入烟花名称');
      return;
    }
    try {
      const result = await craft(fireworkName, fireworkDesc, isPublic);
      setCraftResult(result);
      setShowCraftModal(false);
      setFireworkName('');
      setFireworkDesc('');
      loadMyFireworks();
      loadInventory();
      refreshProfile();
    } catch (e: any) {
      alert(e.message || '制作失败');
    }
  };

  const canCraft = selectedMaterials.length > 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <span className="animate-sparkle">🎆</span>
            烟花工坊
          </h1>
          <p className="text-slate-400 mt-1">组合魔法材料，创造独一无二的绚丽烟花</p>
        </div>
        <div className="flex gap-2 bg-slate-800/50 rounded-lg p-1">
          <button
            onClick={() => setActiveTab('craft')}
            className={`px-4 py-2 rounded-md font-medium transition-all ${
              activeTab === 'craft' ? 'bg-gradient-to-r from-purple-600 to-pink-600 shadow-lg' : 'text-slate-400'
            }`}
          >
            🎨 制作台
          </button>
          <button
            onClick={() => setActiveTab('my')}
            className={`px-4 py-2 rounded-md font-medium transition-all ${
              activeTab === 'my' ? 'bg-gradient-to-r from-purple-600 to-pink-600 shadow-lg' : 'text-slate-400'
            }`}
          >
            📦 我的烟花 ({myFireworks.length})
          </button>
        </div>
      </div>

      {activeTab === 'craft' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-4 space-y-6">
            <div className="card p-5">
              <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
                <span>🧪</span> 材料仓库
              </h2>
              <div className="grid grid-cols-2 gap-3">
                {materials.map((mat: MaterialConfig) => {
                  const inv = inventory.find((i) => i.materialId === mat.id);
                  return (
                    <div key={mat.id} className="relative">
                      <MaterialCard
                        material={mat}
                        quantity={inv?.quantity || 0}
                        quality={selectedQuality[mat.id] || 0}
                        onClick={() => handleAddMaterial(mat)}
                        compact={false}
                      />
                      {(inv?.quantity || 0) > 0 && (
                        <select
                          value={selectedQuality[mat.id] || 1}
                          onChange={(e) =>
                            setSelectedQuality({ ...selectedQuality, [mat.id]: Number(e.target.value) })
                          }
                          className="absolute bottom-24 right-2 bg-slate-900 border border-slate-600 rounded text-xs p-1 z-10"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {[1, 2, 3, 4, 5].map((q) => (
                            <option key={q} value={q}>
                              {'⭐'.repeat(q)}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="xl:col-span-5 space-y-6">
            <div className="card p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <span>🎯</span> 工坊台面
                </h2>
                {selectedMaterials.length > 0 && (
                  <button onClick={clearMaterials} className="text-sm text-red-400 hover:text-red-300">
                    清空
                  </button>
                )}
              </div>

              <div className="min-h-[280px] bg-gradient-to-br from-slate-900 via-purple-950/30 to-slate-900 rounded-xl border-2 border-dashed border-slate-700 p-4">
                {selectedMaterials.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-slate-500">
                    <span className="text-6xl mb-4 opacity-30">🧪</span>
                    <p className="text-lg">点击左侧材料添加到台面</p>
                    <p className="text-sm mt-2">按顺序投放会影响烟花效果</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {selectedMaterials.map((mat: RecipeMaterial, idx: number) => {
                      const cfg = materials.find((m: MaterialConfig) => m.id === mat.materialId);
                      return (
                        <div
                          key={idx}
                          className="flex items-center gap-3 p-3 bg-slate-800/60 rounded-lg border border-purple-500/20 group"
                        >
                          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-sm font-bold">
                            {mat.order}
                          </div>
                          <span className="text-2xl">{cfg?.icon || '✨'}</span>
                          <div className="flex-1">
                            <div className="font-medium">{mat.materialName}</div>
                            <div className="text-xs text-amber-400">{'⭐'.repeat(mat.quality)}</div>
                          </div>
                          <button
                            onClick={() => removeMaterial(mat.order)}
                            className="opacity-0 group-hover:opacity-100 p-1.5 rounded hover:bg-red-500/20 text-red-400 transition-all"
                          >
                            ✕
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="card p-5">
                <h3 className="font-bold mb-4 flex items-center gap-2">
                  <span>📐</span> 发射角度
                </h3>
                <div className="relative">
                  <input
                    type="range"
                    min="15"
                    max="90"
                    value={launchAngle}
                    onChange={(e) => setLaunchAngle(Number(e.target.value))}
                    className="w-full h-3 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-purple-500"
                  />
                  <div className="flex justify-between text-xs text-slate-500 mt-2">
                    <span>15°</span>
                    <span className="text-2xl font-bold text-purple-400">{launchAngle}°</span>
                    <span>90°</span>
                  </div>
                </div>
                <p className="text-xs text-slate-500 mt-3">
                  {launchAngle < 30
                    ? '低空扩散：适合近距离观赏'
                    : launchAngle < 60
                    ? '标准高度：平衡高度与半径'
                    : '高空绽放：最大升空高度'}
                </p>
              </div>

              <div className="card p-5">
                <h3 className="font-bold mb-4 flex items-center gap-2">
                  <span>🌸</span> 绽放形状
                </h3>
                <div className="grid grid-cols-4 gap-1.5">
                  {SHAPES.map((shape) => (
                    <button
                      key={shape.id}
                      onClick={() => setSelectedShape(shape.id)}
                      className={`p-2 rounded-lg border transition-all text-center ${
                        selectedShape === shape.id
                          ? 'bg-purple-500/20 border-purple-500'
                          : 'bg-slate-900/40 border-slate-700 hover:border-purple-500/50'
                      }`}
                      title={shape.desc}
                    >
                      <div className="text-xl">{shape.icon}</div>
                      <div className="text-[10px] mt-1">{shape.name}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={handlePreview}
                disabled={!canCraft}
                className="flex-1 btn-secondary py-4 text-lg"
              >
                🔍 预览属性
              </button>
              <button
                onClick={() => setShowCraftModal(true)}
                disabled={!canCraft || isCrafting}
                className="flex-1 btn-primary py-4 text-lg"
              >
                {isCrafting ? '✨ 制作中...' : '🎆 制作烟花'}
              </button>
            </div>
          </div>

          <div className="xl:col-span-3 space-y-6">
            <div className="card-glow p-5">
              <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
                <span>📊</span> 烟花属性
              </h2>

              {previewAttributes ? (
                <div className="space-y-4">
                  <div className="relative h-40 rounded-xl bg-gradient-to-b from-slate-900 via-indigo-950/50 to-purple-950/30 flex items-end justify-center overflow-hidden">
                    <div
                      className="w-full absolute"
                      style={{
                        bottom: 0,
                        height: `${(previewAttributes.launchHeight / 300) * 100}%`,
                      }}
                    >
                      <div
                        className="w-0.5 h-full mx-auto bg-gradient-to-t from-orange-500/50 via-yellow-400/30 to-transparent"
                      />
                      <div
                        className="absolute top-0 left-1/2 -translate-x-1/2 rounded-full animate-pulse"
                        style={{
                          width: `${Math.min(previewAttributes.burstRadius / 2, 80)}px`,
                          height: `${Math.min(previewAttributes.burstRadius / 2, 80)}px`,
                          background: `radial-gradient(circle, ${previewAttributes.primaryColor} 0%, ${previewAttributes.secondaryColor} 40%, transparent 70%)`,
                          boxShadow: `0 0 30px ${previewAttributes.primaryColor}60`,
                        }}
                      />
                    </div>
                    <span className="absolute bottom-2 text-xs text-slate-500">预览效果</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <StatCard icon="📏" label="升空高度" value={`${Math.round(previewAttributes.launchHeight)}m`} color="blue" />
                    <StatCard icon="💥" label="绽放半径" value={`${Math.round(previewAttributes.burstRadius)}m`} color="green" />
                    <StatCard icon="✨" label="粒子数" value={Math.round(previewAttributes.particleCount)} color="pink" />
                    <StatCard icon="⭐" label="综合分" value={Math.round(previewAttributes.totalScore)} color="amber" />
                  </div>

                  <div className="space-y-2">
                    {[
                      { l: '视觉', v: previewAttributes.visualScore, c: 'from-purple-500 to-violet-500' },
                      { l: '色彩', v: previewAttributes.colorScore, c: 'from-pink-500 to-rose-500' },
                      { l: '造型', v: previewAttributes.shapeScore, c: 'from-blue-500 to-cyan-500' },
                      { l: '创意', v: previewAttributes.creativityScore, c: 'from-emerald-500 to-teal-500' },
                    ].map((s) => (
                      <div key={s.l}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-slate-400">{s.l}</span>
                          <span className="font-medium">{Math.round(s.v)}</span>
                        </div>
                        <div className="progress-bar">
                          <div
                            className={`h-full bg-gradient-to-r ${s.c} rounded-full`}
                            style={{ width: `${Math.min(s.v, 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {previewAttributes.specialEffects?.length > 0 && (
                    <div className="pt-3 border-t border-slate-700/50">
                      <div className="text-xs text-slate-400 mb-2">🎇 特效触发</div>
                      <div className="flex flex-wrap gap-2">
                        {previewAttributes.specialEffects.map((eff: string) => (
                          <span
                            key={eff}
                            className="badge bg-gradient-to-r from-amber-500 to-orange-500 text-slate-900 text-xs animate-sparkle"
                          >
                            {eff === 'meteor_shower' ? '☄️ 流星雨' :
                             eff === 'rainbow_ring' ? '🌈 彩虹环' :
                             eff === 'phoenix_feather' ? '🦅 凤凰羽' :
                             eff === 'dragon_roar' ? '🐉 龙吟' :
                             eff === 'aurora' ? '🌌 极光' :
                             eff === 'star_fall' ? '🌟 星辰陨落' : eff}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-12 text-slate-500">
                  <span className="text-5xl opacity-30">✨</span>
                  <p className="mt-4 text-sm">配置材料后点击预览</p>
                </div>
              )}
            </div>

            <div className="card p-5">
              <h3 className="font-bold mb-3 flex items-center gap-2">
                <span>💡</span> 工匠提示
              </h3>
              <ul className="text-xs text-slate-400 space-y-2">
                <li className="flex gap-2">
                  <span>•</span> 高品质材料大幅提升基础属性
                </li>
                <li className="flex gap-2">
                  <span>•</span> 投放顺序：重材料优先可增加高度
                </li>
                <li className="flex gap-2">
                  <span>•</span> 多种材料组合提高特效触发率
                </li>
                <li className="flex gap-2">
                  <span>•</span> 烟花节期间制作有暴击加成
                </li>
                <li className="flex gap-2">
                  <span>•</span> 公会工坊提供额外属性加成
                </li>
              </ul>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {myFireworks.length === 0 ? (
            <div className="col-span-full text-center py-20">
              <span className="text-8xl opacity-20">🎆</span>
              <p className="text-slate-400 mt-6 text-lg">还没有烟花作品</p>
              <button onClick={() => setActiveTab('craft')} className="btn-primary mt-4">
                立即制作
              </button>
            </div>
          ) : (
            myFireworks.map((fw) => <FireworkCard key={fw._id} firework={fw} />)
          )}
        </div>
      )}

      {showCraftModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="card max-w-md w-full p-6">
            <h2 className="text-xl font-bold mb-5 flex items-center gap-2">
              <span className="animate-sparkle">✨</span> 完成制作
            </h2>

            {craftResult ? (
              <div className="text-center">
                <div className="text-6xl mb-4 animate-sparkle">🎆</div>
                <h3 className="text-2xl font-bold mb-2">制作成功！</h3>
                <p className="text-slate-400 mb-4">{craftResult.name}</p>
                <div className="stat-box mb-4">
                  <div className="text-3xl font-bold text-amber-400">
                    {Math.round(craftResult.attributes?.totalScore || 0)}
                  </div>
                  <div className="text-xs text-slate-400">综合评分</div>
                </div>
                <button
                  onClick={() => setCraftResult(null)}
                  className="btn-primary w-full"
                >
                  太棒了！
                </button>
              </div>
            ) : (
              <>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm text-slate-400 mb-2">烟花名称 *</label>
                    <input
                      type="text"
                      value={fireworkName}
                      onChange={(e) => setFireworkName(e.target.value)}
                      className="input-field"
                      placeholder="给你的烟花起个响亮的名字"
                      maxLength={30}
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-slate-400 mb-2">描述</label>
                    <textarea
                      value={fireworkDesc}
                      onChange={(e) => setFireworkDesc(e.target.value)}
                      className="input-field h-24 resize-none"
                      placeholder="描述这支烟花的独特之处..."
                      maxLength={200}
                    />
                  </div>
                  <label className="flex items-center gap-3 cursor-pointer p-3 bg-slate-900/40 rounded-lg">
                    <input
                      type="checkbox"
                      checked={isPublic}
                      onChange={(e) => setIsPublic(e.target.checked)}
                      className="w-5 h-5 accent-purple-500"
                    />
                    <div>
                      <div className="font-medium">公开展示</div>
                      <div className="text-xs text-slate-500">其他玩家可以在排行榜看到这支烟花</div>
                    </div>
                  </label>
                </div>

                <div className="flex gap-3 mt-6">
                  <button
                    onClick={() => setShowCraftModal(false)}
                    className="flex-1 btn-secondary"
                    disabled={isCrafting}
                  >
                    取消
                  </button>
                  <button
                    onClick={handleCraftConfirm}
                    className="flex-1 btn-primary"
                    disabled={isCrafting}
                  >
                    {isCrafting ? '制作中...' : '✨ 确认制作'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default WorkshopPage;
