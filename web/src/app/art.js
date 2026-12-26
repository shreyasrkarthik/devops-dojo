// DevOps Gambit artwork: flat, themeable SVG illustrations (no image files).
// Colors come from CSS variables, so every drawing follows the light/dark theme.
import { RANKS } from './game.js';

// ---------------------------------------------------------------- pieces
// Flat Staunton silhouettes in a 40x48 box, base on y=46.5. Parts with class "cut" are
// holes (eye, mitre slit) painted in var(--cut), the colour behind the piece.
const base = '<path d="M8 46.5h24a2.2 2.2 0 0 0 0-4.4H8a2.2 2.2 0 0 0 0 4.4z"/><path d="M10.5 42.2h19l-2.6-4.6H13.1z"/>';
export const PIECES = {
  pawn: `${base}<path d="M14.2 37.8c2.2-5.4 3.3-9.6 3.3-13.4h5c0 3.8 1.1 8 3.3 13.4z"/><rect x="12.6" y="21.6" width="14.8" height="3.4" rx="1.7"/><circle cx="20" cy="14.6" r="7"/>`,
  rook: `${base}<path d="M13.6 37.8l1.6-16.6h9.6l1.6 16.6z"/><rect x="12.4" y="19.4" width="15.2" height="3" rx="1.2"/><path d="M12.2 19.6V9.4h3.9v3h3v-3h1.8v3h3v-3h3.9v10.2z"/>`,
  bishop: `${base}<path d="M14.4 37.8c2-4.8 3-8.6 3-12.4h5.2c0 3.8 1 7.6 3 12.4z"/><rect x="12.8" y="22.6" width="14.4" height="3.2" rx="1.6"/><path d="M20 6.6c5.4 3.6 8.2 8.4 7.4 12.2-.5 2.4-3 3.6-7.4 3.6s-6.9-1.2-7.4-3.6c-.8-3.8 2-8.6 7.4-12.2z"/><circle cx="20" cy="4.4" r="2.2"/><path class="cut" d="M18.4 10.6l5 5.4" stroke-width="1.8" stroke-linecap="round"/>`,
  knight: `${base}<path d="M12.6 37.8c-.4-6.2 1.4-9.6 5.6-12.6-2.6-.2-5.2.6-7.2 2.4l-2-3.4c1.4-4.6 5.2-9.4 10.6-11.6l.6-4.4 3.2 3.4c6 1.8 8.8 8.2 8.4 15.2l-.6 11z"/><circle class="cut" cx="19.4" cy="14.8" r="1.4"/>`,
  queen: `${base}<path d="M14 37.8c2-5 3-9.4 3.4-14h6.2c.4 4.6 1.4 9 3.4 14z"/><rect x="12.4" y="21.6" width="15.2" height="3.2" rx="1.6"/><path d="M11.4 11.2l3.2 10.4h10.8l3.2-10.4-5 5-3.6-8.8-3.6 8.8z"/><circle cx="11.4" cy="10" r="1.9"/><circle cx="20" cy="6.4" r="1.9"/><circle cx="28.6" cy="10" r="1.9"/>`,
  king: `${base}<path d="M14 37.8c2-5 3-9.4 3.4-14h6.2c.4 4.6 1.4 9 3.4 14z"/><rect x="12.4" y="21.6" width="15.2" height="3.2" rx="1.6"/><path d="M13 21.8c-2.4-5.2.6-9.6 7-9.6s9.4 4.4 7 9.6z"/><rect x="18.7" y="2" width="2.6" height="10" rx=".8"/><rect x="15.6" y="4.6" width="8.8" height="2.6" rx=".8"/>`,
};

/** One hidden <svg> holding the piece symbols; insert once at boot, then reference with <use>. */
export const sprite = () => `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${Object.entries(PIECES)
  .map(([k, v]) => `<symbol id="p-${k}" viewBox="0 0 40 48">${v}</symbol>`).join('')}</defs></svg>`;

const use = (k, x, y, w, cls = '') => `<use href="#p-${k}" x="${x}" y="${y}" width="${w}" height="${w * 1.2}" class="${cls}"/>`;
const svgPiece = (k) => `<svg viewBox="0 0 40 48" aria-hidden="true"><use href="#p-${k}"/></svg>`;

/** A piece in a round medallion. variant: ink | orange | paper | muted */
export const medal = (kind, size = 40, variant = 'ink', cls = '') =>
  `<span class="medal m-${variant} ${cls}" style="--s:${size}px">${svgPiece(kind)}</span>`;

/** Same call shape as before: color "ivory" -> ink medallion, "orange" -> orange medallion. */
export const pieceImg = (kind, size = 40, color = 'ivory', cls = '') => medal(kind, size, color === 'orange' ? 'orange' : 'ink', cls);

export const rankImg = (i, size = 40, cls = '') => {
  const p = RANKS[Math.max(0, Math.min(RANKS.length - 1, i))].piece;
  return p === 'king-orange' ? medal('king', size, 'orange', cls) : medal(p, size, 'ink', cls);
};

export const logoMark = (size = 30) => `<svg width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="#d97757"/>
  <use href="#p-king" x="6" y="3" width="20" height="24" fill="#141413" style="--cut:#d97757"/></svg>`;

/** Your Second (the hint coach): the knight in a medallion. */
export const secondPortrait = (size = 52) => medal('knight', size, 'ink', 'second-face');

// ---------------------------------------------------------------- scenes
// A chessboard in perspective under an orange sun. Used by the hero and the endgame.
function boardScene({ pieces, w = 800, h = 380, sun = [430, 214, 112], rays = true }) {
  const top = { y: 214, l: 214, r: 598 }, bot = { y: 372, l: 70, r: 742 };
  const P = (u, v) => {
    const t = v ** 1.25;
    const y = top.y + (bot.y - top.y) * t;
    const l = top.l + (bot.l - top.l) * t, r = top.r + (bot.r - top.r) * t;
    return [l + (r - l) * u, y];
  };
  let sq = '';
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
    const pts = [P(i / 8, j / 8), P((i + 1) / 8, j / 8), P((i + 1) / 8, (j + 1) / 8), P(i / 8, (j + 1) / 8)];
    sq += `<polygon points="${pts.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' ')}" class="${(i + j) % 2 ? 'a-sqd' : 'a-sql'}"/>`;
  }
  const [sx, sy, sr] = sun;
  const rayLines = rays ? Array.from({ length: 13 }, (_, i) => {
    const a = Math.PI * (0.08 + 0.84 * i / 12);
    return `<line x1="${(sx + Math.cos(a) * (sr + 16)).toFixed(1)}" y1="${(sy - Math.sin(a) * (sr + 16)).toFixed(1)}" x2="${(sx + Math.cos(a) * (sr + 56)).toFixed(1)}" y2="${(sy - Math.sin(a) * (sr + 56)).toFixed(1)}"/>`;
  }).join('') : '';
  const at = ({ u, v, k, size, cls, rot = 0 }) => {
    const [x, y] = P(u, v);
    const s = size * (0.55 + 0.6 * v ** 1.25);
    if (!rot) return use(k, (x - s / 2).toFixed(1), (y - s * 1.14).toFixed(1), s.toFixed(1), cls);
    // toppled: lying on its side, base toward the viewer's left
    return `<g transform="translate(${x.toFixed(1)} ${(y - s * 0.26).toFixed(1)}) rotate(${rot})">${use(k, (-s / 2).toFixed(1), (-s * 1.14).toFixed(1), s.toFixed(1), cls)}</g>`;
  };
  return `<defs><linearGradient id="a-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="a-sky0"/><stop offset="1" class="a-sky1"/></linearGradient>
    <radialGradient id="a-sun" cx=".5" cy=".55" r=".6"><stop offset="0" stop-color="#f0a07c"/><stop offset="1" stop-color="#d97757"/></radialGradient></defs>
    <rect width="${w}" height="${h}" fill="url(#a-sky)"/>
    <g class="a-rays">${rayLines}</g><circle cx="${sx}" cy="${sy}" r="${sr}" fill="url(#a-sun)"/>
    <path class="a-hill" d="M0 214 C120 196 220 206 330 200 S560 190 ${w} 206 V230 H0Z"/>
    <path class="a-frame" d="M${bot.l - 16} ${bot.y + 8} L${top.l - 10} ${top.y - 6} H${top.r + 10} L${bot.r + 16} ${bot.y + 8} Z"/>
    ${sq}${pieces.map(at).join('')}`;
}

const ART = {
  hero: () => `<svg class="art art-hero" viewBox="0 0 800 380" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${boardScene({
    pieces: [
      { u: 0.2, v: 0.15, k: 'rook', size: 70, cls: 'a-black' }, { u: 0.36, v: 0.12, k: 'queen', size: 74, cls: 'a-black' },
      { u: 0.7, v: 0.18, k: 'knight', size: 70, cls: 'a-black' }, { u: 0.86, v: 0.2, k: 'pawn', size: 56, cls: 'a-black' },
      { u: 0.28, v: 0.5, k: 'pawn', size: 66, cls: 'a-white' }, { u: 0.15, v: 0.82, k: 'knight', size: 92, cls: 'a-white' },
      { u: 0.82, v: 0.62, k: 'pawn', size: 70, cls: 'a-white' }, { u: 0.56, v: 0.7, k: 'king', size: 120, cls: 'a-orange' },
    ],
  })}</svg>`,
  endgame: () => `<svg class="art art-banner" viewBox="0 0 800 380" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${boardScene({
    sun: [300, 214, 96],
    pieces: [
      { u: 0.16, v: 0.22, k: 'rook', size: 66, cls: 'a-white' }, { u: 0.3, v: 0.4, k: 'pawn', size: 60, cls: 'a-white' },
      { u: 0.46, v: 0.6, k: 'king', size: 118, cls: 'a-orange' },
      { u: 0.74, v: 0.66, k: 'king', size: 96, cls: 'a-black', rot: 82 },
    ],
  })}</svg>`,
  clock: () => {
    const dial = (cx, min, hr, flag) => {
      const ticks = Array.from({ length: 60 }, (_, i) => {
        const a = (i / 60) * Math.PI * 2, big = i % 5 === 0;
        const r1 = big ? 46 : 51, r2 = 56;
        return `<line x1="${(cx + Math.sin(a) * r1).toFixed(1)}" y1="${(180 - Math.cos(a) * r1).toFixed(1)}" x2="${(cx + Math.sin(a) * r2).toFixed(1)}" y2="${(180 - Math.cos(a) * r2).toFixed(1)}" class="${big ? 'a-tick big' : 'a-tick'}"/>`;
      }).join('');
      const hand = (a, len, w) => `<line x1="${cx}" y1="180" x2="${(cx + Math.sin(a) * len).toFixed(1)}" y2="${(180 - Math.cos(a) * len).toFixed(1)}" stroke-width="${w}" class="a-hand"/>`;
      return `<circle cx="${cx}" cy="180" r="70" class="a-bezel"/><circle cx="${cx}" cy="180" r="62" class="a-face"/>${ticks}
        ${hand(hr, 30, 6)}${hand(min, 48, 4)}<circle cx="${cx}" cy="180" r="5" fill="#d97757"/>
        ${flag ? `<path d="M${cx - 2} 118 l18 6 -16 9z" fill="#d97757" transform="rotate(-24 ${cx} 118)"/>` : ''}`;
    };
    return `<svg class="art art-banner" viewBox="0 0 800 380" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><linearGradient id="a-sky2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="a-sky0"/><stop offset="1" class="a-sky1"/></linearGradient></defs>
      <rect width="800" height="380" fill="url(#a-sky2)"/><rect y="292" width="800" height="88" class="a-table"/>
      <g transform="translate(250 0)"><rect x="0" y="92" width="340" height="190" rx="22" class="a-clock"/>
      <rect x="58" y="70" width="44" height="26" rx="7" fill="#d97757"/><rect x="238" y="56" width="44" height="40" rx="7" class="a-btn"/>
      ${dial(85, -0.06, -0.45, true)}${dial(255, 1.95, 0.6, false)}</g>
      ${use('king', 70, 150, 120, 'a-orange')}${use('pawn', 640, 196, 90, 'a-white')}${use('knight', 700, 170, 104, 'a-black')}</svg>`;
  },
  trophy: () => `<svg class="art art-trophy" viewBox="0 0 220 220" aria-hidden="true">
    <circle cx="110" cy="110" r="104" class="a-glow"/>
    <path d="M70 48h80v26c0 30-17 50-40 52-23-2-40-22-40-52z" fill="#d97757"/>
    <path d="M70 58H52c-2 22 9 36 26 40M150 58h18c2 22-9 36-26 40" fill="none" stroke="#d97757" stroke-width="8" stroke-linecap="round"/>
    <path d="M100 124h20l4 26h-28z" fill="#b25a3c"/><rect x="78" y="150" width="64" height="12" rx="4" class="a-ink"/><rect x="68" y="162" width="84" height="20" rx="5" class="a-ink"/>
    <path d="M110 60l5.2 10.6 11.6 1.7-8.4 8.2 2 11.6-10.4-5.5-10.4 5.5 2-11.6-8.4-8.2 11.6-1.7z" class="a-star"/>
    <path d="M84 56c0 18 4 30 12 38" fill="none" stroke="#f3b494" stroke-width="5" stroke-linecap="round" opacity=".7"/></svg>`,
};

/** A named illustration (hero, endgame, clock, trophy). Same call shape as the old image helper. */
export const scene = (name, cls = '', alt = '') => `<span class="scene ${cls}" ${alt ? `role="img" aria-label="${alt}"` : ''}>${ART[name]()}</span>`;

// ---------------------------------------------------------------- the course board (map)
/**
 * Flat top-down board. modules: [{ id, title, done, total }]. TOUR: squares; pieceFor(i): piece kind.
 * Mastered openings are ink medallions, the one you're on is orange (your king), the rest are outlined.
 */
export function boardMap({ modules, current, tour, pieceFor }) {
  const S = 92, O = 46, N = 8 * S + 2 * O;
  const c = ([f, r]) => [O + f * S + S / 2, O + (7 - r) * S + S / 2];
  const curIdx = Math.max(0, modules.findIndex((m) => m.id === current));
  let sq = '';
  for (let f = 0; f < 8; f++) for (let r = 0; r < 8; r++) sq += `<rect x="${O + f * S}" y="${O + (7 - r) * S}" width="${S}" height="${S}" class="${(f + r) % 2 ? 'b-l' : 'b-d'}"/>`;
  let trail = '';
  for (let i = 0; i + 1 < modules.length; i++) {
    const [x1, y1] = c(tour[i]), [x2, y2] = c(tour[i + 1]);
    const [cx, cy] = Math.abs(x2 - x1) > Math.abs(y2 - y1) ? [x2, y1] : [x1, y2];
    trail += `<path d="M${x1} ${y1} L${cx} ${cy} L${x2} ${y2}" class="b-trail ${i < curIdx ? 'done' : ''}"/>`;
  }
  const coords = 'abcdefgh'.split('').map((l, i) => `<text x="${O + i * S + S / 2}" y="${N - 14}" class="b-coord">${l}</text>`).join('')
    + Array.from({ length: 8 }, (_, i) => `<text x="22" y="${O + (7 - i) * S + S / 2 + 5}" class="b-coord">${i + 1}</text>`).join('');
  const meds = modules.map((m, i) => {
    const [x, y] = c(tour[i]);
    const mastered = m.total && m.done === m.total;
    const st = i === curIdx ? 'cur' : mastered ? 'done' : m.done ? 'started' : 'todo';
    const k = i === curIdx ? 'king' : pieceFor(i);
    const label = `${i + 1} · ${m.title}`, w = Math.max(84, label.length * 7.2 + 22);
    return `<g class="b-med ${st}" data-mod="${m.id}" tabindex="0" role="button" aria-label="Opening ${label}, ${m.done} of ${m.total} done">
      <circle cx="${x}" cy="${y}" r="38" class="b-hit"/><circle cx="${x}" cy="${y}" r="34" class="b-ring"/><circle cx="${x}" cy="${y}" r="27" class="b-disc"/>
      ${use(k, x - 15, y - 20, 30, 'b-icon')}
      <g class="b-num"><circle cx="${x + 26}" cy="${y - 26}" r="12"/><text x="${x + 26}" y="${y - 21.5}">${i + 1}</text></g>
      <g class="b-tag"><rect x="${x - w / 2}" y="${y + 38}" width="${w}" height="24" rx="12"/><text x="${x}" y="${y + 54.5}">${label}</text></g></g>`;
  }).join('');
  return `<svg class="boardmap" viewBox="0 0 ${N} ${N}" role="group" aria-label="The Board: a knight's tour of ${modules.length} openings">
    <rect x="4" y="4" width="${N - 8}" height="${N - 8}" rx="22" class="b-frame"/>${sq}${coords}${trail}${meds}</svg>`;
}

// ---------------------------------------------------------------- small icons
/** Tempo, the currency: an ivory token with an orange ring. */
export const tempoIcon = (size = 18) => `<svg class="tempo" width="${size}" height="${size}" viewBox="0 0 20 20" aria-hidden="true">
  <circle cx="10" cy="10" r="9" fill="#d97757"/><circle cx="10" cy="10" r="6.6" fill="#faf9f5"/>
  <path d="M10 5.2l1.4 2.9 3.1.4-2.3 2.2.6 3.1L10 12.3l-2.8 1.5.6-3.1-2.3-2.2 3.1-.4z" fill="#141413"/></svg>`;

const RARITY_STYLE = { common: ['#faf9f5', '#b0aea5'], rare: ['#faf9f5', '#d97757'], epic: ['#d97757', '#141413'] };
/** Prize envelope: ivory paper, wax seal; the championship one is orange. */
export const prizeIcon = (rarity = 'common', size = 48) => {
  const [paper, seal] = RARITY_STYLE[rarity] || RARITY_STYLE.common;
  return `<svg class="prize r-${rarity}" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true">
  <rect x="5" y="12" width="38" height="26" rx="3" fill="${paper}" stroke="#141413" stroke-opacity=".35"/>
  <path d="M5 14l19 13 19-13" fill="none" stroke="#141413" stroke-opacity=".4" stroke-width="1.4"/>
  <circle cx="24" cy="27" r="6.5" fill="${seal}"/><circle cx="24" cy="27" r="4.2" fill="none" stroke="${rarity === 'epic' ? '#d97757' : '#141413'}" stroke-opacity=".5"/>
  ${rarity === 'epic' ? '<path d="M24 23.6l1 2 2.2.3-1.6 1.5.4 2.2-2-1.1-2 1.1.4-2.2-1.6-1.5 2.2-.3z" fill="#d97757"/>' : ''}</svg>`;
};

export const itemIcon = (k, size = 36) => {
  if (k === 'spyglass') // Engine eval: an evaluation bar beside a magnifier
    return `<svg width="${size}" height="${size}" viewBox="0 0 36 36" aria-hidden="true"><rect x="4" y="5" width="7" height="26" rx="2" class="i-ink"/><rect x="4" y="5" width="7" height="11" rx="2" class="i-paper"/>
      <circle cx="22" cy="15" r="7" fill="none" stroke="#d97757" stroke-width="3"/><path d="M27 20l5 6" stroke="#d97757" stroke-width="3.4" stroke-linecap="round"/></svg>`;
  // Time bonus: a clock face with a +
  return `<svg width="${size}" height="${size}" viewBox="0 0 36 36" aria-hidden="true"><rect x="12" y="2" width="12" height="4" rx="1.5" class="i-muted"/><circle cx="18" cy="20" r="13" fill="#d97757"/><circle cx="18" cy="20" r="10" fill="#faf9f5"/>
    <path d="M18 13v7l4 3" stroke="#141413" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M28 3v6M25 6h6" stroke="#d97757" stroke-width="2.4" stroke-linecap="round"/></svg>`;
};

/** A brilliancy badge: chess annotation marks (! good, !! brilliant) on a tile. */
export const brilliancy = (mark, earned) => `<span class="bril ${earned ? 'got' : ''} ${mark === '!!' ? 'two' : ''}" aria-hidden="true">${mark}</span>`;

/** Sun / moon icon for the theme switch. */
export const themeIcon = (dark) => dark
  ? '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="currentColor"/></svg>'
  : '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></g></svg>';
