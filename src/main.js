import { createLoop } from './core/loop.js';
import { on } from './core/events.js';
import { Progress } from './core/progress.js';
import { World } from './world/world.js';
import { RandomEvents } from './world/random-events.js';
import { Economy } from './sim/economy.js';
import { Network } from './sim/network.js';
import { Parcels } from './sim/parcels.js';
import { Machines } from './sim/machines.js';
import { Pathfinder } from './platform/worker-client.js';
import { AudioManager } from './platform/audio.js';
import { saveGame, loadGame } from './platform/storage.js';
import { loadPrefs, savePrefs } from './platform/prefs.js';
import { Camera } from './render/camera.js';
import { Renderer } from './render/renderer.js';
import { Hud } from './ui/hud.js';
import { Toolbar } from './ui/toolbar.js';
import { Inspector } from './ui/inspector.js';
import { Settings } from './ui/settings.js';
import { icon } from './ui/icons.js';
import { STRUCT } from './data/definitions.js';

const BUILDABLE_TOOLS = new Set(['provider', 'receiver', 'compactor', 'warehouse', 'sorter', 'factory', 'depot']);

const canvas = document.getElementById('game-canvas');
const world = World.generateProcedural();
const economy = new Economy(500);
const progress = new Progress(economy);
const pathfinder = new Pathfinder();
const audio = new AudioManager();
const parcels = new Parcels(world, economy, pathfinder, progress);
const randomEvents = new RandomEvents();
const network = new Network(world, economy, progress);
const machines = new Machines(world, parcels, progress, randomEvents);
const camera = new Camera(canvas, world.grid.w, world.grid.h);
const renderer = new Renderer(canvas);
const hud = new Hud(economy, progress, parcels);
const inspector = new Inspector(world, economy, progress, network);
const resizeObserver = new ResizeObserver(() => {
  renderer.resize();
});
resizeObserver.observe(document.getElementById('viewport'));
const settings = new Settings(audio);
let currentTool = 'select';
let routeSource = null;
const toolbarElement = document.getElementById('toolbar');
let quickSection = null;
document.querySelectorAll('[data-icon]').forEach((element) => {
  element.innerHTML = icon(element.dataset.icon);
});
const topbar = document.getElementById('topbar');
const menuButton = document.getElementById('btn-menu');
const topbarContent = document.getElementById('topbar-content');
function setMenuOpen(open) {
  topbar.classList.toggle('menu-open', open);
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
}
menuButton.addEventListener('click', () => setMenuOpen(!topbar.classList.contains('menu-open')));
topbarContent.addEventListener('click', (event) => {
  if (event.target.closest?.('button, input, label')) setMenuOpen(false);
});
document.addEventListener('click', (event) => {
  if (topbar.classList.contains('menu-open') && !topbar.contains(event.target)) setMenuOpen(false);
});
const toolbar = new Toolbar(progress, economy, (tool) => {
  currentTool = tool;
  routeSource = null;
  closeQuickMenu();
});

function closeQuickMenu() {
  toolbarElement.classList.add('hidden');
  quickSection = null;
  document.getElementById('btn-structures').classList.remove('active');
  document.getElementById('btn-research').classList.remove('active');
}

function toggleQuickSection(section) {
  if (quickSection === section && !toolbarElement.classList.contains('hidden')) {
    closeQuickMenu();
    return;
  }
  quickSection = section;
  toolbarElement.classList.remove('hidden');
  toolbarElement.querySelector('.construction-section').classList.toggle('hidden', section !== 'structures');
  toolbarElement.querySelector('.techs-section').classList.toggle('hidden', section !== 'research');
  document.getElementById('btn-structures').classList.toggle('active', section === 'structures');
  document.getElementById('btn-research').classList.toggle('active', section === 'research');
}

document.getElementById('btn-structures').addEventListener('click', () => toggleQuickSection('structures'));
document.getElementById('btn-research').addEventListener('click', () => toggleQuickSection('research'));

let panning = null;
let dragging = false;
let touchState = null;
let pinchState = null;
let lastTouchAt = -Infinity;
let hover = null;
let inspectorFrames = 0;

function cellFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  const point = camera.screenToWorld(event.clientX - rect.left, event.clientY - rect.top);
  return { x: Math.floor(point.x), y: Math.floor(point.y) };
}

function applyTool(cell) {
  if (!world.grid.inside(cell.x, cell.y)) return;
  if (currentTool === 'select') {
    const entity = world.entityAt(cell.x, cell.y);
    if (entity) inspector.show({ type: 'entity', entity });
    else if (world.grid.structureAt(cell.x, cell.y) !== STRUCT.NONE) inspector.show({ type: 'tile', x: cell.x, y: cell.y });
    else inspector.showDefault();
    return;
  }
  if (currentTool === 'route') {
    if (routeSource && world.providers.get(routeSource.id) !== routeSource) routeSource = null;
    const entity = world.entityAt(cell.x, cell.y);
    if (!routeSource) {
      if (entity && entity.kind === 'provider') {
        routeSource = entity;
        inspector.show({ type: 'entity', entity });
        hud.notify('Fournisseur sélectionné. Cliquez sur un récepteur pour calculer et construire la route.');
      } else {
        hud.notify('Sélectionnez d’abord un fournisseur avec l’outil Route.');
      }
      return;
    }
    if (entity && entity.kind === 'provider') {
      if (entity.id === routeSource.id) {
        routeSource = null;
        hud.notify('Sélection de route annulée.');
      } else {
        routeSource = entity;
        inspector.show({ type: 'entity', entity });
        hud.notify('Nouveau fournisseur sélectionné. Cliquez sur un récepteur.');
      }
      return;
    }
    if (entity && entity.kind === 'receiver') {
      const plan = network.buildRoute(routeSource, entity);
      if (plan) {
        routeSource = null;
        inspector.showDefault();
      }
      return;
    }
    hud.notify('Cliquez sur un récepteur pour terminer la route.');
    return;
  }
  if (BUILDABLE_TOOLS.has(currentTool)) network.buildEntity(currentTool, cell.x, cell.y);
  else if (currentTool === 'bulldoze') network.remove(cell.x, cell.y);
}

canvas.addEventListener('mousedown', (event) => {
  if (performance.now() - lastTouchAt < 500) return;
  setMenuOpen(false);
  if (event.button === 1 || event.button === 2) {
    panning = { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, moved: false };
    event.preventDefault();
    return;
  }
  if (event.button !== 0) return;
  dragging = true;
  if (currentTool === 'select') panning = { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, moved: false };
  applyTool(cellFromEvent(event));
});

window.addEventListener('mousemove', (event) => {
  if (panning) {
    const distance = Math.hypot(event.clientX - panning.startX, event.clientY - panning.startY);
    if (!panning.moved && distance < 4) return;
    panning.moved = true;
    camera.pan(event.clientX - panning.x, event.clientY - panning.y);
    panning.x = event.clientX;
    panning.y = event.clientY;
    return;
  }
  hover = cellFromEvent(event);
  if (dragging && currentTool === 'bulldoze') applyTool(hover);
});

window.addEventListener('mouseup', () => {
  panning = null;
  dragging = false;
});

canvas.addEventListener('touchstart', (event) => {
  lastTouchAt = performance.now();
  setMenuOpen(false);
  if (event.touches.length === 2) {
    const [first, second] = event.touches;
    touchState = null;
    pinchState = {
      distance: Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY)
    };
    event.preventDefault();
    return;
  }
  if (event.touches.length !== 1) return;
  const touch = event.touches[0];
  touchState = { x: touch.clientX, y: touch.clientY, startX: touch.clientX, startY: touch.clientY, moved: false };
  pinchState = null;
  event.preventDefault();
}, { passive: false });

canvas.addEventListener('touchmove', (event) => {
  if (event.touches.length === 2 && pinchState) {
    const [first, second] = event.touches;
    const distance = Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY);
    const x = (first.clientX + second.clientX) / 2;
    const y = (first.clientY + second.clientY) / 2;
    const rect = canvas.getBoundingClientRect();
    camera.zoomAt(x - rect.left, y - rect.top, pinchState.distance - distance);
    pinchState = { distance };
    event.preventDefault();
    return;
  }
  if (event.touches.length !== 1 || !touchState) return;
  const touch = event.touches[0];
  const distance = Math.hypot(touch.clientX - touchState.startX, touch.clientY - touchState.startY);
  if (!touchState.moved && distance < 6) return;
  if (!touchState.moved && currentTool === 'bulldoze') applyTool(cellFromEvent({ clientX: touchState.startX, clientY: touchState.startY }));
  touchState.moved = true;
  if (currentTool === 'bulldoze') {
    hover = cellFromEvent(touch);
    applyTool(hover);
  } else {
    camera.pan(touch.clientX - touchState.x, touch.clientY - touchState.y);
  }
  touchState.x = touch.clientX;
  touchState.y = touch.clientY;
  event.preventDefault();
}, { passive: false });

canvas.addEventListener('touchend', (event) => {
  if (event.touches.length === 0) {
    if (touchState && !touchState.moved) applyTool(cellFromEvent({ clientX: touchState.startX, clientY: touchState.startY }));
    touchState = null;
    pinchState = null;
    event.preventDefault();
    return;
  }
  if (event.touches.length === 1) {
    const touch = event.touches[0];
    touchState = { x: touch.clientX, y: touch.clientY, startX: touch.clientX, startY: touch.clientY, moved: Boolean(pinchState) };
    pinchState = null;
  }
  event.preventDefault();
}, { passive: false });

canvas.addEventListener('touchcancel', () => {
  touchState = null;
  pinchState = null;
});

canvas.addEventListener('wheel', (event) => {
  event.preventDefault();
  const rect = canvas.getBoundingClientRect();
  camera.zoomAt(event.clientX - rect.left, event.clientY - rect.top, event.deltaY);
}, { passive: false });

canvas.addEventListener('contextmenu', (event) => event.preventDefault());

window.addEventListener('keydown', (event) => {
  const tag = event.target.tagName;
  if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    const directions = {
      ArrowUp: [0, -2],
      ArrowDown: [0, 2],
      ArrowLeft: [-2, 0],
      ArrowRight: [2, 0],
      w: [0, -2],
      s: [0, 2],
      a: [-2, 0],
      d: [2, 0]
    };
    if (directions[key]) {
      event.preventDefault();
      camera.move(directions[key][0], directions[key][1]);
      return;
    }
  }
  if (event.key === 'Escape') {
    routeSource = null;
    closeQuickMenu();
    setMenuOpen(false);
    settings.close();
    toolbar.selectById('select');
  }
});

window.addEventListener('resize', () => {
  renderer.resize();
  if (window.innerWidth > 900 && window.innerHeight > 600) setMenuOpen(false);
});

const loop = createLoop((dt) => {
  machines.update(dt);
  parcels.update(dt);
  randomEvents.update(dt, world);
  economy.update(dt, network.maintenancePerSecond());
}, () => {
  renderer.draw(world, parcels, camera, { tool: currentTool, hover, selection: inspector.selection });
  hud.update();
  inspectorFrames++;
  if (inspectorFrames % 30 === 0) inspector.render();
});

document.querySelectorAll('#speed-controls button').forEach((btn) => {
  btn.addEventListener('click', () => {
    loop.setSpeed(Number(btn.dataset.speed));
    document.querySelectorAll('#speed-controls button').forEach((other) => {
      other.classList.toggle('active', other === btn);
    });
  });
});

const panDirections = { up: [0, -4], down: [0, 4], left: [-4, 0], right: [4, 0] };
document.querySelectorAll('[data-pan]').forEach((button) => {
  button.addEventListener('click', () => {
    const direction = panDirections[button.dataset.pan];
    camera.move(direction[0], direction[1]);
  });
});

const gridToggle = document.getElementById('toggle-grid');
gridToggle.addEventListener('change', () => {
  renderer.showGrid = gridToggle.checked;
  savePrefs({ grid: renderer.showGrid });
});

function serialize() {
  return {
    version: 1,
    savedAt: new Date().toISOString(),
    world: world.serialize(),
    economy: economy.serialize(),
    progress: progress.serialize()
  };
}

async function doSave() {
  try {
    await saveGame('slot1', serialize());
    hud.notify('Partie sauvegardée.');
  } catch {
    hud.notify('Échec de la sauvegarde.');
  }
}

async function doLoad() {
  try {
    const data = (await loadGame('slot1')) || (await loadGame('autosave'));
    if (!data) {
      hud.notify('Aucune sauvegarde disponible.');
      return;
    }
    world.restore(data.world);
    economy.restore(data.economy);
    progress.restore(data.progress);
    parcels.active.length = 0;
    routeSource = null;
    closeQuickMenu();
    inspector.showDefault();
    toolbar.refresh();
    hud.notify('Partie chargée.');
  } catch {
    hud.notify('Échec du chargement.');
  }
}

function regenerateMap() {
  if (!window.confirm('Générer une nouvelle carte ? La partie actuelle sera remplacée.')) return;
  const fresh = World.generateProcedural();
  world.restore(fresh.serialize());
  economy.restore({ money: 500, spent: 0 });
  progress.restore({ researched: [], objectiveIndex: 0, researchPoints: 0, stats: { deliveries: 0, earned: 0 } });
  randomEvents.reset();
  parcels.active.length = 0;
  routeSource = null;
  closeQuickMenu();
  inspector.showDefault();
  toolbar.refresh();
  camera.centerOn(world.grid.w / 2, world.grid.h / 2);
  settings.close();
  hud.notify(`Nouvelle carte générée avec la graine ${fresh.seed}.`);
}

document.getElementById('btn-save').addEventListener('click', doSave);
document.getElementById('btn-load').addEventListener('click', doLoad);
document.getElementById('btn-new-map').addEventListener('click', regenerateMap);

setInterval(() => {
  saveGame('autosave', serialize()).catch(() => {});
}, 60000);

on('objective', () => inspector.render());

async function init() {
  const prefs = loadPrefs();
  renderer.showGrid = prefs.grid !== false;
  gridToggle.checked = renderer.showGrid;
  camera.centerOn(world.grid.w / 2, world.grid.h / 2);
  inspector.showDefault();
  await pathfinder.init();
}

init();
