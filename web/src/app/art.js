// Original SVG art for the Harbor UI (no third-party images).

export const helmWheel = (size = 30) => `<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">
  <g fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round">
    <circle cx="32" cy="32" r="17"/><circle cx="32" cy="32" r="6" fill="currentColor"/>
    ${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<line x1="32" y1="32" x2="${32 + 29 * Math.cos((a * Math.PI) / 180)}" y2="${32 + 29 * Math.sin((a * Math.PI) / 180)}"/>`).join('')}
  </g>
  ${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<circle cx="${32 + 29 * Math.cos((a * Math.PI) / 180)}" cy="${32 + 29 * Math.sin((a * Math.PI) / 180)}" r="3.6" fill="currentColor"/>`).join('')}
</svg>`;

/** Rank insignia: chevrons for the first ranks, then anchor, star and wheel. */
export function insignia(index, size = 34) {
  const chevrons = Math.min(index + 1, 3);
  const body = index <= 2
    ? Array.from({ length: chevrons }, (_, i) => `<path d="M14 ${22 + i * 9} L32 ${12 + i * 9} L50 ${22 + i * 9}" stroke="#ffc14d" stroke-width="5" fill="none" stroke-linejoin="round"/>`).join('')
    : `<g stroke="#ffc14d" stroke-width="4" fill="none" stroke-linecap="round"><circle cx="32" cy="17" r="5"/><line x1="32" y1="22" x2="32" y2="50"/><line x1="22" y1="28" x2="42" y2="28"/><path d="M16 38 Q18 52 32 52 Q46 52 48 38"/></g>${index >= 5 ? '<path d="M32 4 l2.6 5.4 6 .8-4.3 4.2 1 5.9L32 17.6l-5.3 2.7 1-5.9-4.3-4.2 6-.8z" fill="#ffc14d"/>' : ''}${index >= 6 ? '<circle cx="32" cy="32" r="29" stroke="#ffc14d" stroke-width="2" fill="none" stroke-dasharray="4 4"/>' : ''}`;
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true"><rect x="3" y="3" width="58" height="58" rx="12" fill="#0b2130" stroke="#d4a55c" stroke-width="2"/>${body}</svg>`;
}

/** The Pilot: an original character, a harbor pilot in a cap and pea coat. */
export const pilotPortrait = (size = 64) => { const id = `pbg${++uid}`; return `<svg width="${size}" height="${size}" viewBox="0 0 120 120" aria-hidden="true">
  <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8a4c"/><stop offset="1" stop-color="#3b2a4a"/></linearGradient></defs>
  <circle cx="60" cy="60" r="58" fill="url(#${id})"/>
  <path d="M18 120 Q22 86 60 84 Q98 86 102 120Z" fill="#14324a"/>
  <path d="M48 86 L60 100 L72 86" fill="#e9eef2"/>
  <circle cx="51" cy="98" r="2.4" fill="#d4a55c"/><circle cx="69" cy="98" r="2.4" fill="#d4a55c"/>
  <ellipse cx="60" cy="60" rx="25" ry="28" fill="#e7b48f"/>
  <path d="M35 64 Q37 92 60 93 Q83 92 85 64 Q78 78 60 78 Q42 78 35 64Z" fill="#eef1f3"/>
  <path d="M46 72 Q60 66 74 72 Q60 76 46 72Z" fill="#d9dee2"/>
  <circle cx="50" cy="57" r="3.3" fill="#1d2630"/><circle cx="70" cy="57" r="3.3" fill="#1d2630"/>
  <path d="M44 50 Q50 47 55 50" stroke="#eef1f3" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M65 50 Q70 47 76 50" stroke="#eef1f3" stroke-width="3" fill="none" stroke-linecap="round"/>
  <path d="M30 40 Q32 22 60 21 Q88 22 90 40 Z" fill="#0f2738"/>
  <rect x="26" y="38" width="68" height="8" rx="4" fill="#0a1a26"/>
  <path d="M34 46 Q60 54 86 46" stroke="#091520" stroke-width="5" fill="none"/>
  <circle cx="60" cy="31" r="6" fill="#d4a55c"/><path d="M60 26 v10 M55 31 h10" stroke="#0f2738" stroke-width="2"/>
</svg>`; };

export function crateIcon(rarity = 'common', size = 56) {
  const strap = rarity === 'epic' ? '#ffc14d' : rarity === 'rare' ? '#2ec4b6' : '#9aa7b1';
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">
    ${rarity !== 'common' ? `<circle cx="32" cy="34" r="30" fill="${strap}" opacity=".18"/>` : ''}
    <rect x="8" y="20" width="48" height="34" rx="3" fill="#7a4f2a" stroke="#4a2f17" stroke-width="2"/>
    <rect x="6" y="14" width="52" height="10" rx="3" fill="#8f5d33" stroke="#4a2f17" stroke-width="2"/>
    <path d="M10 31 H54 M10 42 H54" stroke="#5a3a1f" stroke-width="1.5"/>
    <rect x="15" y="14" width="6" height="40" fill="${strap}"/><rect x="43" y="14" width="6" height="40" fill="${strap}"/>
    <rect x="27" y="22" width="10" height="9" rx="2" fill="${strap}" stroke="#3a2412"/>
  </svg>`;
}

let uid = 0;
// each icon gets its own gradient id: a shared id breaks when the first copy is display:none
export const pearlIcon = (size = 18) => { const id = `pg${++uid}`; return `<svg width="${size}" height="${size}" viewBox="0 0 20 20" aria-hidden="true"><defs><radialGradient id="${id}" cx=".35" cy=".35" r=".7"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#dfe8ee"/><stop offset="1" stop-color="#9fb2c0"/></radialGradient></defs><circle cx="10" cy="10" r="8" fill="url(#${id})"/></svg>`; };

export const itemIcon = (item, size = 40) => item === 'spyglass'
  ? `<svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><g transform="rotate(-35 24 24)"><rect x="4" y="19" width="14" height="10" rx="2" fill="#d4a55c"/><rect x="17" y="18" width="12" height="12" rx="2" fill="#a87b3a"/><rect x="28" y="16" width="16" height="16" rx="3" fill="#d4a55c"/><circle cx="44" cy="24" r="6" fill="#2ec4b6" stroke="#a87b3a" stroke-width="2"/></g></svg>`
  : `<svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><path d="M8 34 Q14 8 36 6 Q26 18 30 40 Z" fill="#f3f6f8"/><path d="M30 40 L30 6" stroke="#d4a55c" stroke-width="3"/><path d="M6 40 H42" stroke="#2ec4b6" stroke-width="3" stroke-linecap="round"/><path d="M2 20 H10 M0 27 H8 M4 13 H12" stroke="#ffc14d" stroke-width="2.5" stroke-linecap="round"/></svg>`;

/** Nautical signal flag (two-color split) for badges. */
export const flag = ([a, b], earned = true, size = 46) => `<svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true" style="opacity:${earned ? 1 : 0.28}"><line x1="6" y1="4" x2="6" y2="46" stroke="#d4a55c" stroke-width="3"/><path d="M8 6 H42 V30 H8 Z" fill="${a}"/><path d="M8 6 L42 30 H8 Z" fill="${b}"/><rect x="8" y="6" width="34" height="24" fill="none" stroke="#06131d" stroke-width="1.5"/></svg>`;
