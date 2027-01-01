export function createLoop(step, render) {
  const dt = 0.1;
  let accumulator = 0;
  let last = performance.now();
  let speed = 1;
  function frame(now) {
    const elapsed = Math.min(0.5, (now - last) / 1000);
    last = now;
    accumulator += elapsed * speed;
    let guard = 0;
    while (accumulator >= dt && guard < 40) {
      step(dt);
      accumulator -= dt;
      guard++;
    }
    if (guard >= 40) accumulator = 0;
    render(accumulator / dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return {
    setSpeed(value) {
      speed = value;
    },
    getSpeed() {
      return speed;
    }
  };
}
