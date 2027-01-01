export function createRng(seed) {
  let state = (seed >>> 0) || 1;
  const api = {
    next() {
      state ^= state << 13;
      state >>>= 0;
      state ^= state >>> 17;
      state ^= state << 5;
      state >>>= 0;
      return state / 4294967296;
    },
    int(max) {
      return Math.floor(api.next() * max);
    },
    pick(items) {
      return items[api.int(items.length)];
    },
    getState() {
      return state;
    },
    setState(value) {
      state = (value >>> 0) || 1;
    }
  };
  return api;
}
