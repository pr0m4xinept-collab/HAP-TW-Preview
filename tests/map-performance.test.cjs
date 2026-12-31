const assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks');
const {hapFindNearest,hapMapControlLookup}=require('../src/map-performance.js');
let calls=0;const controls=new Map(),panel={querySelector(q){calls++;return controls.get(q.slice(10,-2))||null},contains(e){return [...controls.values()].includes(e)}};
const node=id=>({dataset:{id}});
controls.set('barb',node('barb'));controls.set('context',node('context'));
const lookup=hapMapControlLookup(panel);
for(let i=0;i<100000;i++){lookup('barb');lookup('context');}
assert.equal(calls,2);
const replacement=node('barb');controls.set('barb',replacement);assert.equal(lookup('barb'),replacement);assert.equal(calls,3);
controls.set('dynamic',node('dynamic'));lookup('dynamic');lookup('dynamic');assert.equal(calls,5);
console.log('PASS stable map controls: 200,000 lookups require 2 selectors, replacement reacquired and dynamic controls not cached');
const max=50.6;
const equal=[{id:2,x:3,y:0},{id:1,x:-3,y:0}];
assert.equal(hapFindNearest(equal,{x:0,y:0},1,1,7,max,()=>true,()=>0).id,1);
assert.equal(hapFindNearest([{id:9,x:50,y:0}],{x:0,y:0},1,1,7,max,()=>true,()=>max).id,9);
assert.equal(hapFindNearest([{id:9,x:50,y:0}],{x:0,y:0},1,1,7,max,()=>true,()=>0),null);
let seed=2166136261;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;};
for(const n of [10000,50000,100000]){
 const villages=[],buckets=new Map();
 for(let i=0;i<n;i++){const v={id:i+1,x:Math.floor(random()*1000),y:Math.floor(random()*1000),visible:i%9!==0,r:i%7===0?13.2:0};villages.push(v);const k=Math.floor(v.y/32)*32+Math.floor(v.x/32);if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(v);}
 function within(a,pad,s){const l=Math.max(0,Math.floor(a.x-pad/s)),r=Math.min(999,Math.ceil(a.x+pad/s)),t=Math.max(0,Math.floor(a.y-pad/s)),d=Math.min(999,Math.ceil(a.y+pad/s));const out=[];for(let y=Math.floor(t/32);y<=Math.floor(d/32);y++)for(let x=Math.floor(l/32);x<=Math.floor(r/32);x++)for(const v of buckets.get(y*32+x)||[])if(v.x>=l&&v.x<=r&&v.y>=t&&v.y<=d)out.push(v);return out;}
 let old=0,newChecks=0,oldCandidates=0,newCandidates=0,elapsed=0;
 for(let j=0;j<120;j++){
  const a={x:random()*999,y:random()*999},s=[.5,1,2,4,12,25][j%6],base=Math.max(7,.48*s),pad=Math.max(base,13.2);
  let expected=null,distance=Infinity;
  const legacy=within(a,Math.max(48,base),s);oldCandidates+=legacy.length;
  for(const v of legacy){old++;if(!v.visible)continue;const d=Math.hypot((a.x-v.x)*s,(a.y-v.y)*s);if(d<=Math.max(base,v.r)&&(d<distance||(d===distance&&v.id<expected.id))){expected=v;distance=d;}}
  const begin=performance.now(),candidates=within(a,pad,s);newCandidates+=candidates.length;
  const actual=hapFindNearest(candidates,a,s,s,base,pad,v=>{newChecks++;return v.visible;},v=>v.r);elapsed+=performance.now()-begin;
  assert.equal(actual?.id,expected?.id);
 }
 assert(newChecks<old*.3,{n,old,newChecks});assert(newCandidates<oldCandidates*.35,{n,oldCandidates,newCandidates});
 console.log('BENCH synthetic',JSON.stringify({villages:n,queries:120,legacyCandidates:oldCandidates,candidates:newCandidates,legacyVisibility:old,visibility:newChecks,elapsedMs:+elapsed.toFixed(2)}));
}

const {hapBoundedNumber}=require('../src/suite-numeric.js');assert.equal(hapBoundedNumber(-1,0,10,3),0);assert.equal(hapBoundedNumber(99,0,10,3),10);assert.equal(hapBoundedNumber(NaN,0,10,3),3);assert.equal(hapBoundedNumber(2.5,0,10,3),2.5);console.log('PASS unchanged numeric bounds and fallback');
