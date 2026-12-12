import {createHash} from 'node:crypto';
import {validateAttestation} from './attestation.js';
const hash=s=>createHash('sha256').update(s).digest('hex');
export const contractIdentity=c=>hash(JSON.stringify([c.owner,c.incident,c.updatedAt,c.actions]));
// insertOnce MUST atomically reject an existing key; ordinary get/set is unsafe.
export function attestationStore({insertOnce,list,now=Date.now}){
 return {
  async ingest(raw,signature,credential){
   const result=validateAttestation(raw,signature,credential,now());
   if(!result.ok)return result;
   const a=result.attestation;
   const key='proof:v1:'+a.contractId+':'+hash(a.nonce);
   const record={...a,credentialId:credential.id,receivedAt:new Date(now()).toISOString()};
   const inserted=await insertOnce(key,record);
   return inserted?{ok:true}:{ok:false,code:'REPLAY'};
  },
  async records(contract,credential){
   if(!credential||credential.revoked||credential.contractId!==contractIdentity(contract))return [];
   const rows=await list('proof:v1:'+credential.contractId+':',501);
   if(!Array.isArray(rows)||rows.length>500)throw new Error('Evidence collection exceeds safe bound');
   return rows.filter(a=>a.credentialId===credential.id&&a.contractId===credential.contractId&&a.repository===credential.repository&&a.provider===credential.provider&&credential.issueKeys.includes(a.issueKey)&&Date.parse(a.executedAt)>=now()-7*86400000).map(a=>({actionKey:a.issueKey,kind:a.kind,outcome:a.outcome,observedAt:a.executedAt,sourceId:a.provider+':'+a.repository+':'+a.runId,commit:a.commit,digest:a.digest}));
  }
 };
}
