// Fixed-camera yaw views: E, SE, S, SW, W, NW, N, NE.
// The generated SW/NE hulls repeated SE/NW; mirror those usable views at runtime.
const HULLS=[
 {cell:0,x:165,y:133,bottom:265},{cell:1,x:159,y:132,bottom:283},{cell:2,x:156,y:132,bottom:277},
 {cell:1,x:159,y:132,bottom:283,mirror:true},{cell:4,x:154,y:127,bottom:253},
 {cell:5,x:158,y:107,bottom:271},{cell:6,x:151,y:98,bottom:266},{cell:5,x:158,y:107,bottom:271,mirror:true}
];
const TURRETS=[
 {cell:8,x:128,y:176},{cell:9,x:142,y:176},{cell:10,x:156,y:176},{cell:11,x:182,y:176},
 {cell:12,x:211,y:176},{cell:13,x:195,y:176},{cell:14,x:166,y:176},{cell:15,x:139,y:176}
];
export const vehicleDirection=angle=>((Math.round(angle/(Math.PI/4))%8)+8)%8;
const tiles=new WeakMap(),TILE_LIMIT=24;
function region(im,index){
 const col=index%4,row=Math.floor(index/4),x=Math.round(im.width*col/4),y=Math.round(im.height*row/4);
 return {x,y,w:Math.round(im.width*(col+1)/4)-x,h:Math.round(im.height*(row+1)/4)-y};
}
function filteredTile(im,r,filter){
 if(!im.ownerDocument?.createElement)return null;
 let cache=tiles.get(im);if(!cache){cache=new Map();tiles.set(im,cache);}
 const key=`${r.x},${r.y},${r.w},${r.h}:${filter}`;
 if(cache.has(key))return cache.get(key);
 const tile=im.ownerDocument.createElement('canvas');tile.width=r.w;tile.height=r.h;
 const paint=tile.getContext('2d');if(!paint)return null;paint.imageSmoothingEnabled=false;paint.filter=filter;
 paint.drawImage(im,r.x,r.y,r.w,r.h,0,0,r.w,r.h);
 if(cache.size>=TILE_LIMIT)cache.delete(cache.keys().next().value);
 cache.set(key,tile);return tile;
}
function piece(c,im,frame,scale,filter=null){
 const r=region(im,frame.cell);
 if(frame.mirror)c.scale(-1,1);
 const tile=filter&&filteredTile(im,r,filter);
 if(tile)c.drawImage(tile,-frame.x*scale,-frame.y*scale,r.w*scale,r.h*scale);
 else{if(filter)c.filter=filter;c.drawImage(im,r.x,r.y,r.w,r.h,-frame.x*scale,-frame.y*scale,r.w*scale,r.h*scale);}
}
export function paintCoastVehicle(c,im,{x,y,width=185,body=0,turret=0,kick=0,tread=0,moving=false,flash=0,damaged=false,wreck=false,reduced=false,turretRemoved=false}){
 const chassis=HULLS[vehicleDirection(body)],head=TURRETS[vehicleDirection(turret)],scale=width/284;
 const lift=width*.16,bob=moving&&!reduced?Math.sin(tread*.12)*.9:0;
 c.save();c.translate(x,y-lift);
 // Only the bottom cleats cast a contact shadow; no free-floating oval around the hull.
 const r=region(im,chassis.cell),floor=chassis.bottom-14;
 c.save();if(chassis.mirror)c.scale(-1,1);c.globalAlpha*=.7;
 const contact=filteredTile(im,{x:r.x,y:r.y+floor,w:r.w,h:14},'brightness(0)');
 if(contact)c.drawImage(contact,-chassis.x*scale,(floor-chassis.y)*scale+3,r.w*scale,14*scale);
 else{c.filter='brightness(0)';c.drawImage(im,r.x,r.y+floor,r.w,14,-chassis.x*scale,(floor-chassis.y)*scale+3,r.w*scale,14*scale);}c.restore();
 c.save();c.translate(0,bob);piece(c,im,chassis,scale,damaged?(wreck?'brightness(.42) saturate(.35)':'brightness(.9) saturate(.8)'):null);c.restore();
 if(!turretRemoved){
  c.save();c.translate(wreck?width*.08:0,(wreck?5:0)+bob);
  // Recoil follows the shot direction, while the vertical walls keep their world orientation.
  if(!reduced)c.translate(-Math.cos(turret)*kick*width*.045,-Math.sin(turret)*kick*width*.045);
  piece(c,im,head,scale,damaged?(wreck?'brightness(.4) saturate(.3)':'brightness(.92) saturate(.85)'):null);c.restore();
  if(flash>0){c.save();c.translate(Math.cos(turret)*width*.55,Math.sin(turret)*width*.45-8);c.rotate(turret);c.fillStyle='#fff0b0';c.beginPath();c.moveTo(-4,-7);c.lineTo(20,0);c.lineTo(-4,7);c.fill();c.restore();}
 }
 c.restore();
}
