import { clamp } from '../../lib/random';

export const DEFENSA_COLS = 9;
export const DEFENSA_ROWS = 5;
export const DEFENSA_TICK_MS = 100;
export const DEFENSA_SPAWN_TICKS = 11;

export type DefensaMapIndex = 0 | 1 | 2;
export type TorreKind = 'arquero' | 'canon' | 'hielo';
export type DefensaPhase = 'prep' | 'wave' | 'won' | 'lost';

export interface DefensaConfig {
  map: DefensaMapIndex;
  waves: number;
  enemiesPerWave: number;
  enemyHp: number;
  /** Casillas por segundo. */
  enemySpeed: number;
  gold: number;
  lives: number;
  seed: number;
}

export interface DefensaMapDef {
  name: string;
  path: [number, number][];
}

export const DEFENSA_MAPS: readonly DefensaMapDef[] = [
  {
    name: 'Sendero del bosque',
    path: [
      [2, 0], [2, 1], [1, 1], [0, 1], [0, 2], [0, 3], [1, 3], [2, 3], [3, 3],
      [3, 4], [3, 5], [2, 5], [2, 6], [1, 6], [1, 7], [2, 7], [2, 8],
    ],
  },
  {
    name: 'Serpiente de piedra',
    path: [
      [1, 0], [1, 1], [1, 2], [2, 2], [3, 2], [4, 2], [4, 3], [4, 4], [3, 4], [2, 4],
      [1, 4], [0, 4], [0, 5], [0, 6], [1, 6], [2, 6], [3, 6], [4, 6], [4, 7], [4, 8],
    ],
  },
  {
    name: 'Zigzag del cañón',
    path: [
      [2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [0, 3], [1, 3], [2, 3], [3, 3], [4, 3],
      [4, 4], [4, 5], [3, 5], [2, 5], [1, 5], [1, 6], [1, 7], [2, 7], [3, 7], [4, 7], [4, 8],
    ],
  },
];

export interface TorreMeta {
  kind: TorreKind;
  name: string;
  emoji: string;
  cost: number;
  damage: number;
  range: number;
  cooldownTicks: number;
  slowFactor?: number;
  slowTicks?: number;
  description: string;
}

export const TORRE_TYPES: Record<TorreKind, TorreMeta> = {
  arquero: {
    kind: 'arquero',
    name: 'Arquero',
    emoji: '🏹',
    cost: 50,
    damage: 8,
    range: 2.4,
    cooldownTicks: 4,
    description: 'Dispara rápido y tiene buen alcance. Barato y rendidor.',
  },
  canon: {
    kind: 'canon',
    name: 'Cañón',
    emoji: '💥',
    cost: 90,
    damage: 28,
    range: 1.9,
    cooldownTicks: 11,
    description: 'Golpe fuerte y lento. Ideal para jefes y enemigos con mucha vida.',
  },
  hielo: {
    kind: 'hielo',
    name: 'Hielo',
    emoji: '❄️',
    cost: 70,
    damage: 4,
    range: 2.2,
    cooldownTicks: 7,
    slowFactor: 0.5,
    slowTicks: 16,
    description: 'Hace poco daño pero ralentiza a los enemigos a la mitad.',
  },
};

export const TORRE_KINDS: readonly TorreKind[] = ['arquero', 'canon', 'hielo'];

export interface DefensaEnemy {
  id: number;
  hp: number;
  maxHp: number;
  progress: number;
  speed: number;
  reward: number;
  slowUntilTick: number;
  slowFactor: number;
  boss: boolean;
}

export interface DefensaTower {
  padIndex: number;
  kind: TorreKind;
  cooldown: number;
}

export interface DefensaState {
  phase: DefensaPhase;
  wave: number;
  gold: number;
  lives: number;
  towers: DefensaTower[];
  enemies: DefensaEnemy[];
  spawnLeft: number;
  spawnTimer: number;
  tick: number;
  kills: number;
  nextId: number;
  totalEnemies: number;
}

export function cellIndex(row: number, col: number): number {
  return row * DEFENSA_COLS + col;
}

export function cellCoords(index: number): [number, number] {
  return [Math.floor(index / DEFENSA_COLS), index % DEFENSA_COLS];
}

const PATH_SETS = DEFENSA_MAPS.map(
  (map) => new Set(map.path.map(([row, col]) => cellIndex(row, col))),
);

const PAD_LISTS = DEFENSA_MAPS.map((map) => {
  const pathSet = new Set(map.path.map(([row, col]) => cellIndex(row, col)));
  const pads = new Set<number>();
  for (const [row, col] of map.path) {
    const neighbors: [number, number][] = [
      [row - 1, col],
      [row + 1, col],
      [row, col - 1],
      [row, col + 1],
    ];
    for (const [nr, nc] of neighbors) {
      if (nr < 0 || nr >= DEFENSA_ROWS || nc < 0 || nc >= DEFENSA_COLS) continue;
      const index = cellIndex(nr, nc);
      if (!pathSet.has(index)) pads.add(index);
    }
  }
  return [...pads].sort((a, b) => a - b);
});

export function pathForMap(map: DefensaMapIndex): [number, number][] {
  return DEFENSA_MAPS[map].path;
}

export function pathSetForMap(map: DefensaMapIndex): Set<number> {
  return PATH_SETS[map];
}

export function padsForMap(map: DefensaMapIndex): number[] {
  return PAD_LISTS[map];
}

/** Punto interpolado (fila, columna) sobre el camino para un progreso en casillas. */
export function pathPointAt(
  path: readonly [number, number][],
  progress: number,
): [number, number] {
  const last = path.length - 1;
  if (last <= 0) return [path[0][0], path[0][1]];
  const clamped = Math.min(last, Math.max(0, progress));
  const index = Math.min(last - 1, Math.floor(clamped));
  const frac = clamped - index;
  const [rowA, colA] = path[index];
  const [rowB, colB] = path[Math.min(last, index + 1)];
  return [rowA + (rowB - rowA) * frac, colA + (colB - colA) * frac];
}

export function createDefensa(config: DefensaConfig): DefensaState {
  return {
    phase: 'prep',
    wave: 1,
    gold: config.gold,
    lives: config.lives,
    towers: [],
    enemies: [],
    spawnLeft: 0,
    spawnTimer: 0,
    tick: 0,
    kills: 0,
    nextId: 1,
    totalEnemies: config.waves * config.enemiesPerWave,
  };
}

export function placeTower(
  state: DefensaState,
  padIndex: number,
  kind: TorreKind,
  config: Pick<DefensaConfig, 'map'>,
): { state: DefensaState; placed: boolean } {
  if (state.phase === 'won' || state.phase === 'lost') return { state, placed: false };
  const meta = TORRE_TYPES[kind];
  const pads = padsForMap(config.map);
  if (!pads.includes(padIndex)) return { state, placed: false };
  if (state.towers.some((tower) => tower.padIndex === padIndex)) return { state, placed: false };
  if (state.gold < meta.cost) return { state, placed: false };
  return {
    state: {
      ...state,
      gold: state.gold - meta.cost,
      towers: [...state.towers, { padIndex, kind, cooldown: 0 }],
    },
    placed: true,
  };
}

export function startWave(state: DefensaState, config: Pick<DefensaConfig, 'enemiesPerWave'>): DefensaState {
  if (state.phase !== 'prep') return state;
  return {
    ...state,
    phase: 'wave',
    spawnLeft: config.enemiesPerWave,
    spawnTimer: 0,
  };
}

function waveBonus(waveNumber: number): number {
  return 16 + waveNumber * 4;
}

function spawnEnemy(
  state: DefensaState,
  config: DefensaConfig,
  id: number,
  isBoss: boolean,
): DefensaEnemy {
  const waveScale = 1 + (state.wave - 1) * 0.16;
  const baseHp = Math.round(config.enemyHp * waveScale);
  const hp = Math.round(baseHp * (isBoss ? 2.2 : 1));
  const speed = config.enemySpeed * (isBoss ? 0.72 : 1) * (1 + (state.wave - 1) * 0.03);
  const reward = Math.max(7, Math.round(config.enemyHp * 0.36 * (isBoss ? 2 : 1)));
  return {
    id,
    hp,
    maxHp: hp,
    progress: 0,
    speed,
    reward,
    slowUntilTick: 0,
    slowFactor: 1,
    boss: isBoss,
  };
}

function applyDamage(
  enemies: DefensaEnemy[],
  targetId: number,
  damage: number,
  slow: { factor: number; untilTick: number } | null,
): { enemies: DefensaEnemy[]; killed: DefensaEnemy | null } {
  const index = enemies.findIndex((enemy) => enemy.id === targetId);
  if (index < 0) return { enemies, killed: null };
  const target = enemies[index];
  target.hp -= damage;
  if (slow) {
    target.slowFactor = slow.factor;
    target.slowUntilTick = Math.max(target.slowUntilTick, slow.untilTick);
  }
  if (target.hp <= 0) {
    const next = enemies.filter((_, i) => i !== index);
    return { enemies: next, killed: target };
  }
  return { enemies, killed: null };
}

/** Avanza un tick (100 ms) de la oleada: aparición, movimiento, torres y fin de oleada. */
export function tickDefensa(state: DefensaState, config: DefensaConfig): DefensaState {
  if (state.phase !== 'wave') return state;

  const path = pathForMap(config.map);
  const pathLength = path.length;
  const nextTick = state.tick + 1;
  let gold = state.gold;
  let lives = state.lives;
  let kills = state.kills;
  let nextId = state.nextId;
  let spawnLeft = state.spawnLeft;
  let spawnTimer = state.spawnTimer;
  let enemies: DefensaEnemy[] = state.enemies.map((enemy) => ({ ...enemy }));
  const towers: DefensaTower[] = state.towers.map((tower) => ({ ...tower }));

  // 1) Aparición de enemigos.
  if (spawnLeft > 0) {
    if (spawnTimer <= 0) {
      const isBoss = spawnLeft === 1 && state.wave % 2 === 0;
      enemies.push(spawnEnemy({ ...state, wave: state.wave }, config, nextId, isBoss));
      nextId += 1;
      spawnLeft -= 1;
      spawnTimer = DEFENSA_SPAWN_TICKS;
    } else {
      spawnTimer -= 1;
    }
  }

  // 2) Movimiento de enemigos hacia el portal.
  const movedEnemies: DefensaEnemy[] = [];
  for (const enemy of enemies) {
    const factor = nextTick < enemy.slowUntilTick ? enemy.slowFactor : 1;
    const progress = enemy.progress + enemy.speed * (DEFENSA_TICK_MS / 1000) * factor;
    if (progress >= pathLength - 1) {
      lives -= 1;
    } else {
      movedEnemies.push({ ...enemy, progress });
    }
  }
  enemies = movedEnemies;

  if (lives <= 0) {
    return {
      ...state,
      phase: 'lost',
      lives: 0,
      enemies,
      towers,
      gold,
      kills,
      nextId,
      spawnLeft,
      spawnTimer,
      tick: nextTick,
    };
  }

  // 3) Torres: buscan al enemigo más avanzado dentro de su alcance.
  for (const tower of towers) {
    if (tower.cooldown > 0) {
      tower.cooldown -= 1;
      continue;
    }
    const meta = TORRE_TYPES[tower.kind];
    const [towerRow, towerCol] = cellCoords(tower.padIndex);
    let target: DefensaEnemy | null = null;
    let bestProgress = -1;
    for (const enemy of enemies) {
      const [enemyRow, enemyCol] = pathPointAt(path, enemy.progress);
      const distance = Math.hypot(enemyRow - towerRow, enemyCol - towerCol);
      if (distance <= meta.range && enemy.progress > bestProgress) {
        target = enemy;
        bestProgress = enemy.progress;
      }
    }
    if (!target) continue;
    tower.cooldown = meta.cooldownTicks;
    const slow =
      meta.slowFactor !== undefined && meta.slowTicks !== undefined
        ? { factor: meta.slowFactor, untilTick: nextTick + meta.slowTicks }
        : null;
    const result = applyDamage(enemies, target.id, meta.damage, slow);
    enemies = result.enemies;
    if (result.killed) {
      gold += result.killed.reward;
      kills += 1;
    }
  }

  // 4) Fin de oleada o victoria final.
  if (spawnLeft === 0 && enemies.length === 0) {
    if (state.wave >= config.waves) {
      return {
        ...state,
        phase: 'won',
        lives,
        gold,
        kills,
        enemies,
        towers,
        nextId,
        spawnLeft,
        spawnTimer,
        tick: nextTick,
      };
    }
    return {
      ...state,
      phase: 'prep',
      wave: state.wave + 1,
      gold: gold + waveBonus(state.wave),
      lives,
      kills,
      enemies: [],
      towers,
      nextId,
      spawnLeft: 0,
      spawnTimer: 0,
      tick: nextTick,
    };
  }

  return {
    ...state,
    lives,
    gold,
    kills,
    enemies,
    towers,
    nextId,
    spawnLeft,
    spawnTimer,
    tick: nextTick,
  };
}

/**
 * Puntuación 0-1000: 500 base por defender el portal + hasta 500 según las vidas que queden.
 * Si el portal cae, puntuación parcial según enemigos derrotados.
 */
export function scoreDefensa(params: {
  won: boolean;
  lives: number;
  maxLives: number;
  kills: number;
  totalEnemies: number;
}): number {
  const { won, lives, maxLives, kills, totalEnemies } = params;
  if (won) {
    const lifeShare = clamp(lives / Math.max(1, maxLives), 0, 1);
    return Math.round(clamp(500 + 500 * lifeShare, 500, 1000));
  }
  return Math.round(clamp(450 * (kills / Math.max(1, totalEnemies)), 0, 449));
}
