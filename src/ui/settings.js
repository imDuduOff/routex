import { loadPrefs, updatePrefs } from '../platform/prefs.js';

export class Settings {
  constructor(audio) {
    this.audio = audio;
    this.root = document.getElementById('settings-page');
    this.soundToggle = document.getElementById('toggle-sound');
    this.darkToggle = document.getElementById('toggle-dark');
    const prefs = loadPrefs();
    this.soundToggle.checked = prefs.sound !== false;
    this.darkToggle.checked = prefs.dark === true;
    this.audio.setEnabled(this.soundToggle.checked, false);
    this.applyDark(this.darkToggle.checked);
    this.soundToggle.addEventListener('change', () => {
      const enabled = this.soundToggle.checked;
      this.audio.setEnabled(enabled);
      updatePrefs({ sound: enabled });
    });
    this.darkToggle.addEventListener('change', () => {
      const enabled = this.darkToggle.checked;
      this.applyDark(enabled);
      updatePrefs({ dark: enabled });
    });
    document.getElementById('btn-settings').addEventListener('click', () => this.open());
    document.getElementById('btn-settings-close').addEventListener('click', () => this.close());
    this.root.addEventListener('click', (event) => {
      if (event.target === this.root) this.close();
    });
  }
  applyDark(enabled) {
    document.body.classList.toggle('dark', enabled);
  }
  open() {
    this.root.classList.remove('hidden');
  }
  close() {
    this.root.classList.add('hidden');
  }
}
