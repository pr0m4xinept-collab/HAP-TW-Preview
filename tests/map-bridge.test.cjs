const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
class Node{
 constructor(tag){this.tagName=tag;this.children=[];this.style={};this.events={};this.value='';this.disabled=false;this.textContent='';this.dataset={};}
 append(...nodes){for(const node of nodes){this.children.push(node);if(this.tagName==='select'&&!this.value)this.value=node.value;}}
 replaceChildren(...nodes){this.children=[];this.value='';this.append(...nodes);}
 before(node){this.inserted=node;}
 setAttribute(){}
 addEventListener(name,fn){this.events[name]=fn;}
}
const nodes=new Map(),$=id=>{if(!nodes.has(id))nodes.set(id,new Node(id));return nodes.get(id);};
const doc={events:{},createElement:t=>{const node=new Node(t);Object.defineProperty(node,'id',{set(v){nodes.set(v,node);},get(){return '';}});return node;},addEventListener(n,f){this.events[n]=f;}};
const window={parent:{HAP_RC14_PRIVATE:true},events:{},addEventListener(n,f){this.events[n]=f;}};
const shape={type:'note',space:'world',color:'#ffffff',width:4,points:[[580,441]],text:'PRIVATE FIXTURE'};
const data={id:'fixture',title:'Private fixture',world:'pt119.tribalwars.com.pt',version:1,edit:false,export:false,objects:[shape],watermark:'TEST USER'};
let reqs=[],revoked=false;
const fakeFetch=async(path,opts)=>{
 reqs.push([path,opts?.body]);
 if(path==='/session')return Response.json({canCreate:true});
 if(path.startsWith('/map-api/plans?'))return Response.json([data]);
 if(revoked)return Response.json({error:'Revoked'},{status:403});
 if(path.endsWith('/export'))return Response.json({format:'HAP-strategy-1'});
 if(opts.method==='POST'){const v=JSON.parse(opts.body);assert.equal(v.version,data.version);data.version++;data.objects=v.objects;return Response.json({version:data.version});}
 return Response.json(data);
};
const local={active:'Local',plans:{Local:[{text:'LOCAL FIXTURE'}]}};
const ctx=vm.createContext({document:doc,window,$,console,fetch:fakeFetch,AbortSignal,URL,Date,JSON,Error,confirm:()=>true,setInterval:()=>0,db:local,undo:['local undo'],redo:[],worldHost:data.world,mode:'nav',svg:new Node('svg'),restoreButton:new Node('button'),rc14Remote:null,rc14OnChange:()=>{},rc14CanEdit:()=>true,closeEdit:()=>{},setMode:()=>{},plans:()=>{},render:()=>{},arr:()=>ctx.db.plans[ctx.db.active],download:()=>{ctx.downloaded=true;}});
$('export').onclick=()=>{};$('tools').children=[new Node('button'),new Node('button')];$('tools').children[0].dataset.mode='nav';$('tools').children[1].dataset.mode='pen';
vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../src/map-private-bridge.js'),'utf8')+'\nrc14PrivateBoard();',ctx);
(async()=>{
 await $('hapRC14Refresh').onclick();assert.equal($('hapRC14RemoteList').value,'fixture');
 await $('hapRC14Open').onclick();assert.equal(ctx.db.active,data.title);assert.equal(ctx.rc14CanEdit(),false);assert.equal($('export').disabled,true);assert.equal($('tools').children[1].disabled,true);
 assert.deepEqual(local.plans.Local,[{text:'LOCAL FIXTURE'}]);
 await $('hapRC14Back').onclick();assert.equal(ctx.db,local);assert.equal(ctx.undo[0],'local undo');
 data.edit=true;data.export=true;await $('hapRC14Open').onclick();assert.equal(ctx.rc14CanEdit(),true);ctx.arr().push({...shape,text:'change'});ctx.rc14OnChange();assert.equal($('hapRC14Commit').disabled,false);
 await $('hapRC14Commit').onclick();assert.equal(ctx.rc14Remote.version,2);assert.equal(ctx.rc14Remote.dirty,false);assert.equal(data.objects.length,2);
 await $('export').onclick();await new Promise(r=>setImmediate(r));assert.equal(ctx.downloaded,true);
 assert.deepEqual(local.plans.Local,[{text:'LOCAL FIXTURE'}]);revoked=true;window.events.focus();await new Promise(r=>setImmediate(r));
 assert.equal(ctx.rc14Remote,null);assert.equal(ctx.db,local);assert.equal(ctx.svg.style.visibility,'');
 console.log('PASS native map bridge state: read-only, isolated temporary editing, versioned commit, authorized export and revocation (synthetic DOM)');
})().catch(e=>{console.error(e);process.exit(1);});
