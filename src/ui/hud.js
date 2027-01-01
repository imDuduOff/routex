import { on } from '../core/events.js';
import { OBJECTIVES } from '../data/definitions.js';

export class Hud {
  constructor(economy, progress, parcels) {
    this.economy = economy;
    this.progress = progress;
    this.parcels = parcels;
    this.moneyEl = document.getElementById('stat-money');
    this.deliveriesEl = document.getElementById('stat-deliveries');
    this.rpEl = document.getElementById('stat-rp');
    this.parcelsEl = document.getElementById('stat-parcels');
    this.objectiveEl = document.getElementById('stat-objective');
    this.questEl = document.getElementById('quest-text');
    this.lastNotification = { text: '', time: 0 };
    on('notification', ({ text }) => this.notify(text));
  }
  update() {
    this.moneyEl.textContent = `${Math.floor(this.economy.money)} $`;
    this.moneyEl.classList.toggle('negative', this.economy.money < 0);
    this.deliveriesEl.textContent = String(this.progress.stats.deliveries);
    this.rpEl.textContent = String(this.progress.researchPoints);
    this.parcelsEl.textContent = String(this.parcels.active.length);
    const objective = this.progress.currentObjective();
    if (!objective) {
      this.objectiveEl.textContent = 'Tous terminés';
      this.questEl.textContent = 'Toutes les quêtes sont terminées.';
      return;
    }
    const current = objective.goal.deliveries ? this.progress.stats.deliveries : this.progress.stats.earned;
    const goal = objective.goal.deliveries || objective.goal.earned;
    const progressText = `${objective.text} (${Math.min(Math.floor(current), goal)}/${goal})`;
    this.objectiveEl.textContent = progressText;
    const next = OBJECTIVES[this.progress.objectiveIndex + 1];
    this.questEl.textContent = `${progressText} · +${objective.reward} $${next ? ` · À suivre : ${next.text}` : ''}`;
  }
  notify(text) {
    const now = performance.now();
    if (text === this.lastNotification.text && now - this.lastNotification.time < 2000) return;
    this.lastNotification = { text, time: now };
    const box = document.getElementById('notifications');
    const el = document.createElement('div');
    el.className = 'notification';
    el.textContent = text;
    box.appendChild(el);
    setTimeout(() => el.remove(), 5000);
  }
}
