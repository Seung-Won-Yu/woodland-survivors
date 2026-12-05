import {actor} from '../mission/art.js';

// Reuse source-cell tints for frequent hit/death feedback. Keep pivots, scale and alpha at draw time.
const atlases=new WeakMap(),MAX_TILES=64,MAX_BYTES=8*1024*1024;
const TINTS=new Set(['brightness(1.1)','brightness(.42)','brightness(1.8)','brightness(.7)','brightness(1.7)']);
function tintedCell(atlas,row,frame,filter){
 const image=atlas.image,document=image.ownerDocument;
 if(!document?.createElement||!TINTS.has(filter))return null;
 const b=atlas.rows[row].cells[frame%4],bytes=b.w*b.h*4;
 if(bytes>MAX_BYTES)return null;
 let cache=atlases.get(image);
 if(!cache){cache={tiles:new Map(),bytes:0};atlases.set(image,cache);}
 const key=`${b.sx},${b.sy},${b.w},${b.h}:${filter}`;
 if(cache.tiles.has(key)){
  const tile=cache.tiles.get(key);cache.tiles.delete(key);cache.tiles.set(key,tile);return tile.canvas;
 }
 const canvas=document.createElement('canvas');canvas.width=b.w;canvas.height=b.h;
 const paint=canvas.getContext('2d');
 if(!paint||!('filter' in paint))return null;
 paint.imageSmoothingEnabled=false;paint.filter=filter;
 paint.drawImage(image,b.sx,b.sy,b.w,b.h,0,0,b.w,b.h);
 while(cache.tiles.size>=MAX_TILES||cache.bytes+bytes>MAX_BYTES){
  const first=cache.tiles.keys().next().value,old=cache.tiles.get(first);
  cache.bytes-=old.bytes;cache.tiles.delete(first);
 }
 cache.tiles.set(key,{canvas,bytes});cache.bytes+=bytes;
 return canvas;
}
export function paintInfantryActor(c,atlas,row,frame,x,y,height,mirror=false,filter=null){
 if(!filter){actor(c,atlas,row,frame,x,y,height,mirror);return;}
 const tile=tintedCell(atlas,row,frame,filter);
 c.save();
 if(tile){
  const r=atlas.rows[row],b=r.cells[frame%4],scale=height/r.height;
  c.filter='none';c.translate(Math.round(x),Math.round(y));if(mirror)c.scale(-1,1);
  c.drawImage(tile,(b.left-r.anchor)*scale,(b.top-r.ground)*scale,b.w*scale,b.h*scale);
 }else{
  c.filter=filter;actor(c,atlas,row,frame,x,y,height,mirror);
 }
 c.restore();
}
