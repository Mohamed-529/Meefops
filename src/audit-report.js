import {issueKey} from './policy.js';

const states=new Set(['UNVERIFIED','CONTRADICTED','READY_FOR_REVIEW']);
const checks=new Set(['SUPPORTED','CONTRADICTED','MISSING']);
const kind=new Set(['test','deployment','monitoring','review']);
const clipped=(value,max=150)=>typeof value==='string'?value.slice(0,max):'';
export function auditReport(incident,assessment){
 const key=issueKey(incident);
 if(!assessment||!states.has(assessment.state)||!Array.isArray(assessment.actions)||assessment.actions.length>20||!Array.isArray(assessment.sources)||assessment.sources.length>500)throw new Error('Invalid remediation assessment');
 const actions=assessment.actions.map(a=>{
  const actionKey=issueKey(a.key);
  if(!['UNVERIFIED','CONTRADICTED','EVIDENCE_COMPLETE'].includes(a.state)||!Array.isArray(a.checks)||a.checks.length>4)throw new Error('Invalid action assessment');
  return {key:actionKey,status:a.state,closureMismatch:a.closureMismatch===true,
   checks:a.checks.map(c=>{
    if(!kind.has(c.kind)||!checks.has(c.state))throw new Error('Invalid evidence check');
    return {kind:c.kind,status:c.state,sourceIds:Array.isArray(c.sources)?c.sources.slice(0,20).map(s=>clipped(s,180)):[]};
   })};
 });
 const sources=assessment.sources.slice(0,200).filter(s=>s&&typeof s==='object').map(s=>({
  actionKey:issueKey(s.actionKey),
  kind:clipped(s.kind,40),
  sourceId:clipped(s.sourceId,180),
  classification:clipped(s.classification,50),
  observedAt:clipped(s.observedAt,50)||null
 }));
 return {incident:key,status:assessment.state,actions,sources,
  limitations:['Jira status and Confluence documents do not independently establish CI/CD outcomes.','Review-ready does not guarantee prevention of recurrence.','No production or Jira changes are authorized.'],writeAuthorized:false};
}
