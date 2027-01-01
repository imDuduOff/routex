export const WORLD_W = 48;
export const WORLD_H = 30;

export const STRUCT = {
  NONE: 0,
  ROAD: 1,
  BRIDGE: 2,
  PROVIDER: 3,
  RECEIVER: 4,
  COMPACTOR: 5,
  WAREHOUSE: 6,
  SORTER: 7,
  FACTORY: 8,
  DEPOT: 9
};

export const COSTS = {
  road: 4,
  bridge: 15,
  provider: 120,
  receiver: 150,
  compactor: 200,
  warehouse: 180,
  sorter: 220,
  factory: 300,
  depot: 250
};

export const MAINTENANCE = {
  road: 0.02,
  bridge: 0.05,
  provider: 0.05,
  receiver: 0.05,
  compactor: 0.2,
  warehouse: 0.1,
  sorter: 0.15,
  factory: 0.25,
  depot: 0.1
};

export const PARCEL_TYPES = {
  standard: { value: 10, speed: 1, color: '#334155' },
  express: { value: 20, speed: 1.6, color: '#b45309' },
  fragile: { value: 15, speed: 0.75, color: '#0e7490' },
  premium: { value: 30, speed: 1.2, color: '#7c3aed' }
};

export const PROVIDER_INTERVAL = 6;
export const PROVIDER_BUFFER = 4;
export const PROVIDER_MAX_LEVEL = 5;
export const ROAD_LEVEL2_SPEED = 1.6;
export const ROAD_UPGRADE_COST = 25;
export const BRIDGE_UPGRADE_COST = 40;
export const RECEIVER_BASE_RATE = 1;
export const RECEIVER_RATE_PER_LEVEL = 1;
export const RECEIVER_MAX_LEVEL = 5;
export const BUILDING_MAX_LEVEL = 5;
export const COMPACTOR = { capacity: 3, cooldown: 2, waitLimit: 5 };
export const PARCEL_SPEED = 2.2;

export function upgradeCost(level) {
  return 80 + level * 60;
}

export function rateForLevel(level) {
  return RECEIVER_BASE_RATE + (level - 1) * RECEIVER_RATE_PER_LEVEL;
}

export function providerIntervalForLevel(level) {
  return Math.max(2, PROVIDER_INTERVAL - (level - 1));
}

export function providerBufferForLevel(level) {
  return PROVIDER_BUFFER + (level - 1) * 2;
}

export function providerUpgradeCost(level) {
  return 100 + level * 50;
}

export function warehouseCapacity(level) {
  return 8 + (level - 1) * 4;
}

export function factoryCooldown(level) {
  return Math.max(0.5, 2 - (level - 1) * 0.3);
}

export function buildingUpgradeCost(kind, level) {
  return Math.round((COSTS[kind] || 100) * 0.5 + level * 40);
}

export function depotDiscount(level) {
  return Math.min(0.5, level * 0.1);
}

export const TECHS = [
  { id: 'bridges', name: 'Ponts', cost: 100, requires: { deliveries: 0 }, description: 'Construire des ponts sur les rivières.' },
  { id: 'upgrades', name: 'Rénovation', cost: 120, requires: { deliveries: 5 }, description: 'Améliorer les bâtiments, fournisseurs, récepteurs et routes.' },
  { id: 'compaction', name: 'Compactage', cost: 180, requires: { deliveries: 10 }, description: 'Compactage, tri et transformation des colis.' },
  { id: 'express', name: 'Colis express', cost: 150, requires: { deliveries: 20 }, description: 'Les fournisseurs émettent des colis express rapides et chers.' },
  { id: 'fragile', name: 'Colis fragiles', cost: 150, requires: { deliveries: 35 }, description: 'Des colis fragiles lents mais à forte valeur.' },
  { id: 'navigation', name: 'Navigation', cost: 150, points: 15, requires: { deliveries: 10, techs: ['bridges'] }, description: 'Réduit le coût des routes de 10 %.' },
  { id: 'logistics', name: 'Logistique', cost: 220, points: 25, requires: { deliveries: 20, techs: ['compaction'] }, description: 'Augmente la vitesse des colis de 15 %.' },
  { id: 'industry', name: 'Industrie', cost: 300, points: 40, requires: { deliveries: 35, techs: ['compaction'] }, description: 'Augmente la valeur des livraisons de 20 %.' },
  { id: 'automation', name: 'Automatisation', cost: 250, points: 30, requires: { deliveries: 30, techs: ['upgrades'] }, description: 'Réduit l’entretien du réseau de 10 %.' }
];

export const OBJECTIVES = [
  { id: 'obj1', text: 'Livrer 3 colis', goal: { deliveries: 3 }, reward: 120 },
  { id: 'obj2', text: 'Livrer 10 colis', goal: { deliveries: 10 }, reward: 180 },
  { id: 'obj3', text: 'Gagner 500 $ au total', goal: { earned: 500 }, reward: 250 },
  { id: 'obj4', text: 'Livrer 30 colis', goal: { deliveries: 30 }, reward: 400 },
  { id: 'obj5', text: 'Livrer 60 colis', goal: { deliveries: 60 }, reward: 600 },
  { id: 'obj6', text: 'Atteindre 2000 $ de gains', goal: { earned: 2000 }, reward: 1000 }
];

export const TOOLS = [
  { id: 'select', name: 'Sélection', cost: 0, tech: null },
  { id: 'route', name: 'Route', cost: 0, costLabel: 'selon distance', tech: null },
  { id: 'provider', name: 'Fournisseur', cost: COSTS.provider, tech: null },
  { id: 'receiver', name: 'Récepteur', cost: COSTS.receiver, tech: null },
  { id: 'compactor', name: 'Compacteur', cost: COSTS.compactor, tech: 'compaction' },
  { id: 'warehouse', name: 'Entrepôt', cost: COSTS.warehouse, tech: null },
  { id: 'sorter', name: 'Trieur', cost: COSTS.sorter, tech: 'compaction' },
  { id: 'factory', name: 'Usine', cost: COSTS.factory, tech: 'compaction' },
  { id: 'depot', name: 'Dépôt', cost: COSTS.depot, tech: 'upgrades' },
  { id: 'bulldoze', name: 'Destruction', cost: 0, tech: null }
];
