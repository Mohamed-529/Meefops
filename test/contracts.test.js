import {test} from 'node:test';
import assert from 'node:assert/strict';
import {contractService} from '../src/contracts.js';
const ctx={accountId:'alice',extension:{issue:{key:'OPS-1'}}};
const input={actions:[{key:'OPS-2',fixAt:'2026-12-10',requires:['test'],closed:true}]};
function setup(){
 const data=new Map();
 return contractService({store:{get:async k=>data.get(k),set:async(k,v)=>data.set(k,v)},readIssue:async id=>({id,links:[{key:'OPS-2'}]}),now:()=>Date.parse('2026-12-12')});
}
test('save and retrieve own contract without trusting closure',async()=>{const s=setup();await s.save(ctx,input);const r=await s.get(ctx);assert.equal(r.owner,'alice');assert.equal(r.actions[0].closed,undefined);});
test('another user cannot retrieve owner contract',async()=>{const s=setup();await s.save(ctx,input);assert.equal(await s.get({...ctx,accountId:'bob'}),null);});
test('unauthenticated request rejected',async()=>assert.rejects(()=>setup().get({...ctx,accountId:null})));
test('unlinked action rejected',async()=>assert.rejects(()=>setup().save(ctx,{actions:[{...input.actions[0],key:'OPS-3'}]})));
test('duplicate action rejected',async()=>assert.rejects(()=>setup().save(ctx,{actions:[input.actions[0],input.actions[0]]})));
test('future fix rejected',async()=>assert.rejects(()=>setup().save(ctx,{actions:[{...input.actions[0],fixAt:'2026-12-13'}]})));
test('invalid proof category rejected',async()=>assert.rejects(()=>setup().save(ctx,{actions:[{...input.actions[0],requires:['done']}]})));
test('client owner and incident ignored',async()=>{const r=await setup().save(ctx,{...input,owner:'bob',incident:'OPS-9'});assert.equal(r.owner,'alice');assert.equal(r.incident,'OPS-1');});
