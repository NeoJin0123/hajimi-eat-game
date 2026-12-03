import { useEffect, useRef, useState } from 'react';
import { drawChibiCharacter, onSpritesReady, preloadCharacterSprites } from '../game/characters';
import { CharacterId } from '../game/constants';

interface CharacterAvatarProps {
  id: CharacterId;
  size?: number;
  className?: string;
}

export function CharacterAvatar({ id, size = 44, className = '' }: CharacterAvatarProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [spriteTick, setSpriteTick] = useState(0);

  useEffect(() => {
    preloadCharacterSprites();
    return onSpritesReady(() => setSpriteTick((t) => t + 1));
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.scale(dpr, dpr);
    drawChibiCharacter(ctx, {
      id,
      x: size * 0.5,
      y: size * 0.52,
      scale: size / 98,
      facing: 1,
      state: 'idle',
      time: 0.35,
      switchPop: 1,
    });
    ctx.restore();
  }, [id, size, spriteTick]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={`pointer-events-none shrink-0 ${className}`}
      aria-hidden="true"
    />
  );
}
