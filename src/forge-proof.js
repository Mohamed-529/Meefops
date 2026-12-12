import {kvs,WhereConditions} from '@forge/kvs';
import {attestationStore,contractIdentity} from './attestation-store.js';
import {RETENTION_DAYS} from './privacy.js';

const store=attestationStore({
 async insertOnce(key,value){
  try{await kvs.set(key,value,{keyPolicy:'FAIL_IF_EXISTS',ttl:{value:RETENTION_DAYS,unit:'DAYS'}});return true;}
  catch(error){if(error?.code==='KEY_ALREADY_EXISTS'||error?.responseDetails?.status===409||await kvs.get(key))return false;throw error;}
 },
 async list(prefix,max){
  const rows=[];let cursor;
  do{
   let query=kvs.query().where('key',WhereConditions.beginsWith(prefix)).limit(Math.min(100,max-rows.length));
   if(cursor)query=query.cursor(cursor);
   const page=await query.getMany();
   rows.push(...page.results.map(r=>r.value));
   cursor=page.nextCursor;
  }while(cursor&&rows.length<max);
  return rows;
 }
});
const credentialKey=id=>'proof-credential:v1:'+id;
export async function readAuthenticatedProof(contract){
 const id=contractIdentity(contract);
 const credential=await kvs.getSecret(credentialKey(id));
 return store.records(contract,credential);
}
const staticOut=outputKey=>({outputKey});
export async function receiveProof(request){
 if(request?.method!=='POST')return staticOut('method-not-allowed');
 const raw=request.body;
 if(typeof raw!=='string'||Buffer.byteLength(raw)>16384)return staticOut('bad-request');
 let id;try{id=JSON.parse(raw).contractId;}catch{return staticOut('bad-request');}
 if(typeof id!=='string'||!/^[a-f0-9]{64}$/.test(id))return staticOut('bad-request');
 const signature=Object.entries(request.headers??{}).find(([k])=>k.toLowerCase()==='x-meefops-signature')?.[1];
 if(!Array.isArray(signature)||signature.length!==1)return staticOut('rejected');
 const credential=await kvs.getSecret(credentialKey(id));
 const result=await store.ingest(raw,signature[0],credential);
 return staticOut(result.ok?'accepted':result.code==='REPLAY'?'replay':'rejected');
}
