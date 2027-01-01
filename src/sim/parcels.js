import { PARCEL_TYPES, PARCEL_SPEED, ROAD_LEVEL2_SPEED, warehouseCapacity, factoryCooldown } from '../data/definitions.js';
import { emit, on } from '../core/events.js';

export class Parcels {
  constructor(world, economy, pathfinder, progress) {
    this.world = world;
    this.economy = economy;
    this.pathfinder = pathfinder;
    this.progress = progress;
    this.active = [];
    this.nextId = 1;
    this.time = 0;
    on('entityRemoved', ({ entity }) => {
      if (entity.kind === 'compactor' || entity.kind === 'warehouse') this.releaseQueue(entity);
      else if (entity.kind === 'receiver') this.releaseReceiver(entity);
    });
  }
  spawn(provider, type, destination) {
    const parcel = {
      id: this.nextId++,
      type,
      compacted: false,
      contents: null,
      baseValue: PARCEL_TYPES[type].value,
      value: PARCEL_TYPES[type].value,
      priced: false,
      origin: provider.id,
      destination: destination.id,
      state: 'buffered',
      path: null,
      seg: 0,
      t: 0,
      x: provider.x,
      y: provider.y,
      wait: 0,
      routeStarted: 0,
      pathVersion: -1
    };
    provider.buffer.push(parcel);
  }
  launchFromProvider(provider) {
    const parcel = provider.buffer[0];
    if (!parcel) return;
    parcel.state = 'routing';
    this.routeProviderParcel(provider, parcel);
  }
  async routeProviderParcel(provider, parcel) {
    parcel.routeStarted = this.time;
    try {
      const result = await this.findPathToAny({ x: provider.x, y: provider.y }, parcel.destination);
      if (this.world.providers.get(provider.id) !== provider) return;
      if (provider.buffer[0] !== parcel) {
        parcel.state = 'buffered';
        provider.launchCooldown = 0;
        return;
      }
      if (!result) {
        parcel.state = 'buffered';
        provider.buffer.push(provider.buffer.shift());
        provider.launchCooldown = 2;
        return;
      }
      parcel.destination = result.receiver.id;
      provider.buffer.shift();
      provider.launchCooldown = 0.5;
      this.startMoving(parcel, result.path, provider.x, provider.y);
    } catch {
      if (provider.buffer.includes(parcel)) {
        parcel.state = 'buffered';
        provider.launchCooldown = 2;
      }
    }
  }
  async findPathToAny(from, preferredId) {
    const receivers = [...this.world.receivers.values()]
      .sort((a, b) => this.distance(a, from) - this.distance(b, from));
    const preferredIndex = receivers.findIndex((receiver) => receiver.id === preferredId);
    if (preferredIndex > 0) {
      const [preferred] = receivers.splice(preferredIndex, 1);
      receivers.unshift(preferred);
    }
    for (const receiver of receivers.slice(0, 6)) {
      const path = await this.pathfinder.find(this.world.grid, from, { x: receiver.x, y: receiver.y });
      if (path) return { receiver, path };
    }
    return null;
  }
  startMoving(parcel, pathCells, fromX, fromY) {
    const w = this.world.grid.w;
    parcel.path = pathCells.map((index) => ({ x: index % w, y: Math.floor(index / w) }));
    parcel.seg = 0;
    parcel.t = 0;
    parcel.x = fromX;
    parcel.y = fromY;
    parcel.state = 'moving';
    parcel.pathVersion = this.world.version;
    if (!parcel.priced) {
      parcel.value = Math.round(parcel.baseValue * (1 + parcel.path.length * 0.01));
      parcel.priced = true;
    }
    if (!this.active.includes(parcel)) this.active.push(parcel);
    if (parcel.path.length <= 1) this.arrive(parcel);
  }
  update(dt) {
    this.time += dt;
    for (const receiver of this.world.receivers.values()) {
      receiver.cooldown = Math.max(0, (receiver.cooldown || 0) - dt);
      if (receiver.cooldown <= 0 && receiver.queue.length > 0) {
        const parcel = receiver.queue.shift();
        this.deliver(parcel, receiver);
        receiver.cooldown = 1 / (receiver.rate || 1);
      }
    }
    for (const parcel of [...this.active]) {
      if (parcel.state === 'routing' && this.time - (parcel.routeStarted || 0) > 5) {
        parcel.state = 'waiting';
        parcel.wait = 0;
      }
      if (parcel.state === 'moving') this.move(parcel, dt);
      else if (parcel.state === 'waiting') this.waitUpdate(parcel, dt);
    }
  }
  move(parcel, dt) {
    const destination = this.world.receivers.get(parcel.destination);
    if (!destination || parcel.pathVersion !== this.world.version) {
      this.reroute(parcel);
      return;
    }
    if (parcel.seg >= parcel.path.length - 1) {
      this.arrive(parcel);
      return;
    }
    const speed = parcel.compacted ? 0.75 : PARCEL_TYPES[parcel.type].speed;
    const cell = parcel.path[parcel.seg];
    const roadLevel = this.world.grid.roadLevelAt(cell.x, cell.y) || 1;
    const roadMultiplier = roadLevel >= 2 ? ROAD_LEVEL2_SPEED : 1;
    parcel.t += dt * PARCEL_SPEED * speed * roadMultiplier * this.progress.speedMultiplier();
    while (parcel.t >= 1) {
      parcel.t -= 1;
      parcel.seg++;
      if (parcel.seg >= parcel.path.length - 1) {
        this.arrive(parcel);
        return;
      }
      this.enterCell(parcel);
      if (parcel.state !== 'moving') return;
      if (parcel.pathVersion !== this.world.version) {
        this.reroute(parcel);
        return;
      }
    }
    const a = parcel.path[parcel.seg];
    const b = parcel.path[parcel.seg + 1];
    const t = Math.min(parcel.t, 1);
    parcel.x = a.x + (b.x - a.x) * t;
    parcel.y = a.y + (b.y - a.y) * t;
  }
  enterCell(parcel) {
    const cell = parcel.path[parcel.seg];
    parcel.x = cell.x;
    parcel.y = cell.y;
    const compactor = this.world.compactorAt(cell.x, cell.y);
    if (compactor && !parcel.compacted && this.progress.isResearched('compaction')) {
      parcel.state = 'queued';
      parcel.wait = 0;
      compactor.queue.push(parcel);
      this.removeActive(parcel);
      return;
    }
    const building = this.world.buildingAt(cell.x, cell.y);
    if (!building) return;
    if (building.kind === 'warehouse') {
      this.storeParcel(parcel, building);
      return;
    }
    if (building.kind === 'sorter') {
      this.sortParcel(parcel, building);
      return;
    }
    if (building.kind === 'factory') this.processFactory(parcel, building);
  }
  storeParcel(parcel, warehouse) {
    if (warehouse.queue.length >= warehouseCapacity(warehouse.level || 1)) return;
    parcel.state = 'stored';
    warehouse.queue.push(parcel);
    this.removeActive(parcel);
  }
  sortParcel(parcel, sorter) {
    const receivers = [...this.world.receivers.values()];
    if (receivers.length === 0) return;
    let destination;
    if (parcel.type === 'express') destination = receivers.sort((a, b) => b.rate - a.rate)[0];
    else if (parcel.type === 'fragile') destination = receivers.sort((a, b) => a.queue.length - b.queue.length)[0];
    else destination = receivers.sort((a, b) => this.distance(a, parcel) - this.distance(b, parcel))[0];
    parcel.destination = destination.id;
    sorter.processed++;
    this.reroute(parcel);
  }
  processFactory(parcel, factory) {
    if (parcel.compacted || parcel.type !== 'standard' || factory.cooldown > 0) return;
    parcel.type = 'premium';
    parcel.baseValue = PARCEL_TYPES.premium.value;
    parcel.value = Math.round(parcel.value * 2);
    parcel.priced = true;
    factory.cooldown = factoryCooldown(factory.level || 1);
    factory.processed++;
    emit('sound', { name: 'upgrade' });
  }
  async releaseWarehouse(warehouse) {
    const parcel = warehouse.queue[0];
    if (!parcel) {
      warehouse.cooldown = 1;
      return;
    }
    const destination = this.world.receivers.get(parcel.destination);
    if (!destination) {
      warehouse.queue.shift();
      warehouse.cooldown = 1;
      return;
    }
    const path = await this.pathfinder.find(this.world.grid, { x: warehouse.x, y: warehouse.y }, { x: destination.x, y: destination.y });
    if (this.world.buildings.get(warehouse.id) !== warehouse) return;
    if (!path) {
      warehouse.cooldown = 2;
      return;
    }
    warehouse.queue.shift();
    warehouse.processed++;
    this.startMoving(parcel, path, warehouse.x, warehouse.y);
    warehouse.cooldown = 1;
  }
  arrive(parcel) {
    const destination = this.world.receivers.get(parcel.destination);
    if (destination) this.enqueue(parcel, destination);
    else this.reroute(parcel);
  }
  enqueue(parcel, receiver) {
    parcel.state = 'queuedReceiver';
    parcel.wait = 0;
    parcel.x = receiver.x;
    parcel.y = receiver.y;
    parcel.path = [{ x: receiver.x, y: receiver.y }];
    parcel.seg = 0;
    parcel.t = 0;
    receiver.queue.push(parcel);
    this.removeActive(parcel);
  }
  deliver(parcel, receiver) {
    const count = parcel.compacted ? parcel.contents.length : 1;
    receiver.delivered += 1;
    receiver.parcels += count;
    const value = Math.round(parcel.value * this.progress.valueMultiplier());
    receiver.earned += value;
    this.economy.income(value);
    this.progress.onDelivery(count, value);
    this.removeActive(parcel);
    emit('delivered', { parcel, receiver });
    emit('sound', { name: 'delivery' });
  }
  reroute(parcel) {
    const current = parcel.path && parcel.path[parcel.seg] ? parcel.path[parcel.seg] : { x: Math.round(parcel.x), y: Math.round(parcel.y) };
    parcel.state = 'routing';
    parcel.routeStarted = this.time;
    this.routeParcel(parcel, current);
  }
  async routeParcel(parcel, current) {
    try {
      const result = await this.findPathToAny(current, parcel.destination);
      if (parcel.state !== 'routing') return;
      if (!result) {
        parcel.state = 'waiting';
        parcel.wait = 0;
        return;
      }
      parcel.destination = result.receiver.id;
      const w = this.world.grid.w;
      parcel.path = result.path.map((index) => ({ x: index % w, y: Math.floor(index / w) }));
      parcel.seg = 0;
      parcel.t = 0;
      parcel.state = 'moving';
      parcel.pathVersion = this.world.version;
    } catch {
      if (parcel.state === 'routing') {
        parcel.state = 'waiting';
        parcel.wait = 0;
      }
    }
  }
  waitUpdate(parcel, dt) {
    parcel.wait += dt;
    if (parcel.wait < 1) return;
    parcel.wait = 0;
    const destination = this.world.receivers.get(parcel.destination);
    const current = parcel.path && parcel.path[parcel.seg] ? parcel.path[parcel.seg] : null;
    if (destination && current && current.x === destination.x && current.y === destination.y) {
      this.enqueue(parcel, destination);
      return;
    }
    this.reroute(parcel);
  }
  async compact(compactor, chosen) {
    try {
      for (const parcel of chosen) {
        const index = compactor.queue.indexOf(parcel);
        if (index >= 0) compactor.queue.splice(index, 1);
      }
      const from = { x: compactor.x, y: compactor.y };
      let destination = this.world.receivers.get(chosen[0].destination);
      let path = destination ? await this.pathfinder.find(this.world.grid, from, { x: destination.x, y: destination.y }) : null;
      if (!path) {
        const result = await this.findPathToAny(from, chosen[0].destination);
        if (!result) {
          compactor.queue.push(...chosen);
          compactor.cooldown = 2;
          return;
        }
        destination = result.receiver;
        path = result.path;
      }
      if (this.world.compactors.get(compactor.id) !== compactor) {
        for (const parcel of chosen) this.releaseParcel(parcel, compactor.x, compactor.y);
        return;
      }
      if (chosen.length === 1) {
        chosen[0].destination = destination.id;
        this.startMoving(chosen[0], path, compactor.x, compactor.y);
      } else {
        const contents = chosen.flatMap((parcel) => parcel.compacted ? parcel.contents : [{ type: parcel.type, value: parcel.value }]);
        const value = Math.round(chosen.reduce((sum, parcel) => sum + parcel.value, 0) * 1.2);
        const parcel = {
          id: this.nextId++,
          type: 'compacted',
          compacted: true,
          contents,
          baseValue: value,
          value,
          priced: true,
          origin: chosen[0].origin,
          destination: destination.id,
          state: 'moving',
          path: null,
          seg: 0,
          t: 0,
          x: compactor.x,
          y: compactor.y,
          wait: 0,
          routeStarted: 0,
          pathVersion: -1
        };
        this.startMoving(parcel, path, compactor.x, compactor.y);
      }
      compactor.processed += chosen.reduce((sum, parcel) => sum + (parcel.compacted ? parcel.contents.length : 1), 0);
    } catch {
      compactor.queue.push(...chosen);
      compactor.cooldown = 2;
    }
  }
  releaseQueue(compactor) {
    for (const parcel of compactor.queue) this.releaseParcel(parcel, compactor.x, compactor.y);
    compactor.queue.length = 0;
    compactor.pending = null;
  }
  releaseReceiver(receiver) {
    for (const parcel of receiver.queue) this.releaseParcel(parcel, receiver.x, receiver.y);
    receiver.queue.length = 0;
  }
  releaseParcel(parcel, x, y) {
    parcel.state = 'waiting';
    parcel.wait = 0;
    parcel.path = [{ x, y }];
    parcel.seg = 0;
    parcel.t = 0;
    parcel.x = x;
    parcel.y = y;
    parcel.pathVersion = -1;
    if (!this.active.includes(parcel)) this.active.push(parcel);
  }
  removeActive(parcel) {
    const index = this.active.indexOf(parcel);
    if (index >= 0) this.active.splice(index, 1);
  }
  distance(a, b) {
    return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  }
}
