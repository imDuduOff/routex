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

const canvas = document.getElementById('game-canvas');
const world = World.generate();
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
  camera.clamp();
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
  if (currentTool === 'provider') network.buildEntity('provider', cell.x, cell.y);
  else if (currentTool === 'receiver') network.buildEntity('receiver', cell.x, cell.y);
  else if (currentTool === 'compactor') network.buildEntity('compactor', cell.x, cell.y);
  else if (currentTool === 'bulldoze') network.remove(cell.x, cell.y);
}

canvas.addEventListener('mousedown', (event) => {
  if (event.button === 1 || event.button === 2) {
    panning = { x: event.clientX, y: event.clientY };
    event.preventDefault();
    return;
  }
  if (event.button !== 0) return;
  dragging = true;
  applyTool(cellFromEvent(event));
});

window.addEventListener('mousemove', (event) => {
  if (panning) {
    camera.pan(event.clientX - panning.x, event.clientY - panning.y);
    panning = { x: event.clientX, y: event.clientY };
    return;
  }
  hover = cellFromEvent(event);
  if (dragging && currentTool === 'bulldoze') applyTool(hover);
});

window.addEventListener('mouseup', () => {
  panning = null;
  dragging = false;
});

canvas.addEventListener('wheel', (event) => {
  event.preventDefault();
  const rect = canvas.getBoundingClientRect();
  camera.zoomAt(event.clientX - rect.left, event.clientY - rect.top, event.deltaY);
}, { passive: false });

canvas.addEventListener('contextmenu', (event) => event.preventDefault());

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    routeSource = null;
    closeQuickMenu();
    settings.close();
    toolbar.selectById('select');
  }
});

window.addEventListener('resize', () => {
  renderer.resize();
  camera.clamp();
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

document.getElementById('btn-save').addEventListener('click', doSave);
document.getElementById('btn-load').addEventListener('click', doLoad);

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
