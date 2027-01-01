import {
  MAINTENANCE,
  STRUCT,
  upgradeCost,
  rateForLevel,
  RECEIVER_MAX_LEVEL,
  PROVIDER_MAX_LEVEL,
  providerIntervalForLevel,
  providerBufferForLevel,
  providerUpgradeCost,
  ROAD_UPGRADE_COST,
  BRIDGE_UPGRADE_COST,
  ROAD_LEVEL2_SPEED,
  BUILDING_MAX_LEVEL,
  warehouseCapacity,
  factoryCooldown,
  buildingUpgradeCost,
  depotDiscount
} from '../data/definitions.js';
import { emit } from '../core/events.js';

const KIND_LABELS = {
  provider: 'Fournisseur',
  receiver: 'Récepteur',
  compactor: 'Compacteur',
  warehouse: 'Entrepôt',
  sorter: 'Trieur',
  factory: 'Usine',
  depot: 'Dépôt'
};

function section(title) {
  const element = document.createElement('section');
  element.className = 'panel-section';
  const heading = document.createElement('h2');
  heading.textContent = title;
  element.appendChild(heading);
  return element;
}

function addRows(container, rows) {
  for (const [label, value] of rows) {
    const row = document.createElement('div');
    row.className = 'stat-row';
    const name = document.createElement('span');
    name.textContent = label;
    const val = document.createElement('span');
    val.className = 'stat-value';
    val.textContent = String(value);
    row.appendChild(name);
    row.appendChild(val);
    container.appendChild(row);
  }
}

export class Inspector {
  constructor(world, economy, progress, network) {
    this.world = world;
    this.economy = economy;
    this.progress = progress;
    this.network = network;
    this.root = document.getElementById('inspector');
    this.selection = null;
  }
  show(selection) {
    this.selection = selection;
    this.render();
  }
  showDefault() {
    this.selection = null;
    this.render();
  }
  render() {
    this.root.replaceChildren();
    if (!this.selection) {
      this.root.classList.add('hidden');
      return;
    }
    this.root.classList.remove('hidden');
    if (this.selection.type === 'entity') this.renderEntity(this.selection.entity);
    else this.renderTile(this.selection.x, this.selection.y);
  }
  renderEntity(entity) {
    const block = section(`${KIND_LABELS[entity.kind]} #${entity.id}`);
    if (entity.kind === 'provider') {
      const level = entity.level || 1;
      addRows(block, [
        ['Niveau', level],
        ['Produits', entity.produced],
        ['Tampon', `${entity.buffer.length} / ${providerBufferForLevel(level)}`],
        ['Production', `${providerIntervalForLevel(level)} s / colis`]
      ]);
      const maxed = level >= PROVIDER_MAX_LEVEL;
      const btn = document.createElement('button');
      btn.className = 'action-button';
      btn.textContent = maxed ? 'Niveau maximal' : `Améliorer → niveau ${level + 1} (${providerUpgradeCost(level)} $)`;
      btn.disabled = maxed || !this.progress.isResearched('upgrades');
      btn.addEventListener('click', () => this.upgradeProvider(entity));
      block.appendChild(btn);
      if (!this.progress.isResearched('upgrades')) {
        const hint = document.createElement('p');
        hint.className = 'hint';
        hint.textContent = 'Technologie « Rénovation » requise.';
        block.appendChild(hint);
      }
    } else if (entity.kind === 'receiver') {
      addRows(block, [
        ['Niveau', entity.level],
        ['Débit', `${entity.rate} colis/s`],
        ["File d'attente", entity.queue.length],
        ['Colis traités', entity.delivered],
        ['Colis reçus', entity.parcels],
        ['Gains', `${Math.floor(entity.earned)} $`]
      ]);
      const maxed = entity.level >= RECEIVER_MAX_LEVEL;
      const btn = document.createElement('button');
      btn.className = 'action-button';
      btn.textContent = maxed ? 'Niveau maximal' : `Améliorer → niveau ${entity.level + 1} (${upgradeCost(entity.level)} $)`;
      btn.disabled = maxed || !this.progress.isResearched('upgrades');
      btn.addEventListener('click', () => this.upgradeReceiver(entity));
      block.appendChild(btn);
      if (!this.progress.isResearched('upgrades')) {
        const hint = document.createElement('p');
        hint.className = 'hint';
        hint.textContent = 'Technologie « Rénovation » requise.';
        block.appendChild(hint);
      }
    } else if (entity.kind === 'compactor') {
      addRows(block, [
        ["File d'attente", entity.queue.length],
        ['Colis compactés', entity.processed]
      ]);
    } else {
      this.renderBuilding(entity, block);
    }
    this.root.appendChild(block);
  }
  renderBuilding(entity, block) {
    const level = entity.level || 1;
    const rows = [
      ['Niveau', level],
      ['Traités', entity.processed]
    ];
    if (entity.kind === 'warehouse') rows.push(['Stock', `${entity.queue.length} / ${warehouseCapacity(level)}`]);
    if (entity.kind === 'factory') rows.push(['Cadence', `${factoryCooldown(level)} s`]);
    if (entity.kind === 'depot') rows.push(['Économie', `-${Math.round(depotDiscount(level) * 100)} % entretien`]);
    addRows(block, rows);
    const maxed = level >= BUILDING_MAX_LEVEL;
    const btn = document.createElement('button');
    btn.className = 'action-button';
    btn.textContent = maxed ? 'Niveau maximal' : `Améliorer → niveau ${level + 1} (${buildingUpgradeCost(entity.kind, level)} $)`;
    btn.disabled = maxed;
    btn.addEventListener('click', () => this.upgradeBuilding(entity));
    block.appendChild(btn);
  }
  upgradeBuilding(entity) {
    this.network.upgradeBuilding(entity.x, entity.y);
    this.render();
  }
  upgradeProvider(entity) {
    if (!this.progress.isResearched('upgrades')) {
      emit('notification', { text: 'Technologie « Rénovation » requise.' });
      return;
    }
    const level = entity.level || 1;
    if (level >= PROVIDER_MAX_LEVEL) return;
    const cost = providerUpgradeCost(level);
    if (!this.economy.canAfford(cost)) {
      emit('notification', { text: 'Fonds insuffisants.' });
      emit('sound', { name: 'error' });
      return;
    }
    this.economy.charge(cost);
    entity.level = level + 1;
    emit('notification', {
      text: `Fournisseur #${entity.id} niveau ${entity.level} : ${providerIntervalForLevel(entity.level)} s / colis, tampon ${providerBufferForLevel(entity.level)}.`
    });
    emit('sound', { name: 'upgrade' });
    this.render();
  }
  upgradeReceiver(entity) {
    if (!this.progress.isResearched('upgrades')) {
      emit('notification', { text: 'Technologie « Rénovation » requise.' });
      return;
    }
    if (entity.level >= RECEIVER_MAX_LEVEL) return;
    const cost = upgradeCost(entity.level);
    if (!this.economy.canAfford(cost)) {
      emit('notification', { text: 'Fonds insuffisants.' });
      emit('sound', { name: 'error' });
      return;
    }
    this.economy.charge(cost);
    entity.level++;
    entity.rate = rateForLevel(entity.level);
    emit('notification', { text: `Récepteur #${entity.id} amélioré (débit ${entity.rate} colis/s).` });
    emit('sound', { name: 'upgrade' });
    this.render();
  }
  renderTile(x, y) {
    const code = this.world.grid.structureAt(x, y);
    const isBridge = code === STRUCT.BRIDGE;
    const level = this.world.grid.roadLevelAt(x, y) || 1;
    const block = section(isBridge ? 'Pont' : 'Route');
    addRows(block, [
      ['Position', `(${x}, ${y})`],
      ['Niveau', level],
      ['Vitesse', level >= 2 ? `×${ROAD_LEVEL2_SPEED}` : '×1'],
      ['Entretien / s', `${MAINTENANCE[isBridge ? 'bridge' : 'road'].toFixed(2)} $`]
    ]);
    if (level < 2) {
      const cost = isBridge ? BRIDGE_UPGRADE_COST : ROAD_UPGRADE_COST;
      const upgradeBtn = document.createElement('button');
      upgradeBtn.className = 'action-button';
      upgradeBtn.textContent = `Améliorer niveau 2 (${cost} $)`;
      upgradeBtn.addEventListener('click', () => {
        this.network.upgradeRoad(x, y);
        this.render();
      });
      block.appendChild(upgradeBtn);
    }
    const btn = document.createElement('button');
    btn.className = 'action-button danger';
    btn.textContent = 'Supprimer';
    btn.addEventListener('click', () => {
      this.network.remove(x, y);
      this.showDefault();
    });
    block.appendChild(btn);
    this.root.appendChild(block);
  }
}
