import { useEffect, useState } from 'react';
import {
  Award,
  Camera,
  DollarSign,
  Eye,
  EyeOff,
  Glasses,
  HelpCircle,
  ScanEye,
  ShoppingBag,
  Trophy,
  Volume2,
  Wrench,
  Zap,
} from 'lucide-react';
import { AppView, CameraPreset, useSimStore } from '../store/useSimStore';
import { audioTelemetry } from '../audio/audioTelemetry';
import { enterQuestAR, enterQuestVR, isWebXRSupported } from '../scene/xrStore';

const NAV_ITEMS: Array<{ id: AppView; label: string; icon: typeof Wrench }> = [
  { id: 'garage', label: 'Garage', icon: Wrench },
  { id: 'shop', label: 'Shop', icon: ShoppingBag },
  { id: 'competition', label: 'Compete', icon: Trophy },
  { id: 'stats', label: 'Career', icon: Award },
];

const CAMERA_PILLS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'trunk', label: 'Trunk' },
  { id: 'cabin', label: 'Cabin' },
  { id: 'arena_judge', label: 'Arena' },
];

export default function TopBar() {
  const currentView = useSimStore((s) => s.currentView);
  const venueMode = useSimStore((s) => s.venueMode);
  const xrMode = useSimStore((s) => s.xrMode);
  const cameraPreset = useSimStore((s) => s.cameraPreset);
  const hudCollapsed = useSimStore((s) => s.hudCollapsed);
  const profile = useSimStore((s) => s.profile);
  const systemStats = useSimStore((s) => s.systemStats);
  const isPlayingAudio = useSimStore((s) => s.isPlayingAudio);
  const competitionStage = useSimStore((s) => s.competitionStage);

  const setView = useSimStore((s) => s.setView);
  const setVenueMode = useSimStore((s) => s.setVenueMode);
  const setCameraPreset = useSimStore((s) => s.setCameraPreset);
  const setHudCollapsed = useSimStore((s) => s.setHudCollapsed);
  const setShowQuestGuide = useSimStore((s) => s.setShowQuestGuide);

  const [liveReadout, setLiveReadout] = useState({
    spl: systemStats.estimatedSPL,
    voltage: systemStats.simulatedVoltage,
    active: false,
  });
  const [xrSupported] = useState(() => isWebXRSupported());

  const isCompRunning =
    competitionStage === 'staging' ||
    competitionStage === 'countdown' ||
    competitionStage === 'burp';

  // Poll live telemetry at 120ms only when audio or competition burp is active
  useEffect(() => {
    if (!isPlayingAudio && !isCompRunning) {
      setLiveReadout({
        spl: systemStats.estimatedSPL,
        voltage: systemStats.simulatedVoltage,
        active: false,
      });
      return;
    }

    const timer = window.setInterval(() => {
      setLiveReadout({
        spl: audioTelemetry.active ? audioTelemetry.liveSPL : systemStats.estimatedSPL,
        voltage: audioTelemetry.active ? audioTelemetry.liveVoltage : systemStats.simulatedVoltage,
        active: audioTelemetry.active,
      });
    }, 120);

    return () => window.clearInterval(timer);
  }, [isPlayingAudio, isCompRunning, systemStats.estimatedSPL, systemStats.simulatedVoltage]);

  const handleEnterVR = () => {
    void enterQuestVR();
  };

  const handleEnterAR = () => {
    void enterQuestAR();
  };

  const handleVenueToggle = () => {
    if (isCompRunning) return;
    setVenueMode(venueMode === 'garage' ? 'arena' : 'garage');
  };

  const handleCameraSelect = (preset: CameraPreset) => {
    if (preset === 'arena_judge' && venueMode !== 'arena' && !isCompRunning) {
      setVenueMode('arena');
    } else if (preset !== 'arena_judge' && venueMode === 'arena' && !isCompRunning && currentView !== 'competition') {
      setVenueMode('garage');
    }
    setCameraPreset(preset);
  };

  const splColor =
    liveReadout.spl >= 114
      ? 'text-rose-400'
      : liveReadout.spl >= 104
      ? 'text-amber-300'
      : 'text-cyan-300';

  const voltageColor =
    liveReadout.voltage < 11.8
      ? 'text-rose-400'
      : liveReadout.voltage < 13.0
      ? 'text-amber-300'
      : 'text-emerald-400';

  // Minimal floating pill when HUD is collapsed
  if (hudCollapsed) {
    return (
      <div className="fixed top-3 right-3 z-30 flex items-center gap-2 pointer-events-auto">
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-950/75 backdrop-blur-xl border border-white/10 shadow-xl">
          <span className={`font-mono tabular-nums text-xs font-bold ${splColor}`}>
            {liveReadout.spl.toFixed(1)} dB
          </span>
          <span className="h-3 w-px bg-white/15" />
          <button
            onClick={handleEnterVR}
            className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-500/80 hover:bg-indigo-400 text-white text-xs font-semibold transition"
            title="Enter Meta Quest 3 VR"
          >
            <Glasses className="w-3.5 h-3.5" />
            <span>VR</span>
          </button>
          <button
            onClick={handleEnterAR}
            className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-cyan-500/80 hover:bg-cyan-400 text-slate-950 text-xs font-semibold transition"
            title="Enter Meta Quest 3 Mixed Reality Passthrough"
          >
            <ScanEye className="w-3.5 h-3.5" />
            <span>MR</span>
          </button>
          <button
            onClick={() => setHudCollapsed(false)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-medium transition"
          >
            <Eye className="w-3.5 h-3.5 text-cyan-300" />
            <span>Show HUD</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <header className="fixed top-2.5 inset-x-3 z-30 flex flex-col items-center gap-1.5 pointer-events-none">
      {/* Main Glassmorphic Top Bar */}
      <div className="w-full max-w-[1680px] pointer-events-auto rounded-2xl bg-slate-950/75 backdrop-blur-xl border border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.6)] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        {/* Left: Brand Badge + Live Venue Pill */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-cyan-400 via-sky-500 to-indigo-600 p-[1px] shadow-[0_0_18px_rgba(34,211,238,0.45)]">
              <div className="w-full h-full rounded-[11px] bg-slate-950/90 flex items-center justify-center">
                <Volume2 className="w-4 h-4 text-cyan-300" />
              </div>
            </div>
            <div className="leading-none">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-black tracking-wider text-white">BASS MASTER</span>
                <span className="px-1.5 py-0.5 text-[10px] font-black tracking-widest rounded bg-gradient-to-r from-cyan-400 to-indigo-400 text-slate-950">
                  XR
                </span>
              </div>
              <span className="text-[10px] text-slate-400 tracking-wide hidden sm:block">
                3D CAR AUDIO &amp; SPL SIM
              </span>
            </div>
          </div>

          <button
            onClick={handleVenueToggle}
            disabled={isCompRunning}
            title={isCompRunning ? 'Locked during competition run' : 'Click to switch between Garage Bay and SPL Arena'}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
              venueMode === 'arena'
                ? 'bg-amber-500/15 border-amber-400/40 text-amber-300 hover:bg-amber-500/25'
                : 'bg-cyan-500/15 border-cyan-400/40 text-cyan-300 hover:bg-cyan-500/25'
            } ${isCompRunning ? 'opacity-70 cursor-not-allowed' : ''}`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                venueMode === 'arena' ? 'bg-amber-400 animate-pulse' : 'bg-cyan-400'
              }`}
            />
            <span>{venueMode === 'arena' ? 'SPL Arena' : 'Garage Bay'}</span>
          </button>
        </div>

        {/* Center-Left: Navigation Pills */}
        <nav className="flex items-center gap-1 bg-slate-900/80 p-1 rounded-xl border border-white/10">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = currentView === id;
            return (
              <button
                key={id}
                onClick={() => !isCompRunning && setView(id)}
                disabled={isCompRunning && id !== 'competition'}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  active
                    ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-[0_0_14px_rgba(6,182,212,0.4)]'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                } ${isCompRunning && id !== 'competition' ? 'opacity-40 cursor-not-allowed' : ''}`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Center-Right: Live Telemetry Strip */}
        <div className="hidden xl:flex items-center gap-3 px-3 py-1.5 rounded-xl bg-slate-900/75 border border-white/10">
          <div className="flex items-center gap-1.5" title="Career Cash">
            <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
            <span className="font-mono tabular-nums text-xs font-bold text-emerald-300">
              ${profile.cash.toLocaleString()}
            </span>
          </div>
          <span className="h-3.5 w-px bg-white/10" />
          <div className="flex items-center gap-1.5" title="1st Place Competition Wins">
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span className="font-mono tabular-nums text-xs font-bold text-amber-300">
              {profile.competition_wins}
            </span>
          </div>
          <span className="h-3.5 w-px bg-white/10" />
          <div className="flex items-center gap-1.5" title={liveReadout.active ? 'Live Term-Lab SPL' : 'Estimated Peak SPL'}>
            <Volume2 className={`w-3.5 h-3.5 ${liveReadout.active ? 'text-rose-400 animate-pulse' : 'text-cyan-400'}`} />
            <span className={`font-mono tabular-nums text-xs font-bold ${splColor}`}>
              {liveReadout.spl.toFixed(1)} <span className="text-[10px] font-normal text-slate-400">dB</span>
            </span>
          </div>
          <span className="h-3.5 w-px bg-white/10" />
          <div className="flex items-center gap-1" title="System Electrical Voltage">
            <Zap className={`w-3.5 h-3.5 ${voltageColor}`} />
            <span className={`font-mono tabular-nums text-xs font-bold ${voltageColor}`}>
              {liveReadout.voltage.toFixed(1)}V
            </span>
          </div>
        </div>

        {/* Right: Meta Quest 3 VR / MR + Setup + Hide HUD */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={handleEnterVR}
            title={
              xrSupported
                ? 'Launch immersive 90Hz VR session on Meta Quest 3'
                : 'Meta Quest 3 VR (Open on Quest Browser via npm run dev:quest)'
            }
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition shadow-lg ${
              xrMode === 'vr'
                ? 'bg-emerald-500 text-slate-950 shadow-emerald-500/30'
                : 'bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-400 hover:to-purple-500 text-white shadow-indigo-500/30'
            }`}
          >
            <Glasses className="w-3.5 h-3.5" />
            <span>{xrMode === 'vr' ? 'VR Active' : 'Enter VR'}</span>
          </button>

          <button
            onClick={handleEnterAR}
            title="Place your custom bass vehicle inside your real room with Quest 3 Passthrough Mixed Reality"
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition border ${
              xrMode === 'ar'
                ? 'bg-cyan-400 text-slate-950 border-cyan-300 shadow-[0_0_16px_rgba(34,211,238,0.5)]'
                : 'bg-cyan-500/20 hover:bg-cyan-500/35 text-cyan-200 border-cyan-400/40'
            }`}
          >
            <ScanEye className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{xrMode === 'ar' ? 'MR Active' : 'Passthrough'}</span>
            <span className="sm:hidden">MR</span>
          </button>

          <button
            onClick={() => setShowQuestGuide(true)}
            title="Meta Quest 3 Connection & Controls Guide"
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-slate-200 text-xs font-medium transition"
          >
            <HelpCircle className="w-3.5 h-3.5 text-cyan-300" />
            <span className="hidden md:inline">Quest 3 Setup</span>
          </button>

          <button
            onClick={() => setHudCollapsed(true)}
            title="Hide HUD to inspect the full-screen 3D scene"
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-slate-300 hover:text-white text-xs font-medium transition"
          >
            <EyeOff className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Hide HUD</span>
          </button>
        </div>
      </div>

      {/* Compact Floating Sub-Bar: Camera Viewpoint Quick Pills + Compact Telemetry on <xl */}
      <div className="flex items-center gap-2 pointer-events-auto">
        <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-slate-950/70 backdrop-blur-lg border border-white/10 shadow-lg">
          <Camera className="w-3 h-3 text-slate-400 ml-1 mr-0.5" />
          {CAMERA_PILLS.map((cam) => {
            const isActive = cameraPreset === cam.id;
            return (
              <button
                key={cam.id}
                onClick={() => handleCameraSelect(cam.id)}
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold transition ${
                  isActive
                    ? 'bg-cyan-400/25 text-cyan-200 border border-cyan-400/50'
                    : 'text-slate-400 hover:text-white hover:bg-white/10 border border-transparent'
                }`}
              >
                {cam.label}
              </button>
            );
          })}
        </div>

        {/* Compact Telemetry Pill for medium screens where xl telemetry strip is hidden */}
        <div className="flex xl:hidden items-center gap-2.5 px-3 py-1 rounded-full bg-slate-950/70 backdrop-blur-lg border border-white/10 shadow-lg text-[11px] font-mono tabular-nums">
          <span className="text-emerald-300 font-bold">${profile.cash.toLocaleString()}</span>
          <span className="text-amber-300 font-bold">{profile.competition_wins}W</span>
          <span className={`font-bold ${splColor}`}>{liveReadout.spl.toFixed(1)} dB</span>
          <span className={`font-bold ${voltageColor}`}>{liveReadout.voltage.toFixed(1)}V</span>
        </div>
      </div>
    </header>
  );
}
