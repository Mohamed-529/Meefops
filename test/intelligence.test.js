import {test} from 'node:test';
import assert from 'node:assert/strict';
import {investigate} from '../src/intelligence.js';
import {collectIssue} from '../src/evidence.js';
test('no invented root cause',()=>{const r=investigate({id:'OPS-1',source:'jira',status:'Open',priority:'High'});assert.equal(r.hypotheses[0].confidence,'unknown');assert.equal(r.policy.decision,'REVIEW');});
test('missing evidence rejected',()=>assert.throws(()=>investigate(null)));
test('Jira access failure stops collection',async()=>assert.rejects(()=>collectIssue('OPS-1',async()=>({ok:false,status:403}))));
test('mismatched issue rejected',async()=>assert.rejects(()=>collectIssue('OPS-1',async()=>({ok:true,json:async()=>({id:'2',key:'OPS-2'})}))));
test('issue evidence collected',async()=>{const r=await collectIssue('OPS-1',async()=>({ok:true,json:async()=>({id:'1',key:'OPS-1',fields:{status:{name:'Open'}}})}));assert.equal(r.status,'Open');});
