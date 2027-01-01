import { OBJECTIVES, MAINTENANCE, STRUCT, upgradeCost, rateForLevel, RECEIVER_MAX_LEVEL } from '../data/definitions.js';
import { emit } from '../core/events.js';

const KIND_LABELS = { provider: 'Fournisseur', receiver: 'Récepteur', compactor: 'Compacteur' };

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
  constructor(world, economy, progress, network, parcels) {
    this.world = world;
    this.economy = economy;
    this.progress = progress;
    this.network = network;
    this.parcels = parcels;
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
    if (!this.selection) this.renderDefault();
    else if (this.selection.type === 'entity') this.renderEntity(this.selection.entity);
    else this.renderTile(this.selection.x, this.selection.y);
  }
  renderDefault() {
    const objectives = section('Objectifs');
    OBJECTIVES.forEach((objective, index) => {
      const row = document.createElement('div');
      row.className = 'objective-row';
      if (index < this.progress.objectiveIndex) row.classList.add('done');
      else if (index === this.progress.objectiveIndex) row.classList.add('current');
      const marker = index < this.progress.objectiveIndex ? '✓' : index === this.progress.objectiveIndex ? '→' : '·';
      row.textContent = `${marker} ${objective.text} (+${objective.reward} $)`;
      objectives.appendChild(row);
    });
    this.root.appendChild(objectives);
    const stats = section('Statistiques');
    const network = this.network.stats();
    addRows(stats, [
      ['Colis livrés', this.progress.stats.deliveries],
      ['Gains totaux', `${Math.floor(this.progress.stats.earned)} $`],
      ['Dépenses', `${Math.floor(this.economy.spent)} $`],
      ['Colis actifs', this.parcels.active.length],
      ['Routes', network.road],
      ['Ponts', network.bridge],
      ['Compacteurs', network.compactor],
      ['Entretien / s', `${network.maintenance.toFixed(2)} $`]
    ]);
    this.root.appendChild(stats);
  }
  renderEntity(entity) {
    const block = section(`${KIND_LABELS[entity.kind]} #${entity.id}`);
    if (entity.kind === 'provider') {
      addRows(block, [
        ['Produits', entity.produced],
        ['Tampon', entity.buffer.length]
      ]);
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
    }
    this.root.appendChild(block);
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
      return;
    }
    this.economy.charge(cost);
    entity.level++;
    entity.rate = rateForLevel(entity.level);
    emit('notification', { text: `Récepteur #${entity.id} amélioré (débit ${entity.rate} colis/s).` });
    this.render();
  }
  renderTile(x, y) {
    const code = this.world.grid.structureAt(x, y);
    const isBridge = code === STRUCT.BRIDGE;
    const block = section(isBridge ? 'Pont' : 'Route');
    addRows(block, [
      ['Position', `(${x}, ${y})`],
      ['Entretien / s', `${MAINTENANCE[isBridge ? 'bridge' : 'road'].toFixed(2)} $`]
    ]);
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
