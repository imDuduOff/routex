import { createRng } from '../core/rng.js';
import { WORLD_W, WORLD_H } from './definitions.js';

export function createScenario() {
  const rivers = [];
  for (let y = 0; y <= 20; y++) rivers.push({ x: 24, y });
  for (let x = 30; x < 48; x++) rivers.push({ x, y: 15 });
  return {
    rivers,
    providers: [{ x: 4, y: 4 }, { x: 4, y: 24 }],
    receivers: [{ x: 40, y: 4 }, { x: 40, y: 24 }],
    money: 500
  };
}

export function createProceduralScenario(seed = Date.now()) {
  const normalizedSeed = (Number(seed) >>> 0) || 1;
  const rng = createRng(normalizedSeed);
  const rivers = [];
  const riverKeys = new Set();
  const addRiver = (x, y) => {
    if (x < 0 || y < 0 || x >= WORLD_W || y >= WORLD_H) return;
    const key = `${x},${y}`;
    if (riverKeys.has(key)) return;
    riverKeys.add(key);
    rivers.push({ x, y });
  };
  const verticalX = 20 + rng.int(9);
  const verticalEnd = 12 + rng.int(9);
  for (let y = 0; y <= verticalEnd; y++) addRiver(verticalX, y);
  const horizontalY = 12 + rng.int(5);
  const horizontalStart = verticalX + 6 + rng.int(4);
  for (let x = horizontalStart; x < WORLD_W; x++) addRiver(x, horizontalY);
  const sideX = 7 + rng.int(8);
  const sideStart = 18 + rng.int(4);
  const sideEnd = Math.min(WORLD_H - 2, sideStart + 3 + rng.int(5));
  for (let y = sideStart; y <= sideEnd; y++) addRiver(sideX, y);
  const tributaries = 2 + rng.int(3);
  for (let index = 0; index < tributaries; index++) {
    const x = 5 + rng.int(WORLD_W - 10);
    const y = 4 + rng.int(WORLD_H - 8);
    const length = 3 + rng.int(4);
    for (let offset = 0; offset < length; offset++) addRiver(x + offset, y);
  }
  const providers = [
    { x: 3 + rng.int(3), y: 3 + rng.int(3) },
    { x: 3 + rng.int(3), y: 21 + rng.int(3) }
  ];
  const receivers = [
    { x: 40 + rng.int(4), y: 3 + rng.int(3) },
    { x: 40 + rng.int(4), y: 21 + rng.int(3) }
  ];
  const occupied = new Set([...providers, ...receivers].map((cell) => `${cell.x},${cell.y}`));
  return {
    rivers: rivers.filter((cell) => !occupied.has(`${cell.x},${cell.y}`)),
    providers,
    receivers,
    money: 500,
    seed: normalizedSeed
  };
}
