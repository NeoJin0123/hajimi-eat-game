import { useEffect, useRef, useState } from 'react';
import { CreditsModal } from './components/CreditsModal';
import { GameHud } from './components/GameHud';
import { GameOverModal, PauseModal, TitleOverlay } from './components/Modals';
import { GameEngine, HudSnapshot } from './game/engine';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  score: 0,
  sceneId: 'aquarium',
  characterId: 'dafeiyu',
  empRemaining: 0,
  trophyStacks: 0,
  bannerText: null,
  muted: false,
  stats: {
    finalScore: 0,
    foodsEaten: 0,
    bestSingleBite: 0,
    trophyCount: 0,
    doubleCount: 0,
  },
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [creditsOpen, setCreditsOpen] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new GameEngine(canvas, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    engine.startLoop();

    // 支持 ?autostart=1 参数直接进入游玩状态，方便快速体验或自动化验收
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startNewGame(undefined, false);
    }

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setExternalOverlayOpen(creditsOpen);
  }, [creditsOpen]);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#072438]">
      <canvas
        ref={canvasRef}
        data-testid="game-canvas"
        className="block w-full h-full cursor-crosshair"
      />

      {hud.phase === 'title' && (
        <TitleOverlay
          selectedCharacter={hud.characterId}
          onSelectCharacter={(id) => engineRef.current?.selectCharacterOnTitle(id)}
          onStart={() => engineRef.current?.startNewGame()}
          onOpenCredits={() => setCreditsOpen(true)}
        />
      )}

      <GameHud
        hud={hud}
        onToggleMute={() => engineRef.current?.toggleMute()}
        onPause={() => engineRef.current?.pauseGame()}
      />

      {hud.phase === 'paused' && (
        <PauseModal
          onResume={() => engineRef.current?.resumeGame()}
          onRestart={() => engineRef.current?.startNewGame()}
          onReturnTitle={() => engineRef.current?.returnToTitle()}
          onOpenCredits={() => setCreditsOpen(true)}
        />
      )}

      {hud.phase === 'gameover' && (
        <GameOverModal
          stats={hud.stats}
          characterId={hud.characterId}
          onRestart={() => engineRef.current?.startNewGame()}
          onReturnTitle={() => engineRef.current?.returnToTitle()}
        />
      )}

      <CreditsModal open={creditsOpen} onClose={() => setCreditsOpen(false)} />
    </main>
  );
}
