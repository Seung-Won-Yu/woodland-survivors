// Every picture of the field. What the first minute needs comes first; the machines follow behind it.
import { BOXES, SHEETS } from './atlas.js';

export const artUrl = (name) => new URL(`../../art/mission/${name}.webp`, import.meta.url).href;
const boxes = new WeakMap();
// The opaque part of a picture that holds a single thing.
export const boxOf = (image) => boxes.get(image);

async function picture(name) {
  const image = new Image();
  image.src = artUrl(name);
  await image.decode();
  if (BOXES[name]) boxes.set(image, BOXES[name]);
  return image;
}
const sheet = async (name) => ({ image: await picture(name), ...SHEETS[name] });
// Until its picture arrives a boss is a plain hull. Ask again before giving up.
async function patient(name) {
  for (let wait = 500; ; wait *= 3)
    try {
      return await picture(name);
    } catch (error) {
      if (wait > 5000) throw error;
      await new Promise((done) => setTimeout(done, wait));
    }
}
const MACHINES = {
  coastArmor: 'coast-armor-v215',
  railWagon: 'rail-boxcar-v120',
  railBoss: 'rail-artillery-v120',
  portBoss: 'port-command-v120',
};
// `arrived(share)` hears how much of the field is here.
export async function loadArt(arrived = () => {}) {
  const names = ['front-terrain-v178', 'field-kit-v215', 'shotgun-v215'],
    sheets = ['operators-v214', 'enemies-v215', 'environment-v215', 'fronts-v215'];
  const parts = [...sheets.map(sheet), ...names.map(picture)];
  let here = 0;
  for (const part of parts) part.then(() => arrived(++here / parts.length), () => {});
  const [operators, enemies, environment, fronts, materials, kit, shotgun] = await Promise.all(parts);
  const art = { operators, enemies, environment, fronts, materials, kit, shotgun };
  // Asks for the machines that are still missing, one round at a time, and never rejects. The field calls
  // it for as long as something is missing, so a connection that comes back is noticed.
  let asking = null,
    rested = 0;
  art.whole = false;
  art.fill = () => {
    if (art.whole || asking || performance.now() < rested) return asking;
    asking = Promise.all(
      Object.entries(MACHINES)
        .filter(([key]) => !art[key])
        .map(([key, name]) => patient(name).then((image) => (art[key] = image)).catch(() => null)),
    ).then(() => {
      art.whole = Object.keys(MACHINES).every((key) => art[key]);
      rested = performance.now() + 8000;
      asking = null;
    });
    return asking;
  };
  art.fill();
  return art;
}
