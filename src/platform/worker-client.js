import { findPathJS } from '../sim/pathfinding.js';
import { loadWasm, findPathWasm } from './wasm-loader.js';

export class Pathfinder {
  constructor() {
    this.wasm = null;
    this.worker = null;
    this.seq = 0;
    this.pending = new Map();
  }
  async init() {
    this.wasm = await loadWasm();
    try {
      this.worker = new Worker(new URL('../../workers/sim-worker.js', import.meta.url), { type: 'module' });
      this.worker.onmessage = (event) => {
        const { id, path } = event.data;
        const resolve = this.pending.get(id);
        if (resolve) {
          this.pending.delete(id);
          resolve(path);
        }
      };
      this.worker.onerror = () => {
        this.worker = null;
      };
    } catch {
      this.worker = null;
    }
  }
  find(grid, from, to) {
    const passable = grid.passableArray();
    if (this.wasm) {
      try {
        return Promise.resolve(findPathWasm(this.wasm, grid.w, grid.h, passable, from.x, from.y, to.x, to.y));
      } catch {
        return Promise.resolve(findPathJS(grid.w, grid.h, passable, from.x, from.y, to.x, to.y));
      }
    }
    if (this.worker) {
      return new Promise((resolve) => {
        const id = ++this.seq;
        const timer = setTimeout(() => {
          if (this.pending.has(id)) {
            this.pending.delete(id);
            resolve(findPathJS(grid.w, grid.h, passable, from.x, from.y, to.x, to.y));
          }
        }, 2000);
        this.pending.set(id, (path) => {
          clearTimeout(timer);
          resolve(path);
        });
        this.worker.postMessage({ id, w: grid.w, h: grid.h, passable, sx: from.x, sy: from.y, tx: to.x, ty: to.y });
      });
    }
    return Promise.resolve(findPathJS(grid.w, grid.h, passable, from.x, from.y, to.x, to.y));
  }
}
