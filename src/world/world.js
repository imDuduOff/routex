import { Grid } from './grid.js';
import { STRUCT, WORLD_W, WORLD_H, rateForLevel } from '../data/definitions.js';
import { createScenario, createProceduralScenario } from '../data/scenarios.js';

const BUILDING_STRUCTURES = {
  warehouse: STRUCT.WAREHOUSE,
  sorter: STRUCT.SORTER,
  factory: STRUCT.FACTORY,
  depot: STRUCT.DEPOT
};
const BUILDING_KINDS = new Set(Object.keys(BUILDING_STRUCTURES));

export class World {
  constructor() {
    this.grid = new Grid(WORLD_W, WORLD_H);
    this.providers = new Map();
    this.receivers = new Map();
    this.compactors = new Map();
    this.buildings = new Map();
    this.occupancy = new Map();
    this.nextId = 1;
    this.version = 0;
  }
  static fromScenario(scenario) {
    const world = new World();
    for (const cell of scenario.rivers) world.grid.setRiver(cell.x, cell.y);
    for (const cell of scenario.providers) world.addProvider(cell.x, cell.y);
    for (const cell of scenario.receivers) world.addReceiver(cell.x, cell.y);
    world.seed = scenario.seed || null;
    return world;
  }
  static generate() {
    return World.fromScenario(createScenario());
  }
  static generateProcedural(seed) {
    return World.fromScenario(createProceduralScenario(seed));
  }
  key(x, y) {
    return y * this.grid.w + x;
  }
  addProvider(x, y) {
    const entity = {
      id: this.nextId++,
      kind: 'provider',
      x,
      y,
      level: 1,
      buffer: [],
      produced: 0,
      cooldown: 2 + Math.random() * 3,
      launchCooldown: 0
    };
    this.providers.set(entity.id, entity);
    this.occupancy.set(this.key(x, y), entity);
    this.grid.setStructure(x, y, STRUCT.PROVIDER);
    this.version++;
    return entity;
  }
  addReceiver(x, y) {
    const entity = {
      id: this.nextId++,
      kind: 'receiver',
      x,
      y,
      level: 1,
      rate: rateForLevel(1),
      cooldown: 0,
      queue: [],
      delivered: 0,
      parcels: 0,
      earned: 0
    };
    this.receivers.set(entity.id, entity);
    this.occupancy.set(this.key(x, y), entity);
    this.grid.setStructure(x, y, STRUCT.RECEIVER);
    this.version++;
    return entity;
  }
  addCompactor(x, y) {
    const entity = {
      id: this.nextId++,
      kind: 'compactor',
      x,
      y,
      queue: [],
      processed: 0,
      cooldown: 0,
      processing: false,
      pending: null,
      processingSince: 0
    };
    this.compactors.set(entity.id, entity);
    this.occupancy.set(this.key(x, y), entity);
    this.grid.setStructure(x, y, STRUCT.COMPACTOR);
    this.version++;
    return entity;
  }
  addBuilding(kind, x, y) {
    const structure = BUILDING_STRUCTURES[kind];
    if (!structure) return null;
    const entity = {
      id: this.nextId++,
      kind,
      x,
      y,
      level: 1,
      queue: [],
      processed: 0,
      cooldown: 0,
      processing: false
    };
    this.buildings.set(entity.id, entity);
    this.occupancy.set(this.key(x, y), entity);
    this.grid.setStructure(x, y, structure);
    this.version++;
    return entity;
  }
  entityAt(x, y) {
    return this.occupancy.get(this.key(x, y)) || null;
  }
  compactorAt(x, y) {
    const entity = this.occupancy.get(this.key(x, y));
    return entity && entity.kind === 'compactor' ? entity : null;
  }
  buildingAt(x, y) {
    const entity = this.occupancy.get(this.key(x, y));
    return entity && BUILDING_KINDS.has(entity.kind) ? entity : null;
  }
  removeEntity(entity) {
    this.occupancy.delete(this.key(entity.x, entity.y));
    this.grid.setStructure(entity.x, entity.y, STRUCT.NONE);
    if (entity.kind === 'provider') this.providers.delete(entity.id);
    else if (entity.kind === 'receiver') this.receivers.delete(entity.id);
    else if (entity.kind === 'compactor') this.compactors.delete(entity.id);
    else this.buildings.delete(entity.id);
    this.version++;
  }
  serialize() {
    return {
      grid: this.grid.serialize(),
      seed: this.seed,
      nextId: this.nextId,
      providers: [...this.providers.values()].map((provider) => ({ ...provider, buffer: [] })),
      receivers: [...this.receivers.values()].map((receiver) => ({ ...receiver, queue: [], cooldown: 0 })),
      compactors: [...this.compactors.values()].map((compactor) => ({ ...compactor, queue: [], processing: false, pending: null })),
      buildings: [...this.buildings.values()].map((building) => ({ ...building, queue: [], processing: false }))
    };
  }
  restore(data) {
    this.grid = Grid.deserialize(data.grid);
    this.seed = data.seed || null;
    this.providers = new Map();
    this.receivers = new Map();
    this.compactors = new Map();
    this.buildings = new Map();
    this.occupancy = new Map();
    this.nextId = data.nextId;
    for (const provider of data.providers) {
      provider.level = provider.level || 1;
      provider.buffer = [];
      this.providers.set(provider.id, provider);
      this.occupancy.set(this.key(provider.x, provider.y), provider);
    }
    for (const receiver of data.receivers) {
      receiver.level = receiver.level || 1;
      receiver.rate = receiver.rate || rateForLevel(receiver.level);
      receiver.cooldown = 0;
      receiver.queue = [];
      receiver.delivered = receiver.delivered || 0;
      receiver.parcels = receiver.parcels || 0;
      receiver.earned = receiver.earned || 0;
      this.receivers.set(receiver.id, receiver);
      this.occupancy.set(this.key(receiver.x, receiver.y), receiver);
    }
    for (const compactor of data.compactors) {
      compactor.queue = [];
      compactor.processing = false;
      compactor.pending = null;
      compactor.processingSince = 0;
      this.compactors.set(compactor.id, compactor);
      this.occupancy.set(this.key(compactor.x, compactor.y), compactor);
    }
    for (const building of data.buildings || []) {
      building.level = building.level || 1;
      building.queue = [];
      building.processing = false;
      building.cooldown = 0;
      this.buildings.set(building.id, building);
      this.occupancy.set(this.key(building.x, building.y), building);
    }
    this.version++;
  }
}
