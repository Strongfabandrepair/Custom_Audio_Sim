import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Crown,
  DollarSign,
  Flame,
  Gauge,
  Lock,
  Play,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  Wrench,
  Zap,
} from 'lucide-react';
import { CompetitionCategory } from '../lib/supabase';
import { GameEngine } from '../lib/gameEngine';
import { useSimStore } from '../store/useSimStore';
import { audioTelemetry } from '../audio/audioTelemetry';
import { spatialAudio } from '../audio/spatialAudioEngine';

export default function CompetitionPanel() {
  const competitionCategories = useSimStore((s) => s.competitionCategories);
  const competitionStage = useSimStore((s) => s.competitionStage);
  const activeCompetition = useSimStore((s) => s.activeCompetition);
  const competitionCountdown = useSimStore((s) => s.competitionCountdown);
  const competitionProgress = useSimStore((s) => s.competitionProgress);
  const competitionGlassShattered = useSimStore((s) => s.competitionGlassShattered);
  const competitionFailure = useSimStore((s) => s.competitionFailure);
  const lastCompetitionResult = useSimStore((s) => s.lastCompetitionResult);

  const profile = useSimStore((s) => s.profile);
  const systemStats = useSimStore((s) => s.systemStats);
  const activeUserVehicle = useSimStore((s) => s.activeUserVehicle);

  const startCompetition = useSimStore((s) => s.startCompetition);
  const dismissCompetitionResults = useSimStore((s) => s.dismissCompetitionResults);
  const setView = useSimStore((s) => s.setView);

  const [selectedCatId, setSelectedCatId] = useState<string>(
    competitionCategories[0]?.id ?? ''
  );

  // Refs for 60fps Term-Lab digital readout during active competition run
  const termLabSplRef = useRef<HTMLDivElement | null>(null);
  const termLabPeakRef = useRef<HTMLSpanElement | null>(null);
  const termLabVoltRef = useRef<HTMLSpanElement | null>(null);
  const termLabFreqRef = useRef<HTMLSpanElement | null>(null);
  const termLabBarRef = useRef<HTMLDivElement | null>(null);
  const peakSplRef = useRef<number>(0);

  const isLiveRun =
    competitionStage === 'staging' ||
    competitionStage === 'countdown' ||
    competitionStage === 'burp';

  useEffect(() => {
    if (!isLiveRun) {
      peakSplRef.current = 0;
      return;
    }

    let rafId = 0;
    const updateMeter = () => {
      const liveSPL = audioTelemetry.active ? audioTelemetry.liveSPL : 0;
      if (liveSPL > peakSplRef.current) {
        peakSplRef.current = liveSPL;
      }

      if (termLabSplRef.current) {
        termLabSplRef.current.textContent = liveSPL > 10 ? liveSPL.toFixed(1) : '00.0';
      }
      if (termLabPeakRef.current) {
        termLabPeakRef.current.textContent =
          peakSplRef.current > 10 ? `${peakSplRef.current.toFixed(1)} dB` : '--.- dB';
      }
      if (termLabVoltRef.current) {
        termLabVoltRef.current.textContent = `${audioTelemetry.liveVoltage.toFixed(1)}V`;
      }
      if (termLabFreqRef.current) {
        termLabFreqRef.current.textContent = `${Math.round(audioTelemetry.frequencyHz)} Hz`;
      }
      if (termLabBarRef.current) {
        const pct = Math.max(0, Math.min(100, ((liveSPL - 70) / 55) * 100));
        termLabBarRef.current.style.width = `${pct}%`;
      }

      rafId = window.requestAnimationFrame(updateMeter);
    };

    rafId = window.requestAnimationFrame(updateMeter);
    return () => window.cancelAnimationFrame(rafId);
  }, [isLiveRun]);

  const checkEligibility = (cat: CompetitionCategory) => {
    if (profile.cash < cat.entry_fee) {
      return { eligible: false, reason: `Need $${cat.entry_fee.toLocaleString()} entry` };
    }
    if (systemStats.estimatedSPL < cat.min_spl) {
      return {
        eligible: false,
        reason: `Need ${cat.min_spl} dB (You: ${systemStats.estimatedSPL.toFixed(1)} dB)`,
      };
    }
    if (systemStats.totalPowerDraw > cat.max_power_watts) {
      return {
        eligible: false,
        reason: `Over ${cat.max_power_watts.toLocaleString()}W class cap`,
      };
    }
    return { eligible: true, reason: 'Qualified' };
  };

  const handleLaunch = (cat: CompetitionCategory) => {
    spatialAudio.unlock();
    const ok = startCompetition(cat);
    if (ok) {
      spatialAudio.playSfx('beep');
    }
  };

  const potentialFailure = GameEngine.checkForFailure(systemStats, activeUserVehicle);

  // =========================================================================
  // STATE 1: IDLE — Arena Class Selector (Left floating drawer)
  // =========================================================================
  if (competitionStage === 'idle') {
    const selectedCategory =
      competitionCategories.find((c) => c.id === selectedCatId) ?? competitionCategories[0];
    const selectedEligibility = selectedCategory
      ? checkEligibility(selectedCategory)
      : { eligible: false, reason: '' };

    return (
      <div className="fixed left-3 top-[7.1rem] bottom-3 z-20 w-[375px] lg:w-[415px] max-w-[calc(100vw-1.5rem)] flex flex-col rounded-2xl bg-slate-950/80 backdrop-blur-xl border border-white/10 shadow-[0_16px_56px_rgba(0,0,0,0.75)] overflow-hidden pointer-events-auto">
        {/* Header */}
        <div className="px-4 py-3 border-b border-white/10 bg-gradient-to-r from-amber-950/50 via-slate-900/90 to-slate-950 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-400" />
            <div>
              <h2 className="text-xs font-black uppercase tracking-wider text-white">
                SPL Competition Arena
              </h2>
              <p className="text-[10px] text-slate-400">
                Select a metered dB Drag class &amp; roll into the lane
              </p>
            </div>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/40 font-mono text-[11px] font-bold text-amber-300">
            {systemStats.estimatedSPL.toFixed(1)} dB
          </span>
        </div>

        {/* Build Readiness Strip */}
        <div className="px-3.5 py-2.5 border-b border-white/10 bg-slate-900/65 shrink-0 space-y-2">
          <div className="grid grid-cols-3 gap-1.5 text-center">
            <div className="rounded-lg bg-slate-950/75 border border-white/10 py-1.5 px-2">
              <div className="text-[9px] uppercase text-slate-400">Est. SPL</div>
              <div className="font-mono text-xs font-black text-cyan-300">
                {systemStats.estimatedSPL.toFixed(1)} dB
              </div>
            </div>
            <div className="rounded-lg bg-slate-950/75 border border-white/10 py-1.5 px-2">
              <div className="text-[9px] uppercase text-slate-400">Power Draw</div>
              <div className="font-mono text-xs font-black text-white">
                {systemStats.totalPowerDraw}W
              </div>
            </div>
            <div className="rounded-lg bg-slate-950/75 border border-white/10 py-1.5 px-2">
              <div className="text-[9px] uppercase text-slate-400">Voltage</div>
              <div
                className={`font-mono text-xs font-black ${
                  systemStats.simulatedVoltage < 12.0 ? 'text-rose-400' : 'text-emerald-300'
                }`}
              >
                {systemStats.simulatedVoltage.toFixed(1)}V
              </div>
            </div>
          </div>

          {potentialFailure.hasFailed && (
            <div className="rounded-lg bg-rose-500/15 border border-rose-400/40 px-2.5 py-1.5 flex items-center gap-2 text-[11px] text-rose-200">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>
                <strong>Electrical Risk!</strong> Upgrade alternator/batteries in Garage before burping.
              </span>
            </div>
          )}
        </div>

        {/* 5 Competition Tiers */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {competitionCategories.map((cat) => {
            const { eligible, reason } = checkEligibility(cat);
            const selected = selectedCategory?.id === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => setSelectedCatId(cat.id)}
                className={`w-full text-left rounded-xl p-3 border transition space-y-2 ${
                  selected
                    ? 'bg-gradient-to-br from-amber-500/15 via-slate-900/90 to-cyan-500/10 border-amber-400/60 shadow-[0_0_20px_rgba(245,158,11,0.18)]'
                    : 'bg-slate-900/65 border-white/10 hover:border-white/25 hover:bg-slate-900/90'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-black text-white">{cat.name}</div>
                    <div className="flex items-center gap-0.5 mt-0.5">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3 h-3 ${
                            i < cat.difficulty
                              ? 'text-amber-400 fill-amber-400'
                              : 'text-slate-700'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                      eligible
                        ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-300'
                        : 'bg-slate-800 border border-white/10 text-slate-400'
                    }`}
                  >
                    {eligible ? (
                      <CheckCircle2 className="w-3 h-3" />
                    ) : (
                      <Lock className="w-3 h-3" />
                    )}
                    <span>{eligible ? 'Ready' : 'Locked'}</span>
                  </span>
                </div>

                {cat.description && (
                  <p className="text-[11px] text-slate-400 leading-snug">{cat.description}</p>
                )}

                <div className="grid grid-cols-4 gap-1.5 pt-1 border-t border-white/5 text-[10px]">
                  <div>
                    <div className="text-slate-500">Min SPL</div>
                    <div className="font-mono font-bold text-cyan-300">{cat.min_spl} dB</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Max Pwr</div>
                    <div className="font-mono font-bold text-slate-200">
                      {cat.max_power_watts >= 99000
                        ? 'UNLIM'
                        : `${(cat.max_power_watts / 1000).toFixed(1)}kW`}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Entry</div>
                    <div className="font-mono font-bold text-rose-300">
                      ${cat.entry_fee.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">1st Prize</div>
                    <div className="font-mono font-bold text-emerald-300">
                      ${cat.prize_money.toLocaleString()}
                    </div>
                  </div>
                </div>

                {!eligible && (
                  <div className="text-[10px] text-amber-300/90 font-medium">{reason}</div>
                )}
              </button>
            );
          })}
        </div>

        {/* Launch Footer */}
        {selectedCategory && (
          <div className="p-3.5 border-t border-white/10 bg-slate-950/85 shrink-0 space-y-2">
            <button
              onClick={() => handleLaunch(selectedCategory)}
              disabled={!selectedEligibility.eligible}
              className={`w-full py-3 px-4 rounded-xl text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 transition shadow-lg ${
                selectedEligibility.eligible
                  ? 'bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-slate-950 shadow-orange-500/30'
                  : 'bg-slate-800 text-slate-400 border border-white/10 cursor-not-allowed'
              }`}
            >
              <Play className="w-4 h-4 fill-current" />
              <span>
                {selectedEligibility.eligible
                  ? `Roll Into Lane — $${selectedCategory.entry_fee}`
                  : selectedEligibility.reason}
              </span>
            </button>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // STATE 2: STAGING / COUNTDOWN / BURP — Minimal Non-Blocking Broadcast HUD
  // =========================================================================
  if (isLiveRun) {
    return (
      <div className="fixed inset-0 z-20 pointer-events-none">
        {/* Top-Center Broadcast Stage Banner */}
        <div className="fixed top-[5.6rem] left-1/2 -translate-x-1/2 flex flex-col items-center gap-2">
          <div className="px-5 py-2 rounded-2xl bg-slate-950/80 backdrop-blur-xl border border-white/15 shadow-2xl flex items-center gap-3">
            {competitionStage === 'staging' && (
              <>
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping" />
                <span className="text-xs font-black uppercase tracking-widest text-amber-300">
                  Staging Lane — Sealing Cabin for Term-Lab Sensor
                </span>
              </>
            )}

            {competitionStage === 'countdown' && (
              <>
                <Flame className="w-5 h-5 text-amber-400 animate-pulse" />
                <span className="text-xs font-black uppercase tracking-widest text-slate-200">
                  Burp In
                </span>
                <span className="font-mono text-3xl font-black text-amber-300 leading-none px-2">
                  {competitionCountdown}
                </span>
              </>
            )}

            {competitionStage === 'burp' && (
              <div className="flex flex-col items-center gap-1.5 min-w-[260px]">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
                  <span className="text-xs font-black uppercase tracking-widest text-white">
                    LIVE SPL BURP — {activeCompetition?.name}
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-400 via-amber-400 to-rose-500 transition-all duration-100"
                    style={{ width: `${Math.round(competitionProgress * 100)}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Dramatic Event Alert Callouts */}
          {competitionGlassShattered && (
            <div className="px-4 py-1.5 rounded-full bg-gradient-to-r from-amber-500 to-cyan-400 text-slate-950 text-xs font-black uppercase tracking-widest shadow-[0_0_30px_rgba(34,211,238,0.7)] animate-bounce flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" />
              <span>GLASS BREAKER — WINDSHIELD SHATTERED!</span>
            </div>
          )}

          {competitionFailure?.hasFailed && competitionStage === 'burp' && competitionProgress > 0.6 && (
            <div className="px-4 py-1.5 rounded-full bg-rose-600/95 border border-rose-300 text-white text-xs font-black uppercase tracking-widest shadow-[0_0_30px_rgba(244,63,94,0.75)] animate-pulse flex items-center gap-1.5">
              <Zap className="w-4 h-4" />
              <span>ELECTRICAL OVERLOAD DETECTED!</span>
            </div>
          )}
        </div>

        {/* Bottom-Right Compact Term-Lab Live Digital Readout */}
        <div className="fixed bottom-4 right-4 w-[270px] rounded-2xl bg-slate-950/85 backdrop-blur-xl border border-cyan-400/35 shadow-[0_12px_40px_rgba(0,0,0,0.8)] p-3.5">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-cyan-300 mb-1">
            <span className="flex items-center gap-1">
              <Volume2 className="w-3.5 h-3.5" />
              Term-Lab Live Meter
            </span>
            <span className="text-rose-400 animate-pulse">● REC</span>
          </div>

          <div className="flex items-baseline justify-between bg-black/70 rounded-xl border border-white/10 px-3 py-2">
            <div
              ref={termLabSplRef}
              className="font-mono tabular-nums text-4xl font-black tracking-tight text-cyan-300 drop-shadow-[0_0_12px_rgba(34,211,238,0.5)]"
            >
              00.0
            </div>
            <span className="font-mono text-sm font-bold text-slate-400">dB SPL</span>
          </div>

          {/* Live Pressure Bar */}
          <div className="w-full h-2 rounded-full bg-slate-900 border border-white/10 overflow-hidden mt-2">
            <div
              ref={termLabBarRef}
              className="h-full bg-gradient-to-r from-cyan-400 via-amber-400 to-rose-500"
              style={{ width: '0%' }}
            />
          </div>

          <div className="mt-2 grid grid-cols-3 gap-1.5 text-center font-mono text-[11px]">
            <div className="rounded-lg bg-slate-900/80 py-1 px-1.5">
              <div className="text-[9px] font-sans text-slate-400">PEAK</div>
              <span ref={termLabPeakRef} className="font-bold text-amber-300">
                --.- dB
              </span>
            </div>
            <div className="rounded-lg bg-slate-900/80 py-1 px-1.5">
              <div className="text-[9px] font-sans text-slate-400">FREQ</div>
              <span ref={termLabFreqRef} className="font-bold text-cyan-200">
                {systemStats.resonantPeakHz} Hz
              </span>
            </div>
            <div className="rounded-lg bg-slate-900/80 py-1 px-1.5">
              <div className="text-[9px] font-sans text-slate-400">VOLTS</div>
              <span ref={termLabVoltRef} className="font-bold text-emerald-300">
                {systemStats.simulatedVoltage.toFixed(1)}V
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // STATE 3: RESULTS — Dramatic Championship Podium & Leaderboard Modal
  // =========================================================================
  if (competitionStage === 'results' && lastCompetitionResult) {
    const res = lastCompetitionResult;
    const isChampion = res.rank === 1;
    const isPodium = res.rank <= 3;

    const leaderboard = [
      ...res.aiScores.map((ai) => ({ name: ai.name, spl: ai.spl, isPlayer: false })),
      { name: profile.username, spl: res.userSPL, isPlayer: true },
    ].sort((a, b) => b.spl - a.spl);

    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md pointer-events-auto">
        <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-slate-900/95 border border-white/15 shadow-[0_24px_80px_rgba(0,0,0,0.9)] overflow-hidden">
          {/* Podium Banner */}
          <div
            className={`px-6 py-5 text-center border-b border-white/10 ${
              isChampion
                ? 'bg-gradient-to-b from-amber-500/30 via-orange-600/15 to-slate-900'
                : isPodium
                ? 'bg-gradient-to-b from-cyan-500/25 via-blue-600/10 to-slate-900'
                : 'bg-gradient-to-b from-slate-800/80 to-slate-900'
            }`}
          >
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-slate-950/80 border border-white/15 mb-2.5 shadow-xl">
              {isChampion ? (
                <Crown className="w-8 h-8 text-amber-400" />
              ) : isPodium ? (
                <Trophy className="w-8 h-8 text-cyan-300" />
              ) : (
                <Gauge className="w-8 h-8 text-slate-400" />
              )}
            </div>

            <div className="text-[11px] font-bold uppercase tracking-widest text-slate-300">
              {res.categoryName}
            </div>
            <h2 className="text-2xl font-black tracking-wide text-white mt-0.5">
              {isChampion
                ? '1ST PLACE CHAMPION!'
                : res.rank === 2
                ? '2ND PLACE PODIUM!'
                : res.rank === 3
                ? '3RD PLACE PODIUM!'
                : `FINISHED #${res.rank}`}
            </h2>

            {/* Hero Final SPL + Prize */}
            <div className="mt-4 grid grid-cols-3 gap-2.5">
              <div className="rounded-xl bg-slate-950/80 border border-cyan-400/30 p-2.5">
                <div className="text-[10px] uppercase text-slate-400">Official SPL</div>
                <div className="font-mono text-2xl font-black text-cyan-300">
                  {res.userSPL.toFixed(1)}
                  <span className="text-xs font-normal text-slate-400 ml-1">dB</span>
                </div>
              </div>

              <div className="rounded-xl bg-slate-950/80 border border-emerald-400/30 p-2.5">
                <div className="text-[10px] uppercase text-slate-400">Prize Won</div>
                <div className="font-mono text-2xl font-black text-emerald-300 flex items-center justify-center">
                  <DollarSign className="w-4 h-4 -mr-0.5" />
                  {res.prizeWon.toLocaleString()}
                </div>
              </div>

              <div className="rounded-xl bg-slate-950/80 border border-white/10 p-2.5">
                <div className="text-[10px] uppercase text-slate-400">Net Profit</div>
                <div
                  className={`font-mono text-2xl font-black ${
                    res.netEarnings >= 0 ? 'text-emerald-300' : 'text-rose-400'
                  }`}
                >
                  {res.netEarnings >= 0 ? '+' : '-'}$
                  {Math.abs(res.netEarnings).toLocaleString()}
                </div>
              </div>
            </div>
          </div>

          {/* Special Event Callouts + Leaderboard */}
          <div className="p-5 space-y-4">
            {res.glassShattered && (
              <div className="rounded-xl bg-gradient-to-r from-amber-500/20 via-cyan-500/20 to-amber-500/20 border border-amber-400/50 p-3.5 flex items-center gap-3">
                <Sparkles className="w-6 h-6 text-amber-300 shrink-0" />
                <div>
                  <div className="text-xs font-black uppercase tracking-wider text-amber-200">
                    Glass Breaker Achievement Triggered!
                  </div>
                  <p className="text-xs text-slate-200 mt-0.5">
                    Raw acoustic pressure shattered your front windshield right in front of the judges!
                  </p>
                </div>
              </div>
            )}

            {res.failure?.hasFailed && (
              <div className="rounded-xl bg-rose-500/15 border border-rose-400/45 p-3.5 flex items-start gap-3">
                <Zap className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-black uppercase tracking-wider text-rose-300">
                    Electrical Failure Mid-Burp!
                  </div>
                  <p className="text-xs text-rose-100/90 mt-0.5">
                    {res.failure.description}
                  </p>
                </div>
              </div>
            )}

            {/* Leaderboard */}
            <div>
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-2">
                Official Lane Leaderboard
              </h3>
              <div className="space-y-1.5">
                {leaderboard.map((entry, idx) => {
                  const pos = idx + 1;
                  return (
                    <div
                      key={`${entry.name}-${idx}`}
                      className={`px-3 py-2 rounded-xl border flex items-center justify-between text-xs ${
                        entry.isPlayer
                          ? 'bg-cyan-500/20 border-cyan-400/60 text-white shadow-[0_0_16px_rgba(34,211,238,0.2)]'
                          : 'bg-slate-950/65 border-white/10 text-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`w-6 h-6 rounded-md font-mono text-[11px] font-black flex items-center justify-center ${
                            pos === 1
                              ? 'bg-amber-400 text-slate-950'
                              : pos === 2
                              ? 'bg-slate-300 text-slate-950'
                              : pos === 3
                              ? 'bg-orange-400 text-slate-950'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {pos}
                        </span>
                        <span className={entry.isPlayer ? 'font-black text-cyan-200' : 'font-semibold'}>
                          {entry.name} {entry.isPlayer ? '(YOU)' : ''}
                        </span>
                      </div>
                      <span className="font-mono tabular-nums font-black text-sm">
                        {entry.spl.toFixed(1)} dB
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="px-5 py-4 border-t border-white/10 bg-slate-950/70 flex items-center gap-2.5">
            <button
              onClick={dismissCompetitionResults}
              className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition"
            >
              <Trophy className="w-4 h-4" />
              <span>Back to Arena</span>
            </button>
            <button
              onClick={() => {
                dismissCompetitionResults();
                setView('garage');
              }}
              className="flex-1 py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition"
            >
              <Wrench className="w-4 h-4 text-cyan-300" />
              <span>Return to Garage</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
