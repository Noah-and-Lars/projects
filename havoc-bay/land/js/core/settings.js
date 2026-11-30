// Player settings, kept in this browser only.

const KEY = 'havocbay.land.settings.v1';

const DEFAULTS = {
  quality: 'medium',
  sensitivity: 1,
  invertY: false,
  fov: 75,
  volume: 0.8,
};

export const QUALITIES = ['low', 'medium', 'high'];

export function loadSettings() {
  const s = { ...DEFAULTS };
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      for (const k of Object.keys(DEFAULTS)) {
        if (typeof saved[k] === typeof DEFAULTS[k]) {
          s[k] = saved[k];
        }
      }
    }
  } catch (err) {
    // Storage can be blocked (private mode); the defaults are fine.
  }
  if (!QUALITIES.includes(s.quality)) {
    s.quality = DEFAULTS.quality;
  }
  return s;
}

export function saveSettings(s) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch (err) {
    // Ignore: settings just won't be remembered.
  }
}

// ?q=low|medium|high overrides the saved quality for this visit (used for tests).
export function qualityFromUrl() {
  const q = new URLSearchParams(location.search).get('q');
  return QUALITIES.includes(q) ? q : null;
}

export function isLocalhost() {
  const h = location.hostname;
  return h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || h.endsWith('.localhost');
}
