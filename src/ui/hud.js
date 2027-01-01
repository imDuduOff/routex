import { on } from '../core/events.js';

export class Hud {
  constructor(economy, progress, parcels) {
    this.economy = economy;
    this.progress = progress;
    this.parcels = parcels;
    this.moneyEl = document.getElementById('stat-money');
    this.deliveriesEl = document.getElementById('stat-deliveries');
    this.parcelsEl = document.getElementById('stat-parcels');
    this.objectiveEl = document.getElementById('stat-objective');
    this.lastNotification = { text: '', time: 0 };
    on('notification', ({ text }) => this.notify(text));
  }
  update() {
    this.moneyEl.textContent = `${Math.floor(this.economy.money)} $`;
    this.moneyEl.classList.toggle('negative', this.economy.money < 0);
    this.deliveriesEl.textContent = String(this.progress.stats.deliveries);
    this.parcelsEl.textContent = String(this.parcels.active.length);
    const objective = this.progress.currentObjective();
    if (!objective) {
      this.objectiveEl.textContent = 'Tous terminés';
      return;
    }
    const current = objective.goal.deliveries ? this.progress.stats.deliveries : this.progress.stats.earned;
    const goal = objective.goal.deliveries || objective.goal.earned;
    this.objectiveEl.textContent = `${objective.text} (${Math.min(Math.floor(current), goal)}/${goal})`;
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
