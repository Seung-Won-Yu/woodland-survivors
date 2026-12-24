// Code-native, original silhouettes; the existing painted kit remains the weapon art.
const motifs = {
  feed_link: 'M12 18h10v10H12z M26 28h10v10H26z M40 18h10v10H40z M18 28v9h14 M33 28v-8h10',
  reinforced_casing: 'M23 13l8-6 8 6v34H23z M23 37h16 M19 47h24v6H19z',
  expanding_warhead: 'M26 14l6-8 6 8v21H26z M24 25L11 16v21l13 8 M40 25l13-9v21L40 45',
  magnetic_ring: 'M47 17a22 22 0 1 0 0 30l-8-9a10 10 0 1 1 0-12z',
  reinforced_armor: 'M14 13h36v29L32 56 14 42z M23 20h18v18l-9 7-9-7z',
  luck_patch: 'M12 10l39 4-4 39-34-3z M32 28c-16-17-19 4-3 6-8 14 12 16 10 0 17-1 14-20-1-6z',
  orbital_shards: 'M11 30a22 15 0 1 1 22 18 M23 16l9 3-6 12-9-4z M42 28l10 5-8 13-7-8z',
  conduction_coil: 'M26 8h12v46H26z M18 17q14-9 28 0v7q-14 9-28 0v8q14-9 28 0v7q-14 9-28 0',
  carbon_catalyst: 'M25 10h14v10l10 11v22H15V31l10-11z M25 38l8-11 6 12-7 9z',
  split_fuse: 'M26 34h12v21H26z M32 34L15 18 M32 34l17-16 M9 10l10-4 7 13-10 5z M38 19l7-13 10 4-7 14z',
  pickup_drone: 'M19 23h26v19H19z M10 16h14 M17 16v7 M40 16h14 M47 16v7 M25 42v9l-7 4 M39 42v9l7 4',
  combat_bandage: 'M15 23l23-13 16 27-23 14z M24 18l16 27 M32 14l16 27',
  thermobaric_heart: 'M19 12h26v7l7 10v16l-9 9H21l-9-9V29l7-10z M20 26h24 M32 24l8 13-8 9-8-9z',
  storm_relay: 'M22 34h20v20H22z M32 34V11 M19 13l13 9 13-9 M12 28l8-9 M52 28l-8-9',
  medical_generator: 'M15 21h34v34H15z M24 21V11h16v10 M28 29h8v6h6v8h-6v6h-8v-6h-6v-8h6z',
  growth_wrench: 'M36 8l-7 11 8 8 11-8v13L24 55 12 43l23-23z',
  barrage_generator: 'M18 35h28v20H18z M22 29L10 15 M27 27l-6-19 M32 26V5 M37 27l6-19 M42 29l12-14',
  reversal_beacon: 'M23 12h18l5 23H18z M32 35v13 M32 48l-17 9 M32 48l17 9',
  recycling_belt: 'M8 22h48v22H8z M24 17h17v32H24z',
  speed_boots: 'M23 10h20v24l12 8v12H15V40l8-6z M15 48h40',
  precision_scope: 'M9 24h42v17H9z M9 21v23 M51 19v27 M25 24v-9h12v9',
  heavy_weight: 'M25 17V9h14v8 M18 20h28l10 35H8z',
  capture_lens: 'M20 10h24l12 20-12 22H20L8 30z M25 21h14l7 9-7 11H25l-7-11z',
  resonance_transmitter: 'M27 19h10v34H27z M10 12q21 14 0 28z M54 12q-21 14 0 28z',
};
export const icon = (id) =>
  `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="${motifs[id] || 'M12 10h40v44H12z M24 24h16 M24 34h16 M24 44h10'}" fill="#344850" stroke="#dcba7b" stroke-width="3" stroke-linejoin="miter"/></svg>`;
export const weaponArt = (id) =>
  ['D', 'L'].includes(id)
    ? `<span class="weapon-art weapon-${id}" aria-hidden="true"><svg viewBox="0 0 80 64"><path d="${id === 'D' ? 'M24 24h32v22H24z M10 16h26 M23 16v8 M44 16h26 M57 16v8 M32 46l-8 10 M48 46l8 10' : 'M8 24h52v16H8z M60 20h12v24H60z M18 21v22 M29 21v22 M40 21v22 M22 40l-4 16h12l6-16'}" fill="#344850" stroke="#dcba7b" stroke-width="4"/><path d="M32 30h16" stroke="#8edaf5" stroke-width="4"/></svg></span>`
    : `<span class="weapon-art weapon-${id}" aria-hidden="true"></span>`;
export const uiIcon = (id) =>
  `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="${{ advance: 'M10 52h15V34h17V16h12 M44 6l10 10-10 10', extract: 'M29 8H11v48h18 M23 32h32 M43 20l12 12-12 12', stay: 'M12 24V12h12 M40 12h12v12 M52 40v12H40 M24 52H12V40 M32 24l8 8-8 8-8-8z', decline: 'M10 48l32-32 M28 16h14v14' }[id] || 'M16 16h32v32H16z'}" fill="none" stroke="#dcba7b" stroke-width="4" stroke-linecap="square"/></svg>`;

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
