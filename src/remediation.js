import {issueKey} from './policy.js';

const requirements = ['test','deployment','monitoring','review'];
// Records must be retrieved by a trusted server adapter, never accepted as proof from a client.
export function verifyRemediation(contract, records, now = Date.now()) {
 const incident = issueKey(contract.incident);
 if (!Array.isArray(contract.actions) || !contract.actions.length || contract.actions.length > 50) throw new Error('Invalid remediation contract');
 if (!Array.isArray(records) || records.length > 500 || !Number.isFinite(now)) throw new Error('Invalid evidence collection');
 const seen = new Set();
 const actions = contract.actions.map(action => {
  const key = issueKey(action.key);
  if (key === incident || seen.has(key)) throw new Error('Duplicate or self-linked action');
  seen.add(key);
  const since = Date.parse(action.fixAt);
  if (!Number.isFinite(since) || since > now || !Array.isArray(action.requires) || !action.requires.length || action.requires.some(r=>!requirements.includes(r))) throw new Error('Invalid verification requirements');
  const checks = [...new Set(action.requires)].map(kind => {
   const matching = records.filter(r=>r && r.actionKey===key && r.kind===kind && typeof r.sourceId==='string' && r.sourceId.trim() && Number.isFinite(Date.parse(r.observedAt)) && Date.parse(r.observedAt)>=since && Date.parse(r.observedAt)<=now);
   const failed = matching.some(r=>r.outcome==='fail');
   const passed = matching.some(r=>r.outcome==='pass');
   return {kind,state:failed?'CONTRADICTED':passed?'SUPPORTED':'MISSING',sources:matching.map(r=>r.sourceId)};
  });
  const state = checks.some(c=>c.state==='CONTRADICTED')?'CONTRADICTED':checks.every(c=>c.state==='SUPPORTED')?'EVIDENCE_COMPLETE':'UNVERIFIED';
  return {key,state,checks,closureMismatch:action.closed===true&&state!=='EVIDENCE_COMPLETE'};
 });
 return {incident,actions,state:actions.some(a=>a.state==='CONTRADICTED')?'CONTRADICTED':actions.every(a=>a.state==='EVIDENCE_COMPLETE')?'READY_FOR_REVIEW':'UNVERIFIED',writeAuthorized:false};
}
