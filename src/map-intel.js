// Display evidence only; collection time is never treated as publication time.
function hapIntelPublication(meta,received,now,keys=['village','player','ally']){
 if(!Number.isSafeInteger(received)||received<=0||received>now)return null;
 const dates=keys.map(k=>meta?.[k]);
 if(!dates.length||!dates.every(t=>Number.isSafeInteger(t)&&t>0&&t<=received))return null;
 const oldest=Math.min(...dates);
 return {oldest,minutes:Math.floor((now-oldest)/60000)};
}
function hapIntelPointChange(row,endpoint){
 if(!row||!Number.isSafeInteger(endpoint))return null;
 const [from,to,delta]=row.slice(12,15);
 return Number.isSafeInteger(from)&&Number.isSafeInteger(to)&&from>0&&to>from&&to<=endpoint&&Number.isSafeInteger(delta)&&delta!==0?{from,to,delta}:null;
}
function hapIntelScores(snapshot,raw,time,id){
 if(!id||snapshot?.time!==time)return [];
 return ['oda','odd','ods'].flatMap(k=>{
  const n=snapshot.metrics?.[k]?.get(id);
  return typeof raw?.[k]==='string'&&Number.isSafeInteger(n)&&n>=0?[[k,n]]:[];
 });
}
