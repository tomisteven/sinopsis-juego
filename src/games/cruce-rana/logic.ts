import { clamp, mulberry32, type Rng } from '../../lib/random';

export interface RanaConfig {
  lanes: number;
  cols: number;
  tickMs: number;
  timeLimitMs: number;
  carsPerLane: number;
  truckChance: number;
  slowLaneChance: number;
  seed: number;
}

export interface RanaVehicle {
  pos: number;
  len: 1 | 2;
}

export interface RanaLane {
  dir: 1 | -1;
  every: 1 | 2;
  vehicles: RanaVehicle[];
}

export interface RanaState {
  lanes: RanaLane[];
  cols: number;
  frogRow: number;
  frogCol: number;
  startRow: number;
  goalRow: number;
  ticks: number;
  status: 'playing' | 'won' | 'lost';
}

/** Longitud del circuito invisible por el que dan vueltas los vehículos de un carril. */
export function trackLength(cols: number): number {
  return cols + 3;
}

export function createRanaGame(
  config: Pick<
    RanaConfig,
    'lanes' | 'cols' | 'carsPerLane' | 'truckChance' | 'slowLaneChance' | 'seed'
  >,
  rng: Rng = mulberry32(config.seed),
): RanaState {
  const track = trackLength(config.cols);
  const lanes: RanaLane[] = [];
  for (let laneIndex = 0; laneIndex < config.lanes; laneIndex += 1) {
    const dir: 1 | -1 = rng() < 0.5 ? 1 : -1;
    const every: 1 | 2 = rng() < config.slowLaneChance ? 2 : 1;
    const count = Math.max(1, Math.min(config.carsPerLane, 4));
    const offset = Math.floor(rng() * track);
    const vehicles: RanaVehicle[] = [];
    for (let index = 0; index < count; index += 1) {
      const len: 1 | 2 = rng() < config.truckChance ? 2 : 1;
      const pos = (Math.floor((index * track) / count) + offset) % track;
      vehicles.push({ pos, len });
    }
    lanes.push({ dir, every, vehicles });
  }
  const startRow = config.lanes + 1;
  return {
    lanes,
    cols: config.cols,
    frogRow: startRow,
    frogCol: Math.floor(config.cols / 2),
    startRow,
    goalRow: 0,
    ticks: 0,
    status: 'playing',
  };
}

/** Devuelve el vehículo que ocupa una casilla visible del carril, si hay alguno. */
export function vehicleAt(lane: RanaLane, col: number, cols: number): RanaVehicle | null {
  const track = trackLength(cols);
  for (const vehicle of lane.vehicles) {
    for (let part = 0; part < vehicle.len; part += 1) {
      const cell = (vehicle.pos + part) % track;
      if (cell === col) return vehicle;
    }
  }
  return null;
}

export function isLaneCellOccupied(lane: RanaLane, col: number, cols: number): boolean {
  return vehicleAt(lane, col, cols) !== null;
}

export function isFrogOnRoad(state: RanaState): boolean {
  if (state.frogRow < 1 || state.frogRow > state.lanes.length) return false;
  return isLaneCellOccupied(state.lanes[state.frogRow - 1], state.frogCol, state.cols);
}

/** Avanza un tick: los carriles rápidos mueven un paso y los lentos cada dos ticks. */
export function advanceRana(state: RanaState): RanaState {
  if (state.status !== 'playing') return state;
  const nextTicks = state.ticks + 1;
  const track = trackLength(state.cols);
  const lanes = state.lanes.map((lane) => {
    if (nextTicks % lane.every !== 0) return lane;
    return {
      ...lane,
      vehicles: lane.vehicles.map((vehicle) => ({
        ...vehicle,
        pos: (vehicle.pos + lane.dir + track) % track,
      })),
    };
  });
  const moved: RanaState = { ...state, lanes, ticks: nextTicks };
  if (isFrogOnRoad(moved)) {
    return { ...moved, status: 'lost' };
  }
  return moved;
}

/** Mueve la rana una casilla en horizontal o vertical. */
export function moveFrog(state: RanaState, deltaRow: number, deltaCol: number): RanaState {
  if (state.status !== 'playing') return state;
  const row = Math.min(state.startRow, Math.max(state.goalRow, state.frogRow + deltaRow));
  const col = Math.min(state.cols - 1, Math.max(0, state.frogCol + deltaCol));
  if (row === state.frogRow && col === state.frogCol) return state;
  const moved: RanaState = { ...state, frogRow: row, frogCol: col };
  if (row === state.goalRow) return { ...moved, status: 'won' };
  if (isFrogOnRoad(moved)) return { ...moved, status: 'lost' };
  return moved;
}

/** Cuántas filas avanzó la rana desde el inicio (0..startRow). */
export function frogProgress(state: RanaState): number {
  return clamp((state.startRow - state.frogRow) / Math.max(1, state.startRow), 0, 1);
}

export function scoreRana(params: {
  won: boolean;
  remainingMs: number;
  timeLimitMs: number;
  progress: number;
}): number {
  const { won, remainingMs, timeLimitMs, progress } = params;
  if (won) {
    const efficiency = clamp(remainingMs / Math.max(1, timeLimitMs * 0.6), 0, 1);
    return Math.round(clamp(500 + 500 * efficiency, 500, 1000));
  }
  return Math.round(clamp(450 * clamp(progress, 0, 0.9), 0, 449));
}
