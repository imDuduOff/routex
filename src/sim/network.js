import {
  STRUCT,
  COSTS,
  MAINTENANCE,
  ROAD_UPGRADE_COST,
  BRIDGE_UPGRADE_COST,
  ROAD_LEVEL2_SPEED,
  BUILDING_MAX_LEVEL,
  buildingUpgradeCost,
  depotDiscount
} from '../data/definitions.js';
import { emit } from '../core/events.js';
import { findPathJS } from './pathfinding.js';

const ENTITY_LABELS = {
  provider: 'Fournisseur',
  receiver: 'Récepteur',
  compactor: 'Compacteur',
  warehouse: 'Entrepôt',
  sorter: 'Trieur',
  factory: 'Usine',
  depot: 'Dépôt'
};

export class Network {
  constructor(world, economy, progress) {
    this.world = world;
    this.economy = economy;
    this.progress = progress;
    this.cachedVersion = -1;
    this.cachedStats = null;
  }
  buildRoad(x, y) {
    const grid = this.world.grid;
    if (!grid.inside(x, y) || grid.structureAt(x, y) !== STRUCT.NONE) return false;
    if (grid.isRiver(x, y)) {
      emit('notification', { text: 'Une rivière bloque la case. Construisez un pont.' });
      return false;
    }
    if (!this.economy.canAfford(COSTS.road)) {
      emit('notification', { text: 'Fonds insuffisants pour une route.' });
      return false;
    }
    this.economy.charge(COSTS.road);
    grid.setStructure(x, y, STRUCT.ROAD);
    this.world.version++;
    return true;
  }
  buildBridge(x, y) {
    if (!this.progress.isResearched('bridges')) {
      emit('notification', { text: 'Technologie « Ponts » requise.' });
      return false;
    }
    const grid = this.world.grid;
    if (!grid.inside(x, y) || grid.structureAt(x, y) !== STRUCT.NONE) return false;
    if (!grid.isRiver(x, y)) {
      emit('notification', { text: 'Les ponts se construisent uniquement sur une rivière.' });
      return false;
    }
    if (!this.economy.canAfford(COSTS.bridge)) {
      emit('notification', { text: 'Fonds insuffisants pour un pont.' });
      return false;
    }
    this.economy.charge(COSTS.bridge);
    grid.setStructure(x, y, STRUCT.BRIDGE);
    this.world.version++;
    return true;
  }
  buildEntity(kind, x, y) {
    const grid = this.world.grid;
    if (!grid.inside(x, y) || grid.structureAt(x, y) !== STRUCT.NONE) return false;
    if (grid.isRiver(x, y)) {
      emit('notification', { text: 'Impossible de construire sur une rivière.' });
      return false;
    }
    const requirements = { compactor: 'compaction', sorter: 'compaction', factory: 'compaction', depot: 'upgrades' };
    const required = requirements[kind];
    if (required && !this.progress.isResearched(required)) {
      emit('notification', { text: `Technologie requise : ${required}.` });
      return false;
    }
    const cost = COSTS[kind];
    if (!this.economy.canAfford(cost)) {
      emit('notification', { text: 'Fonds insuffisants.' });
      return false;
    }
    this.economy.charge(cost);
    if (kind === 'provider') this.world.addProvider(x, y);
    else if (kind === 'receiver') this.world.addReceiver(x, y);
    else if (kind === 'compactor') this.world.addCompactor(x, y);
    else this.world.addBuilding(kind, x, y);
    emit('notification', { text: `${ENTITY_LABELS[kind]} construit en (${x}, ${y}).` });
    emit('sound', { name: 'build' });
    return true;
  }
  planRoute(from, to) {
    const grid = this.world.grid;
    const canBridge = this.progress.isResearched('bridges');
    const passable = new Uint8Array(grid.w * grid.h);
    for (let index = 0; index < passable.length; index++) {
      if (grid.closed.has(index)) continue;
      if (grid.structure[index] !== STRUCT.NONE) passable[index] = 1;
      else if (grid.river[index] === 1) passable[index] = canBridge ? 1 : 0;
      else passable[index] = 1;
    }
    const path = findPathJS(grid.w, grid.h, passable, from.x, from.y, to.x, to.y);
    if (!path) return null;
    let roadCells = 0;
    let bridgeCells = 0;
    for (const index of path) {
      if (grid.structure[index] !== STRUCT.NONE) continue;
      if (grid.river[index] === 1) bridgeCells++;
      else roadCells++;
    }
    return {
      path,
      distance: path.length - 1,
      roadCells,
      bridgeCells,
      cost: Math.round((roadCells * COSTS.road + bridgeCells * COSTS.bridge) * this.progress.routeDiscount())
    };
  }
  buildRoute(from, to) {
    const plan = this.planRoute(from, to);
    if (!plan) {
      const canBridge = this.progress.isResearched('bridges');
      emit('notification', {
        text: canBridge ? 'Aucun itinéraire possible entre ces deux points.' : 'Aucun contournement possible sans la technologie « Ponts ».'
      });
      emit('sound', { name: 'error' });
      return null;
    }
    if (plan.cost === 0) {
      emit('notification', { text: 'Ces points sont déjà reliés.' });
      return plan;
    }
    if (!this.economy.canAfford(plan.cost)) {
      emit('notification', { text: `Route trop chère : ${plan.cost} $ pour ${plan.distance} cases.` });
      emit('sound', { name: 'error' });
      return null;
    }
    this.economy.charge(plan.cost);
    const grid = this.world.grid;
    for (const index of plan.path) {
      if (grid.structure[index] !== STRUCT.NONE) continue;
      const x = index % grid.w;
      const y = Math.floor(index / grid.w);
      grid.setStructure(x, y, grid.river[index] === 1 ? STRUCT.BRIDGE : STRUCT.ROAD);
    }
    this.world.version++;
    emit('notification', {
      text: `Route construite : ${plan.distance} cases, ${plan.roadCells} routes et ${plan.bridgeCells} ponts pour ${plan.cost} $.`
    });
    emit('sound', { name: 'build' });
    return plan;
  }
  upgradeBuilding(x, y) {
    const entity = this.world.buildingAt(x, y);
    if (!entity) return false;
    const level = entity.level || 1;
    if (level >= BUILDING_MAX_LEVEL) return false;
    const cost = buildingUpgradeCost(entity.kind, level);
    if (!this.economy.canAfford(cost)) {
      emit('notification', { text: 'Fonds insuffisants.' });
      emit('sound', { name: 'error' });
      return false;
    }
    this.economy.charge(cost);
    entity.level = level + 1;
    this.world.version++;
    emit('notification', { text: `${ENTITY_LABELS[entity.kind]} #${entity.id} amélioré au niveau ${entity.level}.` });
    emit('sound', { name: 'upgrade' });
    return true;
  }
  upgradeRoad(x, y) {
    const grid = this.world.grid;
    const code = grid.structureAt(x, y);
    if (code !== STRUCT.ROAD && code !== STRUCT.BRIDGE) return false;
    const level = grid.roadLevelAt(x, y) || 1;
    if (level >= 2) {
      emit('notification', { text: 'Cette route est déjà au niveau 2.' });
      return false;
    }
    const cost = code === STRUCT.BRIDGE ? BRIDGE_UPGRADE_COST : ROAD_UPGRADE_COST;
    if (!this.economy.canAfford(cost)) {
      emit('notification', { text: `Fonds insuffisants pour améliorer cette route (${cost} $).` });
      emit('sound', { name: 'error' });
      return false;
    }
    this.economy.charge(cost);
    grid.setRoadLevel(x, y, 2);
    this.world.version++;
    emit('notification', { text: `Route niveau 2 : vitesse ×${ROAD_LEVEL2_SPEED}.` });
    emit('sound', { name: 'upgrade' });
    return true;
  }
  remove(x, y) {
    const grid = this.world.grid;
    const code = grid.structureAt(x, y);
    if (code === STRUCT.NONE || code === -1) return false;
    if (code === STRUCT.ROAD || code === STRUCT.BRIDGE) {
      grid.setStructure(x, y, STRUCT.NONE);
      grid.closed.delete(grid.idx(x, y));
      this.world.version++;
      this.economy.refund(Math.floor(COSTS[code === STRUCT.ROAD ? 'road' : 'bridge'] * 0.5));
      return true;
    }
    const entity = this.world.entityAt(x, y);
    if (entity) {
      this.world.removeEntity(entity);
      emit('entityRemoved', { entity });
      this.economy.refund(Math.floor(COSTS[entity.kind] * 0.5));
      emit('notification', { text: `${ENTITY_LABELS[entity.kind]} #${entity.id} supprimé.` });
      emit('sound', { name: 'delete' });
      return true;
    }
    return false;
  }
  stats() {
    if (this.cachedVersion === this.world.version && this.cachedStats) return this.cachedStats;
    const stats = {
      road: 0,
      bridge: 0,
      provider: 0,
      receiver: 0,
      compactor: 0,
      warehouse: 0,
      sorter: 0,
      factory: 0,
      depot: 0,
      maintenance: 0
    };
    const structure = this.world.grid.structure;
    for (let i = 0; i < structure.length; i++) {
      const code = structure[i];
      if (code === STRUCT.ROAD) {
        stats.road++;
        stats.maintenance += MAINTENANCE.road;
      } else if (code === STRUCT.BRIDGE) {
        stats.bridge++;
        stats.maintenance += MAINTENANCE.bridge;
      } else if (code === STRUCT.PROVIDER) {
        stats.provider++;
        stats.maintenance += MAINTENANCE.provider;
      } else if (code === STRUCT.RECEIVER) {
        stats.receiver++;
        stats.maintenance += MAINTENANCE.receiver;
      } else if (code === STRUCT.COMPACTOR) {
        stats.compactor++;
        stats.maintenance += MAINTENANCE.compactor;
      } else if (code === STRUCT.WAREHOUSE) {
        stats.warehouse++;
        stats.maintenance += MAINTENANCE.warehouse;
      } else if (code === STRUCT.SORTER) {
        stats.sorter++;
        stats.maintenance += MAINTENANCE.sorter;
      } else if (code === STRUCT.FACTORY) {
        stats.factory++;
        stats.maintenance += MAINTENANCE.factory;
      } else if (code === STRUCT.DEPOT) {
        stats.depot++;
        stats.maintenance += MAINTENANCE.depot;
      }
    }
    let discount = 0;
    for (const building of this.world.buildings.values()) {
      if (building.kind === 'depot') discount = Math.max(discount, depotDiscount(building.level || 1));
    }
    stats.maintenance *= (1 - discount) * this.progress.maintenanceMultiplier();
    this.cachedVersion = this.world.version;
    this.cachedStats = stats;
    return stats;
  }
  maintenancePerSecond() {
    return this.stats().maintenance;
  }
}
