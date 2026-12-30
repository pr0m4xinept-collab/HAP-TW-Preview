const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const src=fs.readFileSync(__dirname+'/../src/map-refresh.js','utf8'),ctx={};
vm.runInNewContext(src.split('let hapGoldOn')[0],ctx);
(async()=>{
 for(const [mirror,direct,result,expected] of [['updated','','updated','bm'],['unchanged','limited','same-limited','bmd'],['failed','updated','updated','bmd'],['failed','failed','failed','bmd'],['unchanged','unchanged','unchanged','bmd'],['failed','offline','offline','bmd'],['busy','','busy','bm']]){
 let log='';const env={busy:()=>false,online:()=>true,current:()=>true,backup:async()=>{log+='b'},mirror:async()=>{log+='m';return mirror},direct:async()=>{log+='d';return direct}};
 assert.equal(await ctx.hapRefreshCore(env),result);assert.equal(log,expected);
 assert.equal(await ctx.hapRefreshCore({...env,online:()=>false}),'offline');
 assert.equal(await ctx.hapRefreshCore({...env,busy:()=>true}),'busy');
 await assert.rejects(ctx.hapRefreshCore({...env,backup:async()=>{throw Error('quota')}}),/quota/);assert.equal(log,expected);
 }
 for(const [scale,mini] of [[.2,true],[.2,false],[16,false],[100,false]]){
 const calls=[];const c=new Proxy({},{get:(_,name)=>(...args)=>{assert(args.every(Number.isFinite));calls.push(name)}});
 ctx.hapGold(c,5,8,scale,mini);assert.equal(calls[0],'save');assert.equal(calls.at(-1),'restore');assert(calls.includes('stroke'));assert.equal(calls.includes('clip'),!mini&&scale>=16);
 }
 console.log('PASS refresh sequence, backup failure, offline, source fallback, hourly gate, simultaneous request, and simulated canvas markers across zoom levels');
})()
