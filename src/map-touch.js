// Camera coordinates remain in world units; scale uses the short canvas side.
function hapTouchCamera(view,rect,previous,next){
 if(!previous.length||previous.length!==next.length||next.length>2)return view;
 const short=Math.min(rect.width,rect.height);if(!(short>0&&view.span>0))return view;
 const centroid=xs=>({x:xs.reduce((a,p)=>a+p.x,0)/xs.length,y:xs.reduce((a,p)=>a+p.y,0)/xs.length});
 const a=centroid(previous),b=centroid(next),cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
 let span=view.span;
 if(next.length===2){
  const distance=xs=>Math.hypot(xs[0].x-xs[1].x,xs[0].y-xs[1].y);
  if(distance(previous)>1&&distance(next)>1)span=Math.max(Math.min(view.span,1),Math.min(Math.max(view.span,1600),view.span*distance(previous)/distance(next)));
 }
 const bound=v=>Math.max(0,Math.min(999,v));
 return {x:bound(view.x+(a.x-cx)*view.span/short-(b.x-cx)*span/short),y:bound(view.y+(a.y-cy)*view.span/short-(b.y-cy)*span/short),span};
}
if(typeof module!=='undefined'&&module.exports)module.exports=hapTouchCamera;
