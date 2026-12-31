// Nearest village: exact Euclidean distance, stable ID ties, and cheap geometric
// rejection before expensive visibility/style checks. All distances in CSS pixels.
function hapFindNearest(candidates,a,sx,sy,baseRadius,maxRadius,visible,styleRadius){
 let best=null,best2=Infinity;const max2=maxRadius*maxRadius,base2=baseRadius*baseRadius;
 for(const v of candidates){
  const dx=(a.x-v.x)*sx,dy=(a.y-v.y)*sy,d2=dx*dx+dy*dy;
  if(d2>max2||d2>best2||(d2===best2&&best&&v.id>=best.id))continue;
  if(!visible(v))continue;
  if(d2>base2){const r=Math.max(baseRadius,styleRadius(v));if(d2>r*r)continue;}
  best=v;best2=d2;
 }
 return best;
}
// Cache only stable controls used in dense per-village loops. A replaced control
// is reacquired; dynamic drawers and menu data IDs continue to use normal lookup.
function hapMapControlLookup(panel){
 const stable=new Set(['barb','unaff','context','labels','style','scaleinfo']);
 const found=new Map();
 return id=>{
  if(!stable.has(id))return panel.querySelector('[data-id="'+id+'"]');
  let e=found.get(id);
  if(!e||!panel.contains(e)||e.dataset.id!==id){e=panel.querySelector('[data-id="'+id+'"]');if(e)found.set(id,e);else found.delete(id);}
  return e;
 };
}
if(typeof module!=='undefined'&&module.exports)module.exports={hapFindNearest,hapMapControlLookup};
