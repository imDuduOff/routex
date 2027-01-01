import { on } from '../core/events.js';

export class AudioManager {
  constructor() {
    this.enabled = true;
    this.context = null;
    this.master = null;
    this.lastDelivery = 0;
    on('sound', ({ name }) => this.play(name));
    const unlock = () => this.unlock();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
  }
  unlock() {
    if (!this.enabled) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!this.context) {
      this.context = new AudioContextClass();
      this.master = this.context.createGain();
      this.master.gain.value = 0.12;
      this.master.connect(this.context.destination);
    }
    if (this.context.state === 'suspended') this.context.resume();
  }
  setEnabled(enabled, unlock = true) {
    this.enabled = enabled;
    if (!enabled) {
      if (this.context && this.context.state === 'running') this.context.suspend();
      return;
    }
    if (unlock) this.unlock();
  }
  play(name) {
    if (!this.enabled || !this.context || this.context.state !== 'running') return;
    if (name === 'delivery') {
      if (this.context.currentTime - this.lastDelivery < 0.2) return;
      this.lastDelivery = this.context.currentTime;
    }
    const sounds = {
      build: [[440, 0, 0.06]],
      delete: [[300, 0, 0.08]],
      error: [[180, 0, 0.12]],
      delivery: [[660, 0, 0.07], [880, 0.07, 0.09]],
      upgrade: [[520, 0, 0.06], [660, 0.06, 0.06], [780, 0.12, 0.1]],
      research: [[740, 0, 0.06], [990, 0.06, 0.09]],
      quest: [[523, 0, 0.08], [659, 0.08, 0.08], [784, 0.16, 0.12]]
    };
    const notes = sounds[name] || sounds.build;
    for (const [frequency, delay, duration] of notes) this.tone(frequency, delay, duration);
  }
  tone(frequency, delay, duration) {
    const ctx = this.context;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    const start = ctx.currentTime + delay;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.5, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(this.master);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }
}
