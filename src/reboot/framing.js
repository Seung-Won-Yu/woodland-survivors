// The spawn envelope stays tactical even when the portrait camera zooms closer.
export function combatFraming(s,width,height,reduced=false){
 const baselineWidth=s.operation?.roaming?(width<=700?620:1080):width<=700?520:960;
 const follow=s.boss.active?1:!reduced&&s.operation&&s.stage==='holdout'?Math.max(0,1-s.holdTime/.65)**2:0;
 const spawnWidth=baselineWidth+(Math.max(baselineWidth,Math.abs(s.player.x-s.boss.x)*1.2+300)-baselineWidth)*follow;
 return {baselineWidth,follow,spawnView:{w:spawnWidth,h:height/(width/spawnWidth)}};
}
