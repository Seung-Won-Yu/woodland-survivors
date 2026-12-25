// Item drawings in the order scripts/draw-ui-kit.py writes them, eight to a row.
export const ITEMS = [
  'feed_link', 'reinforced_casing', 'expanding_warhead', 'magnetic_ring', 'reinforced_armor',
  'luck_patch', 'orbital_shards', 'conduction_coil', 'carbon_catalyst', 'split_fuse',
  'pickup_drone', 'combat_bandage', 'thermobaric_heart', 'storm_relay', 'medical_generator',
  'growth_wrench', 'barrage_generator', 'reversal_beacon', 'recycling_belt', 'speed_boots',
  'precision_scope', 'heavy_weight', 'capture_lens', 'resonance_transmitter', 'power',
  'tempo', 'coverage', 'pickup', 'learning', 'luck',
  'armor', 'precision', 'advance', 'extract', 'stay',
  'medal', 'target', 'rifle', 'gold', 'credit',
  'decline', 'mine', 'ram', 'dig', 'run', 'counter', 'close', 'barrage',
  'last', 'hunter', 'clear', 'night', 'rain', 'storm', 'order',
];
// `size` is a multiple of 24 so every drawn pixel stays square. The crate stands in for an unknown id.
export const icon = (id, size) => {
  const n = ITEMS.indexOf(ITEMS.includes(id) ? id : 'decline');
  return `<span class="item" style="--c:${n % 8};--r:${Math.floor(n / 8)}${size ? `;--s:${size}px` : ''}" aria-hidden="true"></span>`;
};
export const weaponArt = (id) => `<span class="weapon-art weapon-${id}" aria-hidden="true"></span>`;

// Tiny side-view firing strips, visible without animation or hover.
export function attackPreview(id) {
  const effects = {
    F: '<path fill="#db532b" d="M43 29l20-6-4-5 19 4-7-9 22 5-3-6 20 9-4 4 12 6-15 5 6 5-24-1 6 5-28-10z"/><path fill="#ffaf35" d="M40 29l41-5-5-4 21 6 13 5-18 3 7 3-29-4z"/><path fill="#fff3a0" d="M40 29l46-2 9 4-31 0z"/>',
    R: '<path stroke="#ede4bf" stroke-dasharray="11 3" d="M40 30h77"/><path fill="#ff7934" d="M109 29l-10-9 13 2-1-15 9 12 13-8-3 13 13 5-11 4 3 12-13-5-5 9-4-11-16 1z"/><path fill="#ffdf73" d="M113 24l5-6 4 6 7-3-1 7 8 3-12 3-5 6-2-7-12-2z"/><path fill="#fff" d="M116 27h9v6h-9z"/>',
    S: '<path stroke="currentColor" stroke-width="2" stroke-dasharray="5 7" d="M42 29l64-20M42 29l77-10M42 29h81M42 29l71 10M42 29l63 17"/>',
    H: '<path stroke="#ffda7c" stroke-width="2" stroke-dasharray="14 5" d="M42 30h99"/><path fill="#fff6c4" d="M106 31l-5-9 9 5 7-5-3 9 6 7-11-4-9 3z"/>',
    D: '<path stroke="currentColor" stroke-width="2" stroke-dasharray="10 4" d="M40 15l90 26M40 44l90-27"/>',
    L: '<path fill="#2d7f92" d="M40 24h110v12H40z"/><path fill="#7fe3f2" d="M40 27h110v6H40z"/><path fill="#fff" d="M40 29h110v2H40z"/>',
  };
  const targets = id === 'F' || id === 'S' ? [87, 102, 117] : [111, 125, 137];
  const foe =
    '<path fill="#101920" stroke="#899594" stroke-width="1" d="M-5 0v-6h2v-5h-2v-5h2v-2h6v2h2v5H3v2h2v6h2v3H2v-3h-3v3z"/><path fill="#ff8162" d="M-5-14h5v2h-5z"/>';
  return `<svg class="kit-strip" viewBox="0 0 150 60" aria-hidden="true" shape-rendering="crispEdges">
  <path fill="#0e1b24" d="M0 50h49v-3h32v-2h14v-4h47v3h8v16H0z"/>
  ${targets.map((x, i) => `<g transform="translate(${x} ${i === 1 ? 36 : 43})">${foe}</g>`).join('')}
  <g class="kit-flash">${effects[id]}</g></svg>`;
}

// What an L6 form does, seen from above on a 48 pixel map: the player in blue, soldiers in red.
// The two cards of one gun share the gun's art, so this is what tells them apart.
const me = (x, y) => `<path fill="#0c151c" d="M${x - 4} ${y - 4}h8v8h-8z"/><path fill="#6fd3ee" d="M${x - 3} ${y - 3}h6v6h-6z"/><path fill="#e8fbff" d="M${x - 1} ${y - 3}h2v2h-2z"/>`;
const foes = (...at) =>
  at.map(([x, y]) => `<path fill="#0c151c" d="M${x - 3} ${y - 3}h6v6h-6z"/><path fill="#e8604c" d="M${x - 2} ${y - 2}h4v4h-4z"/>`).join('');
const shot = (d, color = '#ffe08a') => `<path fill="none" stroke="${color}" stroke-width="2" stroke-dasharray="4 2" d="${d}"/>`;
const blast = (x, y, r) =>
  [[r, '#8f2f1c'], [r * 0.78, '#ea6a2c'], [r * 0.5, '#ffc04f'], [r * 0.22, '#fff6cf']]
    .map(([q, fill]) => {
      const a = Math.round(q),
        b = Math.round(q * 0.6);
      return `<path fill="${fill}" d="M${x - b} ${y - a}h${2 * b}v${a - b}h${a - b}v${2 * b}h${b - a}v${a - b}h${-2 * b}v${b - a}h${b - a}v${-2 * b}h${a - b}z"/>`;
    })
    .join('');
const flame = (x, y) => `<path fill="#ea6a2c" d="M${x - 3} ${y - 2}h2v-3h2v2h2v3h1v4h-7z"/><path fill="#ffd36a" d="M${x - 1} ${y - 1}h2v3h-2z"/>`;
const drone = (x, y) => `<path fill="#0c151c" d="M${x - 5} ${y - 3}h10v6h-10z"/><path fill="#8ee6f2" d="M${x - 4} ${y - 2}h3v1h2v-1h3v2h-3v2h-2v-2h-3z"/>`;
const PLANS = {
  H: [
    () => shot('M10 24h36') + foes([20, 24], [29, 24], [38, 24]) + me(7, 24),
    () => shot('M28 24h16M20 24H4') + foes([42, 24], [6, 24], [38, 13], [10, 35]) + me(24, 24),
  ],
  F: [
    () => [[7, 36], [15, 33], [22, 28], [29, 24]].map(([x, y]) => flame(x, y)).join('') + foes([7, 27], [15, 42]) + me(38, 18),
    () =>
      '<path fill="#b8411f" d="M11 21h8v-1h12v-1h14v10H31v-1H19v-1h-8z"/><path fill="#ffb348" d="M11 23h30v2H11z"/>' +
      foes([24, 24], [33, 24], [42, 24]) + me(7, 24),
  ],
  R: [
    () => shot('M22 38L13 20M26 38l9-22', '#ede4bf') + blast(12, 15, 9) + blast(36, 13, 9) + me(24, 42),
    () => shot('M24 38V26', '#ede4bf') + blast(24, 18, 17) + me(24, 43),
  ],
  S: [
    () => shot('M12 24l30-18M12 24l33-12M12 24l34-6M12 24h35M12 24l34 6M12 24l33 12M12 24l30 18') + foes([34, 12], [37, 24], [34, 36]) + me(8, 24),
    () =>
      shot('M12 24l12-7M12 24h12M12 24l12 7') +
      '<path fill="#fff6cf" d="M25 12h2v2h2v2h-2v2h-2zM25 22h2v1h2v2h-2v1h-2zM25 30h2v2h2v2h-2v2h-2z"/>' +
      foes([36, 13], [39, 24], [36, 35]) + '<path fill="#ffe377" d="M35 6h2v2h-2zM38 17h2v2h-2zM35 28h2v2h-2z"/>' + me(8, 24),
  ],
  D: [
    () => shot('M12 13L5 6M36 13l7-7M24 38v7', '#8ee6f2') + drone(13, 15) + drone(35, 15) + drone(24, 35) + foes([4, 5], [44, 5]) + me(24, 23),
    () =>
      '<path fill="none" stroke="#8ee6f2" stroke-width="2" stroke-dasharray="6 3" d="M12 12h24v24H12z"/>' +
      foes([12, 28], [36, 18], [22, 37]) + drone(12, 14) + drone(36, 33) + me(24, 24),
  ],
  L: [
    () =>
      '<path fill="#2d7f92" d="M11 18h37v12H11z"/><path fill="#7fe3f2" d="M11 21h37v6H11z"/><path fill="#fff" d="M11 23h37v2H11z"/>' +
      foes([24, 15], [38, 33]) + me(7, 24),
    () => '<path stroke="#a7edf5" stroke-width="3" d="M24 24L46 6M24 24L3 40"/>' + foes([34, 16], [42, 9], [14, 32], [6, 38]) + me(24, 24),
  ],
};
export const formPlan = (id, form) =>
  `<svg class="form-plan" viewBox="0 0 48 48" aria-hidden="true" shape-rendering="crispEdges"><path fill="#14222b" d="M0 0h48v48H0z"/><path stroke="#22363f" d="M0 12.5h48M0 24.5h48M0 36.5h48M12.5 0v48M24.5 0v48M36.5 0v48"/>${PLANS[id][form]()}</svg>`;

// Solid marks for the two combat buttons and the menus. They inherit the text colour.
const marks = {
  dash: 'M4 20h12v5H4z M10 31h10v5H10z M4 42h12v5H4z M24 12h14l18 21-18 21H24l17-21z',
  support: 'M29 6h6v12h-6z M22 20h20v6H22z M26 26h12v14l-6 12-6-12z M8 52h12v5H8z M44 52h12v5H44z M4 44h8v5H4z M52 44h8v5h-8z',
  lock: 'M20 28v-9a12 12 0 0 1 24 0v9h6v28H14V28z M27 28h10v-9a5 5 0 0 0-10 0z',
  star: 'M32 8l7 16 17 2-13 11 4 17-15-9-15 9 4-17L8 26l17-2z',
};
export const mark = (id) =>
  `<svg class="mark" viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${marks[id]}"/></svg>`;
