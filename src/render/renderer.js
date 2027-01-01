import { STRUCT, PARCEL_TYPES } from '../data/definitions.js';
import { roughLine, roughRect, roughTriangle } from './rough.js';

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
    ctx.fillStyle = '#ffffcc';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    const z = camera.zoom * this.dpr;
    ctx.setTransform(z, 0, 0, z, -camera.x * z, -camera.y * z);
    const view = {
      x1: camera.x,
      y1: camera.y,
      x2: camera.x + this.width / camera.zoom,
      y2: camera.y + this.height / camera.zoom
    };
    if (this.showGrid) this.drawGrid(world, view);
    this.drawRivers(world, view);
    this.drawStructures(world, view, ui);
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
  drawGrid(world, view) {
    const ctx = this.ctx;
    const color = '#d8d8c8';
    const width = 1.2 * this.px;
    for (let x = Math.max(0, Math.floor(view.x1)); x <= Math.min(world.grid.w, Math.ceil(view.x2)); x++) {
      roughLine(ctx, x, Math.max(0, view.y1), x, Math.min(world.grid.h, view.y2), color, width, x * 19 + 3, 0.05);
    }
    for (let y = Math.max(0, Math.floor(view.y1)); y <= Math.min(world.grid.h, Math.ceil(view.y2)); y++) {
      roughLine(ctx, Math.max(0, view.x1), y, Math.min(world.grid.w, view.x2), y, color, width, y * 23 + 7, 0.05);
    }
  }
  drawRivers(world, view) {
    const ctx = this.ctx;
    const grid = world.grid;
    const bounds = this.viewBounds(world, view);
    for (let y = bounds.y1; y <= bounds.y2; y++) {
      for (let x = bounds.x1; x <= bounds.x2; x++) {
        if (!grid.isRiver(x, y)) continue;
        const cx = x + 0.5;
        const cy = y + 0.5;
        let connected = false;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (grid.isRiver(x + dx, y + dy)) connected = true;
        }
        if (!connected) {
          ctx.fillStyle = '#29b6f6';
          ctx.beginPath();
          ctx.arc(cx, cy, 0.17, 0, Math.PI * 2);
          ctx.fill();
        }
        for (const [dx, dy] of [[1, 0], [0, 1]]) {
          if (!grid.isRiver(x + dx, y + dy)) continue;
          roughLine(ctx, cx, cy, cx + dx * 0.5, cy + dy * 0.5, '#29b6f6', 0.34, grid.idx(x, y) * 4 + dx * 2 + dy, 0.12);
        }
      }
    }
  }
  drawStructures(world, view, ui) {
    const ctx = this.ctx;
    const grid = world.grid;
    const bounds = this.viewBounds(world, view);
    for (let y = bounds.y1; y <= bounds.y2; y++) {
      for (let x = bounds.x1; x <= bounds.x2; x++) {
        const index = grid.idx(x, y);
        const code = grid.structure[index];
        if (code === STRUCT.ROAD || code === STRUCT.BRIDGE) {
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx;
            const ny = y + dy;
            if (!grid.inside(nx, ny)) continue;
            if (grid.structure[grid.idx(nx, ny)] === STRUCT.NONE) continue;
            roughLine(ctx, x + 0.5, y + 0.5, nx + 0.5, ny + 0.5, '#9e9e9e', 0.13, index * 11 + dx * 3 + dy + 20, 0.08);
          }
        }
        if (code === STRUCT.BRIDGE) {
          const verticalRiver = grid.isRiver(x, y - 1) || grid.isRiver(x, y + 1);
          if (verticalRiver) roughLine(ctx, x + 0.18, y + 0.5, x + 0.82, y + 0.5, '#a0522d', 0.28, index + 40, 0.04);
          else roughLine(ctx, x + 0.5, y + 0.18, x + 0.5, y + 0.82, '#a0522d', 0.28, index + 40, 0.04);
        }
        if (grid.closed.has(index)) {
          roughLine(ctx, x + 0.2, y + 0.2, x + 0.8, y + 0.8, '#e53935', 0.08, index + 60, 0.03);
          roughLine(ctx, x + 0.8, y + 0.2, x + 0.2, y + 0.8, '#e53935', 0.08, index + 61, 0.03);
        }
      }
    }
    for (const provider of world.providers.values()) {
      const selected = ui.selection && ui.selection.type === 'entity' && ui.selection.entity.id === provider.id;
      roughRect(ctx, provider.x + 0.2, provider.y + 0.2, 0.6, 0.6, selected ? '#29b6f6' : '#222222', 0.07, provider.id * 13, 0.04);
    }
    for (const receiver of world.receivers.values()) {
      const selected = ui.selection && ui.selection.type === 'entity' && ui.selection.entity.id === receiver.id;
      roughTriangle(ctx, [
        { x: receiver.x + 0.5, y: receiver.y + 0.15 },
        { x: receiver.x + 0.85, y: receiver.y + 0.8 },
        { x: receiver.x + 0.15, y: receiver.y + 0.8 }
      ], selected ? '#29b6f6' : '#222222', 0.07, receiver.id * 17, 0.04);
      receiver.queue.slice(0, 6).forEach((parcel, index) => {
        const type = PARCEL_TYPES[parcel.type];
        ctx.fillStyle = parcel.compacted ? '#475569' : type ? type.color : '#475569';
        ctx.fillRect(receiver.x + 0.2 + index * 0.1, receiver.y - 0.15, 0.08, 0.08);
      });
    }
    for (const compactor of world.compactors.values()) {
      roughRect(ctx, compactor.x + 0.2, compactor.y + 0.2, 0.6, 0.6, '#555555', 0.06, compactor.id * 19, 0.04);
      if (compactor.queue.length > 0) {
        ctx.fillStyle = '#555555';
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
      roughRect(ctx, ui.hover.x + 0.05, ui.hover.y + 0.05, 0.9, 0.9, '#81d4fa', 2 * this.px, 999, 0.02);
    }
    const selection = ui.selection;
    if (selection) {
      const cell = selection.type === 'entity' ? selection.entity : selection;
      roughRect(ctx, cell.x + 0.05, cell.y + 0.05, 0.9, 0.9, '#29b6f6', 2 * this.px, 1000, 0.02);
    }
  }
}
