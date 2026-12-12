import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {eraseContractEvidence,purgeExpiredEvidence,eraseAccountData,eraseInstallationData} from '../src/privacy.js';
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

test('concurrency double-check drains late write landing during deletion',async()=>{
 const keys=new Set([prefix+'a']);
 let injected=false;
 const result=await eraseContractEvidence(contract,{
  deleteSecret:async()=>{},
  listKeys:async p=>{
   const found=[...keys].filter(k=>k.startsWith(p));
   if(!found.length&&!injected){injected=true;keys.add(prefix+'late');return [];}
   return found;
  },
  deleteKey:async k=>{keys.delete(k);}
 });
 assert.equal(result.removed,2);
 assert.equal(keys.size,0);
});

test('purgeExpiredEvidence removes attestations older than 30-day retention and keeps recent ones',async()=>{
 const now=Date.parse('2026-12-12T00:00:00Z');
 const store=new Map([
  [prefix+'old',{receivedAt:'2026-10-01T00:00:00Z'}],
  [prefix+'fresh',{receivedAt:'2026-12-10T00:00:00Z'}],
  [prefix+'corrupt',{receivedAt:'invalid'}]
 ]);
 const res=await purgeExpiredEvidence(contract,{
  now:()=>now,
  listEntries:async p=>[...store].filter(([k])=>k.startsWith(p)).map(([key,value])=>({key,value})),
  deleteKey:async k=>{store.delete(k);}
 });
 assert.equal(res.purged,2);
 assert.deepEqual([...store.keys()],[prefix+'fresh']);
});

test('eraseAccountData deletes all contracts, secrets, and proofs for owner without touching other users',async()=>{
 const h1=createHash('sha256').update('owner').digest('hex');
 const h2=createHash('sha256').update('other-user').digest('hex');
 const c2={owner:'other-user',incident:'ABC-2',updatedAt:'2026-12-12T00:00:00Z',actions:[]};
 const id2=contractIdentity(c2);
 const store=new Map([
  ['contract:v1:'+h1+':ABC-1',contract],
  [prefix+'p1',{ok:true}],
  ['contract:v1:'+h2+':ABC-2',c2],
  ['proof:v1:'+id2+':p2',{ok:true}]
 ]);
 const deletedSecrets=[];
 const res=await eraseAccountData('owner',{
  listEntries:async p=>[...store].filter(([k])=>k.startsWith(p)).map(([key,value])=>({key,value})),
  listKeys:async p=>[...store.keys()].filter(k=>k.startsWith(p)),
  deleteKey:async k=>{store.delete(k);},
  deleteSecret:async k=>{deletedSecrets.push(k);}
 });
 assert.equal(res.contractsRemoved,1);
 assert.equal(res.evidenceRemoved,1);
 assert.deepEqual(deletedSecrets,['proof-credential:v1:'+id]);
 assert.ok(store.has('contract:v1:'+h2+':ABC-2'));
 assert.ok(store.has('proof:v1:'+id2+':p2'));
});

test('eraseInstallationData drains all contracts, secrets, and orphaned proofs on uninstall',async()=>{
 const h1=createHash('sha256').update('owner').digest('hex');
 const store=new Map([
  ['contract:v1:'+h1+':ABC-1',contract],
  [prefix+'p1',{ok:true}],
  ['proof:v1:orphan:p9',{ok:true}]
 ]);
 const deletedSecrets=[];
 const res=await eraseInstallationData({
  listEntries:async p=>[...store].filter(([k])=>k.startsWith(p)).map(([key,value])=>({key,value})),
  listKeys:async p=>[...store.keys()].filter(k=>k.startsWith(p)),
  deleteKey:async k=>{store.delete(k);},
  deleteSecret:async k=>{deletedSecrets.push(k);}
 });
 assert.equal(res.contractsRemoved,1);
 assert.equal(res.evidenceRemoved,2);
 assert.equal(store.size,0);
 assert.deepEqual(deletedSecrets,['proof-credential:v1:'+id]);
});
