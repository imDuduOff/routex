export class Grid {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.river = new Uint8Array(w * h);
    this.structure = new Uint8Array(w * h);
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
    this.structure[this.idx(x, y)] = value;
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
      closed: [...this.closed]
    };
  }
  static deserialize(data) {
    const grid = new Grid(data.w, data.h);
    grid.river = Uint8Array.from(data.river);
    grid.structure = Uint8Array.from(data.structure);
    grid.closed = new Set(data.closed);
    return grid;
  }
}
