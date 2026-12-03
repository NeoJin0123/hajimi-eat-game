import { useEffect, useRef, useState } from 'react';
import { Pause, Volume2, VolumeX, Zap, Trophy } from 'lucide-react';
import { CHARACTERS, SCENES } from '../game/constants';
import { HudSnapshot } from '../game/engine';
import { CharacterAvatar } from './CharacterAvatar';
import { FoodSvgIcon, SceneSvgIcon } from './FoodIcon';

interface GameHudProps {
  hud: HudSnapshot;
  onToggleMute: () => void;
  onPause: () => void;
}

export function GameHud({ hud, onToggleMute, onPause }: GameHudProps) {
  const [displayScore, setDisplayScore] = useState(hud.score);
  const [bumpKey, setBumpKey] = useState(0);
  const prevScoreRef = useRef(hud.score);

  useEffect(() => {
    if (hud.score > prevScoreRef.current) {
      setBumpKey((k) => k + 1);
    }
    prevScoreRef.current = hud.score;

    if (displayScore === hud.score) return;
    let frame = 0;
    const startVal = displayScore;
    const targetVal = hud.score;
    const startTime = performance.now();
    const duration = 220;

    const step = (now: number) => {
      const p = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplayScore(Math.round(startVal + (targetVal - startVal) * eased));
      if (p < 1) {
        frame = requestAnimationFrame(step);
      }
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [hud.score]);

  if (hud.phase === 'title') return null;

  const sceneCfg = SCENES[hud.sceneId];
  const activeChar = CHARACTERS[hud.characterId];
  const isStunned = hud.empRemaining > 0;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3 sm:p-5">
      {/* 顶部 HUD 栏：左分数与出战萌宠 / 中提示 / 右场景与按钮 */}
      <div className="flex items-start justify-between gap-3">
        {/* 左上角：分数 + 奖杯加成 + 锁定出战萌宠 + EMP 麻痹状态 */}
        <div className="flex flex-col gap-2 pointer-events-auto">
          <div className="flex items-center gap-2">
            <div
              className="flex items-center gap-3 px-4 py-2 rounded-2xl border-2 shadow-[0_4px_16px_rgba(0,0,0,0.3)]"
              style={{
                backgroundColor: sceneCfg.hudTint,
                borderColor: isStunned ? '#38BDF8' : sceneCfg.hudBorder,
              }}
            >
              <div>
                <div className="text-[11px] font-bold text-slate-200/75 leading-none mb-0.5">
                  当前得分
                </div>
                <div
                  key={bumpKey}
                  data-testid="hud-score"
                  className="font-score text-2xl sm:text-3xl font-bold text-white leading-none animate-score-bump"
                >
                  {displayScore}
                </div>
              </div>

              {hud.trophyStacks > 0 && (
                <div
                  className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-400/20 border border-amber-300/40 text-amber-200 text-xs font-bold"
                  title="已触发闪耀奖杯加成"
                >
                  <Trophy className="w-3.5 h-3.5 text-amber-300" />
                  <span className="font-score">×{hud.trophyStacks}</span>
                </div>
              )}
            </div>

            {/* 本局出战萌宠（不可切换） */}
            <div
              className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-2xl border-2 shadow-[0_4px_16px_rgba(0,0,0,0.28)]"
              style={{
                backgroundColor: sceneCfg.hudTint,
                borderColor: sceneCfg.hudBorder,
              }}
              aria-label={`本局萌宠 ${activeChar.name}`}
            >
              <CharacterAvatar id={hud.characterId} size={32} />
              <div className="leading-tight">
                <div className="font-display text-xs text-white whitespace-nowrap">
                  {activeChar.name}
                </div>
                <div className="flex items-center gap-1 text-[10px] text-amber-200/90 whitespace-nowrap">
                  <FoodSvgIcon food={activeChar.favoriteFood} size={11} />
                  <span>×2</span>
                </div>
              </div>
            </div>
          </div>

          {isStunned && (
            <div className="animate-emp-jitter flex items-center gap-2 px-3 py-1.5 rounded-xl bg-sky-950/90 border-2 border-cyan-300 text-cyan-200 text-xs font-bold shadow-lg">
              <Zap className="w-4 h-4 text-cyan-300 fill-cyan-300" />
              <span>电磁麻痹中 · {hud.empRemaining.toFixed(1)}s</span>
            </div>
          )}
        </div>

        {/* 顶部居中：场景切换轻提示 / 恢复提示 */}
        {hud.bannerText && (
          <div
            className="hidden sm:flex items-center px-5 py-2 rounded-2xl border-2 text-sm font-display tracking-wide text-amber-100 shadow-lg animate-modal-pop"
            style={{
              backgroundColor: sceneCfg.hudTint,
              borderColor: sceneCfg.accentColor,
            }}
          >
            {hud.bannerText}
          </div>
        )}

        {/* 右上角：当前场景名称 + 图标 + 静音 / 暂停按钮 */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <div
            className="flex items-center gap-2 px-3.5 py-2 rounded-2xl border-2 shadow-[0_4px_16px_rgba(0,0,0,0.3)]"
            style={{
              backgroundColor: sceneCfg.hudTint,
              borderColor: sceneCfg.hudBorder,
            }}
          >
            <SceneSvgIcon scene={hud.sceneId} size={20} />
            <div className="leading-tight">
              <div className="font-display text-sm sm:text-base text-white whitespace-nowrap">
                {sceneCfg.name}
              </div>
              <div className="text-[11px] text-slate-200/75 whitespace-nowrap flex items-center gap-1">
                <span>盛产</span>
                <FoodSvgIcon food={sceneCfg.boostedFood} size={13} />
                <span>{sceneCfg.boostedFoodName}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={hud.muted ? '开启声音' : '静音'}
            className="w-11 h-11 flex items-center justify-center rounded-2xl border-2 text-white hover:scale-105 active:scale-95 transition-transform cursor-pointer shadow-md"
            style={{
              backgroundColor: sceneCfg.hudTint,
              borderColor: sceneCfg.hudBorder,
            }}
          >
            {hud.muted ? <VolumeX className="w-5 h-5 text-rose-300" /> : <Volume2 className="w-5 h-5" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="暂停游戏"
            className="w-11 h-11 flex items-center justify-center rounded-2xl border-2 text-white hover:scale-105 active:scale-95 transition-transform cursor-pointer shadow-md"
            style={{
              backgroundColor: sceneCfg.hudTint,
              borderColor: sceneCfg.hudBorder,
            }}
          >
            <Pause className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* 移动端横幅提示 */}
      {hud.bannerText && (
        <div className="sm:hidden self-center px-4 py-1.5 rounded-2xl border-2 text-xs font-display text-amber-100 shadow-lg"
          style={{
            backgroundColor: sceneCfg.hudTint,
            borderColor: sceneCfg.accentColor,
          }}
        >
          {hud.bannerText}
        </div>
      )}
    </div>
  );
}
