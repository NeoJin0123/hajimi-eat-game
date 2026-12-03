import { soundEngine } from './audio';
import { CharacterAnimState, drawChibiCharacter, onSpritesReady, preloadCharacterSprites } from './characters';
import {
  BOMB_EXPLOSION_DELAY,
  CharacterId,
  EMP_STUN_DURATION,
  FOOD_LABELS,
  FoodId,
  GamePhase,
  ITEM_LIFETIME,
  ItemKind,
  MAX_ACTIVE_ITEMS,
  SCENE_SWITCH_INTERVAL,
  SCENE_TRANSITION_DURATION,
  SCENE_WARNING_DURATION,
  SCENES,
  SPAWN_INTERVAL,
  SceneId,
} from './constants';
import {
  FoodTier,
  computeEmpPenalty,
  computeFoodDriftFactor,
  computeFoodScoreGain,
  computeFoodSize,
  computeFoodTier,
  computeHitboxRadius,
  computeTrophyMultiplier,
  createSceneBag,
  pickNextScene,
  pickSpawnType,
  sampleFoodScore,
} from './rules';
import { drawGameItem, drawSceneBackground, preloadSceneBackgrounds } from './scenes';

export interface RunStats {
  finalScore: number;
  foodsEaten: number;
  bestSingleBite: number;
  trophyCount: number;
  doubleCount: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  score: number;
  sceneId: SceneId;
  characterId: CharacterId;
  empRemaining: number;
  trophyStacks: number;
  bannerText: string | null;
  muted: boolean;
  stats: RunStats;
}

interface ActiveItem {
  id: number;
  kind: ItemKind;
  scoreValue: number;
  size: number;
  hitboxRadius: number;
  tier: FoodTier;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  bobSeed: number;
}

interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  subText: string;
  color: string;
  scale: number;
  age: number;
  duration: number;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  age: number;
  duration: number;
}

interface Shockwave {
  active: boolean;
  x: number;
  y: number;
  maxR: number;
  color: string;
  age: number;
  duration: number;
}

interface ConsumedGhost {
  active: boolean;
  kind: ItemKind;
  tier: FoodTier;
  size: number;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  age: number;
  duration: number;
}

const PARTICLE_POOL_SIZE = 180;
const FLOAT_POOL_SIZE = 32;
const WAVE_POOL_SIZE = 10;
const GHOST_POOL_SIZE = 24;

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private width = 1280;
  private height = 720;
  private dpr = 1;
  private rafId: number | null = null;
  private lastTs = 0;
  private worldTime = 0;

  // 状态机
  private phase: GamePhase = 'title';
  private score = 0;
  private currentScene: SceneId = 'aquarium';
  private nextSceneId: SceneId = 'space';
  private sceneBag: SceneId[] = [];
  private sceneTimer = 0;
  private sceneWarningSent = false;
  private transitionActive = false;
  private transitionProgress = 0;
  private bannerText: string | null = null;
  private bannerTimer = 0;

  // 玩家状态
  private characterId: CharacterId = 'dafeiyu';
  private playerX = 640;
  private playerY = 360;
  private playerVx = 0;
  private playerVy = 0;
  private playerFacing: 1 | -1 = 1;
  private movePhase = 0;
  private eatAnimTimer = 0;
  private bonusAnimTimer = 0;
  private empTimer = 0;
  private switchPopProgress = 1;
  private playerState: CharacterAnimState = 'idle';

  // 炸弹爆炸定格演出
  private bombSequenceActive = false;
  private bombSequenceTimer = 0;
  private hitstopTimer = 0;
  private trauma = 0;

  // 统计
  private foodsEaten = 0;
  private bestSingleBite = 0;
  private trophyStacks = 0;
  private doubleCount = 0;
  private comboCount = 0;
  private comboTimer = 0;
  private comboPopTimer = 0;
  private frozenStats: RunStats = {
    finalScore: 0,
    foodsEaten: 0,
    bestSingleBite: 0,
    trophyCount: 0,
    doubleCount: 0,
  };

  // 生成器与实体池
  private items: ActiveItem[] = [];
  private nextItemId = 1;
  private spawnTimer = 0;

  private particles: Particle[] = [];
  private floatTexts: FloatingText[] = [];
  private shockwaves: Shockwave[] = [];
  private ghosts: ConsumedGhost[] = [];

  // 输入系统
  private keys = new Set<string>();
  private pointerActive = false;
  private pointerOriginX = 0;
  private pointerOriginY = 0;
  private pointerCurrX = 0;
  private pointerCurrY = 0;
  private hudThrottleTimer = 0;
  private resizeObserver: ResizeObserver;
  private externalOverlayOpen = false;
  private needsStaticRedraw = true;

  constructor(canvas: HTMLCanvasElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('2D Canvas context unavailable');
    }
    this.ctx = context;
    this.onHudUpdate = onHudUpdate;

    // 预分配对象池，避免每帧 GC
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, size: 4, color: '#fff', age: 0, duration: 0.5 });
    }
    for (let i = 0; i < FLOAT_POOL_SIZE; i++) {
      this.floatTexts.push({ active: false, x: 0, y: 0, vy: -40, text: '', subText: '', color: '#fff', scale: 1, age: 0, duration: 0.9 });
    }
    for (let i = 0; i < WAVE_POOL_SIZE; i++) {
      this.shockwaves.push({ active: false, x: 0, y: 0, maxR: 120, color: '#fff', age: 0, duration: 0.5 });
    }
    for (let i = 0; i < GHOST_POOL_SIZE; i++) {
      this.ghosts.push({ active: false, kind: 'rice', tier: 'normal', size: 40, x: 0, y: 0, targetX: 0, targetY: 0, age: 0, duration: 0.35 });
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(canvas);
    this.handleResize();
    this.bindEvents();
    this.syncBodyState();
    this.emitHud();
    preloadCharacterSprites();
    preloadSceneBackgrounds();
    this.unsubscribeSprites = onSpritesReady(() => {
      this.needsStaticRedraw = true;
      if (this.rafId === null) {
        this.render();
      }
    });
  }

  private unsubscribeSprites: () => void = () => {};

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTs = performance.now();
    const tick = (now: number) => {
      this.rafId = null;
      const rawDt = (now - this.lastTs) / 1000;
      this.lastTs = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);
      const isFrozen =
        this.externalOverlayOpen || this.phase === 'paused' || this.phase === 'gameover';
      if (!isFrozen) {
        this.update(dt);
        this.render();
        this.needsStaticRedraw = true;
        this.rafId = requestAnimationFrame(tick);
      } else if (this.needsStaticRedraw) {
        this.render();
        this.needsStaticRedraw = false;
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public setExternalOverlayOpen(open: boolean): void {
    this.externalOverlayOpen = open;
    if (!open) {
      this.needsStaticRedraw = true;
      this.startLoop();
    }
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.unsubscribeSprites();
    this.resizeObserver.disconnect();
    this.unbindEvents();
    soundEngine.stopBgm();
  }

  private handleResize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(320, rect.width || window.innerWidth);
    const h = Math.max(320, rect.height || window.innerHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = w;
    this.height = h;
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.playerX = Math.max(48, Math.min(this.width - 48, this.playerX));
    this.playerY = Math.max(82, Math.min(this.height - 96, this.playerY));
    this.needsStaticRedraw = true;
    if (this.rafId === null) {
      this.render();
    }
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
      if (this.phase === 'playing') e.preventDefault();
    }

    if (k === 'm') {
      soundEngine.toggleMute();
      this.emitHud();
      return;
    }

    if (this.phase === 'title') {
      if (k === 'enter' || k === ' ') {
        e.preventDefault();
        this.startNewGame();
      }
      return;
    }

    if (k === 'p' || k === 'escape') {
      if (this.phase === 'playing' && !this.bombSequenceActive) {
        this.pauseGame();
      } else if (this.phase === 'paused') {
        this.resumeGame();
      }
      return;
    }

    this.keys.add(k);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.key.toLowerCase());
  };

  private onWindowBlur = () => {
    this.keys.clear();
    this.pointerActive = false;
  };

  private onVisibilityChange = () => {
    if (document.hidden) {
      this.keys.clear();
      this.pointerActive = false;
    }
  };

  private onPointerDown = (e: PointerEvent) => {
    if (this.phase !== 'playing' || this.bombSequenceActive) return;
    soundEngine.unlock();
    const rect = this.canvas.getBoundingClientRect();
    this.pointerActive = true;
    this.pointerOriginX = e.clientX - rect.left;
    this.pointerOriginY = e.clientY - rect.top;
    this.pointerCurrX = this.pointerOriginX;
    this.pointerCurrY = this.pointerOriginY;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.pointerActive) return;
    const rect = this.canvas.getBoundingClientRect();
    this.pointerCurrX = e.clientX - rect.left;
    this.pointerCurrY = e.clientY - rect.top;
  };

  private onPointerUp = () => {
    this.pointerActive = false;
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
  }

  private unbindEvents(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
  }

  private syncBodyState(): void {
    if (typeof document !== 'undefined') {
      document.body.dataset.state = this.phase;
    }
  }

  public selectCharacterOnTitle(id: CharacterId): void {
    if (this.phase !== 'title') return;
    soundEngine.unlock();
    soundEngine.playSwitch();
    this.characterId = id;
    this.switchPopProgress = 0;
    this.emitHud();
  }

  public startNewGame(initialChar?: CharacterId, fromUserGesture = true): void {
    if (fromUserGesture) {
      soundEngine.unlock();
      soundEngine.playClick();
    }
    if (initialChar) this.characterId = initialChar;

    this.phase = 'playing';
    this.score = 0;
    this.currentScene = 'aquarium';
    this.sceneBag = createSceneBag('aquarium');
    this.nextSceneId = this.sceneBag[0] ?? 'space';
    this.sceneTimer = 0;
    this.sceneWarningSent = false;
    this.transitionActive = false;
    this.transitionProgress = 0;
    this.bannerText = null;
    this.bannerTimer = 0;

    this.playerX = this.width * 0.5;
    this.playerY = this.height * 0.5;
    this.playerVx = 0;
    this.playerVy = 0;
    this.playerFacing = 1;
    this.movePhase = 0;
    this.eatAnimTimer = 0;
    this.bonusAnimTimer = 0;
    this.empTimer = 0;
    this.switchPopProgress = 0;
    this.playerState = 'idle';

    this.bombSequenceActive = false;
    this.bombSequenceTimer = 0;
    this.hitstopTimer = 0;
    this.trauma = 0;

    this.foodsEaten = 0;
    this.bestSingleBite = 0;
    this.trophyStacks = 0;
    this.doubleCount = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.comboPopTimer = 0;
    this.items = [];
    this.spawnTimer = 0.25;
    this.keys.clear();
    this.pointerActive = false;

    for (const p of this.particles) p.active = false;
    for (const f of this.floatTexts) f.active = false;
    for (const w of this.shockwaves) w.active = false;
    for (const g of this.ghosts) g.active = false;

    // 开局投放 5 个安全食物，保证第一眼就能看到热闹的互动目标
    for (let i = 0; i < 5; i++) {
      this.spawnItem(true);
    }

    soundEngine.startBgm();
    this.syncBodyState();
    this.emitHud();
    this.startLoop();
  }

  public pauseGame(): void {
    if (this.phase !== 'playing' || this.bombSequenceActive) return;
    this.phase = 'paused';
    this.keys.clear();
    this.pointerActive = false;
    soundEngine.stopBgm();
    soundEngine.playClick();
    this.syncBodyState();
    this.emitHud();
  }

  public resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.phase = 'playing';
    this.keys.clear();
    this.pointerActive = false;
    soundEngine.playClick();
    soundEngine.startBgm();
    this.syncBodyState();
    this.emitHud();
    this.startLoop();
  }

  public returnToTitle(): void {
    this.phase = 'title';
    this.bombSequenceActive = false;
    this.keys.clear();
    this.pointerActive = false;
    this.items = [];
    this.bannerText = null;
    soundEngine.stopBgm();
    soundEngine.playClick();
    this.syncBodyState();
    this.emitHud();
    this.startLoop();
  }

  public toggleMute(): void {
    soundEngine.unlock();
    soundEngine.toggleMute();
    this.emitHud();
  }

  private update(dt: number): void {
    this.worldTime += dt;

    // 震动与粒子在暂停之外始终衰减，保证爆炸/定格视觉演出流畅
    this.trauma = Math.max(0, this.trauma - dt * 1.4);

    if (this.phase === 'title') {
      // 主界面背后运行轻柔的待机舞台演出
      this.playerX = this.width * 0.5;
      this.playerY = this.height * 0.55;
      this.playerState = 'idle';
      if (this.switchPopProgress < 1) {
        this.switchPopProgress = Math.min(1, this.switchPopProgress + dt * 3.8);
      }
      return;
    }

    if (this.phase === 'paused' || this.phase === 'gameover') {
      return;
    }

    // 命中停顿（Hitstop）：暂停物理，保留屏幕震动与粒子
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateVfxPools(dt);
      return;
    }

    // 炸弹爆炸后的 1.85 秒倒下定格演出
    if (this.bombSequenceActive) {
      this.bombSequenceTimer -= dt;
      this.playerState = 'ko';
      this.updateVfxPools(dt);
      if (this.bombSequenceTimer <= 0) {
        this.finalizeGameOver();
      }
      return;
    }

    // 切换角色弹跳进度
    if (this.switchPopProgress < 1) {
      this.switchPopProgress = Math.min(1, this.switchPopProgress + dt * 4.2);
    }

    // 提示横幅倒计时
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.bannerText = null;
        this.emitHud();
      }
    }

    // 连击窗口与弹出动画计时
    if (this.comboPopTimer > 0) {
      this.comboPopTimer = Math.max(0, this.comboPopTimer - dt);
    }
    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer === 0) {
        this.comboCount = 0;
      }
    }

    // 场景自动轮换与平滑转场逻辑
    this.updateSceneProgression(dt);

    // 玩家移动与状态更新
    this.updatePlayer(dt);

    // 食物生成与移动碰撞
    this.updateItems(dt);

    // 特效池
    this.updateVfxPools(dt);

    // 定时同步 HUD（例如 EMP 倒计时）
    this.hudThrottleTimer += dt;
    if (this.hudThrottleTimer >= 0.1) {
      this.hudThrottleTimer = 0;
      if (this.empTimer > 0) {
        this.emitHud();
      }
    }
  }

  private updateSceneProgression(dt: number): void {
    if (this.transitionActive) {
      this.transitionProgress += dt / SCENE_TRANSITION_DURATION;
      if (this.transitionProgress >= 0.5 && this.currentScene !== this.nextSceneId) {
        // 在转场遮罩峰值处无缝切换实际场景，并保留玩家继续游玩
        this.currentScene = this.nextSceneId;
        this.emitHud();
      }
      if (this.transitionProgress >= 1) {
        this.transitionActive = false;
        this.transitionProgress = 0;
      }
      return;
    }

    this.sceneTimer += dt;
    if (!this.sceneWarningSent && this.sceneTimer >= SCENE_SWITCH_INTERVAL - SCENE_WARNING_DURATION) {
      this.sceneWarningSent = true;
      const picked = pickNextScene(this.currentScene, this.sceneBag);
      this.nextSceneId = picked.nextScene;
      this.sceneBag = picked.nextBag;
      this.showBanner(`即将前往 ${SCENES[this.nextSceneId].name}…`, SCENE_WARNING_DURATION);
    }

    if (this.sceneTimer >= SCENE_SWITCH_INTERVAL) {
      this.sceneTimer = 0;
      this.sceneWarningSent = false;
      this.transitionActive = true;
      this.transitionProgress = 0;
      soundEngine.playSceneTransition();
    }
  }

  private updatePlayer(dt: number): void {
    // 僵直状态处理
    if (this.empTimer > 0) {
      const prev = this.empTimer;
      this.empTimer = Math.max(0, this.empTimer - dt);
      this.playerVx = 0;
      this.playerVy = 0;
      this.playerState = 'emp';
      if (prev > 0 && this.empTimer === 0) {
        soundEngine.playRecover();
        this.spawnFloatingText(this.playerX, this.playerY - 46, '已恢复!', '', '#67E8F9', 1.15);
        this.showBanner('麻痹解除，继续冲刺！', 1.5);
        this.emitHud();
      }
      return;
    }

    if (this.eatAnimTimer > 0) this.eatAnimTimer = Math.max(0, this.eatAnimTimer - dt);
    if (this.bonusAnimTimer > 0) this.bonusAnimTimer = Math.max(0, this.bonusAnimTimer - dt);

    // 计算输入方向
    let ix = 0;
    let iy = 0;
    if (this.keys.has('w') || this.keys.has('arrowup')) iy -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) iy += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) ix -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) ix += 1;

    if (ix === 0 && iy === 0 && this.pointerActive) {
      const dx = this.pointerCurrX - this.pointerOriginX;
      const dy = this.pointerCurrY - this.pointerOriginY;
      const dist = Math.hypot(dx, dy);
      if (dist > 6) {
        const strength = Math.min(1, dist / 55);
        ix = (dx / dist) * strength;
        iy = (dy / dist) * strength;
      }
    }

    const len = Math.hypot(ix, iy);
    if (len > 1) {
      ix /= len;
      iy /= len;
    }

    const maxSpeed = 330;
    const targetVx = ix * maxSpeed;
    const targetVy = iy * maxSpeed;
    const accel = len > 0.05 ? 14 : 11;
    this.playerVx += (targetVx - this.playerVx) * Math.min(1, accel * dt);
    this.playerVy += (targetVy - this.playerVy) * Math.min(1, accel * dt);

    this.playerX += this.playerVx * dt;
    this.playerY += this.playerVy * dt;

    // 边界限制（留出顶部 HUD 空间）
    const minX = 36;
    const maxX = this.width - 36;
    const minY = 78;
    const maxY = this.height - 46;
    this.playerX = Math.max(minX, Math.min(maxX, this.playerX));
    this.playerY = Math.max(minY, Math.min(maxY, this.playerY));

    const speed = Math.hypot(this.playerVx, this.playerVy);
    if (Math.abs(this.playerVx) > 12) {
      this.playerFacing = this.playerVx > 0 ? 1 : -1;
    }
    this.movePhase += (speed * dt) / 28;

    // 游泳推进时身后飘出轻盈水花气泡
    if (speed > 45 && Math.random() < dt * 14) {
      this.spawnBurst(
        this.playerX - this.playerFacing * 28,
        this.playerY + (Math.random() - 0.5) * 18,
        'rgba(186, 230, 253, 0.85)',
        1,
        45
      );
    }

    if (this.bonusAnimTimer > 0) {
      this.playerState = 'bonus';
    } else if (this.eatAnimTimer > 0) {
      this.playerState = 'eat';
    } else if (speed > 24) {
      this.playerState = 'move';
    } else {
      this.playerState = 'idle';
    }
  }

  private updateItems(dt: number): void {
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.items.length < MAX_ACTIVE_ITEMS) {
      this.spawnTimer = SPAWN_INTERVAL * (0.75 + Math.random() * 0.5);
      this.spawnItem(false);
    }

    const playerRadius = 26;
    const nextItems: ActiveItem[] = [];

    for (const item of this.items) {
      item.age += dt;
      item.x += item.vx * dt;
      item.y += item.vy * dt;

      // 柔和反弹边界
      const margin = item.size * 0.5 + 18;
      if (item.x < margin) {
        item.x = margin;
        item.vx = Math.abs(item.vx);
      } else if (item.x > this.width - margin) {
        item.x = this.width - margin;
        item.vx = -Math.abs(item.vx);
      }
      if (item.y < 76 + item.size * 0.4) {
        item.y = 76 + item.size * 0.4;
        item.vy = Math.abs(item.vy);
      } else if (item.y > this.height - 44 - item.size * 0.4) {
        item.y = this.height - 44 - item.size * 0.4;
        item.vy = -Math.abs(item.vy);
      }

      // 碰撞检测（刚生成 0.25s 内或处于 EMP 僵直期间不可进食）
      const dist = Math.hypot(item.x - this.playerX, item.y - this.playerY);
      const canEat = item.age > 0.2 && this.empTimer <= 0;
      if (canEat && dist <= playerRadius + item.hitboxRadius) {
        this.handleCollectItem(item);
        continue;
      }

      if (item.age < item.life) {
        nextItems.push(item);
      }
    }

    this.items = nextItems;
  }

  private spawnItem(safeOnly: boolean): void {
    const sceneId = this.currentScene;
    const hasTrophy = this.items.some((it) => it.kind === 'trophy');
    let kind: ItemKind = pickSpawnType(sceneId, this.score, this.trophyStacks, hasTrophy);
    if (safeOnly && (kind === 'bomb' || kind === 'emp')) {
      kind = SCENES[sceneId].boostedFood;
    }

    let scoreValue = 0;
    let size = 44;
    let tier: FoodTier = 'normal';
    let driftSpeed = 38;

    if (kind === 'bomb') {
      size = 46;
      driftSpeed = 42;
    } else if (kind === 'emp') {
      size = 44;
      driftSpeed = 46;
    } else if (kind === 'trophy') {
      size = 52;
      driftSpeed = 28;
    } else {
      scoreValue = sampleFoodScore();
      size = computeFoodSize(scoreValue);
      tier = computeFoodTier(scoreValue);
      driftSpeed = 44 * computeFoodDriftFactor(scoreValue);
    }

    // 随机出生点（尽量避开贴身刷出炸弹）
    let x = 70 + Math.random() * Math.max(80, this.width - 140);
    let y = 96 + Math.random() * Math.max(80, this.height - 156);
    for (let attempt = 0; attempt < 6; attempt++) {
      if (Math.hypot(x - this.playerX, y - this.playerY) > 130) break;
      x = 70 + Math.random() * Math.max(80, this.width - 140);
      y = 96 + Math.random() * Math.max(80, this.height - 156);
    }

    const angle = Math.random() * Math.PI * 2;
    this.items.push({
      id: this.nextItemId++,
      kind,
      scoreValue,
      size,
      hitboxRadius: computeHitboxRadius(size),
      tier,
      x,
      y,
      vx: Math.cos(angle) * driftSpeed,
      vy: Math.sin(angle) * driftSpeed,
      age: 0,
      life: ITEM_LIFETIME,
      bobSeed: Math.random() * Math.PI * 2,
    });
  }

  private handleCollectItem(item: ActiveItem): void {
    if (item.kind === 'bomb') {
      this.triggerBombExplosion(item);
      return;
    }

    if (item.kind === 'emp') {
      this.triggerEmpShock(item);
      return;
    }

    if (item.kind === 'trophy') {
      this.triggerTrophyCollect(item);
      return;
    }

    // 普通美食收集
    const foodId = item.kind as FoodId;
    const { gain, isDouble } = computeFoodScoreGain(item.scoreValue, this.characterId, foodId);

    this.score += gain;
    this.foodsEaten += 1;
    if (gain > this.bestSingleBite) this.bestSingleBite = gain;
    if (isDouble) this.doubleCount += 1;

    this.comboCount = this.comboTimer > 0 ? this.comboCount + 1 : 1;
    this.comboTimer = 2.6;

    this.eatAnimTimer = 0.34;
    if (isDouble || item.tier === 'rainbow') {
      this.bonusAnimTimer = 0.72;
    }

    // 吸入收缩动画残影
    this.spawnConsumedGhost(item);

    // 音效与连击视觉特效
    soundEngine.playEat(item.tier, isDouble);
    if (this.comboCount >= 2) {
      soundEngine.playCombo(this.comboCount);
      this.comboPopTimer = 0.36;
      const comboHue = (this.comboCount * 42 + this.worldTime * 160) % 360;
      const comboWaveColor =
        this.comboCount >= 7
          ? `hsl(${comboHue}, 95%, 72%)`
          : this.comboCount >= 4
          ? '#FB7185'
          : '#FDE047';
      const comboWaveRadius = Math.min(145, 76 + this.comboCount * 8);
      this.spawnShockwave(this.playerX, this.playerY, comboWaveRadius, comboWaveColor, 0.42);
      this.spawnBurst(
        this.playerX,
        this.playerY,
        comboWaveColor,
        Math.min(18, 6 + this.comboCount * 2),
        145 + Math.min(110, this.comboCount * 12)
      );
    }
    const particleColor =
      item.tier === 'rainbow' ? '#F472B6' : item.tier === 'gold' ? '#FACC15' : '#BAE6FD';
    this.spawnBurst(item.x, item.y, particleColor, item.tier === 'normal' ? 8 : 16, item.tier === 'normal' ? 120 : 180);

    if (item.tier === 'rainbow') {
      this.hitstopTimer = 0.04;
      this.spawnShockwave(item.x, item.y, 95, '#F472B6', 0.45);
    } else if (item.tier === 'gold') {
      this.spawnShockwave(item.x, item.y, 70, '#FACC15', 0.35);
    }

    const labelColor =
      item.tier === 'rainbow'
        ? '#F9A8D4'
        : item.tier === 'gold'
        ? '#FDE047'
        : isDouble
        ? '#67E8F9'
        : '#FFFFFF';
    const comboLabel = this.comboCount >= 2 ? `${this.comboCount}连击!` : '';
    const subLabel = isDouble
      ? comboLabel
        ? `×2! ${FOOD_LABELS[foodId]} · ${comboLabel}`
        : `×2! ${FOOD_LABELS[foodId]}`
      : comboLabel;
    const textScale = item.tier === 'rainbow' ? 1.38 : item.tier === 'gold' ? 1.22 : isDouble ? 1.15 : 1.0;

    this.spawnFloatingText(item.x, item.y - 12, `+${gain}`, subLabel, labelColor, textScale);
    this.emitHud();
  }

  private triggerEmpShock(item: ActiveItem): void {
    const { nextScore, penalty } = computeEmpPenalty(this.score);
    this.score = nextScore;
    this.empTimer = EMP_STUN_DURATION;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.comboPopTimer = 0;
    this.trauma = Math.min(1, this.trauma + 0.55);
    this.hitstopTimer = 0.05;

    soundEngine.playEmp();
    this.spawnShockwave(item.x, item.y, 240, '#38BDF8', 0.65);
    this.spawnBurst(item.x, item.y, '#67E8F9', 22, 220);
    this.spawnFloatingText(
      this.playerX,
      this.playerY - 38,
      penalty > 0 ? `-${penalty}` : '麻痹!',
      '电磁脉冲僵直',
      '#67E8F9',
      1.25
    );
    this.emitHud();
  }

  private triggerTrophyCollect(item: ActiveItem): void {
    const res = computeTrophyMultiplier(this.score, this.trophyStacks);
    this.score = res.nextScore;
    this.trophyStacks = res.nextStacks;
    if (res.bonusAdded > this.bestSingleBite) this.bestSingleBite = res.bonusAdded;

    this.bonusAnimTimer = 1.0;
    this.hitstopTimer = 0.06;
    this.trauma = Math.min(1, this.trauma + 0.35);

    soundEngine.playTrophy();
    this.spawnShockwave(item.x, item.y, 180, '#FDE047', 0.75);
    this.spawnBurst(item.x, item.y, '#FACC15', 26, 240);
    this.spawnConsumedGhost(item);

    const headline = res.applied ? '奖杯 ×1.2!' : '满分奖杯 +50';
    this.spawnFloatingText(item.x, item.y - 18, headline, `+${res.bonusAdded}`, '#FDE047', 1.45);
    this.showBanner(`闪耀奖杯加成！总分 +${res.bonusAdded}`, 1.8);
    this.emitHud();
  }

  private triggerBombExplosion(item: ActiveItem): void {
    this.bombSequenceActive = true;
    this.bombSequenceTimer = BOMB_EXPLOSION_DELAY;
    this.hitstopTimer = 0.07;
    this.trauma = 1.0;
    this.playerState = 'ko';
    this.keys.clear();
    this.pointerActive = false;

    soundEngine.stopBgm();
    soundEngine.playBomb();
    this.spawnShockwave(item.x, item.y, 260, '#F87171', 0.7);
    this.spawnShockwave(item.x, item.y, 170, '#FDE047', 0.5);
    this.spawnBurst(item.x, item.y, '#EF4444', 32, 290);
    this.spawnBurst(item.x, item.y, '#FBBF24', 20, 220);
    this.spawnFloatingText(item.x, item.y - 20, 'BOOM!', '被炸倒啦…', '#FCA5A5', 1.45);
  }

  private finalizeGameOver(): void {
    this.bombSequenceActive = false;
    this.phase = 'gameover';
    this.frozenStats = {
      finalScore: this.score,
      foodsEaten: this.foodsEaten,
      bestSingleBite: this.bestSingleBite,
      trophyCount: this.trophyStacks,
      doubleCount: this.doubleCount,
    };
    soundEngine.playGameOver();
    this.syncBodyState();
    this.emitHud();
  }

  private showBanner(text: string, duration: number): void {
    this.bannerText = text;
    this.bannerTimer = duration;
    this.emitHud();
  }

  private spawnBurst(x: number, y: number, color: string, count: number, speed: number): void {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.active) continue;
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.4 + Math.random() * 0.7);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(a) * sp;
      p.vy = Math.sin(a) * sp;
      p.size = 3 + Math.random() * 4.5;
      p.color = color;
      p.age = 0;
      p.duration = 0.38 + Math.random() * 0.25;
      spawned++;
      if (spawned >= count) break;
    }
  }

  private spawnFloatingText(
    x: number,
    y: number,
    text: string,
    subText: string,
    color: string,
    scale: number
  ): void {
    for (const f of this.floatTexts) {
      if (f.active) continue;
      f.active = true;
      f.x = x;
      f.y = y;
      f.vy = -52;
      f.text = text;
      f.subText = subText;
      f.color = color;
      f.scale = scale;
      f.age = 0;
      f.duration = 0.95;
      break;
    }
  }

  private spawnShockwave(x: number, y: number, maxR: number, color: string, duration: number): void {
    for (const w of this.shockwaves) {
      if (w.active) continue;
      w.active = true;
      w.x = x;
      w.y = y;
      w.maxR = maxR;
      w.color = color;
      w.age = 0;
      w.duration = duration;
      break;
    }
  }

  private spawnConsumedGhost(item: ActiveItem): void {
    for (const g of this.ghosts) {
      if (g.active) continue;
      g.active = true;
      g.kind = item.kind;
      g.tier = item.tier;
      g.size = item.size;
      g.x = item.x;
      g.y = item.y;
      g.targetX = this.playerX;
      g.targetY = this.playerY;
      g.age = 0;
      g.duration = 0.34;
      break;
    }
  }

  private updateVfxPools(dt: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      if (p.age >= p.duration) p.active = false;
    }
    for (const f of this.floatTexts) {
      if (!f.active) continue;
      f.age += dt;
      f.y += f.vy * dt;
      f.vy *= 0.95;
      if (f.age >= f.duration) f.active = false;
    }
    for (const w of this.shockwaves) {
      if (!w.active) continue;
      w.age += dt;
      if (w.age >= w.duration) w.active = false;
    }
    for (const g of this.ghosts) {
      if (!g.active) continue;
      g.age += dt;
      if (g.age >= g.duration) g.active = false;
    }
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // 屏幕震动（decaying trauma^2）
    if (this.trauma > 0) {
      const shake = this.trauma * this.trauma * 14;
      ctx.translate((Math.random() * 2 - 1) * shake, (Math.random() * 2 - 1) * shake);
    }

    // 场景镜头微缩放转场
    const currentScene = this.currentScene;
    if (this.transitionActive) {
      const zoomDip = Math.sin(this.transitionProgress * Math.PI) * 0.08;
      ctx.translate(this.width * 0.5, this.height * 0.5);
      ctx.scale(1 - zoomDip, 1 - zoomDip);
      ctx.translate(-this.width * 0.5, -this.height * 0.5);
    }

    drawSceneBackground(ctx, currentScene, this.width, this.height, this.worldTime);

    if (this.phase !== 'title') {
      // 绘制食物与道具（带入场弹跳与临近消失淡出）
      for (const item of this.items) {
        const spawnScale = item.age < 0.35 ? Math.sin((item.age / 0.35) * Math.PI * 0.5) * 1.08 : 1;
        const fadeRemaining = item.life - item.age;
        const fadeScale = fadeRemaining < 1.0 ? Math.max(0, fadeRemaining) : 1;
        const bob = Math.sin(this.worldTime * 3.5 + item.bobSeed) * 2.5;
        drawGameItem(
          ctx,
          item.kind,
          item.x,
          item.y + bob,
          item.size,
          item.tier,
          this.worldTime,
          spawnScale * fadeScale
        );
      }

      // 被吃掉的收缩吸收动画残影
      for (const g of this.ghosts) {
        if (!g.active) continue;
        const p = g.age / g.duration;
        const gx = g.x + (this.playerX - g.x) * p;
        const gy = g.y + (this.playerY - g.y) * p;
        drawGameItem(ctx, g.kind, gx, gy, g.size, g.tier, this.worldTime, Math.max(0.1, 1 - p));
      }

      // 冲击波（EMP / 奖杯 / 炸弹 / 连击）
      for (const w of this.shockwaves) {
        if (!w.active) continue;
        const p = w.age / w.duration;
        ctx.save();
        ctx.strokeStyle = w.color;
        ctx.globalAlpha = Math.max(0, 1 - p);
        ctx.lineWidth = 4 * (1 - p) + 1;
        ctx.beginPath();
        ctx.arc(w.x, w.y, w.maxR * p, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 连击环绕光环（当连击 >= 2 且处于连击窗口内）
      if (this.comboCount >= 2 && this.comboTimer > 0 && !this.bombSequenceActive) {
        this.drawComboAura(ctx);
      }

      // 玩家 Q 版游泳小人
      const swimPitch = Math.max(-0.26, Math.min(0.26, this.playerVy * 0.0008));
      drawChibiCharacter(ctx, {
        id: this.characterId,
        x: this.playerX,
        y: this.playerY,
        scale: 1.05,
        facing: this.playerFacing,
        pitch: swimPitch,
        state: this.playerState,
        time: this.worldTime,
        movePhase: this.movePhase,
        switchPop: this.switchPopProgress,
      });

      // 粒子
      for (const p of this.particles) {
        if (!p.active) continue;
        const alpha = Math.max(0, 1 - p.age / p.duration);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.5 + 0.5 * alpha), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 飘分文字
      for (const f of this.floatTexts) {
        if (!f.active) continue;
        const p = f.age / f.duration;
        const alpha = p < 0.7 ? 1 : Math.max(0, (1 - p) / 0.3);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(f.x, f.y);
        ctx.scale(f.scale, f.scale);
        ctx.textAlign = 'center';
        ctx.font = '700 22px Fredoka, "Yuanti SC", "PingFang SC", sans-serif';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.strokeText(f.text, 0, 0);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, 0, 0);

        if (f.subText) {
          ctx.font = '700 13px Nunito, "PingFang SC", sans-serif';
          ctx.lineWidth = 3;
          ctx.strokeText(f.subText, 0, 18);
          ctx.fillStyle = '#FEF08A';
          ctx.fillText(f.subText, 0, 18);
        }
        ctx.restore();
      }

      // 连击特效徽章（顶部居中动态连击计数器 + 衰减进度条）
      if (this.comboCount >= 2 && this.comboTimer > 0 && !this.bombSequenceActive) {
        this.drawComboBadge(ctx);
      }

      // 触屏虚拟摇杆提示（仅按住拖动时显示）
      if (this.pointerActive) {
        this.drawTouchJoystick(ctx);
      }
    } else {
      // 主界面舞台：精确计算顶部标题与底部选角栏之间的开阔安全区，避免 UI 遮挡角色
      const topReserved = this.width < 640 ? 108 : 124;
      const bottomReserved = this.width < 640 ? 290 : 235;
      const safeHeight = Math.max(160, this.height - topReserved - bottomReserved);
      const stageCenterY = topReserved + safeHeight * 0.5;
      const titleScale = Math.max(1.05, Math.min(1.62, (safeHeight * 0.78) / 98));
      drawChibiCharacter(ctx, {
        id: this.characterId,
        x: this.width * 0.5,
        y: stageCenterY,
        scale: titleScale,
        facing: 1,
        pitch: 0,
        state: 'idle',
        time: this.worldTime,
        switchPop: this.switchPopProgress,
      });
    }

    // 场景平滑转场帘幕特效（淡入淡出 + 柔和主题粒子流光）
    if (this.transitionActive) {
      const curtainAlpha = Math.sin(this.transitionProgress * Math.PI);
      const nextSceneCfg = SCENES[this.nextSceneId];
      ctx.save();
      ctx.fillStyle = `rgba(9, 15, 30, ${(curtainAlpha * 0.65).toFixed(3)})`;
      ctx.fillRect(0, 0, this.width, this.height);

      // 扫过画面的梦幻粒子波纹
      for (let i = 0; i < 18; i++) {
        const px = ((this.transitionProgress * 1.4 - i * 0.04) * this.width) % (this.width + 80) - 40;
        const py = ((i * 79) % this.height);
        ctx.fillStyle = nextSceneCfg.accentColor;
        ctx.globalAlpha = curtainAlpha * 0.7;
        ctx.beginPath();
        ctx.arc(px, py, 6 + (i % 4) * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.restore();
  }

  private drawComboAura(ctx: CanvasRenderingContext2D): void {
    const ratio = Math.min(1, this.comboTimer / 2.6);
    const hue = (this.worldTime * 190 + this.comboCount * 35) % 360;
    const primaryColor =
      this.comboCount >= 7
        ? `hsl(${hue}, 96%, 72%)`
        : this.comboCount >= 4
        ? '#FB7185'
        : '#FDE047';
    const baseRadius = 56 + Math.min(18, this.comboCount * 2.5);

    ctx.save();
    ctx.translate(this.playerX, this.playerY);
    ctx.globalAlpha = 0.25 + 0.55 * ratio;

    // 柔和能量光晕
    const aura = ctx.createRadialGradient(0, 0, baseRadius * 0.25, 0, 0, baseRadius * 1.2);
    aura.addColorStop(0, 'rgba(255, 255, 255, 0)');
    aura.addColorStop(0.65, this.comboCount >= 4 ? 'rgba(251, 113, 133, 0.28)' : 'rgba(253, 224, 71, 0.26)');
    aura.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, baseRadius * 1.2, 0, Math.PI * 2);
    ctx.fill();

    // 旋转虚线连击光环
    ctx.save();
    ctx.rotate(this.worldTime * (2.2 + Math.min(2.4, this.comboCount * 0.25)));
    ctx.strokeStyle = primaryColor;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, baseRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 环绕闪烁星芒微粒
    const orbCount = Math.min(7, this.comboCount);
    for (let i = 0; i < orbCount; i++) {
      const a = this.worldTime * 3.4 + (i * Math.PI * 2) / orbCount;
      const ox = Math.cos(a) * baseRadius;
      const oy = Math.sin(a) * baseRadius;
      const r = 3.2 + Math.sin(this.worldTime * 10 + i) * 1.1;
      ctx.fillStyle = i % 2 === 0 ? '#FFFFFF' : primaryColor;
      ctx.beginPath();
      ctx.arc(ox, oy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawComboBadge(ctx: CanvasRenderingContext2D): void {
    const ratio = Math.min(1, this.comboTimer / 2.6);
    const popPhase = this.comboPopTimer > 0 ? 1 - this.comboPopTimer / 0.36 : 1;
    const popScale = 1 + Math.sin(popPhase * Math.PI) * 0.26;
    const badgeY = this.bannerText ? 116 : 82;
    const hue = (this.worldTime * 220) % 360;
    const textColor =
      this.comboCount >= 7
        ? `hsl(${hue}, 96%, 76%)`
        : this.comboCount >= 4
        ? '#FDA4AF'
        : '#FEF08A';

    ctx.save();
    ctx.translate(this.width * 0.5, badgeY);
    ctx.scale(popScale, popScale);
    ctx.globalAlpha = Math.min(1, ratio * 2.2);

    ctx.textAlign = 'center';
    ctx.font = '700 24px Fredoka, "Yuanti SC", "PingFang SC", sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.88)';
    const label = `${this.comboCount} 连击!`;
    ctx.strokeText(label, 0, 0);
    ctx.fillStyle = textColor;
    ctx.fillText(label, 0, 0);

    // 连击余量进度条
    const barW = 86;
    const barH = 5;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.beginPath();
    ctx.roundRect(-barW * 0.5, 8, barW, barH, 3);
    ctx.fill();

    ctx.fillStyle = textColor;
    ctx.beginPath();
    ctx.roundRect(-barW * 0.5, 8, Math.max(4, barW * ratio), barH, 3);
    ctx.fill();
    ctx.restore();
  }

  private drawTouchJoystick(ctx: CanvasRenderingContext2D): void {
    const dx = this.pointerCurrX - this.pointerOriginX;
    const dy = this.pointerCurrY - this.pointerOriginY;
    const dist = Math.hypot(dx, dy);
    const maxR = 46;
    const kx = dist > maxR ? this.pointerOriginX + (dx / dist) * maxR : this.pointerCurrX;
    const ky = dist > maxR ? this.pointerOriginY + (dy / dist) * maxR : this.pointerCurrY;

    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(this.pointerOriginX, this.pointerOriginY, maxR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.beginPath();
    ctx.arc(kx, ky, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private emitHud(): void {
    this.onHudUpdate({
      phase: this.phase,
      score: this.score,
      sceneId: this.currentScene,
      characterId: this.characterId,
      empRemaining: this.empTimer,
      trophyStacks: this.trophyStacks,
      bannerText: this.bannerText,
      muted: soundEngine.isMuted(),
      stats: this.frozenStats,
    });
  }
}
