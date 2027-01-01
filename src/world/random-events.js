import { STRUCT } from '../data/definitions.js';
import { emit } from '../core/events.js';
import { createRng } from '../core/rng.js';

export class RandomEvents {
  constructor() {
    this.rng = createRng((Math.random() * 4294967295) >>> 0);
    this.timer = 40;
    this.surge = 0;
    this.priority = 0;
    this.roadworks = [];
  }
  reset() {
    this.rng = createRng((Math.random() * 4294967295) >>> 0);
    this.timer = 40;
    this.surge = 0;
    this.priority = 0;
    this.roadworks = [];
  }
  spawnScale() {
    return this.surge > 0 ? 2 : 1;
  }
  update(dt, world) {
    if (this.surge > 0) this.surge -= dt;
    this.timer -= dt;
    for (const work of [...this.roadworks]) {
      work.until -= dt;
      if (work.until <= 0) {
        world.grid.closed.delete(world.grid.idx(work.x, work.y));
        world.version++;
        this.roadworks.splice(this.roadworks.indexOf(work), 1);
      }
    }
    if (this.timer > 0) return;
    this.timer = 45 + this.rng.int(45);
    const roll = this.rng.next();
    if (roll < 0.4) {
      this.surge = 20;
      emit('notification', { text: "Pic d'activité : la production des fournisseurs est doublée pendant 20 s." });
    } else if (roll < 0.75) {
      const cell = this.randomRoadCell(world);
      if (cell) {
        world.grid.closed.add(world.grid.idx(cell.x, cell.y));
        world.version++;
        this.roadworks.push({ x: cell.x, y: cell.y, until: 15 });
        emit('notification', { text: `Travaux : la route en (${cell.x}, ${cell.y}) est coupée pendant 15 s.` });
      }
    } else {
      this.priority = 5;
      emit('notification', { text: 'Colis prioritaires : les 5 prochains colis seront express.' });
    }
  }
  randomRoadCell(world) {
    const cells = [];
    const structure = world.grid.structure;
    for (let i = 0; i < structure.length; i++) {
      if (structure[i] === STRUCT.ROAD || structure[i] === STRUCT.BRIDGE) cells.push(i);
    }
    if (cells.length === 0) return null;
    const index = cells[this.rng.int(cells.length)];
    return { x: index % world.grid.w, y: Math.floor(index / world.grid.w) };
  }
}
