// Timeline extensions are non-destructive. Time is on the output timeline in seconds.
const MVR_LAYER_LIMIT=1800,MVR_CUE_LIMIT=100;
const LAYER_SLOTS=['overlay','audio1','audio2'];
const EXT_CLIP=Object.freeze({transition:'cut',transitionLength:.5,titleBg:'#000000',titleOpacity:.76,titleFont:'sans'});
const MIX_DEFAULT=Object.freeze({master:1,low:0,high:0,compress:false});
const CAPTION_DEFAULT=Object.freeze({color:'#ffffff',background:'#000000',opacity:.8,size:4.5,position:'bottom'});
const numberIn=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b;
const hexColor=v=>typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v);
const extClip=c=>Object.fromEntries(Object.keys(EXT_CLIP).map(k=>[k,c?.[k]??EXT_CLIP[k]]));
function extClipValid(c){const x=extClip(c);return ['cut','dip','dissolve','wipe'].includes(x.transition)&&[.25,.5,1,2].includes(x.transitionLength)&&hexColor(x.titleBg)&&numberIn(x.titleOpacity,0,1)&&['sans','serif','mono'].includes(x.titleFont);}
function newLayers(){return {tracks:{overlay:null,audio1:null,audio2:null},cues:[],mix:{...MIX_DEFAULT},caption:{...CAPTION_DEFAULT}};}
let layerState=newLayers();
function copyLayers(s=layerState){return {tracks:Object.fromEntries(LAYER_SLOTS.map(k=>[k,s.tracks[k]?{...s.tracks[k]}:null])),cues:s.cues.map(c=>({...c})),mix:{...s.mix},caption:{...s.caption}};}
function mixValid(m){return !!m&&numberIn(m.master,0,1)&&numberIn(m.low,-12,12)&&numberIn(m.high,-12,12)&&typeof m.compress==='boolean';}
function captionValid(c){return !!c&&hexColor(c.color)&&hexColor(c.background)&&numberIn(c.opacity,0,1)&&numberIn(c.size,3,7)&&['top','bottom'].includes(c.position);}
function cueValid(c){return !!c&&numberIn(c.start,0,MVR_LAYER_LIMIT)&&numberIn(c.end,c.start+.049,MVR_LAYER_LIMIT)&&typeof c.text==='string'&&c.text.trim().length>0&&[...c.text].length<=240;}
function trackValid(t,d,slot){return !!t&&numberIn(t.at,0,MVR_LAYER_LIMIT)&&numberIn(t.start,0,d)&&numberIn(t.end,t.start+.049,d)&&numberIn(t.volume,0,1)&&numberIn(t.fade,0,5)&&['tl','tr','bl','br'].includes(t.position)&&numberIn(t.size,.15,.5)&&(slot!=='overlay'||t.volume===0);}
function layersValid(s,assetFor){if(!s||!s.tracks||!Array.isArray(s.cues)||s.cues.length>MVR_CUE_LIMIT||!s.cues.every(cueValid)||!mixValid(s.mix)||!captionValid(s.caption))return false;
 return LAYER_SLOTS.every(k=>{const t=s.tracks[k];if(t===null)return true;const a=t&&assetFor(t.asset);return !!a&&a.kind===(k==='overlay'?'video':'audio')&&trackValid(t,a.duration,k);});
}
function isExtended(s,cs){return LAYER_SLOTS.some(k=>s.tracks[k])||s.cues.length>0||Object.keys(MIX_DEFAULT).some(k=>s.mix[k]!==MIX_DEFAULT[k])||Object.keys(CAPTION_DEFAULT).some(k=>s.caption[k]!==CAPTION_DEFAULT[k])||cs.some(c=>Object.keys(EXT_CLIP).some(k=>extClip(c)[k]!==EXT_CLIP[k]));}
function trackAt(t,time){if(!t||time<t.at||time>=t.at+t.end-t.start)return null;return t.start+time-t.at;}
function trackGain(t,time){const pos=trackAt(t,time);if(pos===null)return 0;const len=t.end-t.start,fade=Math.min(t.fade,len/2);return t.volume*(fade?Math.max(0,Math.min(1,(pos-t.start)/fade,(t.end-pos)/fade)):1);}
function cueText(cues,time){return cues.filter(c=>time>=c.start&&time<c.end).map(c=>c.text).join('\n').slice(0,480);}
function transitionProgress(c,time,hasPrevious){const x=extClip(c);if(!hasPrevious||x.transition==='cut')return 1;return Math.max(0,Math.min(1,(time-c.start)/((c.speed??1)*Math.min(x.transitionLength,(c.end-c.start)/(c.speed??1)))));}
function srtTime(t){let n=Math.max(0,Math.round(t*1000));const h=Math.floor(n/3600000);n%=3600000;return [h,Math.floor(n/60000),Math.floor(n/1000)%60].map(x=>String(x).padStart(2,'0')).join(':')+','+String(n%1000).padStart(3,'0');}
function srtExport(cues){return [...cues].sort((a,b)=>a.start-b.start).map((c,i)=>i+1+'\n'+srtTime(c.start)+' --> '+srtTime(c.end)+'\n'+c.text.replace(/\n{2,}/g,'\n')+'\n').join('\n');}
function srtParse(raw){if(typeof raw!=='string'||raw.length>100000)throw Error('Ficheiro SRT demasiado grande.');const text=raw.replace(/^\uFEFF/,'').replace(/\r/g,'').trim();if(!text)throw Error('SRT vazio.');
 const stamp=s=>{const m=/^(\d{2}):([0-5]\d):([0-5]\d)[,.](\d{3})$/.exec(s);return m?Number(m[1])*3600+Number(m[2])*60+Number(m[3])+Number(m[4])/1000:NaN;};
 const cues=text.split(/\n\s*\n/).map(b=>{const ls=b.split('\n');if(/^\d+$/.test(ls[0].trim()))ls.shift();const pair=ls.shift()?.split(/\s+-->\s+/);return {start:stamp(pair?.[0]?.trim()),end:stamp(pair?.[1]?.trim()),text:ls.join('\n').trim()};});
 if(cues.length>MVR_CUE_LIMIT||!cues.every(cueValid))throw Error('SRT inválido ou acima dos limites: 100 legendas, 240 caracteres e 30 minutos.');return cues.sort((a,b)=>a.start-b.start);
}
if(typeof module!=='undefined'&&module.exports)module.exports={newLayers,copyLayers,extClip,extClipValid,mixValid,captionValid,cueValid,trackValid,layersValid,isExtended,trackAt,trackGain,cueText,transitionProgress,srtExport,srtParse};
