import cavernBgUrl from '../assets/web/cavern_bg_1795789342742.jpg';
import libraryBgUrl from '../assets/web/library_bg_1795789342079.jpg';
import { ItemKind, SCENES, SceneId } from './constants';
import { FoodTier } from './rules';

let cachedBgKey = '';
let cachedBgGrad: CanvasGradient | null = null;

const sceneBgImages: Partial<Record<'cavern' | 'library', HTMLImageElement>> = {};
let bgPreloadStarted = false;

export function preloadSceneBackgrounds(): void {
  if (bgPreloadStarted || typeof window === 'undefined') return;
  bgPreloadStarted = true;
  const entries: Array<['cavern' | 'library', string]> = [
    ['cavern', cavernBgUrl],
    ['library', libraryBgUrl],
  ];
  for (const [id, url] of entries) {
    const img = new Image();
    img.src = url;
    sceneBgImages[id] = img;
  }
}

function drawCoverBackdrop(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | undefined,
  w: number,
  h: number,
  tintColor: string
): boolean {
  if (!img || !img.complete || img.naturalWidth <= 0 || img.naturalHeight <= 0) {
    return false;
  }
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const drawW = img.naturalWidth * scale;
  const drawH = img.naturalHeight * scale;
  const dx = (w - drawW) * 0.5;
  const dy = (h - drawH) * 0.5;
  ctx.drawImage(img, dx, dy, drawW, drawH);

  // 轻度压暗与柔光晕角，确保前景食物、炸弹与 Q 版角色轮廓清晰醒目
  ctx.fillStyle = tintColor;
  ctx.fillRect(0, 0, w, h);
  return true;
}

// ============================================================================
// 四大动态场景背景渲染（多层次、流畅、非静态贴图）
// ============================================================================
export function drawSceneBackground(
  ctx: CanvasRenderingContext2D,
  sceneId: SceneId,
  width: number,
  height: number,
  time: number
): void {
  const cfg = SCENES[sceneId];
  const key = `${sceneId}:${Math.round(width)}:${Math.round(height)}`;
  if (key !== cachedBgKey || !cachedBgGrad) {
    cachedBgKey = key;
    cachedBgGrad = ctx.createLinearGradient(0, 0, 0, height);
    cachedBgGrad.addColorStop(0, cfg.bgTop);
    cachedBgGrad.addColorStop(1, cfg.bgBottom);
  }
  ctx.fillStyle = cachedBgGrad;
  ctx.fillRect(0, 0, width, height);

  if (sceneId === 'aquarium') {
    drawAquariumLayer(ctx, width, height, time);
  } else if (sceneId === 'space') {
    drawSpaceLayer(ctx, width, height, time);
  } else if (sceneId === 'cavern') {
    drawCavernLayer(ctx, width, height, time);
  } else {
    drawLibraryLayer(ctx, width, height, time);
  }
}

function drawAquariumLayer(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void {
  // 顶部柔和阳光水波光柱（轻量半透明光束，不每帧重建渐变）
  ctx.save();
  ctx.fillStyle = 'rgba(125, 211, 252, 0.065)';
  for (let i = 0; i < 5; i++) {
    const x = w * (0.14 + i * 0.19) + Math.sin(t * 0.7 + i) * 28;
    ctx.beginPath();
    ctx.moveTo(x - 30, 0);
    ctx.lineTo(x + 40, 0);
    ctx.lineTo(x + 120, h * 0.8);
    ctx.lineTo(x + 10, h * 0.8);
    ctx.closePath();
    ctx.fill();
  }

  // 底部摇曳海草剪影
  ctx.fillStyle = 'rgba(16, 185, 129, 0.22)';
  for (let i = 0; i < 12; i++) {
    const baseX = (w / 11) * i;
    const sway = Math.sin(t * 1.6 + i * 0.9) * 18;
    const kelpH = 70 + (i % 3) * 32;
    ctx.beginPath();
    ctx.moveTo(baseX - 10, h);
    ctx.quadraticCurveTo(baseX + sway * 0.5, h - kelpH * 0.5, baseX + sway, h - kelpH);
    ctx.quadraticCurveTo(baseX + 14 + sway * 0.5, h - kelpH * 0.5, baseX + 12, h);
    ctx.closePath();
    ctx.fill();
  }

  // 上浮气泡（双层视差）
  for (let i = 0; i < 24; i++) {
    const seed = i * 137.5;
    const speed = 22 + (i % 5) * 9;
    const bx = ((seed * 3.1) % w) + Math.sin(t * 1.4 + i) * 10;
    const by = h - (((t * speed + seed * 5) % (h + 60)) - 30);
    const r = 3 + (i % 4) * 2.8;
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.42)';
    ctx.fillStyle = 'rgba(186, 230, 253, 0.10)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawSpaceLayer(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void {
  ctx.save();
  // 漂移星云光晕
  const neb1X = w * 0.28 + Math.sin(t * 0.25) * 40;
  const neb1Y = h * 0.32 + Math.cos(t * 0.2) * 25;
  const g1 = ctx.createRadialGradient(neb1X, neb1Y, 10, neb1X, neb1Y, Math.max(w, h) * 0.38);
  g1.addColorStop(0, 'rgba(168, 85, 247, 0.22)');
  g1.addColorStop(1, 'rgba(168, 85, 247, 0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, w, h);

  const neb2X = w * 0.72 + Math.cos(t * 0.22) * 35;
  const neb2Y = h * 0.65 + Math.sin(t * 0.18) * 30;
  const g2 = ctx.createRadialGradient(neb2X, neb2Y, 10, neb2X, neb2Y, Math.max(w, h) * 0.34);
  g2.addColorStop(0, 'rgba(56, 189, 248, 0.18)');
  g2.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, w, h);

  // 柔和旋转行星剪影
  ctx.save();
  ctx.translate(w * 0.82, h * 0.22);
  ctx.fillStyle = 'rgba(192, 132, 252, 0.18)';
  ctx.beginPath();
  ctx.arc(0, 0, 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(244, 114, 182, 0.25)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 62, 14, -0.25, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // 闪烁星河
  for (let i = 0; i < 42; i++) {
    const sx = ((i * 193.7 + t * (4 + (i % 3) * 3)) % (w + 20)) - 10;
    const sy = (i * 89.3) % h;
    const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.5 + i));
    ctx.fillStyle = `rgba(248, 250, 252, ${alpha.toFixed(2)})`;
    const r = i % 5 === 0 ? 2.2 : 1.3;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCavernLayer(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void {
  preloadSceneBackgrounds();
  ctx.save();
  const hasArtwork = drawCoverBackdrop(
    ctx,
    sceneBgImages.cavern,
    w,
    h,
    'rgba(22, 9, 10, 0.24)'
  );

  // 底部熔岩脉动暖光
  const pulse = (hasArtwork ? 0.14 : 0.24) + 0.07 * Math.sin(t * 2.2);
  const lava = ctx.createLinearGradient(0, h * 0.65, 0, h);
  lava.addColorStop(0, 'rgba(249, 115, 22, 0)');
  lava.addColorStop(1, `rgba(239, 68, 68, ${pulse.toFixed(2)})`);
  ctx.fillStyle = lava;
  ctx.fillRect(0, h * 0.65, w, h * 0.35);

  if (!hasArtwork) {
    ctx.fillStyle = 'rgba(20, 10, 12, 0.55)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    const spikes = 9;
    for (let i = 0; i <= spikes; i++) {
      const sx = (w / spikes) * i;
      const sy = i % 2 === 0 ? 22 : 68 + (i % 3) * 18;
      ctx.lineTo(sx, sy);
    }
    ctx.lineTo(w, 0);
    ctx.closePath();
    ctx.fill();
  }

  // 上浮余烬与晶簇微光粒子
  for (let i = 0; i < 28; i++) {
    const fx = ((i * 161.8) % w) + Math.sin(t * 1.15 + i) * 26;
    const fy = h - (((t * (16 + (i % 4) * 5) + i * 73) % (h + 24)));
    const glow = 0.35 + 0.45 * Math.sin(t * 4 + i * 1.7);
    ctx.fillStyle = i % 2 === 0 ? `rgba(253, 224, 71, ${glow})` : `rgba(249, 115, 22, ${glow})`;
    ctx.beginPath();
    ctx.arc(fx, fy, i % 3 === 0 ? 2.8 : 1.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawLibraryLayer(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void {
  preloadSceneBackgrounds();
  ctx.save();
  const hasArtwork = drawCoverBackdrop(
    ctx,
    sceneBgImages.library,
    w,
    h,
    'rgba(24, 15, 10, 0.28)'
  );

  if (!hasArtwork) {
    ctx.fillStyle = 'rgba(24, 14, 9, 0.42)';
    const cols = 6;
    const shelfW = w / cols;
    for (let c = 0; c < cols; c++) {
      ctx.fillRect(c * shelfW + 10, 40, 8, h - 40);
      for (let row = 1; row <= 4; row++) {
        ctx.fillRect(c * shelfW, row * (h * 0.22), shelfW, 6);
      }
    }
  }

  // 暖光呼吸灯束
  const breath = 0.13 + 0.05 * Math.sin(t * 1.5);
  for (const px of [w * 0.24, w * 0.76]) {
    const glow = ctx.createRadialGradient(px, h * 0.26, 10, px, h * 0.26, Math.max(w, h) * 0.32);
    glow.addColorStop(0, `rgba(251, 191, 36, ${breath.toFixed(2)})`);
    glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
  }

  // 缓慢漂浮金尘微粒
  for (let i = 0; i < 30; i++) {
    const dx = ((i * 149 + t * 8) % (w + 20)) - 10;
    const dy = ((i * 97 + Math.sin(t * 0.9 + i) * 18) % h);
    const alpha = 0.22 + 0.38 * (0.5 + 0.5 * Math.sin(t * 2 + i));
    ctx.fillStyle = `rgba(253, 230, 138, ${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(dx, dy, i % 4 === 0 ? 2.4 : 1.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ============================================================================
// 食物与特殊道具绘制（严格依 size 缩放 + 金色/炫彩流光特效）
// ============================================================================
export function drawGameItem(
  ctx: CanvasRenderingContext2D,
  kind: ItemKind,
  x: number,
  y: number,
  size: number,
  tier: FoodTier,
  time: number,
  scaleAnim = 1
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scaleAnim, scaleAnim);

  const r = size * 0.5;

  // 特效光环（金色 t >= 0.70 / 炫彩 t >= 0.90 / 奖杯闪耀）
  if (kind === 'trophy') {
    drawAuraRing(ctx, r * 1.45, 'rainbow', time, true);
  } else if (tier === 'rainbow') {
    drawAuraRing(ctx, r * 1.42, 'rainbow', time, false);
  } else if (tier === 'gold') {
    drawAuraRing(ctx, r * 1.32, 'gold', time, false);
  } else if (kind === 'bomb') {
    // 危险提示红圈
    const pulse = 0.25 + 0.2 * Math.sin(time * 9);
    ctx.strokeStyle = `rgba(248, 113, 113, ${pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2);
    ctx.stroke();
  } else if (kind === 'emp') {
    // 蓝白电圈
    const pulse = 0.3 + 0.25 * Math.sin(time * 11);
    ctx.strokeStyle = `rgba(56, 189, 248, ${pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.18, 0, Math.PI * 2);
    ctx.stroke();
  }

  switch (kind) {
    case 'rice':
      drawRiceBowl(ctx, r);
      break;
    case 'yarn':
      drawYarnBall(ctx, r);
      break;
    case 'coin':
      drawGoldCoin(ctx, r, time);
      break;
    case 'book':
      drawBookItem(ctx, r);
      break;
    case 'bomb':
      drawBombItem(ctx, r, time);
      break;
    case 'emp':
      drawEmpItem(ctx, r, time);
      break;
    case 'trophy':
      drawTrophyItem(ctx, r, time);
      break;
  }

  // 高分流光表面高光掠过
  if ((tier === 'gold' || tier === 'rainbow') && kind !== 'bomb' && kind !== 'emp') {
    ctx.save();
    const angle = time * 3.5;
    const sx = Math.cos(angle) * r * 0.65;
    const sy = Math.sin(angle) * r * 0.65;
    ctx.fillStyle = tier === 'rainbow' ? '#FFFFFF' : '#FEF08A';
    ctx.beginPath();
    ctx.arc(sx, sy, Math.max(1.8, r * 0.14), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function drawAuraRing(
  ctx: CanvasRenderingContext2D,
  radius: number,
  mode: 'gold' | 'rainbow',
  time: number,
  isTrophy: boolean
): void {
  ctx.save();
  ctx.rotate(time * (mode === 'rainbow' ? 2.4 : 1.4));
  const grad = ctx.createRadialGradient(0, 0, radius * 0.2, 0, 0, radius);
  if (mode === 'rainbow' && !isTrophy) {
    const hue = (time * 140) % 360;
    grad.addColorStop(0, `hsla(${hue}, 95%, 70%, 0.55)`);
    grad.addColorStop(0.55, `hsla(${(hue + 120) % 360}, 95%, 65%, 0.35)`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
  } else {
    grad.addColorStop(0, 'rgba(253, 224, 71, 0.55)');
    grad.addColorStop(0.6, 'rgba(245, 158, 11, 0.28)');
    grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  // 旋转描边流光
  ctx.lineWidth = mode === 'rainbow' ? 2.5 : 2;
  if (mode === 'rainbow' && !isTrophy) {
    const hue = (time * 180) % 360;
    ctx.strokeStyle = `hsla(${hue}, 95%, 72%, 0.9)`;
  } else {
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
  }
  ctx.setLineDash([radius * 0.45, radius * 0.28]);
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawRiceBowl(ctx: CanvasRenderingContext2D, r: number): void {
  ctx.lineWidth = Math.max(1.6, r * 0.09);
  ctx.strokeStyle = '#0F172A';

  // 白米饭堆
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(0, -r * 0.12, r * 0.72, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 米粒质感点
  ctx.fillStyle = '#CBD5E1';
  ctx.beginPath();
  ctx.arc(-r * 0.22, -r * 0.38, r * 0.08, 0, Math.PI * 2);
  ctx.arc(r * 0.18, -r * 0.44, r * 0.08, 0, Math.PI * 2);
  ctx.fill();

  // 瓷碗
  ctx.fillStyle = '#38BDF8';
  ctx.beginPath();
  ctx.arc(0, -r * 0.08, r * 0.82, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 碗底圈
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(-r * 0.34, r * 0.66, r * 0.68, r * 0.16);
  ctx.strokeRect(-r * 0.34, r * 0.66, r * 0.68, r * 0.16);
}

function drawYarnBall(ctx: CanvasRenderingContext2D, r: number): void {
  ctx.lineWidth = Math.max(1.5, r * 0.09);
  ctx.strokeStyle = '#3B0764';

  const g = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r * 0.85);
  g.addColorStop(0, '#F472B6');
  g.addColorStop(1, '#A855F7');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 毛线纹理弧
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = Math.max(1.1, r * 0.06);
  ctx.beginPath();
  ctx.arc(-r * 0.15, 0, r * 0.52, -0.7, 1.4);
  ctx.moveTo(-r * 0.5, -r * 0.25);
  ctx.quadraticCurveTo(0, r * 0.1, r * 0.55, -r * 0.15);
  ctx.stroke();
}

function drawGoldCoin(ctx: CanvasRenderingContext2D, r: number, time: number): void {
  const spinX = 0.72 + 0.28 * Math.abs(Math.cos(time * 2.5));
  ctx.save();
  ctx.scale(spinX, 1);
  ctx.lineWidth = Math.max(1.6, r * 0.09);
  ctx.strokeStyle = '#78350F';

  const g = ctx.createLinearGradient(-r, -r, r, r);
  g.addColorStop(0, '#FEF08A');
  g.addColorStop(0.5, '#F59E0B');
  g.addColorStop(1, '#D97706');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#FEF9C3';
  ctx.lineWidth = Math.max(1.2, r * 0.06);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
  ctx.stroke();

  // 中心星纹
  ctx.fillStyle = '#FEF9C3';
  ctx.fillRect(-r * 0.12, -r * 0.28, r * 0.24, r * 0.56);
  ctx.restore();
}

function drawBookItem(ctx: CanvasRenderingContext2D, r: number): void {
  ctx.lineWidth = Math.max(1.5, r * 0.09);
  ctx.strokeStyle = '#431407';

  // 封面
  ctx.fillStyle = '#EA580C';
  ctx.beginPath();
  ctx.roundRect(-r * 0.68, -r * 0.78, r * 1.36, r * 1.56, r * 0.18);
  ctx.fill();
  ctx.stroke();

  // 书脊与书页白边
  ctx.fillStyle = '#FEF3C7';
  ctx.fillRect(-r * 0.34, -r * 0.76, r * 0.94, r * 0.22);
  ctx.strokeRect(-r * 0.34, -r * 0.76, r * 0.94, r * 0.22);

  // 烫金书纹
  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = Math.max(1.2, r * 0.07);
  ctx.strokeRect(-r * 0.15, -r * 0.25, r * 0.6, r * 0.72);
}

function drawBombItem(ctx: CanvasRenderingContext2D, r: number, time: number): void {
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#0F172A';

  // 炸弹球体
  const g = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r * 0.85);
  g.addColorStop(0, '#475569');
  g.addColorStop(1, '#0F172A');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, r * 0.08, r * 0.78, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 引信座与引信
  ctx.fillStyle = '#64748B';
  ctx.fillRect(-r * 0.2, -r * 0.82, r * 0.4, r * 0.22);
  ctx.strokeStyle = '#FDE047';
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.82);
  ctx.quadraticCurveTo(r * 0.3, -r * 1.1, r * 0.48, -r * 0.95);
  ctx.stroke();

  // 闪烁火花
  const sparkR = r * (0.2 + 0.08 * Math.sin(time * 24));
  ctx.fillStyle = Math.floor(time * 16) % 2 === 0 ? '#EF4444' : '#FDE047';
  ctx.beginPath();
  ctx.arc(r * 0.5, -r * 0.95, sparkR, 0, Math.PI * 2);
  ctx.fill();

  // 警示交叉符号
  ctx.strokeStyle = '#F87171';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-r * 0.24, -r * 0.12);
  ctx.lineTo(r * 0.24, r * 0.32);
  ctx.moveTo(r * 0.24, -r * 0.12);
  ctx.lineTo(-r * 0.24, r * 0.32);
  ctx.stroke();
}

function drawEmpItem(ctx: CanvasRenderingContext2D, r: number, time: number): void {
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#082F49';

  const g = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 0.82);
  g.addColorStop(0, '#E0F2FE');
  g.addColorStop(0.55, '#0284C7');
  g.addColorStop(1, '#0C4A6E');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 闪电标志
  ctx.fillStyle = Math.floor(time * 12) % 2 === 0 ? '#FFFFFF' : '#67E8F9';
  ctx.beginPath();
  ctx.moveTo(r * 0.12, -r * 0.46);
  ctx.lineTo(-r * 0.26, r * 0.05);
  ctx.lineTo(0, r * 0.05);
  ctx.lineTo(-r * 0.14, r * 0.48);
  ctx.lineTo(r * 0.26, -r * 0.04);
  ctx.lineTo(0, -r * 0.04);
  ctx.closePath();
  ctx.fill();
}

function drawTrophyItem(ctx: CanvasRenderingContext2D, r: number, time: number): void {
  const bob = Math.sin(time * 5) * 2;
  ctx.save();
  ctx.translate(0, bob);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#78350F';

  // 杯耳
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(-r * 0.56, -r * 0.18, r * 0.28, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(r * 0.56, -r * 0.18, r * 0.28, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.stroke();

  // 杯身
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 2;
  const g = ctx.createLinearGradient(-r * 0.5, -r * 0.6, r * 0.5, r * 0.4);
  g.addColorStop(0, '#FEF08A');
  g.addColorStop(0.6, '#F59E0B');
  g.addColorStop(1, '#B45309');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-r * 0.55, -r * 0.55);
  ctx.lineTo(r * 0.55, -r * 0.55);
  ctx.quadraticCurveTo(r * 0.46, r * 0.25, 0, r * 0.34);
  ctx.quadraticCurveTo(-r * 0.46, r * 0.25, -r * 0.55, -r * 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 底座
  ctx.fillRect(-r * 0.14, r * 0.34, r * 0.28, r * 0.28);
  ctx.strokeRect(-r * 0.14, r * 0.34, r * 0.28, r * 0.28);
  ctx.fillStyle = '#92400E';
  ctx.fillRect(-r * 0.42, r * 0.58, r * 0.84, r * 0.22);
  ctx.strokeRect(-r * 0.42, r * 0.58, r * 0.84, r * 0.22);
  ctx.restore();
}
