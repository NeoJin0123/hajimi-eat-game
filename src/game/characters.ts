import dafeiyuSwimUrl from '../assets/web/dafeiyu_swim_1795786204805.jpg';
import jiqimaoSwimUrl from '../assets/web/jiqimao_swim_v3_1795786301439.jpg';
import fangyulongSwimUrl from '../assets/web/fangyulong_swim_v2_1795786271706.jpg';
import fenghaorenSwimUrl from '../assets/web/fenghaoren_swim_1795786207468.jpg';

import dafeiyuIdleUrl from '../assets/web/1000012953_4K_refined_f6cc4994.png';
import jiqimaoIdleUrl from '../assets/web/1000012960_4K_refined_a8ea71fe.png';
import fangyulongIdleUrl from '../assets/web/1000012962_4K_refined_6cc76bdb.png';
import fenghaorenIdleUrl from '../assets/web/1000012961_4K_refined_4ef88aeb.png';

import dafeiyuBombedUrl from '../assets/web/dafeiyu_bombed_1795786210440.jpg';
import jiqimaoBombedUrl from '../assets/web/jiqimao_bombed_1795786210418.jpg';
import fangyulongBombedUrl from '../assets/web/fangyulong_bombed_1795786248449.jpg';
import fenghaorenBombedUrl from '../assets/web/fenghaoren_bombed_1795786212260.jpg';

import dafeiyuEmpUrl from '../assets/web/dafeiyu_emp_1795786214869.jpg';
import jiqimaoEmpUrl from '../assets/web/jiqimao_emp_1795786215603.jpg';
import fangyulongEmpUrl from '../assets/web/fangyulong_emp_1795786215502.jpg';
import fenghaorenEmpUrl from '../assets/web/fenghaoren_emp_1795786214447.jpg';

import { CharacterId } from './constants';

export type CharacterAnimState = 'idle' | 'move' | 'eat' | 'bonus' | 'ko' | 'emp';
type SpritePoseKey = 'idle' | 'swim' | 'bombed' | 'emp';

export interface CharacterRenderParams {
  id: CharacterId;
  x: number;
  y: number;
  scale?: number;
  facing?: 1 | -1; // 1 = 右, -1 = 左
  pitch?: number; // 游泳俯仰角（弧度）
  state: CharacterAnimState;
  time: number; // 秒
  movePhase?: number; // 根据移动距离同步推进的游泳划水相位
  switchPop?: number; // 0..1 切换角色登场弹跳进度
}

interface SpriteSourceSpec {
  url: string;
  transparentSource: boolean;
}

const SPRITE_SOURCES: Record<CharacterId, Record<SpritePoseKey, SpriteSourceSpec>> = {
  dafeiyu: {
    idle: { url: dafeiyuIdleUrl, transparentSource: true },
    swim: { url: dafeiyuSwimUrl, transparentSource: false },
    bombed: { url: dafeiyuBombedUrl, transparentSource: false },
    emp: { url: dafeiyuEmpUrl, transparentSource: false },
  },
  jiqimao: {
    idle: { url: jiqimaoIdleUrl, transparentSource: true },
    swim: { url: jiqimaoSwimUrl, transparentSource: false },
    bombed: { url: jiqimaoBombedUrl, transparentSource: false },
    emp: { url: jiqimaoEmpUrl, transparentSource: false },
  },
  fangyulong: {
    idle: { url: fangyulongIdleUrl, transparentSource: true },
    swim: { url: fangyulongSwimUrl, transparentSource: false },
    bombed: { url: fangyulongBombedUrl, transparentSource: false },
    emp: { url: fangyulongEmpUrl, transparentSource: false },
  },
  fenghaoren: {
    idle: { url: fenghaorenIdleUrl, transparentSource: true },
    swim: { url: fenghaorenSwimUrl, transparentSource: false },
    bombed: { url: fenghaorenBombedUrl, transparentSource: false },
    emp: { url: fenghaorenEmpUrl, transparentSource: false },
  },
};

interface ProcessedSprite {
  canvas: HTMLCanvasElement;
  cropX: number;
  cropY: number;
  cropW: number;
  cropH: number;
  sqrtArea: number;
}

const spriteCache = new Map<string, ProcessedSprite>();
const loadingStarted = new Set<string>();
const readyListeners = new Set<() => void>();

function cacheKey(id: CharacterId, pose: SpritePoseKey): string {
  return `${id}:${pose}`;
}

export function onSpritesReady(cb: () => void): () => void {
  readyListeners.add(cb);
  return () => readyListeners.delete(cb);
}

export function preloadCharacterSprites(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  (Object.keys(SPRITE_SOURCES) as CharacterId[]).forEach((id) => {
    (Object.keys(SPRITE_SOURCES[id]) as SpritePoseKey[]).forEach((pose) => {
      const key = cacheKey(id, pose);
      if (loadingStarted.has(key) || spriteCache.has(key)) return;
      loadingStarted.add(key);

      const spec = SPRITE_SOURCES[id][pose];
      if (spec.transparentSource && typeof createImageBitmap === 'function') {
        fetch(spec.url)
          .then((res) => res.blob())
          .then((blob) =>
            createImageBitmap(blob, {
              resizeWidth: 384,
              resizeHeight: 384,
              resizeQuality: 'high',
            })
          )
          .then((bitmap) => {
            try {
              const processed = processTransparentSource(bitmap);
              if (processed) {
                spriteCache.set(key, processed);
                readyListeners.forEach((fn) => fn());
              }
            } finally {
              bitmap.close();
            }
          })
          .catch(() => {
            loadViaImageElement(key, spec);
          });
      } else {
        loadViaImageElement(key, spec);
      }
    });
  });
}

function loadViaImageElement(key: string, spec: SpriteSourceSpec): void {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const processed = spec.transparentSource
      ? processTransparentSource(img)
      : removeGreenScreenWithBfs(img);
    img.src = '';
    if (processed) {
      spriteCache.set(key, processed);
      readyListeners.forEach((fn) => fn());
    }
  };
  img.src = spec.url;
}

/**
 * 直接裁剪用户上传的透明底 PNG 立绘并生成高精离屏缓存
 */
function processTransparentSource(source: CanvasImageSource): ProcessedSprite | null {
  const size = 384;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const ctx = off.getContext('2d');
  if (!ctx) return null;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, size, size);

  const imgData = ctx.getImageData(0, 0, size, size);
  const data = imgData.data;
  let minX = size;
  let minY = size;
  let maxX = 0;
  let maxY = 0;
  let opaqueCount = 0;

  for (let i = 0; i < size * size; i++) {
    const alpha = data[i * 4 + 3];
    if (alpha > 12) {
      if (alpha > 128) opaqueCount++;
      const cx = i % size;
      const cy = (i - cx) / size;
      if (cx < minX) minX = cx;
      if (cx > maxX) maxX = cx;
      if (cy < minY) minY = cy;
      if (cy > maxY) maxY = cy;
    }
  }

  if (maxX <= minX || maxY <= minY) {
    return { canvas: off, cropX: 0, cropY: 0, cropW: size, cropH: size, sqrtArea: size * 0.5 };
  }
  const pad = 2;
  const cropX = Math.max(0, minX - pad);
  const cropY = Math.max(0, minY - pad);
  const cropW = Math.min(size - cropX, maxX - minX + pad * 2);
  const cropH = Math.min(size - cropY, maxY - minY + pad * 2);
  const sqrtArea = Math.max(48, Math.sqrt(Math.max(1, opaqueCount)));
  return { canvas: off, cropX, cropY, cropW, cropH, sqrtArea };
}

/**
 * 边缘连通 BFS 绿幕抠图 + 闭合区域纯绿幕清理 + 边缘抗锯齿去溢色（Despill）
 */
function removeGreenScreenWithBfs(img: HTMLImageElement): ProcessedSprite | null {
  const size = 384;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const ctx = off.getContext('2d');
  if (!ctx) return null;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, size, size);
  const imgData = ctx.getImageData(0, 0, size, size);
  const data = imgData.data;
  const total = size * size;
  const visited = new Uint8Array(total);
  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const isGreenBg = (idx: number): boolean => {
    const p = idx * 4;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    const maxRB = r > b ? r : b;
    return g > 95 && g - maxRB > 32;
  };

  for (let x = 0; x < size; x++) {
    const top = x;
    if (isGreenBg(top) && !visited[top]) {
      visited[top] = 1;
      queue[tail++] = top;
    }
    const bot = (size - 1) * size + x;
    if (isGreenBg(bot) && !visited[bot]) {
      visited[bot] = 1;
      queue[tail++] = bot;
    }
  }
  for (let y = 0; y < size; y++) {
    const left = y * size;
    if (isGreenBg(left) && !visited[left]) {
      visited[left] = 1;
      queue[tail++] = left;
    }
    const right = y * size + (size - 1);
    if (isGreenBg(right) && !visited[right]) {
      visited[right] = 1;
      queue[tail++] = right;
    }
  }

  while (head < tail) {
    const curr = queue[head++];
    isBg[curr] = 1;
    const cx = curr % size;
    const cy = (curr - cx) / size;

    if (cx > 0) {
      const n = curr - 1;
      if (!visited[n] && isGreenBg(n)) {
        visited[n] = 1;
        queue[tail++] = n;
      }
    }
    if (cx < size - 1) {
      const n = curr + 1;
      if (!visited[n] && isGreenBg(n)) {
        visited[n] = 1;
        queue[tail++] = n;
      }
    }
    if (cy > 0) {
      const n = curr - size;
      if (!visited[n] && isGreenBg(n)) {
        visited[n] = 1;
        queue[tail++] = n;
      }
    }
    if (cy < size - 1) {
      const n = curr + size;
      if (!visited[n] && isGreenBg(n)) {
        visited[n] = 1;
        queue[tail++] = n;
      }
    }
  }

  // 清除发丝、裙摆、饰品等闭合镂空区域内的荧光绿幕残余
  const isPureNeonGreen = (idx: number): boolean => {
    const p = idx * 4;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    const maxRB = r > b ? r : b;
    return g > 130 && g - maxRB > 55;
  };

  for (let i = 0; i < total; i++) {
    if (!isBg[i] && isPureNeonGreen(i)) {
      isBg[i] = 1;
    }
  }

  let minX = size;
  let minY = size;
  let maxX = 0;
  let maxY = 0;
  let opaqueCount = 0;

  for (let i = 0; i < total; i++) {
    const p = i * 4;
    if (isBg[i]) {
      data[p + 3] = 0;
      continue;
    }

    const cx = i % size;
    const cy = (i - cx) / size;
    let minDistToBg = 99;
    for (let dy = -2; dy <= 2; dy++) {
      const ny = cy + dy;
      if (ny < 0 || ny >= size) continue;
      for (let dx = -2; dx <= 2; dx++) {
        const nx = cx + dx;
        if (nx < 0 || nx >= size) continue;
        if (isBg[ny * size + nx]) {
          const d = Math.abs(dx) + Math.abs(dy);
          if (d < minDistToBg) minDistToBg = d;
        }
      }
    }

    if (minDistToBg <= 2) {
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const maxRB = Math.max(r, b);
      if (g > maxRB) {
        const excess = g - maxRB;
        data[p + 1] = Math.min(g, Math.round((r + b) * 0.52));
        if (minDistToBg === 1) {
          data[p + 3] = Math.max(25, 255 - Math.round(excess * 2.2));
        }
      }
    }

    if (data[p + 3] > 128) opaqueCount++;
    if (cx < minX) minX = cx;
    if (cx > maxX) maxX = cx;
    if (cy < minY) minY = cy;
    if (cy > maxY) maxY = cy;
  }

  ctx.putImageData(imgData, 0, 0);

  if (maxX <= minX || maxY <= minY) {
    return { canvas: off, cropX: 0, cropY: 0, cropW: size, cropH: size, sqrtArea: size * 0.5 };
  }
  const pad = 2;
  const cropX = Math.max(0, minX - pad);
  const cropY = Math.max(0, minY - pad);
  const cropW = Math.min(size - cropX, maxX - minX + pad * 2);
  const cropH = Math.min(size - cropY, maxY - minY + pad * 2);
  const sqrtArea = Math.max(48, Math.sqrt(Math.max(1, opaqueCount)));
  return { canvas: off, cropX, cropY, cropW, cropH, sqrtArea };
}

function resolvePoseKey(state: CharacterAnimState): SpritePoseKey {
  if (state === 'ko') return 'bombed';
  if (state === 'emp') return 'emp';
  if (state === 'move' || state === 'eat' || state === 'bonus') return 'swim';
  return 'idle';
}

/**
 * 绘制精细原画级 Q 版多姿态立绘角色：
 * - idle：直接展示用户绘制的初始立绘
 * - move / eat / bonus：展示严格同画风的横版游动立绘，并结合水下波浪浮沉与转向俯仰
 * - emp：展示触电僵直呆萌立绘
 * - ko：展示被炸晕头转向立绘
 */
export function drawChibiCharacter(ctx: CanvasRenderingContext2D, params: CharacterRenderParams): void {
  preloadCharacterSprites();
  const {
    id,
    x,
    y,
    scale = 1,
    facing = 1,
    pitch = 0,
    state,
    time,
    movePhase = 0,
    switchPop = 1,
  } = params;

  ctx.save();
  ctx.translate(x, y);

  // 切换登场弹跳挤压曲线
  let popScaleX = 1;
  let popScaleY = 1;
  let popOffsetY = 0;
  if (switchPop < 1) {
    const p = switchPop;
    const bounce = Math.sin(p * Math.PI);
    popScaleX = 0.74 + 0.26 * p + bounce * 0.14;
    popScaleY = 0.74 + 0.26 * p - bounce * 0.12;
    popOffsetY = -bounce * 18;
  }

  const poseKey = resolvePoseKey(state);
  const isSwimming = poseKey === 'swim';

  // 游泳/漂浮律动（纯位图立绘弹性律动，无矢量叠画）
  const swimCycle = isSwimming ? time * 7.2 + movePhase * 1.15 : time * 2.8;
  let bobY = Math.sin(swimCycle) * (isSwimming ? 4.4 : 3.2);
  let swimTilt = Math.sin(swimCycle * 0.5) * (isSwimming ? 0.08 : 0.03) + pitch;
  let squashX = 1 + Math.cos(swimCycle) * (isSwimming ? 0.045 : 0.018);
  let squashY = 1 - Math.cos(swimCycle) * (isSwimming ? 0.038 : 0.016);
  let empJitterX = 0;
  let empJitterY = 0;

  if (state === 'eat') {
    const chomp = Math.sin(time * 24);
    squashX = 1 + chomp * 0.07;
    squashY = 1 - chomp * 0.055;
    bobY -= 2.5;
  } else if (state === 'bonus') {
    bobY = -Math.abs(Math.sin(time * 8)) * 7;
    swimTilt = Math.sin(time * 7) * 0.07;
  } else if (state === 'emp') {
    const tick = Math.floor(time * 28) % 2 === 0 ? 1 : -1;
    empJitterX = tick * 3.8;
    empJitterY = Math.cos(time * 45) * 2.2;
    bobY = 0;
    swimTilt = tick * 0.035;
  } else if (state === 'ko') {
    bobY = 7 + Math.sin(time * 2.6) * 2.2;
    swimTilt = -0.26 * facing;
  }

  ctx.translate(empJitterX, bobY + popOffsetY + empJitterY);
  ctx.scale(scale * popScaleX, scale * popScaleY);

  ctx.save();
  ctx.scale(facing, 1);
  ctx.rotate(swimTilt * facing);
  ctx.scale(squashX, squashY);

  const sprite = spriteCache.get(cacheKey(id, poseKey)) ?? spriteCache.get(cacheKey(id, 'idle'));
  if (sprite) {
    // 按不透明像素面积的平方根归一化视觉体量，确保静止立绘与横版游动/受击立绘保持统一大小
    const targetVisualMass = 56;
    const rawScale = targetVisualMass / sprite.sqrtArea;
    const clampedScale = Math.max(0.2, Math.min(0.42, rawScale));
    const drawW = sprite.cropW * clampedScale;
    const drawH = sprite.cropH * clampedScale;
    if (state === 'ko') {
      ctx.globalAlpha = 0.94;
    }
    ctx.drawImage(
      sprite.canvas,
      sprite.cropX,
      sprite.cropY,
      sprite.cropW,
      sprite.cropH,
      -drawW * 0.5,
      -drawH * 0.5,
      drawW,
      drawH
    );
  }

  ctx.restore();
  ctx.restore();
}
