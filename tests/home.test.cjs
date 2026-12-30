const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
const code=fs.readFileSync(__dirname+'/../src/home-fix.js','utf8')
const rows=[{player:0,x:10,y:15},{player:12,x:82,y:93},{player:21,x:15,y:20}]
let saved='',chosen='',consent=true
const ctx={data:{villages:rows,positions:new Map(rows.map(v=>[v.x+','+v.y,v]))},account:'12',origin:{x:10,y:15},stamp:Date.now(),worldHost:'w',window:{HAP_MAP_CONTEXT:{},frameElement:{hapSyncHome(h,id,c){assert.equal(h,'w');assert.equal(id,'12');saved=c;return true}}},parent:{},status(){},confirm:()=>consent,a69Reference(c){chosen=c}}
vm.runInNewContext(code,ctx)
const f=ctx.hapHomeDecision
assert.equal(f('0','10|15','',rows).kind,'missing')
assert.equal(f('12','10|15','',rows).target,'82|93')
assert.equal(f('12','082|093','',rows).kind,'same')
assert.equal(f('12','10|15','',[]).kind,'none')
assert.equal(f('12','10|15','',rows.concat({player:12,x:7,y:8})).kind,'multiple')
assert.equal(f('12','10|15','1000|4',rows).kind,'candidate')
assert.equal(f('12','10|15','1|2',rows).kind,'live')
consent=false;assert.equal(ctx.hapHomeCheck(true),false);assert.equal(saved,'')
consent=true;ctx.window.HAP_MAP_CONTEXT.identity={};ctx.parent.HAP_LAUNCH_IDENTITY={host:'other',id:'12',coord:'1|2'}
ctx.hapHomeCheck(true);assert.equal(chosen,'82|93');assert.equal(saved,'82|93')
ctx.parent.HAP_LAUNCH_IDENTITY={host:'w',id:'21',coord:'9|7'};ctx.hapHomeCheck(true);assert.equal(saved,'82|93')
ctx.parent.HAP_LAUNCH_IDENTITY={host:'w',id:'12',coord:'1|2'};ctx.hapHomeCheck(true);assert.equal(saved,'1|2')
assert.equal(rows[0].player,0)
console.log('PASS home reference, stale public data, manual consent, ownership, multiple villages, invalid coords, world and player isolation (synthetic)')
