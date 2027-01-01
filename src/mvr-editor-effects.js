// Non-destructive, primitive-valued clip effects. The same painter is used at
// preview resolution and at final export resolution. No per-frame pixel readback.
const MVR_FX_DEFAULTS=Object.freeze({rotation:0,mirror:false,zoom:1,brightness:100,contrast:100,saturation:100,title:'',titlePosition:'bottom',titleSize:5,titleColor:'#ffffff',fadeIn:0,fadeOut:0});
function mvrFx(c){return Object.fromEntries(Object.keys(MVR_FX_DEFAULTS).map(k=>[k,c?.[k]??MVR_FX_DEFAULTS[k]]));}
function mvrFxValid(c){
 const f=mvrFx(c),number=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
 return [0,90,180,270].includes(f.rotation)&&typeof f.mirror==='boolean'&&number(f.zoom,1,2)&&number(f.brightness,50,150)&&number(f.contrast,50,150)&&number(f.saturation,0,200)&&typeof f.title==='string'&&[...f.title].length<=160&&['top','center','bottom'].includes(f.titlePosition)&&number(f.titleSize,3,8)&&typeof f.titleColor==='string'&&/^#[a-f0-9]{6}$/i.test(f.titleColor)&&[0,.25,.5,1,2].includes(f.fadeIn)&&[0,.25,.5,1,2].includes(f.fadeOut);
}
function mvrFade(c,t){
 const speed=c.speed??1,len=(c.end-c.start)/speed,at=Math.max(0,Math.min(len,(t-c.start)/speed));
 const a=Math.min(c.fadeIn??0,len/2),b=Math.min(c.fadeOut??0,len/2);
 return Math.max(0,Math.min(1,a?at/a:1,b?(len-at)/b:1));
}
function mvrFilter(c){const f=c;return f.brightness===100&&f.contrast===100&&f.saturation===100?'none':`brightness(${f.brightness}%) contrast(${f.contrast}%) saturate(${f.saturation}%)`;}
function mvrGeometry(w,h,vw,vh,c,fit){
 const f=c,quarter=f.rotation===90||f.rotation===270,x=quarter?vh:vw,y=quarter?vw:vh;
 const s=(fit==='cover'?Math.max:Math.min)(w/x,h/y)*f.zoom;
 return {width:vw*s,height:vh*s,angle:f.rotation*Math.PI/180,mirror:f.mirror};
}
// Wrap even an unbroken word; text is drawn as inert pixels, never HTML.
function mvrTitleLines(ctx,value,maxWidth){
 const lines=[];let line='';
 for(const ch of Array.from(value.trim())){
  if(ch==='\n'){lines.push(line.trim());line='';continue;}
  if(line&&ctx.measureText(line+ch).width>maxWidth){lines.push(line.trim());line='';}
  line+=ch;
 }
 if(line.trim())lines.push(line.trim());return lines;
}
const mvrTextCache=new WeakMap();
function mvrTextLayout(ctx,w,h,c,f){
 const key=JSON.stringify([w,h,f.title,f.titleSize,f.titlePosition]),old=mvrTextCache.get(c);
 if(old?.key===key)return old;
 const short=Math.min(w,h),font=Math.max(10,short*f.titleSize/100),pad=font*.45,lineH=font*1.25;
 ctx.font=`600 ${font}px system-ui, sans-serif`;
 let lines=mvrTitleLines(ctx,f.title,w*.86-pad*2),max=Math.max(1,Math.floor((h*.8-pad*2)/lineH));
 if(lines.length>max){const scaled=font*max/lines.length;ctx.font=`600 ${scaled}px system-ui, sans-serif`;lines=mvrTitleLines(ctx,f.title,w*.86-pad*2);}
 const lh=parseFloat(ctx.font.match(/[\d.]+px/)[0])*1.25,boxH=lines.length*lh+pad*2,boxW=Math.min(w*.94,Math.max(...lines.map(x=>ctx.measureText(x).width))+pad*2);
 const y=Math.max(0,f.titlePosition==='top'?h*.06:f.titlePosition==='center'?(h-boxH)/2:h*.94-boxH);
 const layout={key,lines,pad,lh,boxH,boxW,y,font:ctx.font};mvrTextCache.set(c,layout);return layout;
}
function mvrPaint(ctx,w,h,video,c,spec,fx=null){
 if(!video.videoWidth||!video.videoHeight||video.readyState<2||video.seeking)return false;
 const f=fx??mvrFx(c),g=mvrGeometry(w,h,video.videoWidth,video.videoHeight,f,spec.fit),filter=mvrFilter(f),fade=mvrFade(c,video.currentTime);
 if(filter!=='none'&& !('filter' in ctx))throw Error('Os ajustes de cor não estão disponíveis neste navegador.');
 ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.fillStyle='#000';ctx.fillRect(0,0,w,h);
 ctx.save();ctx.translate(w/2,h/2);ctx.rotate(g.angle);if(g.mirror)ctx.scale(-1,1);
 if('filter' in ctx)ctx.filter=filter;ctx.drawImage(video,-g.width/2,-g.height/2,g.width,g.height);ctx.restore();
 if(f.title.trim()){
  const {lines,pad,lh,boxH,boxW,y,font}=mvrTextLayout(ctx,w,h,c,f);
  ctx.font=font;ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle='rgba(0,0,0,.76)';ctx.fillRect((w-boxW)/2,y,boxW,boxH);
  ctx.fillStyle=f.titleColor;lines.forEach((line,i)=>ctx.fillText(line,w/2,y+pad+(i+.5)*lh,w*.88));
 }
 if(fade<1){ctx.fillStyle='#000';ctx.globalAlpha=1-fade;ctx.fillRect(0,0,w,h);}
 ctx.restore();return true;
}
function mvrTimelineAt(clips,time){
 let offset=0;
 for(let i=0;i<clips.length;i++){const c=clips[i],len=(c.end-c.start)/(c.speed??1);if(time<offset+len||i===clips.length-1)return {index:i,time:Math.min(c.end,Math.max(c.start,c.start+(time-offset)*(c.speed??1)))};offset+=len;}
 return null;
}
function mvrQualityPreset(name,fps=30){
 return name==='light'?{size:'480',fps:'24',rate:'2000000'}:name==='balanced'?{size:'1080',fps:'30',rate:'8000000'}:name==='high'?{size:'1440',fps:'30',rate:'12000000'}:name==='max'?{size:'2000',fps:'30',rate:'20000000'}:null;
}
if(typeof module!=='undefined'&&module.exports)module.exports={mvrFx,mvrFxValid,mvrFade,mvrFilter,mvrGeometry,mvrTitleLines,mvrTimelineAt,mvrQualityPreset};
