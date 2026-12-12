import {test} from 'node:test';
import assert from 'node:assert/strict';
import {eraseContractEvidence} from '../src/privacy.js';
import {contractIdentity} from '../src/attestation-store.js';
const contract={owner:'owner',incident:'ABC-1',updatedAt:'2026-12-12T00:00:00Z',actions:[]};
const id=contractIdentity(contract),prefix='proof:v1:'+id+':';
test('deletes only contract evidence and secret, secret first',async()=>{
 const keys=new Set([prefix+'a',prefix+'b','other']);const events=[];
 const result=await eraseContractEvidence(contract,{deleteSecret:async k=>events.push(k),listKeys:async p=>[...keys].filter(k=>k.startsWith(p)),deleteKey:async k=>{events.push(k);keys.delete(k);}});
 assert.equal(result.removed,2);assert.deepEqual([...keys],['other']);assert.equal(events[0],'proof-credential:v1:'+id);
});
test('rejects foreign namespace',async()=>{
 await assert.rejects(eraseContractEvidence(contract,{deleteSecret:async()=>{},listKeys:async()=>['foreign'],deleteKey:async()=>assert.fail()}),/scope/);
});
test('does not report success on deletion failure',async()=>{
 await assert.rejects(eraseContractEvidence(contract,{deleteSecret:async()=>{},listKeys:async()=>[prefix+'a'],deleteKey:async()=>{throw Error('storage failure');}}),/storage failure/);
});
