export function findPathJS(w, h, passable, sx, sy, tx, ty) {
  if (sx < 0 || sy < 0 || tx < 0 || ty < 0 || sx >= w || sy >= h || tx >= w || ty >= h) return null;
  const start = sy * w + sx;
  const goal = ty * w + tx;
  if (passable[start] !== 1 || passable[goal] !== 1) return null;
  if (start === goal) return [start];
  const total = w * h;
  const g = new Float64Array(total).fill(Infinity);
  const came = new Int32Array(total).fill(-1);
  const closed = new Uint8Array(total);
  const open = [start];
  g[start] = 0;
  const heuristic = (index) => {
    const x = index % w;
    const y = Math.floor(index / w);
    return Math.abs(x - tx) + Math.abs(y - ty);
  };
  while (open.length > 0) {
    let best = 0;
    for (let i = 1; i < open.length; i++) {
      if (g[open[i]] + heuristic(open[i]) < g[open[best]] + heuristic(open[best])) best = i;
    }
    const current = open.splice(best, 1)[0];
    if (current === goal) {
      const path = [];
      let node = current;
      while (node !== -1) {
        path.push(node);
        node = came[node];
      }
      return path.reverse();
    }
    closed[current] = 1;
    const cx = current % w;
    const cy = Math.floor(current / w);
    const neighbors = [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]];
    for (const [nx, ny] of neighbors) {
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const next = ny * w + nx;
      if (passable[next] !== 1 || closed[next]) continue;
      const tentative = g[current] + 1;
      if (tentative < g[next]) {
        g[next] = tentative;
        came[next] = current;
        if (!open.includes(next)) open.push(next);
      }
    }
  }
  return null;
}
