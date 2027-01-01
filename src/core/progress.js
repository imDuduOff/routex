import { TECHS, OBJECTIVES } from '../data/definitions.js';
import { emit } from './events.js';

export class Progress {
  constructor(economy) {
    this.economy = economy;
    this.researched = new Set();
    this.objectiveIndex = 0;
    this.researchPoints = 0;
    this.stats = { deliveries: 0, earned: 0 };
  }
  isResearched(id) {
    return this.researched.has(id);
  }
  meets(requires) {
    if (this.stats.deliveries < (requires.deliveries || 0)) return false;
    if (requires.techs && !requires.techs.every((id) => this.researched.has(id))) return false;
    return true;
  }
  research(tech) {
    if (this.researched.has(tech.id)) return false;
    if (!this.meets(tech.requires)) {
      const requirements = [];
      if (tech.requires.deliveries) requirements.push(`${tech.requires.deliveries} livraisons`);
      if (tech.requires.techs) requirements.push(tech.requires.techs.map((id) => techById(id)?.name || id).join(', '));
      emit('notification', { text: `${tech.name} : conditions non remplies${requirements.length ? ` (${requirements.join(' · ')})` : ''}.` });
      return false;
    }
    const points = tech.points || 0;
    if (this.researchPoints < points) {
      emit('notification', { text: `${tech.name} : il faut ${points} RP pour lancer la recherche.` });
      return false;
    }
    if (!this.economy.charge(tech.cost)) {
      emit('notification', { text: `Fonds insuffisants pour ${tech.name} (${tech.cost} $).` });
      return false;
    }
    this.researchPoints -= points;
    this.researched.add(tech.id);
    emit('notification', { text: `Technologie débloquée : ${tech.name}.` });
    emit('sound', { name: 'research' });
    emit('techsChanged');
    return true;
  }
  onDelivery(count, value) {
    this.stats.deliveries += count;
    this.stats.earned += value;
    this.researchPoints += count;
    this.checkObjectives();
  }
  speedMultiplier() {
    return this.isResearched('logistics') ? 1.15 : 1;
  }
  valueMultiplier() {
    return this.isResearched('industry') ? 1.2 : 1;
  }
  routeDiscount() {
    return this.isResearched('navigation') ? 0.9 : 1;
  }
  maintenanceMultiplier() {
    return this.isResearched('automation') ? 0.9 : 1;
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
      researchPoints: this.researchPoints,
      stats: { ...this.stats }
    };
  }
  restore(data) {
    this.researched = new Set(data.researched);
    this.objectiveIndex = data.objectiveIndex;
    this.researchPoints = data.researchPoints || 0;
    this.stats = { ...data.stats };
  }
}

export function techById(id) {
  return TECHS.find((tech) => tech.id === id) || null;
}
