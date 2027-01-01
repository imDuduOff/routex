import { STRUCT, PARCEL_TYPES } from '../data/definitions.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.showGrid = true;
    this.px = 1;
    this.resize();
  }
  resize() {
    const dpr = window.devicePixelRatio || 1;
    const rect = this.canvas.getBoundingClientRect();
    this.canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    this.canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    this.dpr = dpr;
    this.width = rect.width;
    this.height = rect.height;
  }
  draw(world, parcels, camera, ui) {
    const ctx = this.ctx;
    this.px = 1 / (camera.zoom * this.dpr);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    const z = camera.zoom * this.dpr;
    ctx.setTransform(z, 0, 0, z, -camera.x * z, -camera.y * z);
    const view = {
      x1: camera.x,
      y1: camera.y,
      x2: camera.x + this.width / camera.zoom,
      y2: camera.y + this.height / camera.zoom
    };
    this.drawRivers(world, view);
    if (this.showGrid) this.drawGrid(world, view);
    this.drawStructures(world, view);
    this.drawParcels(parcels);
    this.drawUI(world, ui);
  }
  viewBounds(world, view) {
    return {
      x1: Math.max(0, Math.floor(view.x1)),
      y1: Math.max(0, Math.floor(view.y1)),
      x2: Math.min(world.grid.w - 1, Math.ceil(view.x2)),
      y2: Math.min(world.grid.h - 1, Math.ceil(view.y2))
    };
  }
  drawRivers(world, view) {
    const ctx = this.ctx;
    const grid = world.grid;
    const bounds = this.viewBounds(world, view);
    ctx.fillStyle = '#eff6ff';
    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 0.14;
    ctx.lineCap = 'round';
    for (let y = bounds.y1; y <= bounds.y2; y++) {
      for (let x = bounds.x1; x <= bounds.x2; x++) {
        if (!grid.isRiver(x, y)) continue;
        ctx.fillRect(x, y, 1, 1);
        const cx = x + 0.5;
        const cy = y + 0.5;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        let connected = false;
        for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
          if (grid.isRiver(x + dx, y + dy)) {
            ctx.lineTo(cx + dx * 0.5, cy + dy * 0.5);
            connected = true;
          }
        }
        if (!connected) ctx.lineTo(cx + 0.01, cy);
        ctx.stroke();
      }
    }
  }
  drawGrid(world, view) {
    const ctx = this.ctx;
    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = this.px;
    ctx.beginPath();
    for (let x = Math.max(0, Math.floor(view.x1)); x <= Math.min(world.grid.w, Math.ceil(view.x2)); x++) {
      ctx.moveTo(x, Math.max(0, view.y1));
      ctx.lineTo(x, Math.min(world.grid.h, view.y2));
    }
    for (let y = Math.max(0, Math.floor(view.y1)); y <= Math.min(world.grid.h, Math.ceil(view.y2)); y++) {
      ctx.moveTo(Math.max(0, view.x1), y);
      ctx.lineTo(Math.min(world.grid.w, view.x2), y);
    }
    ctx.stroke();
  }
  drawStructures(world, view) {
    const ctx = this.ctx;
    const grid = world.grid;
    const bounds = this.viewBounds(world, view);
    for (let y = bounds.y1; y <= bounds.y2; y++) {
      for (let x = bounds.x1; x <= bounds.x2; x++) {
        const index = grid.idx(x, y);
        const code = grid.structure[index];
        if (code === STRUCT.ROAD) {
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(x, y, 1, 1);
        } else if (code === STRUCT.BRIDGE) {
          ctx.fillStyle = '#64748b';
          ctx.fillRect(x, y, 1, 1);
        }
        if (grid.closed.has(index)) {
          ctx.fillStyle = 'rgba(248, 113, 113, 0.4)';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    for (const provider of world.providers.values()) {
      ctx.fillStyle = '#334155';
      ctx.fillRect(provider.x + 0.2, provider.y + 0.2, 0.6, 0.6);
    }
    for (const receiver of world.receivers.values()) {
      ctx.fillStyle = '#0e7490';
      ctx.beginPath();
      ctx.moveTo(receiver.x + 0.5, receiver.y + 0.15);
      ctx.lineTo(receiver.x + 0.85, receiver.y + 0.8);
      ctx.lineTo(receiver.x + 0.15, receiver.y + 0.8);
      ctx.closePath();
      ctx.fill();
      receiver.queue.slice(0, 6).forEach((parcel, index) => {
        const type = PARCEL_TYPES[parcel.type];
        ctx.fillStyle = parcel.compacted ? '#475569' : type ? type.color : '#475569';
        ctx.fillRect(receiver.x + 0.2 + index * 0.1, receiver.y - 0.15, 0.08, 0.08);
      });
    }
    for (const compactor of world.compactors.values()) {
      ctx.strokeStyle = '#6d28d9';
      ctx.lineWidth = 0.06;
      ctx.strokeRect(compactor.x + 0.2, compactor.y + 0.2, 0.6, 0.6);
      if (compactor.queue.length > 0) {
        ctx.fillStyle = '#6d28d9';
        ctx.fillRect(compactor.x + 0.42, compactor.y + 0.42, 0.16, 0.16);
      }
    }
  }
  drawParcels(parcels) {
    const ctx = this.ctx;
    for (const parcel of parcels.active) {
      if (parcel.state !== 'moving' && parcel.state !== 'waiting') continue;
      const cx = parcel.x + 0.5;
      const cy = parcel.y + 0.5;
      if (parcel.compacted) {
        ctx.fillStyle = '#475569';
        ctx.fillRect(cx - 0.16, cy - 0.16, 0.32, 0.32);
      } else {
        const type = PARCEL_TYPES[parcel.type];
        ctx.fillStyle = type ? type.color : '#475569';
        ctx.beginPath();
        ctx.arc(cx, cy, 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  drawUI(world, ui) {
    const ctx = this.ctx;
    if (ui.hover && ui.tool !== 'select' && world.grid.inside(ui.hover.x, ui.hover.y)) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2 * this.px;
      ctx.strokeRect(ui.hover.x + 0.05, ui.hover.y + 0.05, 0.9, 0.9);
    }
    const selection = ui.selection;
    if (selection) {
      const cell = selection.type === 'entity' ? selection.entity : selection;
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2 * this.px;
      ctx.strokeRect(cell.x + 0.05, cell.y + 0.05, 0.9, 0.9);
    }
  }
}
