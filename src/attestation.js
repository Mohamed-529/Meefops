import {createHmac,timingSafeEqual} from 'node:crypto';

const fields=['version','id','provider','repository','issueKey','contractId','commit','runId','kind','outcome','executedAt','issuedAt','nonce','environment','digest'];
const token=/^[A-Za-z0-9._:-]{1,128}$/;
const iso=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;
const kinds=new Set(['test','deployment','monitoring','review']);
const fail=code=>({ok:false,code});

// Authenticate the exact UTF-8 request body, not reserialized JSON.
// The caller must resolve credentials from trusted installation-local storage.
export function validateAttestation(raw,signature,credential,now=Date.now()){
 if(typeof raw!=='string'||Buffer.byteLength(raw)>16384)return fail('INVALID_SIZE');
 if(!credential||credential.revoked||typeof credential.secret!=='string'||credential.secret.length<32)return fail('INVALID_CREDENTIAL');
 if(typeof signature!=='string'||!/^sha256=[a-f0-9]{64}$/.test(signature))return fail('INVALID_SIGNATURE');
 const expected=createHmac('sha256',credential.secret).update(raw,'utf8').digest();
 if(!timingSafeEqual(expected,Buffer.from(signature.slice(7),'hex')))return fail('INVALID_SIGNATURE');
 let a;try{a=JSON.parse(raw);}catch{return fail('INVALID_JSON');}
 if(!a||typeof a!=='object'||Array.isArray(a)||Object.keys(a).length!==fields.length||fields.some(k=>!Object.hasOwn(a,k)))return fail('INVALID_SCHEMA');
 if(a.version!==1||!['github','bitbucket','gitlab'].includes(a.provider)||!kinds.has(a.kind)||!['pass','fail'].includes(a.outcome))return fail('INVALID_SCHEMA');
 if(!['id','contractId','runId','nonce','environment'].every(k=>typeof a[k]==='string'&&token.test(a[k])))return fail('INVALID_IDENTIFIER');
 if(typeof a.repository!=='string'||!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(a.repository)||a.repository.length>200||typeof a.issueKey!=='string'||!/^[A-Z][A-Z0-9_]{0,30}-[1-9][0-9]{0,15}$/.test(a.issueKey)||typeof a.commit!=='string'||!/^[a-f0-9]{40}$/.test(a.commit)||typeof a.digest!=='string'||!/^[a-f0-9]{64}$/.test(a.digest))return fail('INVALID_IDENTIFIER');
 if(a.provider!==credential.provider||a.repository!==credential.repository||a.contractId!==credential.contractId||!Array.isArray(credential.issueKeys)||!credential.issueKeys.includes(a.issueKey))return fail('UNAUTHORIZED_SCOPE');
 if(![a.executedAt,a.issuedAt].every(v=>typeof v==='string'&&iso.test(v)&&Number.isFinite(Date.parse(v))))return fail('INVALID_TIMESTAMP');
 const issued=Date.parse(a.issuedAt),executed=Date.parse(a.executedAt);
 if(!Number.isFinite(now)||issued>now+30000||issued<now-300000||executed>issued||executed<issued-86400000)return fail('STALE_OR_FUTURE');
 return {ok:true,attestation:a};
}
