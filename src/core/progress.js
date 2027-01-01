import { TECHS, OBJECTIVES } from '../data/definitions.js';
import { emit } from './events.js';

export class Progress {
  constructor(economy) {
    this.economy = economy;
    this.researched = new Set();
    this.objectiveIndex = 0;
    this.stats = { deliveries: 0, earned: 0 };
  }
  isResearched(id) {
    return this.researched.has(id);
  }
  meets(requires) {
    return this.stats.deliveries >= (requires.deliveries || 0);
  }
  research(tech) {
    if (this.researched.has(tech.id)) return false;
    if (!this.meets(tech.requires)) {
      emit('notification', { text: `${tech.name} : livrez ${tech.requires.deliveries} colis pour débloquer cette technologie.` });
      return false;
    }
    if (!this.economy.charge(tech.cost)) {
      emit('notification', { text: `Fonds insuffisants pour ${tech.name} (${tech.cost} $).` });
      return false;
    }
    this.researched.add(tech.id);
    emit('notification', { text: `Technologie débloquée : ${tech.name}.` });
    emit('sound', { name: 'research' });
    emit('techsChanged');
    return true;
  }
  onDelivery(count, value) {
    this.stats.deliveries += count;
    this.stats.earned += value;
    this.checkObjectives();
  }
  checkObjectives() {
    while (this.objectiveIndex < OBJECTIVES.length) {
      const objective = OBJECTIVES[this.objectiveIndex];
      const goal = objective.goal;
      const done = (!goal.deliveries || this.stats.deliveries >= goal.deliveries) && (!goal.earned || this.stats.earned >= goal.earned);
      if (!done) break;
      this.objectiveIndex++;
      this.economy.refund(objective.reward);
      emit('notification', { text: `Objectif atteint : ${objective.text}. Récompense : ${objective.reward} $.` });
      emit('sound', { name: 'quest' });
      emit('objective');
    }
  }
  currentObjective() {
    return OBJECTIVES[this.objectiveIndex] || null;
  }
  serialize() {
    return {
      researched: [...this.researched],
      objectiveIndex: this.objectiveIndex,
      stats: { ...this.stats }
    };
  }
  restore(data) {
    this.researched = new Set(data.researched);
    this.objectiveIndex = data.objectiveIndex;
    this.stats = { ...data.stats };
  }
}

export function techById(id) {
  return TECHS.find((tech) => tech.id === id) || null;
}
