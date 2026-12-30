const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const h=fs.readFileSync(process.argv[2]||'index.html','utf8'), marker='const mapperSource=';
const encoded=h.slice(h.indexOf(marker)+marker.length), mapper=JSON.parse(encoded.match(/^("(?:\\.|[^"\\])*")/s)[1]);
const start=mapper.indexOf('// RC12: proportional map annotations.'),end=mapper.indexOf("const key=prefix+':strategic-command-v202'",start),ctx=vm.createContext({});
vm.runInContext(mapper.slice(start,end),ctx);
const check=(expr)=>assert.equal(vm.runInContext(expr,ctx),true,expr);
check("rc13Path([[0,0],[10,10],[20,0]],0)==='M 0 0 L 10 10 L 20 0'");
check("rc13Path([[0,0],[10,10],[20,0]],60).includes(' Q 10 10 ')");
check("rc13Path([[0,0],[10,10],[20,0]],100,true).endsWith(' Z')");
check("rc13Path([[0,0],[10,10],[20,0]],100).endsWith(' L 20 0')");
check("JSON.stringify(rc13ScalePoints([[0,0],[10,10]],2))==='[[-5,-5],[15,15]]'");
check("JSON.stringify(rc13Translate([[0,0],[10,10]],2,3))==='[[2,3],[12,13]]'");
check("rc13Tail([[0,0],[1,1],[1,1]])===Math.PI/4");
check("rc13StyleOK({type:'pen',style:'territory',smoothing:60,fillOpacity:.18})");
check("rc13StyleOK({type:'note',style:'balloon',fontScale:2})");
check("!rc13StyleOK({type:'pen',style:'balloon'})&&!rc13StyleOK({type:'pen',fillOpacity:1})");
check("!rc13StyleOK({type:'pen',smoothing:NaN})&&!rc13StyleOK({type:'note',fontScale:4})");
check("rc13StyleOK({type:'rect',fillOpacity:0})");
check("(()=>{const f=rc12Frame({x:5,y:5,span:10},{left:0,top:0,width:100,height:100}),z=rc12Frame({x:5,y:5,span:5},{left:0,top:0,width:100,height:100}),o={space:'world',width:4,referenceScale:f.scale};return rc12Sizes(o,z).font===rc12Sizes(o,f).font*2&&JSON.stringify(rc12Unproject(rc12Project([7,8],z),z))==='[7,8]'})()");
assert(mapper.includes("world:worldHost,...db"));
assert(mapper.includes("plans(false)"));
console.log('PASS RC13 vector smoothing, closure, legacy data, style validation, shape translation/scaling, map projection and zoom');

if(mapper.includes('function hapAllyHalo(')){
 const rec=[],c=new Proxy({},{get:(o,k)=>k in o?o[k]:(...a)=>rec.push([k,...a]),set:(o,k,v)=>(o[k]=v,true)});
 const prefs={enabled:true,haloMode:'halo'},v={x:10,y:20,ally:20},own={x:5,y:5,ally:10},enemy={x:20,y:30,ally:30};
 const a=vm.createContext({a79Prefs:prefs,a79Allied:v=>v.ally===20,c,rec,v,own,enemy});
 vm.runInContext(mapper.slice(mapper.indexOf('// FIX6 — diplomatic overlay'),mapper.indexOf('function a79Paint(v,')),a);
 const run=expr=>vm.runInContext(expr,a);
 assert.equal(run("JSON.stringify([...hapAllyCells([[v,{...v,x:19,y:29},own,enemy],[{...v,x:999,y:999}]],a79Allied)])"),'[201,9999]');
 run('hapAllyMark(c,own,0,0,20,20);hapAllyMark(c,enemy,0,0,20,20)');assert.equal(rec.length,0);
 run('hapAllyMark(c,v,0,0,20,20)');assert.equal(rec.filter(x=>x[0]==='arc').length,4);assert(!rec.some(x=>x[0]==='fill'||x[0]==='fillRect'));
 rec.length=0;run('hapAllyMark(c,v,0,0,1,6)');assert.equal(rec.filter(x=>x[0]==='arc').length,0);assert.equal(rec.filter(x=>x[0]==='stroke').length,2);
 rec.length=0;prefs.haloMode='off';run('hapAllyMark(c,v,0,0,20,20)');assert.equal(rec.length,0);
 prefs.haloMode='presence';run('hapAllyPresence(c,[[v,{...v,x:11},own,enemy]],x=>x,y=>y,2)');assert.deepEqual(rec.filter(x=>x[0]==='fillRect'),[['fillRect',9.5,19.5,10,10]]);
 rec.length=0;run('hapAllyPresence(c,[[v]],x=>x,y=>y,13)');assert.equal(rec.length,0);
 prefs.enabled=false;run('hapAllyMark(c,v,0,0,20,20);hapAllyPresence(c,[[v]],x=>x,y=>y,2)');assert.equal(rec.length,0);
 console.log('PASS FIX6 alliance overlay geometry, low zoom, no center fill, deduplicated presence, enemy and own excluded, off/disabled modes');
}

