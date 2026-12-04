import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Gamepad2,
  Glasses,
  Hand,
  Move,
  RotateCw,
  ScanEye,
  Terminal,
  Vibrate,
  Wifi,
  X,
} from 'lucide-react';
import { useSimStore } from '../store/useSimStore';
import { enterQuestAR, enterQuestVR, isWebXRSupported } from '../scene/xrStore';

export default function QuestGuideModal() {
  const showQuestGuide = useSimStore((s) => s.showQuestGuide);
  const setShowQuestGuide = useSimStore((s) => s.setShowQuestGuide);
  const [copied, setCopied] = useState(false);
  const xrReady = isWebXRSupported();

  useEffect(() => {
    if (!showQuestGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowQuestGuide(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showQuestGuide, setShowQuestGuide]);

  if (!showQuestGuide) return null;

  const copyCommand = () => {
    navigator.clipboard?.writeText('npm run dev:quest').catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md pointer-events-auto"
      onClick={() => setShowQuestGuide(false)}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-slate-900/95 border border-cyan-400/25 shadow-[0_20px_70px_rgba(0,0,0,0.85)] text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-white/10 bg-gradient-to-r from-indigo-950/70 via-slate-900 to-cyan-950/60">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-cyan-500/20">
              <Glasses className="w-6 h-6 text-slate-950" />
            </div>
            <div>
              <h2 className="text-lg font-black tracking-wide text-white">
                Meta Quest 3 VR &amp; Passthrough MR Guide
              </h2>
              <div className="flex items-center gap-2 mt-0.5">
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                    xrReady
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                      : 'bg-amber-500/15 text-amber-300 border border-amber-400/35'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      xrReady ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                  />
                  {xrReady ? 'WebXR Supported on This Device' : 'Desktop Browser — Launch in Quest Browser'}
                </span>
                <span className="text-xs text-slate-400">90Hz Native • Spatial HRTF Bass</span>
              </div>
            </div>
          </div>

          <button
            onClick={() => setShowQuestGuide(false)}
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white transition"
            aria-label="Close Quest 3 Guide"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6">
          {/* 3-Step Launch Checklist */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-widest text-cyan-300 mb-3 flex items-center gap-1.5">
              <Wifi className="w-3.5 h-3.5" />
              3-Step Meta Quest 3 Launch
            </h3>
            <div className="space-y-3">
              {/* Step 1 */}
              <div className="rounded-xl bg-slate-950/70 border border-white/10 p-3.5 flex items-start gap-3">
                <div className="w-7 h-7 rounded-lg bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 font-black text-sm flex items-center justify-center shrink-0">
                  1
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-bold text-white">
                    Start the HTTPS LAN server on your PC
                  </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                    WebXR requires a secure context. For wireless Wi-Fi play, run <span className="font-mono text-slate-200">npm run dev:quest</span>. For instant USB-C play with zero cert prompts, run <span className="font-mono text-emerald-300">metavr adb reverse tcp:5173 tcp:5173</span> and open <span className="font-mono text-emerald-300">http://localhost:5173</span> on Quest Browser!
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-900 border border-white/10 font-mono text-xs text-cyan-300">
                    <span className="flex items-center gap-2 truncate">
                      <Terminal className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      npm run dev:quest
                    </span>
                    <button
                      onClick={copyCommand}
                      className="flex items-center gap-1 px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-slate-100 text-[11px] font-sans font-semibold transition shrink-0"
                    >
                      {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Step 2 */}
              <div className="rounded-xl bg-slate-950/70 border border-white/10 p-3.5 flex items-start gap-3">
                <div className="w-7 h-7 rounded-lg bg-indigo-500/20 border border-indigo-400/40 text-indigo-300 font-black text-sm flex items-center justify-center shrink-0">
                  2
                </div>
                <div className="flex-1">
                  <div className="text-sm font-bold text-white">
                    Open in Meta Quest Browser
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    On the same Wi-Fi network, navigate to{' '}
                    <span className="font-mono text-indigo-300 bg-indigo-500/10 px-1.5 py-0.5 rounded">
                      https://&lt;PC-IP&gt;:5173
                    </span>{' '}
                    in <strong className="text-slate-200">Meta Quest Browser</strong>. Accept the self-signed dev certificate once (<em>Advanced &rarr; Proceed</em>).
                  </p>
                </div>
              </div>

              {/* Step 3 */}
              <div className="rounded-xl bg-slate-950/70 border border-white/10 p-3.5 flex items-start gap-3">
                <div className="w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-black text-sm flex items-center justify-center shrink-0">
                  3
                </div>
                <div className="flex-1">
                  <div className="text-sm font-bold text-white">
                    Choose Immersive VR or Passthrough MR
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Tap <strong className="text-indigo-300">Enter VR</strong> to walk around the full Pro Garage &amp; Night SPL Competition Arena, or tap{' '}
                    <strong className="text-cyan-300">Passthrough</strong> to place your real-scale car &amp; booming subwoofers right inside your living room!
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Controls Cheat Sheet */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-widest text-cyan-300 mb-3 flex items-center gap-1.5">
              <Gamepad2 className="w-3.5 h-3.5" />
              Quest 3 Controls &amp; Spatial Interactions
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-slate-950/60 border border-white/10 p-3 flex items-start gap-2.5">
                <Move className="w-4 h-4 text-cyan-400 mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs font-bold text-white">Left Thumbstick — Smooth Walk</div>
                  <p className="text-[11px] text-slate-400">
                    Comfort-tuned 1.4 m/s locomotion around the car, trunk bay, and arena lanes.
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-slate-950/60 border border-white/10 p-3 flex items-start gap-2.5">
                <RotateCw className="w-4 h-4 text-indigo-400 mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs font-bold text-white">Right Thumbstick — 45° Snap Turn</div>
                  <p className="text-[11px] text-slate-400">
                    Zero-nausea discrete 45° snap turning for comfortable standing or seated play.
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-slate-950/60 border border-white/10 p-3 flex items-start gap-2.5">
                <ScanEye className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs font-bold text-white">Trigger / Pinch — Floor Ring Teleport</div>
                  <p className="text-[11px] text-slate-400">
                    Aim at glowing floor rings (Trunk, Cabin, Windshield Meter, Judge Booth, Grandstand) to teleport.
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-slate-950/60 border border-white/10 p-3 flex items-start gap-2.5">
                <Hand className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs font-bold text-white">Point / Poke — 3D Kiosk &amp; Trunk Gear</div>
                  <p className="text-[11px] text-slate-400">
                    Use Quest hand tracking or controllers to poke the floating 3D Kiosk buttons and trunk gear.
                  </p>
                </div>
              </div>

              <div className="sm:col-span-2 rounded-xl bg-gradient-to-r from-indigo-950/60 to-cyan-950/60 border border-cyan-400/25 p-3 flex items-start gap-2.5">
                <Vibrate className="w-4 h-4 text-rose-400 mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs font-bold text-white">Live Controller Bass Haptics &amp; 3D HRTF Audio</div>
                  <p className="text-[11px] text-slate-300">
                    Touch Plus controllers pulse in real time with subwoofer excursion and competition burps. Walk around the trunk to hear binaural 3D bass localization shift naturally around your head!
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-white/10 bg-slate-950/60 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setShowQuestGuide(false);
                void enterQuestVR();
              }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-400 hover:to-purple-500 text-white text-xs font-bold transition shadow-lg shadow-indigo-500/25"
            >
              <Glasses className="w-4 h-4" />
              <span>Enter VR</span>
            </button>
            <button
              onClick={() => {
                setShowQuestGuide(false);
                void enterQuestAR();
              }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/40 text-cyan-200 text-xs font-bold transition"
            >
              <ScanEye className="w-4 h-4" />
              <span>Passthrough MR</span>
            </button>
          </div>
          <button
            onClick={() => setShowQuestGuide(false)}
            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 text-xs font-semibold transition"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}
