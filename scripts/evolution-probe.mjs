import * as current from '../src/frontline/model.js';
import { DURATION, startDrill } from '../src/frontline/training/drill.js';
import { pathToFileURL } from 'node:url';
const model = process.argv[2] ? await import(pathToFileURL(process.argv[2])) : current;
function sample(seed, id, evolved, policy) {
  const s = startDrill(model, seed, id, evolved);
  s.view = {width:580,height:1255};
  const volleys = new Map(), seen = new WeakSet();
  let gap = 0, maxGap = 0, maxBurst = 0, frame = 0, trailKills = 0;
  for (; frame < DURATION && s.status === 'playing'; frame++) {
    const [x,y] = policy === 'idle' ? [0,0] : [[1,0],[0,1],[-1,0],[0,-1]][Math.floor(frame/60)%4];
    const kills = s.counts.kills[0];
    model.step(s, 1/60, {x,y});
    const burst = s.counts.kills[0]-kills;
    maxBurst = Math.max(maxBurst,burst);
    gap = burst ? 0 : gap+1;
    maxGap = Math.max(maxGap,gap);
    for (const f of s.effects) {
      if (seen.has(f)) continue;
      seen.add(f);
      if (f.kind === 'death' && f.source === 'embers') trailKills++;
      if (f.kind !== 'blast' || !f.volley) continue;
      if (!volleys.has(f.volley)) volleys.set(f.volley,[]);
      volleys.get(f.volley).push(f);
    }
    s.events.length = 0;
  }
  const pairs = [...volleys.values()].filter(v=>v.length>=2);
  const split = pairs.filter(([a,b])=>model.dist(a,b)>1.5*a.radius).length;
  return {seed, id, rank: evolved ? 6 : 5, policy, frames:frame, status:s.status, hp:Math.ceil(s.player.hp),
    kills:s.counts.kills[0], xp:s.counts.xpCollected, score:s.counts.score, maxBurst, maxGap,
    trailKills, split, pairs:pairs.length, spawns:s.enemySequence};
}
for (const seed of [16,27,81])
  for (const id of ['F','R'])
    for (const evolved of [false,true])
      for (const policy of ['idle','square'])
        console.log(JSON.stringify(sample(seed,id,evolved,policy)));
