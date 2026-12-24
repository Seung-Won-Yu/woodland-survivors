// The gun drone, drawn once as pixels and reused over the field and on the supply rack.
// Each row is the left half; the right half mirrors it.
const HALF = [
  '...kk.......',
  '...kgk...kkk',
  '...kggkkklll',
  '...kdooollll',
  '...kkdooolkk',
  '....kkdookcc',
  '.....kddokcw',
  '......kkdkkk',
  '.......kggk.',
  '........kgk.',
];
const INK = { k: '#17222a', g: '#53646c', d: '#4a5433', o: '#74814a', l: '#a5b16a', c: '#75e5ee', w: '#effcff' };
const W = HALF[0].length * 2,
  H = HALF.length;
let body = null;
function sprite() {
  if (body) return body;
  body = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const c = body.getContext('2d');
  HALF.forEach((row, y) =>
    [...row].forEach((ink, x) => {
      if (ink === '.') return;
      c.fillStyle = INK[ink];
      c.fillRect(x, y, 1, 1);
      c.fillRect(W - 1 - x, y, 1, 1);
    }),
  );
  return body;
}
// `x`, `y` is where the barrels end, which is where its rounds leave.
export function paintDrone(c, x, y, w, { spin = 0, flash = false, blades = false } = {}) {
  const u = w / W;
  c.save();
  c.translate(x, y);
  c.scale(u, u);
  c.imageSmoothingEnabled = false;
  if (blades) {
    // Four saw teeth sweep around the hull, one notch per rotor frame.
    for (let i = 0; i < 8; i++) {
      const a = ((i + (spin % 2) / 2) * Math.PI) / 4;
      c.fillStyle = i % 2 ? '#effcff' : '#75e5ee';
      c.fillRect(Math.round(Math.cos(a) * 13) - 1, Math.round(-H / 2 + Math.sin(a) * 8) - 1, 3, 2);
    }
  }
  c.drawImage(sprite(), -W / 2, -H);
  const reach = spin % 2 ? 3 : 5;
  for (const side of [-1, 1]) {
    c.fillStyle = '#17222a';
    c.fillRect(side * 7.5 - reach, -H - 1, reach * 2, 1);
    c.fillStyle = '#c9e6ea';
    c.fillRect(side * 7.5 - reach + 1, -H - 2, reach * 2 - 2, 1);
    if (flash) {
      c.fillStyle = '#75e5ee';
      c.fillRect(side * 2.5 - 1.5, 0, 3, 2);
      c.fillStyle = '#effcff';
      c.fillRect(side * 2.5 - 0.5, 0, 1, 3);
    }
  }
  c.restore();
}
