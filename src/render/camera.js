export class Camera {
  constructor(canvas, worldW, worldH) {
    this.canvas = canvas;
    this.worldW = worldW;
    this.worldH = worldH;
    this.x = 0;
    this.y = 0;
    this.zoom = 26;
  }
  screenToWorld(sx, sy) {
    return { x: sx / this.zoom + this.x, y: sy / this.zoom + this.y };
  }
  pan(dx, dy) {
    this.x -= dx / this.zoom;
    this.y -= dy / this.zoom;
    this.clamp();
  }
  zoomAt(sx, sy, delta) {
    const before = this.screenToWorld(sx, sy);
    const factor = delta > 0 ? 0.9 : 1.1;
    this.zoom = Math.min(64, Math.max(8, this.zoom * factor));
    const after = this.screenToWorld(sx, sy);
    this.x += before.x - after.x;
    this.y += before.y - after.y;
    this.clamp();
  }
  centerOn(wx, wy) {
    this.x = wx - this.canvas.clientWidth / this.zoom / 2;
    this.y = wy - this.canvas.clientHeight / this.zoom / 2;
    this.clamp();
  }
  clamp() {
    const vw = this.canvas.clientWidth / this.zoom;
    const vh = this.canvas.clientHeight / this.zoom;
    const margin = 4;
    const minX = -margin;
    const minY = -margin;
    const maxX = Math.max(minX, this.worldW - vw + margin);
    const maxY = Math.max(minY, this.worldH - vh + margin);
    this.x = Math.min(Math.max(this.x, minX), maxX);
    this.y = Math.min(Math.max(this.y, minY), maxY);
  }
}
