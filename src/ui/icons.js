function svg(content) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${content}</svg>`;
}

export const ICONS = {
  select: svg('<path d="M5 3l14 8-6 1-3 6z"/>'),
  route: svg('<circle cx="5" cy="18" r="2"/><circle cx="19" cy="6" r="2"/><path d="M7 18h4c4 0 2-12 6-12"/>'),
  provider: svg('<rect x="5" y="5" width="14" height="14" rx="1"/>'),
  receiver: svg('<path d="M12 4l8 15H4z"/>'),
  compactor: svg('<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 12h8M12 8v8"/>'),
  bulldoze: svg('<path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13"/>'),
  structures: svg('<path d="M3 21V8l6-4v17M9 21V11l6-3v13M15 21V9l6 3v9M2 21h20"/>'),
  research: svg('<path d="M9 3h6M10 3v6l-5 9c-.5 1 .2 2 1.3 2h11.4c1.1 0 1.8-1 1.3-2l-5-9V3"/><path d="M7 15h10"/>'),
  bridges: svg('<path d="M3 18h18M5 18V9m14 9V9M5 9c4-5 10-5 14 0M8 18v-5m8 5v-5"/>'),
  upgrades: svg('<path d="M12 20V5M6 11l6-6 6 6"/>'),
  compaction: svg('<path d="M4 8h16M4 16h16M8 4v16M16 4v16"/>'),
  express: svg('<path d="M13 2L4 14h6l-1 8 9-12h-6z"/>'),
  fragile: svg('<path d="M12 3l8 4v5c0 5-4 8-8 9-4-1-8-4-8-9V7z"/><path d="M12 8v5m0 3v1"/>'),
  save: svg('<path d="M5 3h12l2 2v16H5z"/><path d="M8 3v6h8V3M8 21v-7h8v7"/>'),
  load: svg('<path d="M3 7h7l2 2h9v11H3z"/><path d="M12 11v6m-3-3l3 3 3-3"/>'),
  grid: svg('<path d="M4 4h16v16H4zM4 10h16M4 15h16M10 4v16M15 4v16"/>'),
  quest: svg('<path d="M5 3h14v18H5z"/><path d="M8 8h8M8 12h8M8 16h5"/>'),
  settings: svg('<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10l2 2M19 5l-2 2M7 17l-2 2"/>'),
  sound: svg('<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16 9c2 2 2 4 0 6M18 6c4 4 4 8 0 12"/>'),
  dark: svg('<path d="M20 15A8 8 0 1 1 9 4a7 7 0 0 0 11 11z"/>'),
  warehouse: svg('<path d="M3 21V9l9-6 9 6v12z"/><path d="M7 21v-8h10v8M7 13h10"/>'),
  sorter: svg('<path d="M12 3l9 9-9 9-9-9z"/><path d="M8 12h8M12 8v8"/>'),
  factory: svg('<path d="M3 21V10l6 3V10l6 3V7h6v14z"/><path d="M7 17h2m4 0h2m4 0h2"/>'),
  depot: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v10M7 12h10"/>'),
  pause: svg('<path d="M8 5v14M16 5v14" stroke-width="2.5"/>'),
  play: svg('<path d="M8 5l11 7-11 7z" fill="currentColor" stroke="none"/>'),
  fast: svg('<path d="M4 5l8 7-8 7zM12 5l8 7-8 7z" fill="currentColor" stroke="none"/>'),
  fastPlus: svg('<path d="M3 5l7 7-7 7zM11 5l7 7-7 7z" fill="currentColor" stroke="none"/><path d="M19 4v4M17 6h4"/>'),
  navigation: svg('<circle cx="12" cy="12" r="9"/><path d="M15 9l-2 5-5 2 2-5z"/>'),
  logistics: svg('<path d="M3 7h11v10H3zM14 10h4l3 3v4h-7z"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>'),
  industry: svg('<path d="M3 21V10l6 3V10l6 3V7h6v14z"/><path d="M7 17h2m4 0h2m4 0h2"/>'),
  automation: svg('<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10l2 2M19 5l-2 2M7 17l-2 2"/>'),
  arrowUp: svg('<path d="M12 19V5M6 11l6-6 6 6"/>'),
  arrowDown: svg('<path d="M12 5v14M6 13l6 6 6-6"/>'),
  arrowLeft: svg('<path d="M19 12H5M11 6l-6 6 6 6"/>'),
  arrowRight: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  map: svg('<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15M15 6v15"/>'),
  menu: svg('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>')
};

export function icon(name) {
  return ICONS[name] || '';
}
