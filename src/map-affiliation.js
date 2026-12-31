/* Membership is compared by player ID, not village count or name.
   The player publication clock is independent from village publication. */
function hapAffiliationDiff(before,after,center=null,radius=20){
 const a=before.snapshot,b=after.snapshot;
 if(a.world!==b.world||a.time>=b.time)throw Error('Choose an older snapshot from the same world.');
 const pa=a.meta?.player,pb=b.meta?.player,same=a.raw.player===b.raw.player;
 const chronology=pa&&pb?(pb>pa?'published':pb===pa&&same?'same':'conflict'):'unverified';
 const counts={joined:0,left:0,transfer:0,unconfirmed:0};
 if(chronology==='conflict')return {chronology,counts,rows:[]};
 const players=new Set();
 if(center){for(const d of [before.data,after.data])for(const v of d.villages)if(v.player>0&&Math.hypot(v.x-center.x,v.y-center.y)<=radius)players.add(v.player);}
 const rows=[];
 for(const p of after.data.players){
  if(center&&!players.has(p.id))continue;
  const old=before.data.pm.get(p.id);
  if(!old||old.ally===p.ally)continue;
  // Do not infer departure from missing players or unresolved tribe IDs.
  if((old.ally&&!before.data.tm.has(old.ally))||(p.ally&&!after.data.tm.has(p.ally))){counts.unconfirmed++;continue;}
  const kind=old.ally===0?'joined':p.ally===0?'left':'transfer';counts[kind]++;
  rows.push({id:p.id,name:p.name,from:old.ally,to:p.ally,kind});
 }
 rows.sort((a,b)=>a.name.localeCompare(b.name)||a.id-b.id);
 return {chronology,counts,rows};
}
