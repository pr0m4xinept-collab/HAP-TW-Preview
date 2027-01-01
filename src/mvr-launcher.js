/* MVR V3.35: independent top-level tab; no media capture occurs inside Tactical Suite. */
(()=>{'use strict';
const doc=document,nav=doc.getElementById('hapNav');if(!nav||doc.getElementById('hap95RecLaunch'))return;
const launcher=doc.createElement('a');launcher.id='hap95RecLaunch';const recUrl=new URL('recorder.html',location.href);recUrl.searchParams.set('v','RC14-Unified-FIX15');launcher.href=recUrl.href;
launcher.target='hap-mvr:'+new URL('./',location.href).pathname;launcher.setAttribute('data-hap27-ignore','1');
const localize=()=>{const pt=doc.documentElement.lang.startsWith('pt');const tr=window.HAP95Text;launcher.textContent=(tr?.('Gravador MVR','MVR Recorder')||(pt?'Gravador MVR':'MVR Recorder'));launcher.title=tr?.('Abrir gravador e editor num separador independente','Open recorder and editor in a separate tab')||(pt?'Abrir gravador e editor num separador independente':'Open recorder and editor in a separate tab');};
launcher.style.cssText='display:inline-flex;align-items:center;justify-content:center;padding:6px 9px;border:1px solid #aa8752;border-radius:6px;font-weight:700;color:inherit;text-decoration:none;white-space:nowrap';
(nav.querySelector('.hap-util')||nav).append(launcher);localize();new MutationObserver(localize).observe(doc.documentElement,{attributes:true,attributeFilter:['lang']});
const open=()=>window.HAPNavigateModule?.(launcher.href);
launcher.addEventListener('click',e=>{e.preventDefault();open();});
// Legacy map contract: independently recording MVR state is intentionally not exposed to the map.
// Controls for the old recorder remain hidden; users manage recordings in MVR itself.
window.HAP95Recorder=Object.freeze({open,state:()=>({phase:'idle',clock:'00:00',active:false,mic:false,muted:false,clip:false})});
})();
