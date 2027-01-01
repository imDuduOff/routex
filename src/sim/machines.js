import { COMPACTOR, providerIntervalForLevel, providerBufferForLevel } from '../data/definitions.js';
import { createRng } from '../core/rng.js';

export class Machines {
  constructor(world, parcels, progress, randomEvents) {
    this.rng = createRng((Math.random() * 4294967295) >>> 0);
    this.world = world;
    this.parcels = parcels;
    this.progress = progress;
    this.randomEvents = randomEvents;
    this.time = 0;
  }
  update(dt) {
    this.time += dt;
    this.updateProviders(dt);
    this.updateCompactors(dt);
    this.updateBuildings(dt);
  }
  updateProviders(dt) {
    const scale = this.randomEvents ? this.randomEvents.spawnScale() : 1;
    for (const provider of this.world.providers.values()) {
      provider.cooldown -= dt * scale;
      provider.launchCooldown = Math.max(0, provider.launchCooldown - dt);
      const head = provider.buffer[0];
      if (head && head.state === 'routing' && this.time - (head.routeStarted || 0) > 5) {
        head.state = 'buffered';
        provider.launchCooldown = 0;
      }
      if (provider.cooldown <= 0) {
        provider.cooldown = providerIntervalForLevel(provider.level || 1);
        this.trySpawn(provider);
      }
      if (provider.buffer.length > 0 && provider.launchCooldown <= 0 && provider.buffer[0].state === 'buffered') {
        this.parcels.launchFromProvider(provider);
      }
    }
  }
  trySpawn(provider) {
    if (provider.buffer.length >= providerBufferForLevel(provider.level || 1)) return;
    const candidates = [...this.world.receivers.values()];
    if (candidates.length === 0) return;
    const destination = candidates[this.rng.int(candidates.length)];
    let type = 'standard';
    const roll = this.rng.next();
    if (this.randomEvents && this.randomEvents.priority > 0) {
      type = 'express';
      this.randomEvents.priority--;
    } else if (this.progress.isResearched('express') && roll < 0.25) {
      type = 'express';
    } else if (this.progress.isResearched('fragile') && roll < 0.45) {
      type = 'fragile';
    }
    this.parcels.spawn(provider, type, destination);
    provider.produced++;
  }
  updateBuildings(dt) {
    for (const building of this.world.buildings.values()) {
      building.cooldown = Math.max(0, (building.cooldown || 0) - dt);
      if (building.kind !== 'warehouse') continue;
      if (building.processing || building.cooldown > 0 || building.queue.length === 0) continue;
      building.processing = true;
      this.parcels.releaseWarehouse(building).finally(() => {
        building.processing = false;
      });
    }
  }
  updateCompactors(dt) {
    for (const compactor of this.world.compactors.values()) {
      compactor.cooldown = Math.max(0, compactor.cooldown - dt);
      for (const parcel of compactor.queue) parcel.wait += dt;
      if (compactor.processing && this.time - (compactor.processingSince || 0) > 10) {
        if (compactor.pending) compactor.queue.push(...compactor.pending);
        compactor.pending = null;
        compactor.processing = false;
        compactor.cooldown = 2;
      }
      if (compactor.processing || compactor.cooldown > 0 || compactor.queue.length === 0) continue;
      const groups = new Map();
      for (const parcel of compactor.queue) {
        if (!groups.has(parcel.destination)) groups.set(parcel.destination, []);
        groups.get(parcel.destination).push(parcel);
      }
      let best = null;
      for (const group of groups.values()) {
        const oldest = Math.max(...group.map((parcel) => parcel.wait));
        if (group.length >= 2 || oldest >= COMPACTOR.waitLimit) {
          if (!best || group.length > best.length) best = group;
        }
      }
      if (!best) continue;
      const chosen = best.slice(0, COMPACTOR.capacity);
      compactor.processing = true;
      compactor.processingSince = this.time;
      compactor.pending = chosen;
      compactor.cooldown = COMPACTOR.cooldown;
      this.parcels.compact(compactor, chosen).finally(() => {
        compactor.processing = false;
        compactor.pending = null;
      });
    }
  }
}
