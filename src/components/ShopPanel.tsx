import { useMemo, useState } from 'react';
import {
  Box,
  Check,
  Gift,
  Plus,
  Scale,
  Search,
  ShoppingBag,
  Sparkles,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { resolveCategoryName } from '../lib/catalog';
import { Equipment, EquipmentCategoryName } from '../lib/supabase';
import { useSimStore } from '../store/useSimStore';
import { EquipmentPreviewCanvas } from '../scene/EquipmentMeshes3D';
import { spatialAudio } from '../audio/spatialAudioEngine';

const CATEGORY_LABELS: Record<string, string> = {
  all: 'All Gear',
  subwoofer: 'Subwoofers',
  amplifier: 'Amps',
  speaker: 'Speakers',
  battery: 'Batteries',
  capacitor: 'Caps',
  sound_deadening: 'Deadening',
  led_lighting: 'LED FX',
  head_unit: 'DSP',
};

function getPrimaryHighlight(item: Equipment): string {
  const cat = resolveCategoryName(item);
  if (cat === 'subwoofer' || cat === 'speaker') {
    return `${item.spl_rating.toFixed(1)} dB • ${item.rms_watts}W RMS`;
  }
  if (cat === 'amplifier') {
    return `${item.rms_watts}W RMS • Class ${item.specs?.class ?? 'D'}`;
  }
  if (cat === 'battery') {
    return `+${item.specs?.reserve_ah ?? 60}Ah • ${item.specs?.chemistry ?? 'AGM'}`;
  }
  if (cat === 'capacitor') {
    return `${item.specs?.farads ?? 10}F • +${item.specs?.voltage_boost ?? 0.4}V`;
  }
  if (cat === 'sound_deadening' || cat === 'head_unit') {
    return `+${item.specs?.spl_gain_db ?? 1.8} dB Acoustic Gain`;
  }
  if (cat === 'led_lighting') {
    return 'Audio-Reactive RGBW';
  }
  return `${item.rms_watts}W RMS`;
}

export default function ShopPanel() {
  const equipmentCatalog = useSimStore((s) => s.equipmentCatalog);
  const categories = useSimStore((s) => s.categories);
  const profile = useSimStore((s) => s.profile);
  const purchaseEquipment = useSimStore((s) => s.purchaseEquipment);
  const addSandboxFunds = useSimStore((s) => s.addSandboxFunds);

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [inspectedId, setInspectedId] = useState<string>(equipmentCatalog[0]?.id ?? '');
  const [justBoughtId, setJustBoughtId] = useState<string | null>(null);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return equipmentCatalog.filter((item) => {
      const catName = resolveCategoryName(item, categories);
      if (selectedCategory !== 'all' && catName !== selectedCategory) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.brand.toLowerCase().includes(q) ||
        catName.toLowerCase().includes(q)
      );
    });
  }, [equipmentCatalog, categories, selectedCategory, searchQuery]);

  const inspectedItem: Equipment | undefined = useMemo(() => {
    return (
      equipmentCatalog.find((e) => e.id === inspectedId) ??
      filteredItems[0] ??
      equipmentCatalog[0]
    );
  }, [equipmentCatalog, filteredItems, inspectedId]);

  const handleInstall = (item: Equipment) => {
    const ok = purchaseEquipment(item);
    if (ok) {
      spatialAudio.playSfx('install');
      setJustBoughtId(item.id);
      setTimeout(() => {
        setJustBoughtId((cur) => (cur === item.id ? null : cur));
      }, 1100);
    }
  };

  const categoryKeys: Array<'all' | EquipmentCategoryName> = [
    'all',
    'subwoofer',
    'amplifier',
    'speaker',
    'battery',
    'capacitor',
    'sound_deadening',
    'led_lighting',
    'head_unit',
  ];

  const canAffordInspected = inspectedItem ? profile.cash >= inspectedItem.price : false;

  return (
    <div className="fixed right-3 top-[7.1rem] bottom-3 z-20 w-[440px] lg:w-[495px] max-w-[calc(100vw-1.5rem)] flex flex-col rounded-2xl bg-slate-950/80 backdrop-blur-xl border border-white/10 shadow-[0_16px_56px_rgba(0,0,0,0.75)] overflow-hidden pointer-events-auto">
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/10 bg-gradient-to-r from-slate-900/90 to-cyan-950/40 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <ShoppingBag className="w-4 h-4 text-cyan-400" />
          <h2 className="text-xs font-black uppercase tracking-wider text-white">
            Pro Car Audio Shop
          </h2>
          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 font-mono text-[11px] font-bold text-emerald-300">
            ${profile.cash.toLocaleString()}
          </span>
        </div>

        <button
          onClick={() => addSandboxFunds(10000)}
          title="Add $10,000 Sandbox Grant to test 115+ dB Glass Breaker builds immediately"
          className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/30 border border-amber-400/35 text-amber-200 text-[10px] font-bold transition"
        >
          <Gift className="w-3 h-3 text-amber-300" />
          <span>+$10k Sponsor Grant</span>
        </button>
      </div>

      {/* Featured 3D Inspection Stage (Single WebGL Canvas) */}
      {inspectedItem && (
        <div className="p-3.5 border-b border-white/10 bg-slate-900/55 shrink-0 space-y-2.5">
          <div className="relative h-44 rounded-xl overflow-hidden border border-cyan-400/25 bg-gradient-to-b from-slate-900 via-slate-950 to-black">
            <EquipmentPreviewCanvas equipment={inspectedItem} />

            {/* Top-left Brand / Title Overlay */}
            <div className="absolute top-2.5 left-3 pointer-events-none">
              <div className="text-[10px] font-bold uppercase tracking-widest text-cyan-300">
                {inspectedItem.brand} • 3D Inspect
              </div>
              <div className="text-sm font-black text-white drop-shadow">
                {inspectedItem.name}
              </div>
            </div>

            {/* Top-right Price Tag */}
            <div className="absolute top-2.5 right-2.5 pointer-events-none px-2.5 py-1 rounded-lg bg-slate-950/80 backdrop-blur border border-emerald-400/40 font-mono text-xs font-black text-emerald-300">
              ${inspectedItem.price.toLocaleString()}
            </div>

            {/* Bottom-left Highlight */}
            <div className="absolute bottom-2 left-3 pointer-events-none px-2 py-0.5 rounded-full bg-slate-950/75 border border-white/10 text-[10px] font-semibold text-slate-200">
              {getPrimaryHighlight(inspectedItem)}
            </div>
          </div>

          {/* Full Technical Specs Row */}
          <div className="grid grid-cols-5 gap-1.5 text-center">
            <div className="rounded-lg bg-slate-950/75 border border-white/10 px-1.5 py-1.5">
              <div className="text-[9px] uppercase text-slate-400 flex items-center justify-center gap-0.5">
                <Zap className="w-2.5 h-2.5 text-amber-400" />
                RMS
              </div>
              <div className="font-mono text-[11px] font-bold text-white mt-0.5">
                {inspectedItem.rms_watts > 0 ? `${inspectedItem.rms_watts}W` : '--'}
              </div>
            </div>

            <div className="rounded-lg bg-slate-950/75 border border-white/10 px-1.5 py-1.5">
              <div className="text-[9px] uppercase text-slate-400 flex items-center justify-center gap-0.5">
                <Volume2 className="w-2.5 h-2.5 text-cyan-400" />
                SPL
              </div>
              <div className="font-mono text-[11px] font-bold text-cyan-300 mt-0.5">
                {inspectedItem.spl_rating > 0 ? `${inspectedItem.spl_rating}` : '--'}
              </div>
            </div>

            <div className="rounded-lg bg-slate-950/75 border border-white/10 px-1.5 py-1.5">
              <div className="text-[9px] uppercase text-slate-400">Draw</div>
              <div className="font-mono text-[11px] font-bold text-rose-300 mt-0.5">
                {inspectedItem.power_draw_watts}W
              </div>
            </div>

            <div className="rounded-lg bg-slate-950/75 border border-white/10 px-1.5 py-1.5">
              <div className="text-[9px] uppercase text-slate-400 flex items-center justify-center gap-0.5">
                <Box className="w-2.5 h-2.5 text-indigo-400" />
                Size
              </div>
              <div className="font-mono text-[10px] font-bold text-slate-200 mt-0.5">
                {inspectedItem.size_width}×{inspectedItem.size_height}×{inspectedItem.size_depth}
              </div>
            </div>

            <div className="rounded-lg bg-slate-950/75 border border-white/10 px-1.5 py-1.5">
              <div className="text-[9px] uppercase text-slate-400 flex items-center justify-center gap-0.5">
                <Scale className="w-2.5 h-2.5 text-slate-400" />
                Weight
              </div>
              <div className="font-mono text-[11px] font-bold text-slate-200 mt-0.5">
                {inspectedItem.weight_kg}kg
              </div>
            </div>
          </div>

          {/* Primary Install CTA */}
          <button
            onClick={() => handleInstall(inspectedItem)}
            disabled={!canAffordInspected}
            className={`w-full py-2.5 px-4 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition shadow-lg ${
              justBoughtId === inspectedItem.id
                ? 'bg-emerald-500 text-slate-950 shadow-emerald-500/30'
                : canAffordInspected
                ? 'bg-gradient-to-r from-cyan-500 via-sky-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white shadow-cyan-500/25'
                : 'bg-slate-800/90 text-slate-400 border border-white/10 cursor-not-allowed'
            }`}
          >
            {justBoughtId === inspectedItem.id ? (
              <>
                <Check className="w-4 h-4" />
                <span>Installed in Trunk!</span>
              </>
            ) : canAffordInspected ? (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Install in Trunk — ${inspectedItem.price.toLocaleString()}</span>
              </>
            ) : (
              <span>
                Need ${(inspectedItem.price - profile.cash).toLocaleString()} More
              </span>
            )}
          </button>
        </div>
      )}

      {/* Search + Category Pills */}
      <div className="px-3.5 pt-3 pb-2 space-y-2 border-b border-white/10 shrink-0">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search subwoofers, amps, lithium, DSP..."
            className="w-full pl-8 pr-8 py-1.5 rounded-xl bg-slate-900/90 border border-white/10 focus:border-cyan-400/60 focus:outline-none text-xs text-white placeholder-slate-500"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 overflow-x-auto pb-1">
          {categoryKeys.map((key) => {
            const active = selectedCategory === key;
            return (
              <button
                key={key}
                onClick={() => setSelectedCategory(key)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap border transition ${
                  active
                    ? 'bg-cyan-500/20 border-cyan-400/55 text-cyan-200'
                    : 'bg-slate-900/70 border-white/10 text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                {CATEGORY_LABELS[key] ?? key}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Catalog Grid */}
      <div className="flex-1 overflow-y-auto p-3">
        {filteredItems.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400">
            No audio components match your filter.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {filteredItems.map((item) => {
              const isInspected = inspectedItem?.id === item.id;
              const canAfford = profile.cash >= item.price;
              const cat = resolveCategoryName(item, categories);
              return (
                <div
                  key={item.id}
                  onClick={() => setInspectedId(item.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setInspectedId(item.id);
                    }
                  }}
                  className={`rounded-xl p-2.5 border transition cursor-pointer flex flex-col justify-between gap-2 ${
                    isInspected
                      ? 'bg-cyan-500/15 border-cyan-400/60 shadow-[0_0_16px_rgba(34,211,238,0.18)]'
                      : 'bg-slate-900/70 border-white/10 hover:border-white/25 hover:bg-slate-900/95'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[9px] font-bold uppercase tracking-wider text-cyan-300/90 truncate">
                        {item.brand}
                      </span>
                      <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-white/5 text-slate-400 shrink-0">
                        {CATEGORY_LABELS[cat] ?? cat}
                      </span>
                    </div>
                    <div className="text-xs font-bold text-white leading-snug mt-0.5 line-clamp-2">
                      {item.name}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-1 font-mono truncate">
                      {getPrimaryHighlight(item)}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-1.5 pt-1.5 border-t border-white/5">
                    <span
                      className={`font-mono text-xs font-black ${
                        canAfford ? 'text-emerald-300' : 'text-rose-400'
                      }`}
                    >
                      ${item.price.toLocaleString()}
                    </span>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setInspectedId(item.id);
                        handleInstall(item);
                      }}
                      disabled={!canAfford}
                      className={`flex items-center gap-0.5 px-2 py-1 rounded-lg text-[10px] font-bold transition ${
                        canAfford
                          ? 'bg-cyan-500/25 hover:bg-cyan-400 hover:text-slate-950 text-cyan-200 border border-cyan-400/40'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                      title="1-Click Install into Trunk"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Buy</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
