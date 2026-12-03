import {
  BOMB_SPAWN_CHANCE,
  CHARACTERS,
  CharacterId,
  EMP_SCORE_PENALTY_RATE,
  EMP_SPAWN_CHANCE,
  FOOD_LABELS,
  FoodId,
  GOLD_THRESHOLD,
  HITBOX_RATIO,
  ItemKind,
  OTHER_FOOD_PROB,
  RAINBOW_THRESHOLD,
  SCENE_BOOST_FOOD_PROB,
  SCENE_ORDER,
  SCENES,
  SCORE_MAX,
  SCORE_MIN,
  SIZE_CURVE_K,
  SIZE_MAX,
  SIZE_MIN,
  SceneId,
  TROPHY_MAX_STACKS,
  TROPHY_MULTIPLIER,
  TROPHY_SCORE_THRESHOLD,
  TROPHY_SPAWN_CHANCE,
} from './constants';

export type FoodTier = 'normal' | 'gold' | 'rainbow';

/**
 * 将食物分值归一化为 [0, 1] 区间上的 t，作为尺寸映射与特效分级的唯一共同判定基准
 */
export function normalizeScoreT(score: number): number {
  const clamped = Math.max(SCORE_MIN, Math.min(SCORE_MAX, score));
  return (clamped - SCORE_MIN) / (SCORE_MAX - SCORE_MIN);
}

/**
 * 非线性尺寸负相关公式：
 * size = SIZE_MAX - (SIZE_MAX - SIZE_MIN) * Math.pow(t, SIZE_CURVE_K)
 * 保证最低不少于 18px（由 SIZE_MIN=20 约束）
 */
export function computeFoodSize(score: number): number {
  const t = normalizeScoreT(score);
  const size = SIZE_MAX - (SIZE_MAX - SIZE_MIN) * Math.pow(t, SIZE_CURVE_K);
  return Math.max(18, size);
}

/**
 * 碰撞体半径与视觉尺寸同步缩放（约 size * 0.42）
 */
export function computeHitboxRadius(size: number): number {
  return size * HITBOX_RATIO;
}

/**
 * 特效分级与尺寸共用同一个归一化 t：
 * - t >= 0.90: 炫彩流光 (rainbow)
 * - t >= 0.70: 金色流光 (gold)
 * - 其余: 普通 (normal)
 */
export function computeFoodTier(score: number): FoodTier {
  const t = normalizeScoreT(score);
  if (t >= RAINBOW_THRESHOLD) return 'rainbow';
  if (t >= GOLD_THRESHOLD) return 'gold';
  return 'normal';
}

/**
 * 随机生成食物分值（1~100）。
 * 所有普通食物基础分值分布完全一致；采用轻微偏斜的随机数（u^1.22），
 * 让高分迷你食物略微稀缺、收集更有成就感，同时完全保持非线性尺寸曲线。
 */
export function sampleFoodScore(rng: () => number = Math.random): number {
  const u = Math.max(0, Math.min(0.999999, rng()));
  const skewed = Math.pow(u, 1.22);
  const raw = Math.round(SCORE_MIN + skewed * (SCORE_MAX - SCORE_MIN));
  return Math.max(SCORE_MIN, Math.min(SCORE_MAX, raw));
}

/**
 * 高分食物漂移速度略微放慢，避免在尺寸极小时因高速移动导致手感过难
 */
export function computeFoodDriftFactor(score: number): number {
  const t = normalizeScoreT(score);
  return 1 - 0.35 * t;
}

/**
 * 计算吃到食物的实际得分与是否触发专属 ×2 翻倍
 */
export function computeFoodScoreGain(
  baseScore: number,
  characterId: CharacterId,
  foodId: FoodId
): { gain: number; isDouble: boolean } {
  const isDouble = CHARACTERS[characterId].favoriteFood === foodId;
  return {
    gain: isDouble ? baseScore * 2 : baseScore,
    isDouble,
  };
}

/**
 * 根据当前场景动态决定生成物品类型：
 * - 先判定特殊物品：炸弹、EMP、以及满足门槛且未达上限的奖杯
 * - 剩余概率按：当前场景专属食物 55%，其余 3 种食物各 15%
 */
export function pickSpawnType(
  sceneId: SceneId,
  currentScore: number,
  trophyStacks: number,
  hasActiveTrophyOnBoard: boolean,
  rng: () => number = Math.random
): ItemKind {
  const rSpecial = rng();
  const trophyEligible =
    currentScore >= TROPHY_SCORE_THRESHOLD &&
    trophyStacks < TROPHY_MAX_STACKS &&
    !hasActiveTrophyOnBoard;

  let cursor = BOMB_SPAWN_CHANCE;
  if (rSpecial < cursor) return 'bomb';

  cursor += EMP_SPAWN_CHANCE;
  if (rSpecial < cursor) return 'emp';

  if (trophyEligible) {
    cursor += TROPHY_SPAWN_CHANCE;
    if (rSpecial < cursor) return 'trophy';
  }

  // 普通食物分布：专属场景 55%，其余各 15%
  const boosted = SCENES[sceneId].boostedFood;
  const others = (Object.keys(FOOD_LABELS) as FoodId[]).filter((id) => id !== boosted);

  const rFood = rng();
  if (rFood < SCENE_BOOST_FOOD_PROB) {
    return boosted;
  }

  const offset = rFood - SCENE_BOOST_FOOD_PROB;
  const idx = Math.min(others.length - 1, Math.floor(offset / OTHER_FOOD_PROB));
  return others[idx];
}

/**
 * EMP 电磁脉冲扣分：扣除当前分数的 15%（向下取整后保护不为负）
 */
export function computeEmpPenalty(currentScore: number): { nextScore: number; penalty: number } {
  if (currentScore <= 0) return { nextScore: 0, penalty: 0 };
  const penalty = Math.max(1, Math.round(currentScore * EMP_SCORE_PENALTY_RATE));
  const nextScore = Math.max(0, currentScore - penalty);
  return { nextScore, penalty: currentScore - nextScore };
}

/**
 * 奖杯 ×1.2 乘算（带叠加次数上限）
 */
export function computeTrophyMultiplier(
  currentScore: number,
  trophyStacks: number
): { nextScore: number; bonusAdded: number; nextStacks: number; applied: boolean } {
  if (trophyStacks >= TROPHY_MAX_STACKS) {
    // 若已在场上且恰好超出上限，给予保底固定加分而不继续乘算爆炸
    const bonusAdded = 50;
    return {
      nextScore: currentScore + bonusAdded,
      bonusAdded,
      nextStacks: trophyStacks,
      applied: false,
    };
  }
  const nextScore = Math.max(currentScore, Math.round(currentScore * TROPHY_MULTIPLIER));
  return {
    nextScore,
    bonusAdded: nextScore - currentScore,
    nextStacks: trophyStacks + 1,
    applied: true,
  };
}

/**
 * 优雅降级致谢字段：禁止在前端出现“待填”、“undefined”、“null”等字面占位符
 */
export function sanitizeCreditField(value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  if (trimmed === 'undefined' || trimmed === 'null') return null;
  if (trimmed.includes('待填')) return '（来源待补充）';
  return trimmed;
}

/**
 * 生成伪随机场景轮换袋（Fisher-Yates 洗牌，确保首个场景不与当前场景连续重复）
 */
export function createSceneBag(
  excludeFirst?: SceneId,
  rng: () => number = Math.random
): SceneId[] {
  const bag = [...SCENE_ORDER];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.max(0, Math.min(0.999999, rng())) * (i + 1));
    const tmp = bag[i];
    bag[i] = bag[j];
    bag[j] = tmp;
  }
  if (excludeFirst && bag.length > 1 && bag[0] === excludeFirst) {
    const swapIdx = 1 + Math.floor(Math.max(0, Math.min(0.999999, rng())) * (bag.length - 1));
    const tmp = bag[0];
    bag[0] = bag[swapIdx];
    bag[swapIdx] = tmp;
  }
  return bag;
}

/**
 * 从伪随机袋中抽取下一个场景，确保不会连续两次停留在同一场景
 */
export function pickNextScene(
  currentScene: SceneId,
  remainingBag: SceneId[],
  rng: () => number = Math.random
): { nextScene: SceneId; nextBag: SceneId[] } {
  const bag = remainingBag.length > 0 ? [...remainingBag] : createSceneBag(currentScene, rng);
  let nextScene = bag.shift()!;
  if (nextScene === currentScene) {
    const fresh = createSceneBag(currentScene, rng);
    nextScene = fresh.shift()!;
    return { nextScene, nextBag: fresh };
  }
  return { nextScene, nextBag: bag };
}
