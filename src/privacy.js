import {contractIdentity} from './attestation-store.js';

// Delete only the exact contract namespace obtained from server-side ownership lookup.
// Remove the signing credential first, then drain evidence in bounded batches.
export async function eraseContractEvidence(contract,{deleteSecret,listKeys,deleteKey}){
 const id=contractIdentity(contract);
 const prefix='proof:v1:'+id+':';
 await deleteSecret('proof-credential:v1:'+id);
 let removed=0;
 for(let batch=0;batch<100;batch++){
  const keys=await listKeys(prefix,100);
  if(!Array.isArray(keys)||keys.length>100||keys.some(k=>typeof k!=='string'||!k.startsWith(prefix)))throw Error('Invalid deletion scope');
  if(!keys.length)return {removed};
  for(const key of keys){await deleteKey(key);removed++;}
 }
 throw Error('Deletion incomplete; retry');
}
