import {test} from 'node:test';
import assert from 'node:assert/strict';
import {investigate} from '../src/intelligence.js';
import {collectIssue} from '../src/evidence.js';
test('no invented root cause',()=>{const r=investigate({id:'OPS-1',source:'jira',status:'Open',priority:'High'});assert.equal(r.hypotheses[0].confidence,'unknown');assert.equal(r.policy.decision,'REVIEW');});
test('missing evidence rejected',()=>assert.throws(()=>investigate(null)));
test('Jira access failure stops collection',async()=>assert.rejects(()=>collectIssue('OPS-1',async()=>({ok:false,status:403}))));
test('mismatched issue rejected',async()=>assert.rejects(()=>collectIssue('OPS-1',async()=>({ok:true,json:async()=>({id:'2',key:'OPS-2'})}))));
test('issue evidence collected',async()=>{const r=await collectIssue('OPS-1',async()=>({ok:true,json:async()=>({id:'1',key:'OPS-1',fields:{status:{name:'Open'}}})}));assert.equal(r.status,'Open');});

test('missing priority requests review rather than inventing a value',()=>{const r=investigate({id:'OPS-1',source:'jira',status:'Open'});assert.equal(r.recommendation.action,'suggest-priority');assert.equal(r.facts.some(f=>f.field==='priority'),false);});
test('empty metadata blocks recommendation',()=>{const r=investigate({id:'OPS-1',source:'jira',status:' '});assert.equal(r.policy.decision,'BLOCK');assert.equal(r.facts.length,0);});
test('invalid evidence identity rejected',()=>assert.throws(()=>investigate({id:'../OPS-1',source:'jira'})));
test('recorded update is attributable to Jira issue',()=>{const r=investigate({id:'OPS-1',source:'jira',updated:'2026-12-12'});assert.deepEqual(r.facts,[{evidenceId:'OPS-1',field:'updated',value:'2026-12-12'}]);});

test('unassigned issue requests ownership review',()=>assert.equal(investigate({id:'OPS-1',source:'jira',ownership:'Unassigned'}).recommendation.action,'suggest-owner'));
test('linked issue evidence excludes invalid and duplicate keys',async()=>{const link={outwardIssue:{key:'OPS-2'},type:{outward:'blocks'}};const r=await collectIssue('OPS-1',async()=>({ok:true,json:async()=>({id:'1',key:'OPS-1',fields:{issuelinks:[link,link,{outwardIssue:{key:'../bad'}}]}})}));assert.equal(r.links.length,1);assert.equal(r.links[0].key,'OPS-2');});
test('malformed issue text is not coerced into evidence',async()=>{const r=await collectIssue('OPS-1',async()=>({ok:true,json:async()=>({id:'1',key:'OPS-1',fields:{summary:{unexpected:true}}})}));assert.equal(r.summary,'');});
