import {test} from 'node:test';
import assert from 'node:assert/strict';
import {collectTimeline} from '../src/timeline.js';
const response=body=>async()=>({ok:true,json:async()=>body});
test('history orders supported changes and omits unrelated fields',async()=>{
 const r=await collectTimeline('OPS-1',response({isLast:true,values:[{id:'2',created:'2026-12-12',items:[{field:'status',fromString:'Open',toString:'Done'}]},{id:'1',created:'2026-12-11',items:[{field:'priority',toString:'High'},{field:'description',toString:'secret'}]}]}));
 assert.deepEqual(r.events.map(e=>e.field),['priority','status']);assert.equal(r.partial,false);
});
test('history does not expose assignee identities',async()=>{const r=await collectTimeline('OPS-1',response({isLast:true,values:[{id:'1',created:'2026-12-12',items:[{field:'assignee',to:'account',toString:'Person'}]}]}));assert.equal(r.events[0].to,'Assigned');});
test('history flags incomplete page',async()=>assert.equal((await collectTimeline('OPS-1',response({isLast:false,values:[]}))).partial,true));
test('history permission failure rejects',async()=>assert.rejects(()=>collectTimeline('OPS-1',async()=>({ok:false,status:403}))));
test('history rejects invalid issue key',async()=>assert.rejects(()=>collectTimeline('../OPS-1',response({values:[]}))));
