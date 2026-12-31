// Preserve existing calculation bounds while making a clamped value explicit.
const hapNumberWarnings=new WeakMap();let hapNumberWarningId=0;
function hapBoundedNumber(x,min,max,fallback){return Number.isFinite(x)?Math.max(min,Math.min(max,x)):fallback;}
function hapNumberNotice(el,used,invalid){
 let item=hapNumberWarnings.get(el);
 if(!invalid){
  if(item){item.remove();const ids=(el.getAttribute('aria-describedby')||'').split(/\s+/).filter(v=>v&&v!==item.id);if(ids.length)el.setAttribute('aria-describedby',ids.join(' '));else el.removeAttribute('aria-describedby');hapNumberWarnings.delete(el);delete el.dataset.hapNumberLimited;}
  return;
 }
 if(!item){item=document.createElement('small');item.id='hap-number-warning-'+(++hapNumberWarningId);item.className='hap-number-warning';item.setAttribute('role','status');item.setAttribute('data-hap27-ignore','1');el.after(item);el.setAttribute('aria-describedby',[(el.getAttribute('aria-describedby')||'').trim(),item.id].filter(Boolean).join(' '));hapNumberWarnings.set(el,item);el.dataset.hapNumberLimited='true';}
 const pt=document.documentElement.lang.startsWith('pt'),msg=(pt?'Valor usado no cálculo: ':'Value used in calculation: ')+String(used)+(pt?' · Corrige o valor introduzido.':' · Correct the entered value.');
 if(item.textContent!==msg)item.textContent=msg;
}
function hapReadNumber(id,min,max,fallback,integer=false){
 const el=document.getElementById(id),x=el.valueAsNumber,raw=hapBoundedNumber(x,min,max,fallback),value=integer?Math.floor(raw):raw;
 hapNumberNotice(el,value,Boolean(el.validity?.badInput)||(el.value!==''&&(!Number.isFinite(x)||value!==x)));
 return value;
}
if(typeof module!=='undefined'&&module.exports)module.exports={hapBoundedNumber};
