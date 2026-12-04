import { useState } from 'react';
import {
  Award,
  Crown,
  DollarSign,
  Lock,
  Medal,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  Zap,
} from 'lucide-react';
import { useSimStore } from '../store/useSimStore';

function getAchievementIcon(icon: string, unlocked: boolean) {
  const cls = `w-5 h-5 ${unlocked ? 'text-white' : 'text-slate-500'}`;
  switch (icon) {
    case 'trophy':
      return <Trophy className={cls} />;
    case 'medal':
      return <Medal className={cls} />;
    case 'volume':
      return <Volume2 className={cls} />;
    case 'sparkles':
      return <Sparkles className={cls} />;
    case 'zap':
      return <Zap className={cls} />;
    case 'dollar':
      return <DollarSign className={cls} />;
    case 'crown':
      return <Crown className={cls} />;
    default:
      return <Award className={cls} />;
  }
}

function getRarityStyles(rarity: string, unlocked: boolean) {
  if (!unlocked) {
    return {
      card: 'bg-slate-950/60 border-white/5 opacity-60',
      badge: 'bg-slate-800 text-slate-400',
      iconBg: 'bg-slate-800/90 border-white/5',
    };
  }
  switch (rarity) {
    case 'legendary':
      return {
        card: 'bg-gradient-to-br from-amber-500/20 via-orange-600/15 to-slate-950/80 border-amber-400/50 shadow-[0_0_24px_rgba(245,158,11,0.22)]',
        badge: 'bg-amber-400/20 text-amber-300 border border-amber-400/40',
        iconBg: 'bg-gradient-to-br from-amber-400 to-orange-500 border-amber-300/60',
      };
    case 'epic':
      return {
        card: 'bg-gradient-to-br from-purple-500/20 via-fuchsia-600/10 to-slate-950/80 border-purple-400/45 shadow-[0_0_20px_rgba(168,85,247,0.18)]',
        badge: 'bg-purple-400/20 text-purple-300 border border-purple-400/40',
        iconBg: 'bg-gradient-to-br from-purple-500 to-pink-500 border-purple-300/60',
      };
    case 'rare':
      return {
        card: 'bg-gradient-to-br from-cyan-500/20 via-blue-600/10 to-slate-950/80 border-cyan-400/45 shadow-[0_0_18px_rgba(34,211,238,0.16)]',
        badge: 'bg-cyan-400/20 text-cyan-300 border border-cyan-400/40',
        iconBg: 'bg-gradient-to-br from-cyan-400 to-blue-500 border-cyan-300/60',
      };
    default:
      return {
        card: 'bg-slate-900/80 border-emerald-400/35',
        badge: 'bg-emerald-400/15 text-emerald-300 border border-emerald-400/30',
        iconBg: 'bg-gradient-to-br from-emerald-500 to-teal-600 border-emerald-300/50',
      };
  }
}

export default function CareerStatsPanel() {
  const profile = useSimStore((s) => s.profile);
  const activeVehicle = useSimStore((s) => s.activeVehicle);
  const competitionResults = useSimStore((s) => s.competitionResults);
  const achievements = useSimStore((s) => s.achievements);
  const unlockedAchievementKeys = useSimStore((s) => s.unlockedAchievementKeys);
  const resetCareer = useSimStore((s) => s.resetCareer);
  const setView = useSimStore((s) => s.setView);
  const showToast = useSimStore((s) => s.showToast);

  const [confirmReset, setConfirmReset] = useState(false);

  const totalCompetitions = competitionResults.length;
  const highestSPL =
    totalCompetitions > 0
      ? Math.max(...competitionResults.map((r) => r.user_spl))
      : 0;
  const bestRank =
    totalCompetitions > 0
      ? Math.min(...competitionResults.map((r) => r.user_rank))
      : null;

  const unlockedSet = new Set(unlockedAchievementKeys);
  const unlockedCount = achievements.filter((a) => unlockedSet.has(a.key)).length;
  const achievementPct =
    achievements.length > 0 ? Math.round((unlockedCount / achievements.length) * 100) : 0;

  const handleReset = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      setTimeout(() => setConfirmReset(false), 4500);
      return;
    }
    resetCareer();
    setConfirmReset(false);
    showToast('Career progress reset to starter build.');
  };

  return (
    <div className="fixed inset-x-3 top-[5.4rem] bottom-3 z-20 flex items-start justify-center pointer-events-none">
      <div className="w-full max-w-5xl max-h-full flex flex-col rounded-2xl bg-slate-950/80 backdrop-blur-xl border border-white/10 shadow-[0_16px_64px_rgba(0,0,0,0.75)] overflow-hidden pointer-events-auto">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 bg-gradient-to-r from-slate-900/90 via-slate-950/80 to-indigo-950/60 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow-lg shadow-amber-500/20">
              <Trophy className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <h2 className="text-base font-black tracking-wide text-white flex items-center gap-2">
                <span>CAREER &amp; ACHIEVEMENTS</span>
                <span className="px-2 py-0.5 rounded-full bg-white/10 text-[11px] font-semibold text-cyan-300">
                  {profile.username}
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Active Rig: <span className="text-slate-200 font-medium">{activeVehicle.name}</span> • Balance:{' '}
                <span className="text-emerald-300 font-mono font-bold">${profile.cash.toLocaleString()}</span>
              </p>
            </div>
          </div>

          <button
            onClick={handleReset}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
              confirmReset
                ? 'bg-rose-600 hover:bg-rose-500 border-rose-400 text-white animate-pulse'
                : 'bg-white/5 hover:bg-rose-500/20 border-white/10 hover:border-rose-400/40 text-slate-300 hover:text-rose-200'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{confirmReset ? 'Click Again to Confirm Reset' : 'Reset Career'}</span>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 overflow-y-auto space-y-5">
          {/* Career Totals KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div className="rounded-xl bg-slate-900/80 border border-white/10 p-3">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                Competitions
              </div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-black text-white">
                {totalCompetitions}
              </div>
            </div>

            <div className="rounded-xl bg-slate-900/80 border border-amber-400/20 p-3">
              <div className="text-[10px] uppercase tracking-wider text-amber-300/80 font-semibold">
                1st Place Wins
              </div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-black text-amber-300">
                {profile.competition_wins}
              </div>
            </div>

            <div className="rounded-xl bg-slate-900/80 border border-cyan-400/20 p-3">
              <div className="text-[10px] uppercase tracking-wider text-cyan-300/80 font-semibold">
                Highest SPL
              </div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-black text-cyan-300">
                {highestSPL > 0 ? `${highestSPL.toFixed(1)}` : '--'}
                <span className="text-xs font-normal text-slate-400 ml-1">dB</span>
              </div>
            </div>

            <div className="rounded-xl bg-slate-900/80 border border-purple-400/20 p-3">
              <div className="text-[10px] uppercase tracking-wider text-purple-300/80 font-semibold">
                Best Rank
              </div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-black text-purple-300">
                {bestRank !== null ? `#${bestRank}` : '--'}
              </div>
            </div>

            <div className="col-span-2 sm:col-span-1 rounded-xl bg-slate-900/80 border border-emerald-400/20 p-3">
              <div className="text-[10px] uppercase tracking-wider text-emerald-300/80 font-semibold">
                Total Earnings
              </div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-black text-emerald-300">
                ${profile.total_earnings.toLocaleString()}
              </div>
            </div>
          </div>

          {/* 2-Column Section: Recent Runs + Achievements Gallery */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Recent Run History */}
            <div className="lg:col-span-5 flex flex-col rounded-xl bg-slate-900/65 border border-white/10 p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-bold uppercase tracking-widest text-slate-300">
                  Recent Lane Runs
                </h3>
                <span className="text-[11px] font-mono text-slate-400">
                  {totalCompetitions} logged
                </span>
              </div>

              {competitionResults.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center py-10 px-4">
                  <Trophy className="w-9 h-9 text-slate-600 mb-2.5" />
                  <p className="text-sm font-semibold text-slate-300">No SPL Runs Yet</p>
                  <p className="text-xs text-slate-400 mt-1 mb-4">
                    Roll your build into the SPL Competition Arena to post your first metered Term-Lab score.
                  </p>
                  <button
                    onClick={() => setView('competition')}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-xs font-bold transition"
                  >
                    Go to SPL Arena
                  </button>
                </div>
              ) : (
                <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                  {competitionResults.slice(0, 20).map((run) => {
                    const rankBadge =
                      run.user_rank === 1
                        ? 'bg-amber-400/20 text-amber-300 border-amber-400/50'
                        : run.user_rank === 2
                        ? 'bg-slate-300/20 text-slate-200 border-slate-300/40'
                        : run.user_rank === 3
                        ? 'bg-orange-500/20 text-orange-300 border-orange-400/40'
                        : 'bg-slate-800 text-slate-400 border-white/10';
                    return (
                      <div
                        key={run.id}
                        className="rounded-xl bg-slate-950/75 border border-white/10 px-3 py-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-8 h-8 rounded-lg border font-mono text-xs font-black flex items-center justify-center shrink-0 ${rankBadge}`}
                          >
                            #{run.user_rank}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">
                              {run.category_name ?? run.category_id}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {new Date(run.competed_at).toLocaleDateString()} •{' '}
                              {new Date(run.competed_at).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="font-mono tabular-nums text-sm font-black text-cyan-300">
                            {run.user_spl.toFixed(1)} dB
                          </div>
                          <div
                            className={`font-mono tabular-nums text-[11px] font-semibold ${
                              run.prize_won > 0 ? 'text-emerald-400' : 'text-slate-500'
                            }`}
                          >
                            {run.prize_won > 0 ? `+$${run.prize_won.toLocaleString()}` : '$0'}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Achievements Gallery */}
            <div className="lg:col-span-7 flex flex-col rounded-xl bg-slate-900/65 border border-white/10 p-4">
              <div className="flex items-center justify-between gap-3 mb-3">
                <h3 className="text-xs font-bold uppercase tracking-widest text-slate-300">
                  Achievements Gallery
                </h3>
                <div className="flex items-center gap-2">
                  <div className="w-24 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-400 to-amber-400 transition-all duration-500"
                      style={{ width: `${achievementPct}%` }}
                    />
                  </div>
                  <span className="font-mono text-xs font-bold text-cyan-300">
                    {unlockedCount}/{achievements.length}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
                {achievements.map((ach) => {
                  const unlocked = unlockedSet.has(ach.key);
                  const style = getRarityStyles(ach.rarity, unlocked);
                  return (
                    <div
                      key={ach.id}
                      className={`rounded-xl border p-3 flex items-start gap-3 transition ${style.card}`}
                    >
                      <div
                        className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${style.iconBg}`}
                      >
                        {unlocked ? (
                          getAchievementIcon(ach.icon, true)
                        ) : (
                          <Lock className="w-4 h-4 text-slate-500" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-bold text-white truncate">{ach.name}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider shrink-0 ${style.badge}`}
                          >
                            {ach.rarity}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300/85 mt-0.5 leading-snug">
                          {ach.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
