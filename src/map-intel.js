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
function hapIntelGrowth(row,endpoint){
 if(!row||!Number.isSafeInteger(endpoint)||endpoint<=0)return null;
 const change=hapIntelPointChange(row,endpoint);
 if(change){
  const span=change.to-change.from;
  if(span>0)return {kind:'change',...change,span,perDay:change.delta*86400000/span};
 }
 const from=Number.isSafeInteger(row[10])?row[10]:row[4];
 const readings=Number.isSafeInteger(row[11])?row[11]:0;
 return from>0&&from<=endpoint&&readings>=2?{kind:'flat',from,until:endpoint,readings,span:endpoint-from}:null;
}
function hapIntelScores(snapshot,raw,time,id){
 if(!id||snapshot?.time!==time)return [];
 return ['oda','odd','ods'].flatMap(k=>{
  const n=snapshot.metrics?.[k]?.get(id);
  return typeof raw?.[k]==='string'&&Number.isSafeInteger(n)&&n>=0?[[k,n]]:[];
 });
}
