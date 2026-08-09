// Hand-built SVG icons for the track-select cards (kite / clock tower / diamond).
// No external image files -- kept inline so file:// still works with no asset loading.

const TRACK_ICONS = {
  ahmedabad: (color) => `
    <svg viewBox="0 0 64 64" width="48" height="48">
      <line x1="32" y1="52" x2="14" y2="60" stroke="#fff8ea" stroke-width="1.5" />
      <circle cx="14" cy="60" r="1.6" fill="#fff8ea" />
      <polygon points="32,6 50,32 32,58 14,32" fill="${color}" stroke="#fff8ea" stroke-width="2" />
      <line x1="32" y1="6" x2="32" y2="58" stroke="#fff8ea" stroke-width="1.2" />
      <line x1="14" y1="32" x2="50" y2="32" stroke="#fff8ea" stroke-width="1.2" />
    </svg>`,
  rajkot: (color) => `
    <svg viewBox="0 0 64 64" width="48" height="48">
      <rect x="24" y="22" width="16" height="36" fill="${color}" />
      <rect x="19" y="13" width="26" height="10" fill="${color}" />
      <polygon points="32,3 41,13 23,13" fill="${color}" />
      <circle cx="32" cy="18" r="5.5" fill="#fff8ea" />
      <line x1="32" y1="18" x2="32" y2="14.5" stroke="${color}" stroke-width="1.4" />
      <line x1="32" y1="18" x2="35" y2="18" stroke="${color}" stroke-width="1.4" />
    </svg>`,
  surat: (color) => `
    <svg viewBox="0 0 64 64" width="48" height="48">
      <polygon points="32,6 50,24 32,58 14,24" fill="${color}" stroke="#fff8ea" stroke-width="2" />
      <polygon points="14,24 50,24 32,58" fill="rgba(255,255,255,0.18)" />
      <line x1="22" y1="24" x2="32" y2="6" stroke="#fff8ea" stroke-width="1" />
      <line x1="42" y1="24" x2="32" y2="6" stroke="#fff8ea" stroke-width="1" />
      <line x1="14" y1="24" x2="50" y2="24" stroke="#fff8ea" stroke-width="1" />
    </svg>`,
};
