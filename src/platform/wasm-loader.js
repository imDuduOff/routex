let cached = null;

export function loadWasm() {
  if (!cached) {
    cached = (async () => {
      try {
        const url = new URL('../../rust/routex-sim/pkg/routex_sim.wasm', import.meta.url);
        const response = await fetch(url);
        if (!response.ok) return null;
        const bytes = await response.arrayBuffer();
        const { instance } = await WebAssembly.instantiate(bytes, {});
        return instance.exports;
      } catch {
        return null;
      }
    })();
  }
  return cached;
}

export function findPathWasm(exports, w, h, passable, sx, sy, tx, ty) {
  const total = w * h;
  const inPtr = exports.routex_alloc(total);
  const outPtr = exports.routex_alloc(total * 4);
  try {
    new Uint8Array(exports.memory.buffer, inPtr, total).set(passable);
    const length = exports.routex_find_path(w, h, inPtr, sx, sy, tx, ty, outPtr, total);
    if (length < 0) return null;
    return Array.from(new Int32Array(exports.memory.buffer, outPtr, length));
  } finally {
    exports.routex_free(inPtr, total);
    exports.routex_free(outPtr, total * 4);
  }
}
