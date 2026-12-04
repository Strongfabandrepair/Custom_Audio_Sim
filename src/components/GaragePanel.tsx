import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Battery,
  Car,
  ChevronLeft,
  ChevronRight,
  DoorOpen,
  Gauge,
  PackageOpen,
  Palette,
  Play,
  Radio,
  RotateCw,
  ShoppingBag,
  Sliders,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { PAINT_FINISHES, resolveCategoryName } from '../lib/catalog';
import { DemoTrackId, EnclosureType } from '../lib/supabase';
import { useSimStore } from '../store/useSimStore';
import { audioTelemetry } from '../audio/audioTelemetry';
import { spatialAudio } from '../audio/spatialAudioEngine';

const LED_SWATCHES = [
  { name: 'Cyber Cyan', color: '#00f0ff' },
  { name: 'Hyper Violet', color: '#a855f7' },
  { name: 'Neon Crimson', color: '#ff1e56' },
  { name: 'Acid Lime', color: '#a3e635' },
  { name: 'Solar Amber', color: '#fbbf24' },
  { name: 'Ice White', color: '#f8fafc' },
];

const ENCLOSURE_OPTIONS: Array<{
  id: EnclosureType;
  label: string;
  sub: string;
}> = [
  { id: 'sealed', label: 'Sealed', sub: 'Flat & Tight' },
  { id: 'ported', label: 'Ported', sub: '+3.4 dB Peak' },
  { id: 'bandpass', label: '4th-Order', sub: '+5.0 dB Burp' },
];

const DEMO_TRACKS: Array<{ id: DemoTrackId; label: string }> = [
  { id: 'slow_low_32', label: '32Hz Slow & Low' },
  { id: 'comp_burp_42', label: '42Hz Comp Burp' },
  { id: 'trap_808', label: 'Trap 808' },
  { id: 'sine_sweep', label: 'Sine Sweep' },
];

export default function GaragePanel() {
  const vehicles = useSimStore((s) => s.vehicles);
  const userVehicles = useSimStore((s) => s.userVehicles);
  const activeUserVehicle = useSimStore((s) => s.activeUserVehicle);
  const activeVehicle = useSimStore((s) => s.activeVehicle);
  const installedEquipment = useSimStore((s) => s.installedEquipment);
  const systemStats = useSimStore((s) => s.systemStats);
  const profile = useSimStore((s) => s.profile);

  const trunkOpen = useSimStore((s) => s.trunkOpen);
  const doorsOpen = useSimStore((s) => s.doorsOpen);
  const paintId = useSimStore((s) => s.paintId);
  const enclosureType = useSimStore((s) => s.enclosureType);
  const ledColor = useSimStore((s) => s.ledColor);
  const selectedEquipmentId = useSimStore((s) => s.selectedEquipmentId);

  const isPlayingAudio = useSimStore((s) => s.isPlayingAudio);
  const activeTrack = useSimStore((s) => s.activeTrack);
  const testFrequencyHz = useSimStore((s) => s.testFrequencyHz);
  const masterVolume = useSimStore((s) => s.masterVolume);
  const isMuted = useSimStore((s) => s.isMuted);

  const toggleTrunk = useSimStore((s) => s.toggleTrunk);
  const toggleDoors = useSimStore((s) => s.toggleDoors);
  const setPaintId = useSimStore((s) => s.setPaintId);
  const setEnclosureType = useSimStore((s) => s.setEnclosureType);
  const setLedColor = useSimStore((s) => s.setLedColor);
  const selectEquipment = useSimStore((s) => s.selectEquipment);
  const selectOrBuyVehicle = useSimStore((s) => s.selectOrBuyVehicle);
  const toggleAudio = useSimStore((s) => s.toggleAudio);
  const setActiveTrack = useSimStore((s) => s.setActiveTrack);
  const setTestFrequencyHz = useSimStore((s) => s.setTestFrequencyHz);
  const setMasterVolume = useSimStore((s) => s.setMasterVolume);
  const toggleMute = useSimStore((s) => s.toggleMute);
  const nudgeEquipment = useSimStore((s) => s.nudgeEquipment);
  const rotateEquipment = useSimStore((s) => s.rotateEquipment);
  const removeEquipment = useSimStore((s) => s.removeEquipment);
  const upgradeAlternator = useSimStore((s) => s.upgradeAlternator);
  const upgradeBattery = useSimStore((s) => s.upgradeBattery);
  const setView = useSimStore((s) => s.setView);

  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);

  const fftCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const liveSplRef = useRef<HTMLSpanElement | null>(null);
  const liveVoltRef = useRef<HTMLSpanElement | null>(null);
  const peakHoldRef = useRef<Float32Array>(new Float32Array(32));

  // Smooth 60fps mini-FFT spectrum & live SPL/Voltage meter driven directly by audioTelemetry
  useEffect(() => {
    if (!rightOpen) return;
    let rafId = 0;

    const draw = () => {
      const canvas = fftCanvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.clearRect(0, 0, w, h);

          // Subtle background grid
          ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
          ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
          ctx.lineWidth = 1;
          for (let row = 1; row < 4; row++) {
            const y = Math.round((h / 4) * row) + 0.5;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
            ctx.stroke();
          }

          const bands = audioTelemetry.bands;
          const peaks = peakHoldRef.current;
          const count = bands.length;
          const gap = 2;
          const barW = (w - gap * (count + 1)) / count;

          for (let i = 0; i < count; i++) {
            const raw = audioTelemetry.active ? bands[i] : 0.04;
            const val = Math.max(0.03, Math.min(1, raw));
            if (val > peaks[i]) {
              peaks[i] = val;
            } else {
              peaks[i] = Math.max(val, peaks[i] - 0.015);
            }

            const barH = Math.max(2, val * (h - 6));
            const x = gap + i * (barW + gap);
            const y = h - barH - 2;

            const grad = ctx.createLinearGradient(0, h, 0, 2);
            grad.addColorStop(0, '#06b6d4');
            grad.addColorStop(0.55, '#3b82f6');
            grad.addColorStop(0.85, '#f59e0b');
            grad.addColorStop(1, '#f43f5e');

            ctx.fillStyle = audioTelemetry.active ? grad : 'rgba(56, 189, 248, 0.25)';
            ctx.fillRect(x, y, barW, barH);

            // Peak hold cap
            const peakY = h - Math.max(2, peaks[i] * (h - 6)) - 3;
            ctx.fillStyle = audioTelemetry.active ? '#e2e8f0' : 'rgba(148, 163, 184, 0.35)';
            ctx.fillRect(x, peakY, barW, 1.5);
          }
        }
      }

      const storeState = useSimStore.getState();
      const spl = audioTelemetry.active
        ? audioTelemetry.liveSPL
        : storeState.systemStats.estimatedSPL;
      const volt = audioTelemetry.active
        ? audioTelemetry.liveVoltage
        : storeState.systemStats.simulatedVoltage;

      if (liveSplRef.current) {
        liveSplRef.current.textContent = `${spl.toFixed(1)} dB`;
      }
      if (liveVoltRef.current) {
        liveVoltRef.current.textContent = `${volt.toFixed(1)}V`;
      }

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [rightOpen]);

  const ownedVehicleIds = new Set(userVehicles.map((uv) => uv.vehicle_id));
  const efficiencyPct = Math.round(systemStats.electricalEfficiency);
  const efficiencyBarColor =
    efficiencyPct > 70
      ? 'from-emerald-400 to-cyan-400'
      : efficiencyPct > 40
      ? 'from-amber-400 to-yellow-300'
      : 'from-rose-500 to-orange-500';

  const freqDiffFromPeak = Math.abs(testFrequencyHz - systemStats.resonantPeakHz);

  const handleToggleTrunk = () => {
    toggleTrunk();
    spatialAudio.playSfx('trunk');
  };

  const handleToggleDoors = () => {
    toggleDoors();
    spatialAudio.playSfx('door');
  };

  const handleVehicleClick = (vehicleId: string) => {
    const alreadyOwned = ownedVehicleIds.has(vehicleId);
    const ok = selectOrBuyVehicle(vehicleId);
    if (ok) {
      spatialAudio.playSfx(alreadyOwned ? 'door' : 'install');
    }
  };

  const handleUpgradeAlt = () => {
    if (upgradeAlternator()) {
      spatialAudio.playSfx('install');
    }
  };

  const handleUpgradeBatt = () => {
    if (upgradeBattery()) {
      spatialAudio.playSfx('install');
    }
  };

  return (
    <div className="fixed inset-x-3 top-[7.1rem] bottom-3 z-20 flex items-stretch justify-between pointer-events-none">
      {/* LEFT FLOATING DRAWER: Vehicle & Acoustic Tuning */}
      <div className="flex items-start gap-1.5 max-h-full">
        {leftOpen ? (
          <aside className="w-[308px] xl:w-[330px] max-h-full flex flex-col rounded-2xl bg-slate-950/75 backdrop-blur-xl border border-white/10 shadow-[0_12px_40px_rgba(0,0,0,0.65)] overflow-hidden pointer-events-auto">
            {/* Drawer Header */}
            <div className="px-3.5 py-2.5 border-b border-white/10 bg-white/[0.03] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Car className="w-4 h-4 text-cyan-400" />
                <span className="text-xs font-black uppercase tracking-wider text-white">
                  Vehicle &amp; Acoustics
                </span>
              </div>
              <button
                onClick={() => setLeftOpen(false)}
                className="p-1 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition"
                title="Collapse Left Drawer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="p-3 overflow-y-auto space-y-3.5">
              {/* Interactive Trunk & Doors */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={handleToggleTrunk}
                  className={`flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl border text-xs font-bold transition ${
                    trunkOpen
                      ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200 shadow-[0_0_15px_rgba(34,211,238,0.2)]'
                      : 'bg-slate-900/80 border-white/10 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <PackageOpen className="w-4 h-4" />
                  <span>{trunkOpen ? 'Close Trunk' : 'Open Trunk'}</span>
                </button>

                <button
                  onClick={handleToggleDoors}
                  className={`flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl border text-xs font-bold transition ${
                    doorsOpen
                      ? 'bg-indigo-500/25 border-indigo-400/50 text-indigo-200 shadow-[0_0_15px_rgba(129,140,248,0.2)]'
                      : 'bg-slate-900/80 border-white/10 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <DoorOpen className="w-4 h-4" />
                  <span>{doorsOpen ? 'Close Doors' : 'Open Doors'}</span>
                </button>
              </div>

              {/* Vehicle Switcher & Dealer */}
              <section className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                    Vehicle Bay &amp; Dealer
                  </span>
                  <span className="text-[10px] font-mono text-cyan-300">
                    {activeVehicle.trunk_width}×{activeVehicle.trunk_height}×{activeVehicle.trunk_depth} cm
                  </span>
                </div>
                <div className="space-y-1.5">
                  {vehicles.map((v) => {
                    const isOwned = ownedVehicleIds.has(v.id);
                    const isActive = activeVehicle.id === v.id;
                    const canAfford = profile.cash >= v.base_price;
                    return (
                      <button
                        key={v.id}
                        onClick={() => handleVehicleClick(v.id)}
                        className={`w-full text-left px-3 py-2 rounded-xl border transition flex items-center justify-between gap-2 ${
                          isActive
                            ? 'bg-cyan-500/15 border-cyan-400/50 shadow-[0_0_14px_rgba(34,211,238,0.16)]'
                            : isOwned
                            ? 'bg-slate-900/70 border-white/10 hover:border-white/25 hover:bg-slate-900'
                            : 'bg-slate-950/60 border-white/10 hover:border-amber-400/40 hover:bg-slate-900/80'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{v.name}</div>
                          <div className="text-[10px] text-slate-400 flex items-center gap-2">
                            <span className="uppercase">{v.type}</span>
                            <span>•</span>
                            <span className="font-mono text-cyan-300/90">
                              Peak {v.resonant_freq_hz ?? 42}Hz
                            </span>
                          </div>
                        </div>

                        {isActive ? (
                          <span className="px-2 py-0.5 rounded-full bg-cyan-400/20 border border-cyan-400/40 text-[10px] font-bold text-cyan-200 shrink-0">
                            Active
                          </span>
                        ) : isOwned ? (
                          <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-semibold text-slate-200 shrink-0">
                            Switch
                          </span>
                        ) : (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold shrink-0 ${
                              canAfford
                                ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-300'
                                : 'bg-rose-500/15 border border-rose-400/30 text-rose-300'
                            }`}
                          >
                            ${v.base_price.toLocaleString()}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Paint Booth & LED Accent */}
              <section className="space-y-2.5 pt-2 border-t border-white/10">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
                    <Palette className="w-3 h-3 text-cyan-400" />
                    Paint Booth
                  </span>
                  <span className="text-[11px] font-semibold text-slate-200">
                    {PAINT_FINISHES.find((p) => p.id === paintId)?.name ?? 'Custom'}
                  </span>
                </div>
                <div className="grid grid-cols-6 gap-2">
                  {PAINT_FINISHES.map((finish) => {
                    const active = paintId === finish.id;
                    return (
                      <button
                        key={finish.id}
                        onClick={() => setPaintId(finish.id)}
                        title={finish.name}
                        className={`relative h-8 rounded-lg border transition-transform ${
                          active
                            ? 'border-white scale-110 ring-2 ring-cyan-400/70'
                            : 'border-white/20 hover:scale-105'
                        }`}
                        style={{
                          background: `linear-gradient(135deg, ${finish.color} 0%, ${finish.accent}55 100%)`,
                        }}
                      >
                        <span className="absolute inset-x-1 top-1 h-1.5 rounded-full bg-white/25" />
                      </button>
                    );
                  })}
                </div>

                {/* LED Accent Swatches */}
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
                    <Sparkles className="w-3 h-3 text-amber-300" />
                    LED Underglow &amp; Trunk
                  </span>
                  <div className="flex items-center gap-1.5">
                    {LED_SWATCHES.map((swatch) => {
                      const active = ledColor.toLowerCase() === swatch.color.toLowerCase();
                      return (
                        <button
                          key={swatch.color}
                          onClick={() => setLedColor(swatch.color)}
                          title={swatch.name}
                          className={`w-5 h-5 rounded-full border transition-transform ${
                            active ? 'border-white scale-115 ring-2 ring-white/50' : 'border-white/25 hover:scale-110'
                          }`}
                          style={{
                            backgroundColor: swatch.color,
                            boxShadow: active ? `0 0 10px ${swatch.color}` : undefined,
                          }}
                        />
                      );
                    })}
                  </div>
                </div>
              </section>

              {/* Acoustic Enclosure Tuning */}
              <section className="space-y-2 pt-2 border-t border-white/10">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
                    <Sliders className="w-3 h-3 text-cyan-400" />
                    Enclosure Acoustics
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-bold ${
                      systemStats.enclosureGainDb >= 0
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                        : 'bg-rose-500/20 text-rose-300 border border-rose-400/35'
                    }`}
                  >
                    {systemStats.enclosureGainDb >= 0 ? '+' : ''}
                    {systemStats.enclosureGainDb.toFixed(1)} dB
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {ENCLOSURE_OPTIONS.map((opt) => {
                    const active = enclosureType === opt.id;
                    return (
                      <button
                        key={opt.id}
                        onClick={() => setEnclosureType(opt.id)}
                        className={`px-2 py-2 rounded-xl border text-center transition ${
                          active
                            ? 'bg-cyan-500/20 border-cyan-400/55 text-white shadow-[0_0_12px_rgba(34,211,238,0.2)]'
                            : 'bg-slate-900/75 border-white/10 text-slate-300 hover:bg-white/5'
                        }`}
                      >
                        <div className="text-[11px] font-bold leading-tight">{opt.label}</div>
                        <div className="text-[9px] text-slate-400 mt-0.5">{opt.sub}</div>
                      </button>
                    );
                  })}
                </div>

                <div className="rounded-xl bg-slate-900/75 border border-white/10 px-3 py-2 flex items-center justify-between">
                  <div className="text-[11px] text-slate-300">
                    Cabin Resonance:{' '}
                    <span className="font-mono font-bold text-cyan-300">
                      {systemStats.resonantPeakHz} Hz
                    </span>
                  </div>
                  {freqDiffFromPeak > 0 && (
                    <button
                      onClick={() => setTestFrequencyHz(systemStats.resonantPeakHz)}
                      className="px-2 py-0.5 rounded-md bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/40 text-[10px] font-bold text-cyan-200 transition"
                    >
                      Tune Peak
                    </button>
                  )}
                </div>
              </section>
            </div>
          </aside>
        ) : (
          <button
            onClick={() => setLeftOpen(true)}
            className="pointer-events-auto flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-slate-950/75 backdrop-blur-xl border border-white/10 hover:border-cyan-400/40 text-slate-200 text-xs font-bold shadow-xl transition"
            title="Expand Vehicle & Acoustics Drawer"
          >
            <Car className="w-4 h-4 text-cyan-400" />
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* RIGHT FLOATING DRAWER: Live Sound Console & Trunk Equipment */}
      <div className="flex items-start gap-1.5 max-h-full">
        {rightOpen ? (
          <aside className="w-[320px] xl:w-[348px] max-h-full flex flex-col rounded-2xl bg-slate-950/75 backdrop-blur-xl border border-white/10 shadow-[0_12px_40px_rgba(0,0,0,0.65)] overflow-hidden pointer-events-auto">
            {/* Drawer Header */}
            <div className="px-3.5 py-2.5 border-b border-white/10 bg-white/[0.03] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Radio className="w-4 h-4 text-amber-400" />
                <span className="text-xs font-black uppercase tracking-wider text-white">
                  Sound Console &amp; Trunk
                </span>
              </div>
              <button
                onClick={() => setRightOpen(false)}
                className="p-1 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition"
                title="Collapse Right Drawer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 overflow-y-auto space-y-3.5">
              {/* Live Bass Sound System Console */}
              <section className="rounded-xl bg-slate-900/75 border border-white/10 p-3 space-y-2.5">
                {/* Play/Stop + Live Digital Telemetry */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      spatialAudio.unlock();
                      toggleAudio();
                    }}
                    className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-black uppercase tracking-wide transition shadow-lg ${
                      isPlayingAudio
                        ? 'bg-gradient-to-r from-rose-600 to-orange-500 hover:from-rose-500 hover:to-orange-400 text-white shadow-rose-600/25'
                        : 'bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white shadow-cyan-500/25'
                    }`}
                  >
                    {isPlayingAudio ? (
                      <>
                        <Square className="w-3.5 h-3.5 fill-current" />
                        <span>Stop Bass</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Play Bass Demo</span>
                      </>
                    )}
                  </button>

                  <button
                    onClick={toggleMute}
                    className={`p-2 rounded-xl border transition ${
                      isMuted
                        ? 'bg-rose-500/20 border-rose-400/40 text-rose-300'
                        : 'bg-slate-950/70 border-white/10 text-slate-300 hover:text-white'
                    }`}
                    title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
                  >
                    {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                </div>

                {/* 60fps Mini-FFT Spectrum Canvas + Live SPL/Voltage Overlay */}
                <div className="relative rounded-lg overflow-hidden border border-white/10">
                  <canvas
                    ref={fftCanvasRef}
                    width={296}
                    height={68}
                    className="w-full h-[68px] block"
                  />
                  <div className="absolute top-1.5 inset-x-2 flex items-center justify-between pointer-events-none">
                    <span
                      ref={liveSplRef}
                      className="px-1.5 py-0.5 rounded bg-slate-950/80 border border-cyan-400/30 font-mono tabular-nums text-[11px] font-black text-cyan-300"
                    >
                      {systemStats.estimatedSPL.toFixed(1)} dB
                    </span>
                    <span
                      ref={liveVoltRef}
                      className="px-1.5 py-0.5 rounded bg-slate-950/80 border border-emerald-400/30 font-mono tabular-nums text-[11px] font-bold text-emerald-300"
                    >
                      {systemStats.simulatedVoltage.toFixed(1)}V
                    </span>
                  </div>
                </div>

                {/* 4 Demo Track Pills */}
                <div className="grid grid-cols-2 gap-1.5">
                  {DEMO_TRACKS.map((track) => {
                    const active = activeTrack === track.id;
                    return (
                      <button
                        key={track.id}
                        onClick={() => setActiveTrack(track.id)}
                        className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition truncate ${
                          active
                            ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                            : 'bg-slate-950/60 border-white/10 text-slate-400 hover:text-white hover:bg-white/5'
                        }`}
                      >
                        {track.label}
                      </button>
                    );
                  })}
                </div>

                {/* 25–65Hz Frequency Tuning Slider */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-400 font-semibold">Bass Tuning Freq</span>
                    <span className="font-mono font-bold text-cyan-300">
                      {testFrequencyHz} Hz{' '}
                      {freqDiffFromPeak <= 2 && (
                        <span className="text-[9px] text-emerald-400 ml-1">PEAK LOCK</span>
                      )}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={25}
                    max={65}
                    step={1}
                    value={testFrequencyHz}
                    onChange={(e) => setTestFrequencyHz(Number(e.target.value))}
                    className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
                  />
                </div>

                {/* Master Volume Slider */}
                <div className="flex items-center gap-2 text-[11px]">
                  <span className="text-slate-400 font-semibold w-12">Volume</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={isMuted ? 0 : masterVolume}
                    onChange={(e) => setMasterVolume(Number(e.target.value))}
                    className="flex-1 h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-400"
                  />
                  <span className="font-mono text-slate-300 w-8 text-right">
                    {Math.round((isMuted ? 0 : masterVolume) * 100)}%
                  </span>
                </div>
              </section>

              {/* Electrical Upgrades & Efficiency Bar */}
              <section className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
                    <Gauge className="w-3 h-3 text-emerald-400" />
                    Electrical Reserve
                  </span>
                  <span className="font-mono text-[10px] text-slate-300">
                    {systemStats.totalPowerDraw}W / {Math.round(systemStats.availablePower)}W ({efficiencyPct}%)
                  </span>
                </div>

                <div className="w-full h-2 rounded-full bg-slate-900 border border-white/10 overflow-hidden">
                  <div
                    className={`h-full bg-gradient-to-r ${efficiencyBarColor} transition-all duration-300`}
                    style={{ width: `${Math.max(4, efficiencyPct)}%` }}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={handleUpgradeAlt}
                    className="rounded-xl bg-slate-900/80 hover:bg-amber-500/15 border border-white/10 hover:border-amber-400/45 p-2.5 text-left transition group"
                  >
                    <div className="flex items-center justify-between">
                      <Zap className="w-3.5 h-3.5 text-amber-400" />
                      <span className="font-mono text-[10px] font-bold text-emerald-300">$400</span>
                    </div>
                    <div className="text-[11px] font-bold text-white mt-1">+100A Alternator</div>
                    <div className="text-[10px] font-mono text-slate-400">
                      Now: {activeUserVehicle.alternator_amps}A
                    </div>
                  </button>

                  <button
                    onClick={handleUpgradeBatt}
                    className="rounded-xl bg-slate-900/80 hover:bg-cyan-500/15 border border-white/10 hover:border-cyan-400/45 p-2.5 text-left transition group"
                  >
                    <div className="flex items-center justify-between">
                      <Battery className="w-3.5 h-3.5 text-cyan-400" />
                      <span className="font-mono text-[10px] font-bold text-emerald-300">$200</span>
                    </div>
                    <div className="text-[11px] font-bold text-white mt-1">+25Ah Battery</div>
                    <div className="text-[10px] font-mono text-slate-400">
                      Now: {activeUserVehicle.battery_capacity}Ah
                    </div>
                  </button>
                </div>
              </section>

              {/* Installed Trunk Equipment */}
              <section className="space-y-2 pt-2 border-t border-white/10">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                    Installed Gear ({installedEquipment.length})
                  </span>
                  <button
                    onClick={() => setView('shop')}
                    className="flex items-center gap-1 text-[10px] font-bold text-cyan-300 hover:text-cyan-200 transition"
                  >
                    <ShoppingBag className="w-3 h-3" />
                    <span>+ Add Gear</span>
                  </button>
                </div>

                {installedEquipment.length === 0 ? (
                  <div className="rounded-xl bg-slate-900/60 border border-dashed border-white/15 p-4 text-center">
                    <p className="text-xs text-slate-400">Trunk is empty.</p>
                    <button
                      onClick={() => setView('shop')}
                      className="mt-2 px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/40 text-cyan-200 text-xs font-bold transition"
                    >
                      Open Pro Audio Shop
                    </button>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {installedEquipment.map((item) => {
                      const isSelected = selectedEquipmentId === item.id;
                      const cat = resolveCategoryName(item.equipment);
                      const refund = Math.floor(item.equipment.price * 0.5);
                      return (
                        <div
                          key={item.id}
                          className={`rounded-xl border transition overflow-hidden ${
                            isSelected
                              ? 'bg-cyan-500/15 border-cyan-400/55 shadow-[0_0_16px_rgba(34,211,238,0.18)]'
                              : 'bg-slate-900/70 border-white/10 hover:border-white/25'
                          }`}
                        >
                          <button
                            onClick={() => selectEquipment(isSelected ? null : item.id)}
                            className="w-full px-3 py-2 text-left flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-white truncate">
                                {item.equipment.name}
                              </div>
                              <div className="text-[10px] text-slate-400 flex items-center gap-1.5">
                                <span className="uppercase text-cyan-300/80">{cat.replace('_', ' ')}</span>
                                {item.equipment.rms_watts > 0 && (
                                  <span className="font-mono">• {item.equipment.rms_watts}W</span>
                                )}
                                <span className="font-mono">
                                  • ({item.position_x},{item.position_z})
                                </span>
                              </div>
                            </div>
                            <span className="text-[10px] font-mono text-slate-400 shrink-0">
                              {item.rotation}°
                            </span>
                          </button>

                          {/* Inline Controls when Selected */}
                          {isSelected && (
                            <div className="px-3 pb-2.5 pt-1 border-t border-white/10 space-y-2 bg-slate-950/45">
                              <div className="flex items-center justify-between gap-2">
                                {/* 5cm Nudge Arrows */}
                                <div className="flex items-center gap-1">
                                  <span className="text-[10px] text-slate-400 mr-1">Nudge 5cm:</span>
                                  <button
                                    onClick={() => nudgeEquipment(item.id, -5, 0)}
                                    className="p-1.5 rounded-lg bg-white/10 hover:bg-cyan-500/30 text-white transition"
                                    title="Nudge Left (-5cm X)"
                                  >
                                    <ArrowLeft className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => nudgeEquipment(item.id, 5, 0)}
                                    className="p-1.5 rounded-lg bg-white/10 hover:bg-cyan-500/30 text-white transition"
                                    title="Nudge Right (+5cm X)"
                                  >
                                    <ArrowRight className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => nudgeEquipment(item.id, 0, -5)}
                                    className="p-1.5 rounded-lg bg-white/10 hover:bg-cyan-500/30 text-white transition"
                                    title="Nudge Forward (-5cm Z)"
                                  >
                                    <ArrowUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => nudgeEquipment(item.id, 0, 5)}
                                    className="p-1.5 rounded-lg bg-white/10 hover:bg-cyan-500/30 text-white transition"
                                    title="Nudge Back (+5cm Z)"
                                  >
                                    <ArrowDown className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5">
                                <button
                                  onClick={() => {
                                    rotateEquipment(item.id);
                                    spatialAudio.playSfx('install');
                                  }}
                                  className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold transition"
                                >
                                  <RotateCw className="w-3.5 h-3.5 text-cyan-300" />
                                  <span>Rotate 90°</span>
                                </button>
                                <button
                                  onClick={() => removeEquipment(item.id)}
                                  className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/35 text-rose-200 text-[11px] font-semibold transition"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Sell (+${refund})</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                    <p className="text-[10px] text-slate-400 text-center pt-1">
                      Tip: Click any gear in 3D, then click the trunk floor grid to reposition.
                    </p>
                  </div>
                )}
              </section>
            </div>
          </aside>
        ) : (
          <button
            onClick={() => setRightOpen(true)}
            className="pointer-events-auto flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-slate-950/75 backdrop-blur-xl border border-white/10 hover:border-cyan-400/40 text-slate-200 text-xs font-bold shadow-xl transition"
            title="Expand Sound Console & Trunk Drawer"
          >
            <ChevronLeft className="w-4 h-4" />
            <Radio className="w-4 h-4 text-amber-400" />
          </button>
        )}
      </div>
    </div>
  );
}
