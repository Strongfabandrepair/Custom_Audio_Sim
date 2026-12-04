import { useEffect } from 'react';
import { Sparkles } from 'lucide-react';
import { SceneCanvas } from './scene/SceneCanvas';
import TopBar from './components/TopBar';
import GaragePanel from './components/GaragePanel';
import ShopPanel from './components/ShopPanel';
import CompetitionPanel from './components/CompetitionPanel';
import CareerStatsPanel from './components/CareerStatsPanel';
import QuestGuideModal from './components/QuestGuideModal';
import AchievementNotification from './components/AchievementNotification';
import { AppView, useSimStore } from './store/useSimStore';

export function App() {
  const currentView = useSimStore((s) => s.currentView);
  const hudCollapsed = useSimStore((s) => s.hudCollapsed);
  const competitionStage = useSimStore((s) => s.competitionStage);
  const toastAchievement = useSimStore((s) => s.toastAchievement);
  const clearToastAchievement = useSimStore((s) => s.clearToastAchievement);
  const toastMessage = useSimStore((s) => s.toastMessage);
  const setView = useSimStore((s) => s.setView);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const v = params.get('view') as AppView | null;
    if (v === 'garage' || v === 'shop' || v === 'competition' || v === 'stats') {
      setView(v);
    }
  }, [setView]);

  const isCompetitionActive = competitionStage !== 'idle';

  return (
    <div className="fixed inset-0 w-screen h-screen overflow-hidden bg-slate-950 text-slate-100 select-none">
      {/* Full-Viewport Interactive 3D / WebXR Scene */}
      <div className="fixed inset-0 z-0">
        <SceneCanvas />
      </div>

      {/* Translucent Floating Desktop HUD Layer (pointer-events-none so 3D orbit/clicks pass through freely) */}
      <div className="fixed inset-0 z-20 pointer-events-none">
        <TopBar />

        {!hudCollapsed && !isCompetitionActive && (
          <>
            {currentView === 'garage' && <GaragePanel />}
            {currentView === 'shop' && <ShopPanel />}
            {currentView === 'competition' && <CompetitionPanel />}
            {currentView === 'stats' && <CareerStatsPanel />}
          </>
        )}

        {/* Always display minimal broadcast meter & podium results during an active competition run */}
        {isCompetitionActive && <CompetitionPanel />}
      </div>

      {/* Meta Quest 3 VR & Mixed Reality Connection Guide Modal */}
      <QuestGuideModal />

      {/* Achievement Unlock Toast */}
      <AchievementNotification
        achievement={toastAchievement}
        onClose={clearToastAchievement}
      />

      {/* Subtle Bottom Notification Toast */}
      {toastMessage && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 pointer-events-none animate-fade-in">
          <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-slate-950/85 backdrop-blur-xl border border-cyan-400/40 shadow-[0_8px_30px_rgba(0,0,0,0.75)] text-xs font-semibold text-cyan-100">
            <Sparkles className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
