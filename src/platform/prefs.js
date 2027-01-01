const KEY = 'routex.prefs';

export function loadPrefs() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

export function savePrefs(prefs) {
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    return;
  }
}

export function updatePrefs(patch) {
  const prefs = { ...loadPrefs(), ...patch };
  savePrefs(prefs);
  return prefs;
}
