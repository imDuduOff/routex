function noise(seed) {
  const value = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return value - Math.floor(value);
}

export function roughLine(ctx, x1, y1, x2, y2, color, width, seed, roughness = 0.06) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.hypot(dx, dy) || 1;
  const nx = -dy / length;
  const ny = dx / length;
  const segments = Math.max(2, Math.ceil(length * 2));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const offset = i === 0 || i === segments ? 0 : (noise(seed + i) - 0.5) * roughness * 2;
    const x = x1 + dx * t + nx * offset;
    const y = y1 + dy * t + ny * offset;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

export function roughRect(ctx, x, y, w, h, color, width, seed, roughness = 0.04) {
  roughLine(ctx, x, y, x + w, y, color, width, seed, roughness);
  roughLine(ctx, x + w, y, x + w, y + h, color, width, seed + 1, roughness);
  roughLine(ctx, x + w, y + h, x, y + h, color, width, seed + 2, roughness);
  roughLine(ctx, x, y + h, x, y, color, width, seed + 3, roughness);
}

export function roughTriangle(ctx, points, color, width, seed, roughness = 0.04) {
  for (let i = 0; i < 3; i++) {
    const a = points[i];
    const b = points[(i + 1) % 3];
    roughLine(ctx, a.x, a.y, b.x, b.y, color, width, seed + i, roughness);
  }
}
