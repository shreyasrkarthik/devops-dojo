// DevOps Gambit artwork: rendered images (web/assets, made in Blender) plus small SVG icons.
import { RANKS } from './game.js';

export const IMG = 'img/';
let uid = 0;

/** A rendered chess piece. kind: pawn|knight|bishop|rook|queen|king, color: ivory|orange. */
export const pieceImg = (kind, size = 40, color = 'ivory', cls = '') =>
  `<img class="piece ${cls}" src="${IMG}piece-${kind}-${color}.webp" width="${size}" height="${size}" alt="" loading="lazy" decoding="async">`;

/** The piece for a rank index (Grandmaster is the orange king). */
export const rankImg = (i, size = 40, cls = '') => {
  const p = RANKS[Math.max(0, Math.min(RANKS.length - 1, i))].piece;
  return p === 'king-orange' ? pieceImg('king', size, 'orange', cls) : pieceImg(p, size, 'ivory', cls);
};

export const scene = (name, cls = '', alt = '') => `<img class="scene ${cls}" src="${IMG}${name}.webp" alt="${alt}" decoding="async">`;

/** Site mark: an orange tile with a king silhouette. */
export const logoMark = (size = 30) => `<svg width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true">
  <rect width="32" height="32" rx="8" fill="#d97757"/>
  <path d="M15 5h2v3h3v2h-3v2.2c2.6.5 4.2 2.2 4.2 4.4 0 1.3-.6 2.5-1.6 3.3l1 4.1H11.4l1-4.1c-1-.8-1.6-2-1.6-3.3 0-2.2 1.6-3.9 4.2-4.4V10h-3V8h3z" fill="#141413"/>
  <rect x="9.5" y="25" width="13" height="2.6" rx="1" fill="#141413"/></svg>`;

/** Your Second (the hint coach): the rendered knight in a ring. */
export const secondPortrait = (size = 52) => `<span class="second-face" style="width:${size}px;height:${size}px">${pieceImg('knight', size)}</span>`;

/** Tempo, the currency: an ivory token with an orange ring. */
export const tempoIcon = (size = 18) => `<svg class="tempo" width="${size}" height="${size}" viewBox="0 0 20 20" aria-hidden="true">
  <circle cx="10" cy="10" r="9" fill="#d97757"/><circle cx="10" cy="10" r="6.6" fill="#faf9f5"/>
  <path d="M10 5.2l1.4 2.9 3.1.4-2.3 2.2.6 3.1L10 12.3l-2.8 1.5.6-3.1-2.3-2.2 3.1-.4z" fill="#141413"/></svg>`;

const RARITY_STYLE = { common: ['#faf9f5', '#b0aea5'], rare: ['#faf9f5', '#d97757'], epic: ['#d97757', '#141413'] };
/** Prize envelope: ivory paper, orange wax seal; the championship one is orange. */
export const prizeIcon = (rarity = 'common', size = 48) => {
  const [paper, seal] = RARITY_STYLE[rarity] || RARITY_STYLE.common;
  return `<svg class="prize r-${rarity}" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true">
  <rect x="5" y="12" width="38" height="26" rx="3" fill="${paper}" stroke="#141413" stroke-opacity=".25"/>
  <path d="M5 14l19 13 19-13" fill="none" stroke="#141413" stroke-opacity=".35" stroke-width="1.4"/>
  <circle cx="24" cy="27" r="6.5" fill="${seal}"/><circle cx="24" cy="27" r="4.2" fill="none" stroke="${rarity === 'epic' ? '#d97757' : '#141413'}" stroke-opacity=".5"/>
  ${rarity === 'epic' ? '<path d="M24 23.6l1 2 2.2.3-1.6 1.5.4 2.2-2-1.1-2 1.1.4-2.2-1.6-1.5 2.2-.3z" fill="#d97757"/>' : ''}</svg>`;
};

export const itemIcon = (k, size = 36) => {
  const id = `ii${++uid}`;
  if (k === 'spyglass') // Engine eval: an evaluation bar beside a magnifier
    return `<svg width="${size}" height="${size}" viewBox="0 0 36 36" aria-hidden="true"><rect x="4" y="5" width="7" height="26" rx="2" fill="#141413" stroke="#55534d"/><rect x="4" y="5" width="7" height="11" rx="2" fill="#faf9f5"/>
      <circle cx="22" cy="15" r="7" fill="none" stroke="#d97757" stroke-width="3"/><path d="M27 20l5 6" stroke="#d97757" stroke-width="3.4" stroke-linecap="round"/></svg>`;
  // Time bonus: a clock face with a +
  return `<svg width="${size}" height="${size}" viewBox="0 0 36 36" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8916f"/><stop offset="1" stop-color="#c4613c"/></linearGradient></defs>
    <rect x="12" y="2" width="12" height="4" rx="1.5" fill="#b0aea5"/><circle cx="18" cy="20" r="13" fill="url(#${id})"/><circle cx="18" cy="20" r="10" fill="#faf9f5"/>
    <path d="M18 13v7l4 3" stroke="#141413" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M27 4v6M24 7h6" stroke="#faf9f5" stroke-width="2.4" stroke-linecap="round"/></svg>`;
};

/** A brilliancy badge: chess annotation marks (! good, !! brilliant) on a tile. */
export const brilliancy = (mark, earned) => `<span class="bril ${earned ? 'got' : ''} ${mark === '!!' ? 'two' : ''}" aria-hidden="true">${mark}</span>`;
