import { STRUCT, PARCEL_TYPES } from '../data/definitions.js';

const THEMES = {
  light: {
    background: '#fffbfe',
    grid: '#e7e0ec',
    road: '#79747e',
    entity: '#1c1b1f',
    primary: '#0061a4',
    primaryContainer: '#d6e3ff',
    surfaceContainer: '#f3edf7',
    bridge: '#7a5900',
    riverHighlight: '#90caf9',
    roadDetail: '#b0a8b8',
    bridgeDetail: '#4a3500'
  },
  dark: {
    background: '#141218',
    grid: '#38343e',
    road: '#938f99',
    entity: '#e6e0e9',
    primary: '#a8c7fa',
    primaryContainer: '#0a305f',
    surfaceContainer: '#211f26',
    bridge: '#e7c36a',
    riverHighlight: '#d6e3ff',
    roadDetail: '#d0cad6',
    bridgeDetail: '#8a6d1f'
  }
};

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
    this.px = 1 / camera.zoom;
    this.dark = document.body.classList.contains('dark');
    this.theme = THEMES[this.dark ? 'dark' : 'light'];
    this.background = this.theme.background;
    this.gridColor = this.theme.grid;
    this.roadColor = this.theme.road;
    this.entityColor = this.theme.entity;
    this.riverColor = this.theme.primary;
    this.riverHighlight = this.theme.riverHighlight;
    this.roadDetail = this.theme.roadDetail;
    this.primaryContainer = this.theme.primaryContainer;
    this.surfaceContainer = this.theme.surfaceContainer;
    this.bridgeColor = this.theme.bridge;
    this.bridgeDetail = this.theme.bridgeDetail;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = this.background;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    if (this.showGrid) this.drawDecorGrid(camera);
    const z = camera.zoom * this.dpr;
    ctx.setTransform(z, 0, 0, z, -camera.x * z, -camera.y * z);
    const view = {
      x1: camera.x,
      y1: camera.y,
      x2: camera.x + this.width / camera.zoom,
      y2: camera.y + this.height / camera.zoom
    };
    this.drawRivers(world, view);
    this.drawStructures(world, view, ui);
    this.drawParcels(parcels);
    this.drawUI(world, ui);
  }
  line(x1, y1, x2, y2, color, width) {
    const ctx = this.ctx;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  dashedLine(x1, y1, x2, y2, color, width, dash) {
    const ctx = this.ctx;
    ctx.save();
    ctx.setLineDash(dash);
    this.line(x1, y1, x2, y2, color, width);
    ctx.restore();
  }
  waveLine(x1, y1, x2, y2, color, width, phase) {
    const ctx = this.ctx;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const length = Math.hypot(dx, dy) || 1;
    const nx = -dy / length;
    const ny = dx / length;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let step = 0; step <= 8; step++) {
      const t = step / 8;
      const offset = Math.sin(t * Math.PI * 2 + phase) * 1.2 * this.px;
      const x = x1 + dx * t + nx * offset;
      const y = y1 + dy * t + ny * offset;
      if (step === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  roundedRect(x, y, w, h, r, fill, stroke, lineWidth) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  }
  viewBounds(world, view) {
    return {
      x1: Math.max(0, Math.floor(view.x1)),
      y1: Math.max(0, Math.floor(view.y1)),
      x2: Math.min(world.grid.w - 1, Math.ceil(view.x2)),
      y2: Math.min(world.grid.h - 1, Math.ceil(view.y2))
    };
  }
  drawDecorGrid(camera) {
    const ctx = this.ctx;
    const spacing = 64 * this.dpr;
    const offsetX = ((-camera.x * camera.zoom * this.dpr) % spacing + spacing) % spacing;
    const offsetY = ((-camera.y * camera.zoom * this.dpr) % spacing + spacing) % spacing;
    ctx.strokeStyle = this.gridColor;
    ctx.lineWidth = this.dpr;
    ctx.beginPath();
    for (let x = offsetX; x < this.canvas.width; x += spacing) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.canvas.height);
    }
    for (let y = offsetY; y < this.canvas.height; y += spacing) {
      ctx.moveTo(0, y);
      ctx.lineTo(this.canvas.width, y);
    }
    ctx.stroke();
  }
  drawRivers(world, view) {
    const ctx = this.ctx;
    const grid = world.grid;
    const bounds = this.viewBounds(world, view);
    const width = 7 * this.px;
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
          ctx.fillStyle = this.riverColor;
          ctx.beginPath();
          ctx.arc(cx, cy, 4 * this.px, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = this.riverHighlight;
          ctx.lineWidth = 1.2 * this.px;
          ctx.beginPath();
          ctx.arc(cx, cy, 2.2 * this.px, 0, Math.PI * 2);
          ctx.stroke();
        }
        for (const [dx, dy] of [[1, 0], [0, 1]]) {
          if (!grid.isRiver(x + dx, y + dy)) continue;
          this.line(cx, cy, cx + dx * 0.5, cy + dy * 0.5, this.riverColor, width);
          this.waveLine(cx, cy, cx + dx * 0.5, cy + dy * 0.5, this.riverHighlight, 1.4 * this.px, x * 0.7 + y * 1.3);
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
          const level = grid.roadLevelAt(x, y) || 1;
          const color = code === STRUCT.ROAD && level >= 2 ? this.riverColor : this.roadColor;
          const width = (level >= 2 ? 5 : 4) * this.px;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx;
            const ny = y + dy;
            if (!grid.inside(nx, ny)) continue;
            if (grid.structure[grid.idx(nx, ny)] === STRUCT.NONE) continue;
            this.line(x + 0.5, y + 0.5, nx + 0.5, ny + 0.5, color, width);
            if (code === STRUCT.ROAD) {
              const dash = level >= 2 ? [5 * this.px, 3 * this.px] : [3 * this.px, 4 * this.px];
              this.dashedLine(x + 0.5, y + 0.5, nx + 0.5, ny + 0.5, this.roadDetail, 1 * this.px, dash);
            }
          }
        }
        if (code === STRUCT.BRIDGE) {
          const verticalRiver = grid.isRiver(x, y - 1) || grid.isRiver(x, y + 1);
          if (verticalRiver) {
            this.line(x + 0.12, y + 0.5, x + 0.88, y + 0.5, this.bridgeColor, 6 * this.px);
            this.line(x + 0.12, y + 0.28, x + 0.88, y + 0.28, this.bridgeDetail, 1 * this.px);
            this.line(x + 0.12, y + 0.72, x + 0.88, y + 0.72, this.bridgeDetail, 1 * this.px);
            for (let plank = 1; plank <= 3; plank++) {
              const px = x + 0.12 + plank * 0.19;
              this.line(px, y + 0.32, px, y + 0.68, this.bridgeDetail, 1 * this.px);
            }
          } else {
            this.line(x + 0.5, y + 0.12, x + 0.5, y + 0.88, this.bridgeColor, 6 * this.px);
            this.line(x + 0.28, y + 0.12, x + 0.28, y + 0.88, this.bridgeDetail, 1 * this.px);
            this.line(x + 0.72, y + 0.12, x + 0.72, y + 0.88, this.bridgeDetail, 1 * this.px);
            for (let plank = 1; plank <= 3; plank++) {
              const py = y + 0.12 + plank * 0.19;
              this.line(x + 0.32, py, x + 0.68, py, this.bridgeDetail, 1 * this.px);
            }
          }
        }
        if (grid.closed.has(index)) {
          this.line(x + 0.2, y + 0.2, x + 0.8, y + 0.8, '#e53935', 2 * this.px);
          this.line(x + 0.8, y + 0.2, x + 0.2, y + 0.8, '#e53935', 2 * this.px);
        }
      }
    }
    const providerSize = 20 * this.px;
    for (const provider of world.providers.values()) {
      const selected = ui.selection && ui.selection.type === 'entity' && ui.selection.entity.id === provider.id;
      const cx = provider.x + 0.5;
      const cy = provider.y + 0.5;
      this.roundedRect(
        cx - providerSize / 2,
        cy - providerSize / 2,
        providerSize,
        providerSize,
        6 * this.px,
        selected ? this.primaryContainer : this.surfaceContainer,
        selected ? this.riverColor : this.entityColor,
        2 * this.px
      );
    }
    const receiverSize = 22 * this.px;
    for (const receiver of world.receivers.values()) {
      const selected = ui.selection && ui.selection.type === 'entity' && ui.selection.entity.id === receiver.id;
      const cx = receiver.x + 0.5;
      const cy = receiver.y + 0.5;
      const top = cy - receiverSize / 2;
      const bottom = cy + receiverSize / 2;
      const left = cx - receiverSize / 2;
      const right = cx + receiverSize / 2;
      ctx.fillStyle = selected ? this.primaryContainer : this.surfaceContainer;
      ctx.beginPath();
      ctx.moveTo(cx, top);
      ctx.lineTo(right, bottom);
      ctx.lineTo(left, bottom);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = selected ? this.riverColor : this.entityColor;
      ctx.lineWidth = 2 * this.px;
      ctx.stroke();
      const count = Math.min(receiver.queue.length, 6);
      for (let index = 0; index < count; index++) {
        const parcel = receiver.queue[index];
        const type = PARCEL_TYPES[parcel.type];
        ctx.fillStyle = parcel.compacted ? (this.dark ? '#b0bec5' : '#475569') : type ? (this.dark && parcel.type === 'standard' ? '#e0e0e0' : type.color) : '#475569';
        const dot = 3 * this.px;
        const startX = cx - ((count - 1) * 6 * this.px) / 2;
        ctx.fillRect(startX + index * 6 * this.px, top - 8 * this.px, dot, dot);
      }
    }
    const compactorSize = 18 * this.px;
    for (const compactor of world.compactors.values()) {
      const cx = compactor.x + 0.5;
      const cy = compactor.y + 0.5;
      this.roundedRect(
        cx - compactorSize / 2,
        cy - compactorSize / 2,
        compactorSize,
        compactorSize,
        5 * this.px,
        this.surfaceContainer,
        this.entityColor,
        2 * this.px
      );
      if (compactor.queue.length > 0) {
        ctx.fillStyle = this.entityColor;
        const dot = 6 * this.px;
        ctx.fillRect(cx - dot / 2, cy - dot / 2, dot, dot);
      }
    }
    for (const building of world.buildings.values()) {
      const cx = building.x + 0.5;
      const cy = building.y + 0.5;
      const size = 24 * this.px;
      const color = this.entityColor;
      if (building.kind === 'warehouse') {
        this.roundedRect(cx - size / 2, cy - size / 2, size, size, 5 * this.px, this.surfaceContainer, color, 2 * this.px);
        this.line(cx - size * 0.3, cy - size * 0.1, cx + size * 0.3, cy - size * 0.1, color, 2 * this.px);
      } else if (building.kind === 'sorter') {
        ctx.strokeStyle = this.riverColor;
        ctx.lineWidth = 2 * this.px;
        ctx.beginPath();
        ctx.moveTo(cx, cy - size / 2);
        ctx.lineTo(cx + size / 2, cy);
        ctx.lineTo(cx, cy + size / 2);
        ctx.lineTo(cx - size / 2, cy);
        ctx.closePath();
        ctx.stroke();
      } else if (building.kind === 'factory') {
        this.roundedRect(cx - size / 2, cy - size / 2, size, size, 5 * this.px, this.surfaceContainer, color, 2 * this.px);
        this.line(cx + size * 0.2, cy - size / 2, cx + size * 0.2, cy - size * 0.8, color, 3 * this.px);
      } else if (building.kind === 'depot') {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2 * this.px;
        ctx.beginPath();
        ctx.arc(cx, cy, size * 0.45, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(cx, cy, 3 * this.px, 0, Math.PI * 2);
        ctx.fill();
      }
      if ((building.level || 1) > 1) {
        ctx.fillStyle = this.riverColor;
        ctx.beginPath();
        ctx.arc(cx + size * 0.35, cy - size * 0.35, 3 * this.px, 0, Math.PI * 2);
        ctx.fill();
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
        ctx.fillStyle = this.entityColor;
        const size = 8 * this.px;
        ctx.fillRect(cx - size / 2, cy - size / 2, size, size);
      } else {
        const type = PARCEL_TYPES[parcel.type];
        ctx.fillStyle = parcel.type === 'standard' ? this.entityColor : type ? type.color : this.entityColor;
        ctx.beginPath();
        ctx.arc(cx, cy, 4 * this.px, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  drawUI(world, ui) {
    const ctx = this.ctx;
    if (ui.hover && ui.tool !== 'select' && world.grid.inside(ui.hover.x, ui.hover.y)) {
      const size = 26 * this.px;
      const cx = ui.hover.x + 0.5;
      const cy = ui.hover.y + 0.5;
      ctx.strokeStyle = '#81d4fa';
      ctx.lineWidth = 2 * this.px;
      ctx.strokeRect(cx - size / 2, cy - size / 2, size, size);
    }
    const selection = ui.selection;
    if (selection) {
      const cell = selection.type === 'entity' ? selection.entity : selection;
      const size = 30 * this.px;
      const cx = cell.x + 0.5;
      const cy = cell.y + 0.5;
      ctx.strokeStyle = '#29b6f6';
      ctx.lineWidth = 2 * this.px;
      ctx.strokeRect(cx - size / 2, cy - size / 2, size, size);
    }
  }
}
