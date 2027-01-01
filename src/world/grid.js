import { STRUCT } from '../data/definitions.js';

export class Grid {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.river = new Uint8Array(w * h);
    this.structure = new Uint8Array(w * h);
    this.roadLevel = new Uint8Array(w * h);
    this.closed = new Set();
  }
  idx(x, y) {
    return y * this.w + x;
  }
  inside(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }
  isRiver(x, y) {
    return this.inside(x, y) && this.river[this.idx(x, y)] === 1;
  }
  setRiver(x, y) {
    this.river[this.idx(x, y)] = 1;
  }
  structureAt(x, y) {
    return this.inside(x, y) ? this.structure[this.idx(x, y)] : -1;
  }
  setStructure(x, y, value) {
    const index = this.idx(x, y);
    this.structure[index] = value;
    if (value === STRUCT.ROAD || value === STRUCT.BRIDGE) {
      if (this.roadLevel[index] === 0) this.roadLevel[index] = 1;
    } else {
      this.roadLevel[index] = 0;
    }
  }
  roadLevelAt(x, y) {
    return this.inside(x, y) ? this.roadLevel[this.idx(x, y)] : 0;
  }
  setRoadLevel(x, y, level) {
    this.roadLevel[this.idx(x, y)] = level;
  }
  passableArray() {
    const result = new Uint8Array(this.w * this.h);
    for (let i = 0; i < result.length; i++) {
      result[i] = this.structure[i] !== 0 && !this.closed.has(i) ? 1 : 0;
    }
    return result;
  }
  serialize() {
    return {
      w: this.w,
      h: this.h,
      river: Array.from(this.river),
      structure: Array.from(this.structure),
      roadLevel: Array.from(this.roadLevel),
      closed: [...this.closed]
    };
  }
  static deserialize(data) {
    const grid = new Grid(data.w, data.h);
    grid.river = Uint8Array.from(data.river);
    grid.structure = Uint8Array.from(data.structure);
    grid.roadLevel = data.roadLevel ? Uint8Array.from(data.roadLevel) : new Uint8Array(data.w * data.h);
    if (!data.roadLevel) {
      for (let i = 0; i < grid.structure.length; i++) {
        if (grid.structure[i] === STRUCT.ROAD || grid.structure[i] === STRUCT.BRIDGE) grid.roadLevel[i] = 1;
      }
    }
    grid.closed = new Set(data.closed);
    return grid;
  }
}
