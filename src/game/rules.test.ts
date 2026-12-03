import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GOLD_THRESHOLD,
  RAINBOW_THRESHOLD,
  SCENE_ORDER,
  SCENE_SWITCH_INTERVAL,
  SCORE_MAX,
  SCORE_MIN,
  SIZE_MAX,
  SIZE_MIN,
  TROPHY_MAX_STACKS,
  TROPHY_SCORE_THRESHOLD,
} from './constants';
import {
  computeEmpPenalty,
  computeFoodDriftFactor,
  computeFoodScoreGain,
  computeFoodSize,
  computeFoodTier,
  computeHitboxRadius,
  computeTrophyMultiplier,
  createSceneBag,
  normalizeScoreT,
  pickNextScene,
  pickSpawnType,
  sampleFoodScore,
  sanitizeCreditField,
} from './rules';

test('nonlinear food size decreases monotonically and respects min/max bounds', () => {
  const sMin = computeFoodSize(SCORE_MIN);
  const sMid = computeFoodSize(50);
  const sHigh = computeFoodSize(85);
  const sMax = computeFoodSize(SCORE_MAX);

  assert.equal(Math.round(sMin), SIZE_MAX);
  assert.equal(Math.round(sMax), SIZE_MIN);
  assert.ok(sMax >= 18, 'Minimum food size must never drop below 18px');
  assert.ok(sMin > sMid && sMid > sHigh && sHigh > sMax);

  // Check nonlinearity: midpoint score (t ~ 0.5) remains > 57px
  assert.ok(sMid > 57, `Expected midpoint size > 57px for nonlinear curve, got ${sMid}`);
});

test('hitbox scales strictly proportionally with rendered size', () => {
  const small = computeFoodSize(98);
  const large = computeFoodSize(5);
  assert.ok(computeHitboxRadius(small) < computeHitboxRadius(large));
  assert.ok(Math.abs(computeHitboxRadius(large) / large - 0.42) < 1e-6);
});

test('gold and rainbow tier thresholds align with normalized score t', () => {
  const justBelowGold = Math.floor(SCORE_MIN + (GOLD_THRESHOLD - 0.02) * (SCORE_MAX - SCORE_MIN));
  const atGold = Math.ceil(SCORE_MIN + GOLD_THRESHOLD * (SCORE_MAX - SCORE_MIN));
  const atRainbow = Math.ceil(SCORE_MIN + RAINBOW_THRESHOLD * (SCORE_MAX - SCORE_MIN));

  assert.equal(computeFoodTier(justBelowGold), 'normal');
  assert.equal(computeFoodTier(atGold), 'gold');
  assert.equal(computeFoodTier(atRainbow), 'rainbow');
  assert.ok(normalizeScoreT(atRainbow) >= RAINBOW_THRESHOLD);
});

test('exclusive character-food pairings trigger x2 multiplier', () => {
  assert.deepEqual(computeFoodScoreGain(40, 'dafeiyu', 'rice'), { gain: 80, isDouble: true });
  assert.deepEqual(computeFoodScoreGain(40, 'dafeiyu', 'yarn'), { gain: 40, isDouble: false });
  assert.deepEqual(computeFoodScoreGain(40, 'jiqimao', 'yarn'), { gain: 80, isDouble: true });
  assert.deepEqual(computeFoodScoreGain(40, 'fangyulong', 'coin'), { gain: 80, isDouble: true });
  assert.deepEqual(computeFoodScoreGain(40, 'fenghaoren', 'book'), { gain: 80, isDouble: true });
});

test('scene probability boosts favor matching food at ~55%', () => {
  let seed = 42;
  const deterministicRng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  let riceCount = 0;
  let foodTotal = 0;
  for (let i = 0; i < 2000; i++) {
    const kind = pickSpawnType('aquarium', 100, 0, false, deterministicRng);
    if (kind === 'rice' || kind === 'yarn' || kind === 'coin' || kind === 'book') {
      foodTotal++;
      if (kind === 'rice') riceCount++;
    }
  }
  const ratio = riceCount / foodTotal;
  assert.ok(ratio > 0.48 && ratio < 0.62, `Expected ~0.55 rice ratio in aquarium, got ${ratio}`);
});

test('trophy spawns only after threshold and respects max stack cap', () => {
  // Force special roll into trophy window (0.13 <= r < 0.165)
  const trophyRoll = () => 0.14;
  assert.notEqual(pickSpawnType('space', TROPHY_SCORE_THRESHOLD - 1, 0, false, trophyRoll), 'trophy');
  assert.equal(pickSpawnType('space', TROPHY_SCORE_THRESHOLD, 0, false, trophyRoll), 'trophy');
  assert.notEqual(pickSpawnType('space', TROPHY_SCORE_THRESHOLD, TROPHY_MAX_STACKS, false, trophyRoll), 'trophy');
  assert.notEqual(pickSpawnType('space', TROPHY_SCORE_THRESHOLD, 0, true, trophyRoll), 'trophy');

  const first = computeTrophyMultiplier(500, 0);
  assert.equal(first.nextScore, 600);
  assert.equal(first.nextStacks, 1);
  assert.equal(first.applied, true);

  const capped = computeTrophyMultiplier(500, TROPHY_MAX_STACKS);
  assert.equal(capped.applied, false);
  assert.equal(capped.nextStacks, TROPHY_MAX_STACKS);
});

test('EMP penalty deducts ~15% safely without going negative', () => {
  assert.deepEqual(computeEmpPenalty(0), { nextScore: 0, penalty: 0 });
  const res = computeEmpPenalty(200);
  assert.equal(res.penalty, 30);
  assert.equal(res.nextScore, 170);
});

test('sampleFoodScore stays within bounds and drift factor slows down high-value food', () => {
  for (let i = 0; i < 50; i++) {
    const s = sampleFoodScore();
    assert.ok(s >= SCORE_MIN && s <= SCORE_MAX);
  }
  assert.ok(computeFoodDriftFactor(95) < computeFoodDriftFactor(10));
});

test('sanitizeCreditField hides placeholders like 待填, undefined, null', () => {
  assert.equal(sanitizeCreditField('待填（BGM）'), '（来源待补充）');
  assert.equal(sanitizeCreditField(undefined), null);
  assert.equal(sanitizeCreditField('null'), null);
  assert.equal(sanitizeCreditField('CC0'), 'CC0');
});

test('scene rotation interval is 60s, trophy threshold is raised, and scene switching is pseudo-random without repeats', () => {
  assert.equal(SCENE_SWITCH_INTERVAL, 60);
  assert.ok(TROPHY_SCORE_THRESHOLD >= 500, `Expected raised trophy threshold, got ${TROPHY_SCORE_THRESHOLD}`);

  let seed = 1337;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  let current = SCENE_ORDER[0];
  let bag = createSceneBag(current, rng);
  const visited = new Set<string>([current]);

  for (let i = 0; i < 20; i++) {
    const res = pickNextScene(current, bag, rng);
    assert.notEqual(res.nextScene, current, 'Consecutive scene must never repeat');
    current = res.nextScene;
    bag = res.nextBag;
    visited.add(current);
  }

  assert.equal(visited.size, SCENE_ORDER.length, 'Pseudo-random rotation should visit all scenes');
});
