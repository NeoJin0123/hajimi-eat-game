// ============================================================================
// 游戏核心手感与数值常量配置（集中定义，方便统一调参）
// ============================================================================

/** 普通食物随机基础分值范围（所有食物种类完全一致，倍率仅与当前角色匹配度有关） */
export const SCORE_MIN = 1;
export const SCORE_MAX = 100;

/**
 * 食物显示尺寸与得分非线性负相关参数：
 * 公式：size = SIZE_MAX - (SIZE_MAX - SIZE_MIN) * Math.pow(t, SIZE_CURVE_K)
 * 其中 t = (score - SCORE_MIN) / (SCORE_MAX - SCORE_MIN) ∈ [0, 1]
 *
 * 调参说明：
 * - 调大 SIZE_CURVE_K（如 2.5）：低分/中分食物保持较大尺寸，高分食物在末尾更快变小，高分更难碰
 * - 调小 SIZE_CURVE_K（如 1.6）：尺寸变化更接近线性
 * - 调小 SIZE_MIN（不得低于 18）：让极限高分食物更难触碰；调大则更友好
 */
export const SIZE_MAX = 70; // 最低分食物视觉尺寸 (px)
export const SIZE_MIN = 20; // 最高分食物视觉尺寸 (px)，严格 >= 18px
export const SIZE_CURVE_K = 2.2; // 非线性曲率指数

/** 碰撞体半径与显示尺寸的比例（保证“看着小、吃着也小”，手感精确一致） */
export const HITBOX_RATIO = 0.42;

/**
 * 食物特效分级阈值（与尺寸计算共用同一个归一化变量 t）：
 * - t >= GOLD_THRESHOLD (0.70)：前 30% 高分食物获得动态金色流光特效
 * - t >= RAINBOW_THRESHOLD (0.90)：前 10% 极高分食物获得炫彩彩虹流动特效
 */
export const GOLD_THRESHOLD = 0.70;
export const RAINBOW_THRESHOLD = 0.90;

/** 食物生成与特殊道具概率权重 */
export const SCENE_BOOST_FOOD_PROB = 0.55; // 当前场景专属食物占比（55%）
export const OTHER_FOOD_PROB = 0.15; // 其余三种普通食物各占（15% × 3 = 45%）
export const BOMB_SPAWN_CHANCE = 0.065; // 炸弹出现概率（6.5%）
export const EMP_SPAWN_CHANCE = 0.065; // 电磁脉冲炸弹出现概率（6.5%）
export const TROPHY_SPAWN_CHANCE = 0.035; // 奖杯出现概率（3.5%）
export const TROPHY_SCORE_THRESHOLD = 600; // 达到该分数后奖杯开始出现
export const TROPHY_MULTIPLIER = 1.2; // 奖杯得分倍率
export const TROPHY_MAX_STACKS = 3; // 奖杯乘算最多叠加次数，防止数值爆炸

/** 特殊状态与演出时长（秒） */
export const EMP_STUN_DURATION = 3.2; // EMP 僵直持续时长（3~4秒）
export const EMP_SCORE_PENALTY_RATE = 0.15; // EMP 触发时扣除当前分数的 15%
export const BOMB_EXPLOSION_DELAY = 1.85; // 炸弹爆炸 + 倒地定格演出时长（1.5~2秒）
export const TROPHY_CELEBRATION_DURATION = 1.0; // 奖杯触发的炫光演出时长
export const SCENE_SWITCH_INTERVAL = 60; // 自动轮换场景间隔（秒）
export const SCENE_WARNING_DURATION = 2.6; // 切换前轻提示时长（秒）
export const SCENE_TRANSITION_DURATION = 1.25; // 平滑转场动画时长（1~1.5秒）

/** 场上食物节奏参数 */
export const MAX_ACTIVE_ITEMS = 14;
export const SPAWN_INTERVAL = 0.72;
export const ITEM_LIFETIME = 13.5;

// ============================================================================
// 枚举与基础类型定义
// ============================================================================

export type CharacterId = 'dafeiyu' | 'jiqimao' | 'fangyulong' | 'fenghaoren';
export type FoodId = 'rice' | 'yarn' | 'coin' | 'book';
export type ItemKind = FoodId | 'bomb' | 'emp' | 'trophy';
export type SceneId = 'aquarium' | 'space' | 'cavern' | 'library';
export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export interface CharacterConfig {
  id: CharacterId;
  hotkey: string;
  name: string;
  favoriteFood: FoodId;
  favoriteFoodName: string;
  accentColor: string;
  secondaryColor: string;
  badgeBg: string;
}

export interface SceneConfig {
  id: SceneId;
  name: string;
  boostedFood: FoodId;
  boostedFoodName: string;
  bgTop: string;
  bgBottom: string;
  accentColor: string;
  hudTint: string;
  hudBorder: string;
}

export const CHARACTERS: Record<CharacterId, CharacterConfig> = {
  dafeiyu: {
    id: 'dafeiyu',
    hotkey: '1',
    name: '大肥鱼',
    favoriteFood: 'rice',
    favoriteFoodName: '白米饭',
    accentColor: '#38BDF8',
    secondaryColor: '#1E3A8A',
    badgeBg: 'rgba(14, 116, 144, 0.45)',
  },
  jiqimao: {
    id: 'jiqimao',
    hotkey: '2',
    name: '极其猫',
    favoriteFood: 'yarn',
    favoriteFoodName: '毛线球',
    accentColor: '#C084FC',
    secondaryColor: '#6B21A8',
    badgeBg: 'rgba(107, 33, 168, 0.45)',
  },
  fangyulong: {
    id: 'fangyulong',
    hotkey: '3',
    name: '防御龙',
    favoriteFood: 'coin',
    favoriteFoodName: '金币',
    accentColor: '#FBBF24',
    secondaryColor: '#92400E',
    badgeBg: 'rgba(180, 83, 9, 0.45)',
  },
  fenghaoren: {
    id: 'fenghaoren',
    hotkey: '4',
    name: '封号人',
    favoriteFood: 'book',
    favoriteFoodName: '典籍',
    accentColor: '#FB923C',
    secondaryColor: '#9A3412',
    badgeBg: 'rgba(154, 52, 18, 0.45)',
  },
};

export const CHARACTER_ORDER: CharacterId[] = ['dafeiyu', 'jiqimao', 'fangyulong', 'fenghaoren'];

export const SCENES: Record<SceneId, SceneConfig> = {
  aquarium: {
    id: 'aquarium',
    name: '鱼缸秘境',
    boostedFood: 'rice',
    boostedFoodName: '白米饭',
    bgTop: '#072438',
    bgBottom: '#0E4D64',
    accentColor: '#38BDF8',
    hudTint: 'rgba(8, 36, 56, 0.82)',
    hudBorder: 'rgba(56, 189, 248, 0.35)',
  },
  space: {
    id: 'space',
    name: '幻梦星海',
    boostedFood: 'yarn',
    boostedFoodName: '毛线球',
    bgTop: '#090D24',
    bgBottom: '#1B1947',
    accentColor: '#C084FC',
    hudTint: 'rgba(16, 18, 48, 0.84)',
    hudBorder: 'rgba(192, 132, 252, 0.35)',
  },
  cavern: {
    id: 'cavern',
    name: '熔晶洞窟',
    boostedFood: 'coin',
    boostedFoodName: '金币',
    bgTop: '#1A0D10',
    bgBottom: '#3D1815',
    accentColor: '#FBBF24',
    hudTint: 'rgba(38, 16, 16, 0.84)',
    hudBorder: 'rgba(251, 191, 36, 0.35)',
  },
  library: {
    id: 'library',
    name: '暖光书阁',
    boostedFood: 'book',
    boostedFoodName: '典籍',
    bgTop: '#1C120E',
    bgBottom: '#3B261B',
    accentColor: '#FB923C',
    hudTint: 'rgba(38, 25, 18, 0.84)',
    hudBorder: 'rgba(251, 146, 60, 0.35)',
  },
};

export const SCENE_ORDER: SceneId[] = ['aquarium', 'space', 'cavern', 'library'];

export const FOOD_LABELS: Record<FoodId, string> = {
  rice: '白米饭',
  yarn: '毛线球',
  coin: '金币',
  book: '书',
};

// ============================================================================
// 合规致谢配置对象（CREDITS）
// 说明：
// 1. 界面仅遍历此配置渲染合规致谢（且在前端隐藏内部开发备注字段 note）。
// 2. 替换保持对象结构不变，渲染逻辑无需改动。
// ============================================================================
export const CREDITS = {
  project: {
    title: '！？极其AI吃？！',
    statement: [
      '本游戏为免费公开分享的非商业个人作品，不用于任何盈利目的。',
      '角色 Q 版形象基于 ZipZipPipe 的原立绘重绘，遵循 CC BY-NC-SA 4.0 协议发布。',
      '如权利人认为本作中的使用存在不当之处，可通过游戏发布页面的联系渠道告知，我会尽快处理。',
    ],
  },
  characters: [
    {
      name: '大肥鱼 / 极其猫 / 防御龙 / 封号人',
      inspiration: '基于 ZipZipPipe 原立绘重绘',
      note: '本作四个角色的 Q 版游戏形象，均以 ZipZipPipe 的完整立绘为输入重绘而成，非独立原创。原立绘中 DeepSeek 鲸鱼娘的原型「溟月」原案作者为上善无形。',
      licenseStatus: 'CC BY-NC-SA 4.0（署名 / 非商业性使用 / 相同方式共享）',
      attribution: 'ZipZipPipe（Bilibili / Pixiv）；原型「溟月」原案：上善无形',
    },
  ],
  audio: [
    {
      title: '轻快游园循环曲（BGM）',
      author: '本作程序合成（Web Audio API）',
      platform: '浏览器内置 Web Audio API 实时合成',
      license: 'CC0（原创程序合成，无外部音频文件）',
      note: '本作程序合成，无外部素材。',
    },
    {
      title: '进食 / 连击 / 高分流光 / 专属翻倍音效',
      author: '本作程序合成（Web Audio API）',
      platform: '浏览器内置 Web Audio API 实时合成',
      license: 'CC0（原创程序合成，无外部音频文件）',
      note: '本作程序合成，无外部素材。',
    },
    {
      title: '电磁脉冲 / 炸弹爆炸 / 奖杯 / UI 点击 / 结束音效',
      author: '本作程序合成（Web Audio API）',
      platform: '浏览器内置 Web Audio API 实时合成',
      license: 'CC0（原创程序合成，无外部音频文件）',
      note: '本作程序合成，无外部素材。',
    },
  ],
  tools: [
    { name: '角色 Q 版重绘', note: '以 ZipZipPipe 原立绘为输入，经 AI 重绘' },
    { name: '游戏引擎 / 绘制', note: 'HTML5 Canvas / 原生 JavaScript' },
  ],
  contact: '如权利人有异议，请通过游戏发布页面的联系渠道告知，我会尽快处理。',
} as const;
