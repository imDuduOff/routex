import { TOOLS, TECHS } from '../data/definitions.js';
import { emit, on } from '../core/events.js';
import { techById } from '../core/progress.js';
import { icon } from './icons.js';

export class Toolbar {
  constructor(progress, economy, onTool) {
    this.progress = progress;
    this.economy = economy;
    this.onTool = onTool;
    this.root = document.getElementById('toolbar');
    this.tool = 'select';
    this.toolButtons = new Map();
    this.techButtons = new Map();
    this.build();
    on('techsChanged', () => this.refresh());
  }
  build() {
    const construction = document.createElement('section');
    construction.className = 'panel-section construction-section';
    const constructionTitle = document.createElement('h2');
    constructionTitle.textContent = 'Construction';
    construction.appendChild(constructionTitle);
    for (const tool of TOOLS) {
      const btn = document.createElement('button');
      btn.className = 'tool-button';
      const iconEl = document.createElement('span');
      iconEl.className = 'icon';
      iconEl.innerHTML = icon(tool.id);
      const name = document.createElement('span');
      name.className = 'name';
      name.textContent = tool.name;
      const cost = document.createElement('span');
      cost.className = 'cost';
      cost.textContent = tool.costLabel || (tool.cost > 0 ? `${tool.cost} $` : '');
      btn.appendChild(iconEl);
      btn.appendChild(name);
      btn.appendChild(cost);
      btn.addEventListener('click', () => this.selectTool(tool));
      construction.appendChild(btn);
      this.toolButtons.set(tool.id, { btn, tool });
    }
    this.root.appendChild(construction);
    const techs = document.createElement('section');
    techs.className = 'panel-section techs-section';
    const techsTitle = document.createElement('h2');
    techsTitle.textContent = 'Technologies';
    techs.appendChild(techsTitle);
    for (const tech of TECHS) {
      const btn = document.createElement('button');
      btn.className = 'tech-button';
      btn.title = tech.description;
      const iconEl = document.createElement('span');
      iconEl.className = 'icon';
      iconEl.innerHTML = icon(tech.id);
      const name = document.createElement('span');
      name.className = 'tech-name';
      name.textContent = tech.name;
      const cost = document.createElement('span');
      cost.className = 'tech-cost';
      const requirements = [];
      if (tech.requires.deliveries) requirements.push(`${tech.requires.deliveries} livraisons`);
      if (tech.points) requirements.push(`${tech.points} RP`);
      cost.textContent = `${tech.cost} $ · ${requirements.join(' · ')}`;
      btn.appendChild(iconEl);
      btn.appendChild(name);
      btn.appendChild(cost);
      btn.addEventListener('click', () => {
        this.progress.research(tech);
        this.refresh();
      });
      techs.appendChild(btn);
      this.techButtons.set(tech.id, { btn, tech });
    }
    this.root.appendChild(techs);
    this.refresh();
  }
  selectTool(tool) {
    if (tool.tech && !this.progress.isResearched(tool.tech)) {
      const tech = techById(tool.tech);
      emit('notification', { text: `Technologie « ${tech ? tech.name : tool.tech} » requise.` });
      return;
    }
    this.tool = tool.id;
    this.onTool(tool.id);
    this.refresh();
  }
  selectById(id) {
    const entry = this.toolButtons.get(id);
    if (entry) this.selectTool(entry.tool);
  }
  refresh() {
    for (const { btn, tool } of this.toolButtons.values()) {
      btn.classList.toggle('active', tool.id === this.tool);
      btn.classList.toggle('locked', Boolean(tool.tech && !this.progress.isResearched(tool.tech)));
    }
    for (const [id, { btn, tech }] of this.techButtons) {
      const researched = this.progress.isResearched(id);
      btn.classList.toggle('researched', researched);
      btn.classList.toggle('locked', !researched && !this.progress.meets(tech.requires));
      btn.disabled = researched;
    }
  }
}
