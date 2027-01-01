import { findPathJS } from '../src/sim/pathfinding.js';

self.onmessage = (event) => {
  const { id, w, h, passable, sx, sy, tx, ty } = event.data;
  const path = findPathJS(w, h, passable, sx, sy, tx, ty);
  self.postMessage({ id, path });
};
