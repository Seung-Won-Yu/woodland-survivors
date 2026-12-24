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
  'decline',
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
  };
  const targets = id === 'F' || id === 'S' ? [87, 102, 117] : [111, 125, 137];
  const foe =
    '<path fill="#101920" stroke="#899594" stroke-width="1" d="M-5 0v-6h2v-5h-2v-5h2v-2h6v2h2v5H3v2h2v6h2v3H2v-3h-3v3z"/><path fill="#ff8162" d="M-5-14h5v2h-5z"/>';
  return `<svg class="kit-strip" viewBox="0 0 150 60" aria-hidden="true" shape-rendering="crispEdges">
  <path fill="#0e1b24" d="M0 50h49v-3h32v-2h14v-4h47v3h8v16H0z"/>
  ${targets.map((x, i) => `<g transform="translate(${x} ${i === 1 ? 36 : 43})">${foe}</g>`).join('')}
  <g class="kit-flash">${effects[id]}</g></svg>`;
}

// Solid marks for the two combat buttons and the menus. They inherit the text colour.
const marks = {
  dash: 'M4 20h12v5H4z M10 31h10v5H10z M4 42h12v5H4z M24 12h14l18 21-18 21H24l17-21z',
  support: 'M29 6h6v12h-6z M22 20h20v6H22z M26 26h12v14l-6 12-6-12z M8 52h12v5H8z M44 52h12v5H44z M4 44h8v5H4z M52 44h8v5h-8z',
  lock: 'M20 28v-9a12 12 0 0 1 24 0v9h6v28H14V28z M27 28h10v-9a5 5 0 0 0-10 0z',
  star: 'M32 8l7 16 17 2-13 11 4 17-15-9-15 9 4-17L8 26l17-2z',
};
export const mark = (id) =>
  `<svg class="mark" viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${marks[id]}"/></svg>`;
