import { STRUCT, COSTS, MAINTENANCE } from '../data/definitions.js';
import { emit } from '../core/events.js';

const ENTITY_LABELS = { provider: 'Fournisseur', receiver: 'Récepteur', compactor: 'Compacteur' };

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
    if (kind === 'compactor' && !this.progress.isResearched('compaction')) {
      emit('notification', { text: 'Technologie « Compactage » requise.' });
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
    else this.world.addCompactor(x, y);
    emit('notification', { text: `${ENTITY_LABELS[kind]} construit en (${x}, ${y}).` });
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
      return true;
    }
    return false;
  }
  stats() {
    if (this.cachedVersion === this.world.version && this.cachedStats) return this.cachedStats;
    const stats = { road: 0, bridge: 0, provider: 0, receiver: 0, compactor: 0, maintenance: 0 };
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
      }
    }
    this.cachedVersion = this.world.version;
    this.cachedStats = stats;
    return stats;
  }
  maintenancePerSecond() {
    return this.stats().maintenance;
  }
}
