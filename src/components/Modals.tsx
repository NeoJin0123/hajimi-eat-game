import { RotateCcw, Play, Home, Trophy, Utensils, Sparkles } from 'lucide-react';
import { CHARACTER_ORDER, CHARACTERS, CharacterId } from '../game/constants';
import { RunStats } from '../game/engine';
import { CharacterAvatar } from './CharacterAvatar';
import { FoodSvgIcon } from './FoodIcon';

interface TitleOverlayProps {
  selectedCharacter: CharacterId;
  onSelectCharacter: (id: CharacterId) => void;
  onStart: () => void;
  onOpenCredits: () => void;
}

export function TitleOverlay({
  selectedCharacter,
  onSelectCharacter,
  onStart,
  onOpenCredits,
}: TitleOverlayProps) {
  return (
    <div className="fixed inset-0 z-30 flex flex-col items-center justify-between px-4 py-3 sm:py-5 pointer-events-none">
      {/* 顶部标题锁up：留出中央舞台让萌宠清晰呼吸待机 */}
      <div className="flex flex-col items-center text-center mt-1 sm:mt-2 pointer-events-auto">
        <svg
          viewBox="0 0 520 92"
          className="block h-auto w-[94vw] max-w-[520px] drop-shadow-[0_6px_18px_rgba(0,0,0,0.45)]"
          aria-label="！？极其AI吃？！"
        >
          <defs>
            <linearGradient id="titleWarm" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FFFBEB" />
              <stop offset="55%" stopColor="#FDE68A" />
              <stop offset="100%" stopColor="#FBBF24" />
            </linearGradient>
          </defs>
          <text
            x="260"
            y="50"
            textAnchor="middle"
            className="font-display"
            fontSize="46"
            fontWeight="700"
            fill="url(#titleWarm)"
            stroke="#1E293B"
            strokeWidth="8"
            paintOrder="stroke fill"
          >
            ！？极其AI吃？！
          </text>
          <text
            x="260"
            y="80"
            textAnchor="middle"
            className="font-display"
            fontSize="14.5"
            fill="#BAE6FD"
            stroke="#0F172A"
            strokeWidth="4"
            paintOrder="stroke fill"
            letterSpacing="1"
          >
            这并不能说明你在中国玩这个游戏就会被封号
          </text>
        </svg>
      </div>

      {/* 底部交互控制区：选角 + 开始游戏 + 极简玩法提示 + 低调致谢链接 */}
      <div className="w-full max-w-xl flex flex-col items-center gap-2.5 sm:gap-3 pointer-events-auto">
        {/* 四位原创萌宠选择条 */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full">
          {CHARACTER_ORDER.map((id) => {
            const ch = CHARACTERS[id];
            const isSelected = selectedCharacter === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectCharacter(id)}
                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-2xl border-2 transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-slate-900/85 border-amber-300 shadow-[0_5px_0_#D97706] -translate-y-0.5'
                    : 'bg-slate-900/60 border-white/20 hover:bg-slate-900/80 hover:border-white/40'
                }`}
              >
                <CharacterAvatar id={id} size={36} />
                <div className="text-left leading-tight">
                  <div className="font-display text-sm text-white">{ch.name}</div>
                  <div className="flex items-center gap-1 text-[11px] text-amber-200/90 mt-0.5">
                    <FoodSvgIcon food={ch.favoriteFood} size={13} />
                    <span>{ch.favoriteFoodName} ×2</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* 主行动按钮：开始游戏 */}
        <button
          type="button"
          data-start="true"
          onClick={onStart}
          className="px-9 py-2.5 sm:py-3 rounded-3xl font-display text-lg sm:text-xl text-slate-950 bg-amber-300 hover:bg-amber-200 border-2 border-amber-900/40 shadow-[0_5px_0_#D97706,0_12px_28px_rgba(0,0,0,0.4)] active:translate-y-1 active:shadow-[0_2px_0_#D97706] transition-all cursor-pointer flex items-center gap-2.5"
        >
          <Play className="w-5 h-5 fill-slate-950" />
          <span>开始游戏</span>
        </button>

        {/* 简洁玩法说明（无复杂数据结构与数值术语） */}
        <p className="text-[11px] sm:text-xs text-sky-100/85 text-center leading-snug">
          WASD / 方向键 / 触屏拖动移动 · 躲避炸弹与电磁脉冲
        </p>

        {/* 低调合规致谢入口：字号 <=12px，透明度 0.4，无描边背景 */}
        <button
          type="button"
          onClick={onOpenCredits}
          className="text-[12px] text-slate-100 opacity-40 hover:opacity-80 hover:underline bg-transparent border-0 p-0.5 cursor-pointer"
        >
          ⓘ 素材致谢
        </button>
      </div>
    </div>
  );
}

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
  onOpenCredits: () => void;
}

export function PauseModal({
  onResume,
  onRestart,
  onReturnTitle,
  onOpenCredits,
}: PauseModalProps) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/60"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div className="animate-modal-pop w-full max-w-sm rounded-3xl border-2 border-sky-200/35 bg-[#122038]/95 p-6 text-center shadow-[0_20px_50px_rgba(0,0,0,0.55)] space-y-5">
        <h2 id="pause-title" className="font-display text-2xl text-amber-200">
          休息一下
        </h2>

        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 rounded-2xl font-display text-base bg-amber-300 hover:bg-amber-200 text-slate-950 font-bold shadow-[0_4px_0_#D97706] active:translate-y-0.5 transition-all cursor-pointer flex items-center justify-center gap-2"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            <span>继续游戏</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 rounded-2xl font-display text-base bg-white/12 hover:bg-white/20 text-white border border-white/15 transition-colors cursor-pointer flex items-center justify-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            <span>重新开始</span>
          </button>

          <button
            type="button"
            onClick={onReturnTitle}
            className="w-full py-2.5 rounded-2xl font-display text-base bg-white/8 hover:bg-white/16 text-slate-200 border border-white/10 transition-colors cursor-pointer flex items-center justify-center gap-2"
          >
            <Home className="w-4 h-4" />
            <span>返回主界面</span>
          </button>
        </div>

        <div className="pt-1">
          <button
            type="button"
            onClick={onOpenCredits}
            className="text-xs text-slate-300/60 hover:text-slate-200 hover:underline cursor-pointer"
          >
            关于 / 致谢
          </button>
        </div>
      </div>
    </div>
  );
}

interface GameOverModalProps {
  stats: RunStats;
  characterId: CharacterId;
  onRestart: () => void;
  onReturnTitle: () => void;
}

export function GameOverModal({
  stats,
  characterId,
  onRestart,
  onReturnTitle,
}: GameOverModalProps) {
  const ch = CHARACTERS[characterId];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/65"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-title"
    >
      <div className="animate-modal-pop w-full max-w-md rounded-3xl border-2 border-amber-200/40 bg-[#151F35]/95 p-6 text-center shadow-[0_24px_64px_rgba(0,0,0,0.6)] space-y-5">
        <div className="flex flex-col items-center gap-2">
          <div className="p-2 rounded-full bg-white/10 border border-white/15">
            <CharacterAvatar id={characterId} size={64} />
          </div>
          <h2 id="gameover-title" className="font-display text-2xl text-amber-200">
            冒险结算
          </h2>
          <p className="text-xs text-slate-300/80">
            本次出战萌宠：{ch.name}
          </p>
        </div>

        {/* 最终得分主展示 */}
        <div className="rounded-2xl bg-white/8 border border-white/15 py-4 px-5">
          <div className="text-xs text-amber-200/85 font-bold mb-1">最终得分</div>
          <div className="font-score text-4xl font-bold text-white" data-testid="final-score">
            {stats.finalScore}
          </div>
        </div>

        {/* 关键统计指标 */}
        <div className="grid grid-cols-3 gap-2.5 text-center">
          <div className="rounded-2xl bg-white/6 border border-white/10 p-3">
            <Utensils className="w-4 h-4 text-sky-300 mx-auto mb-1" />
            <div className="font-score text-lg font-bold text-white">{stats.foodsEaten}</div>
            <div className="text-[11px] text-slate-300/75">吃到食物</div>
          </div>
          <div className="rounded-2xl bg-white/6 border border-white/10 p-3">
            <Sparkles className="w-4 h-4 text-pink-300 mx-auto mb-1" />
            <div className="font-score text-lg font-bold text-white">{stats.bestSingleBite}</div>
            <div className="text-[11px] text-slate-300/75">最高单次</div>
          </div>
          <div className="rounded-2xl bg-white/6 border border-white/10 p-3">
            <Trophy className="w-4 h-4 text-amber-300 mx-auto mb-1" />
            <div className="font-score text-lg font-bold text-white">{stats.trophyCount}</div>
            <div className="text-[11px] text-slate-300/75">奖杯加成</div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onRestart}
            className="flex-1 py-3 rounded-2xl font-display text-base bg-amber-300 hover:bg-amber-200 text-slate-950 font-bold shadow-[0_4px_0_#D97706] active:translate-y-0.5 transition-all cursor-pointer flex items-center justify-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            <span>再来一局</span>
          </button>

          <button
            type="button"
            onClick={onReturnTitle}
            className="sm:w-36 py-3 rounded-2xl font-display text-base bg-white/10 hover:bg-white/18 text-white border border-white/15 transition-colors cursor-pointer flex items-center justify-center gap-2"
          >
            <Home className="w-4 h-4" />
            <span>主界面</span>
          </button>
        </div>

        <p className="text-[11px] text-slate-300/40 pt-1">
          本作免费公开分享 · 非商业用途 · 遵循 CC BY-NC-SA 4.0 · 素材致谢见开始界面
        </p>
      </div>
    </div>
  );
}
