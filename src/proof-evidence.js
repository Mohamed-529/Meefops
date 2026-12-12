import {issueKey} from './policy.js';
import {verifyRemediation} from './remediation.js';

export async function assessContract(contract,{readIssue,readPage,readGraphArtifacts,readAuthenticatedProof},now=Date.now()){
 const incident=await readIssue(issueKey(contract.incident));
 const linked=new Set(incident.links.map(l=>l.key));
 const actions=[];
 const sources=[];
 for(const action of contract.actions){
  if(!linked.has(action.key))throw new Error('Corrective action is no longer linked');
  const issue=await readIssue(issueKey(action.key));
  if(issue.id!==action.key)throw new Error('Unexpected corrective action identity');
  actions.push({...action,closed:issue.statusCategory==='done'});
  sources.push({actionKey:action.key,kind:'jira',sourceId:issue.id,status:issue.status,observedAt:issue.updated,classification:'WORK_STATUS'});
  for(const pageId of (action.pages??[]).slice(0,5)){
   if(typeof pageId!=='string'||!/^\d{1,30}$/.test(pageId))continue;
   try{
    const page=await readPage(pageId);
    if(page.id!==pageId)throw new Error('Unexpected page identity');
    sources.push({actionKey:action.key,kind:'confluence',sourceId:pageId,title:page.title,observedAt:page.updated,classification:'DOCUMENTATION_ONLY'});
   }catch{sources.push({actionKey:action.key,kind:'confluence',sourceId:pageId,classification:'UNAVAILABLE'});}
  }
  if(typeof readGraphArtifacts==='function'&&issue.issueId){
   try{
    const graph=await readGraphArtifacts({issueKey:issue.id,issueId:issue.issueId});
    const list=Array.isArray(graph?.artifacts)?graph.artifacts.slice(0,10):[];
    for(const a of list){
     if(!a||a.issueKey!==action.key||typeof a.id!=='string'||!a.id)continue;
     sources.push({actionKey:action.key,kind:'teamwork-graph',artifactType:a.artifactType||'artifact',sourceId:a.id,title:a.title,status:a.state||undefined,provider:a.provider||undefined,environment:a.environment||undefined,observedAt:a.observedAt||undefined,url:a.url||undefined,classification:'DEVELOPMENT_ARTIFACT'});
    }
   }catch{
    sources.push({actionKey:action.key,kind:'teamwork-graph',sourceId:action.key,classification:'UNAVAILABLE'});
   }
  }
 }
 // Work status, documentation, and Teamwork Graph development artifacts are contextual provenance,
 // never independent authenticated CI/CD proof of test or deployment outcomes.
 const records=typeof readAuthenticatedProof==='function'?await readAuthenticatedProof(contract):[];
 if(!Array.isArray(records)||records.length>500)throw new Error('Invalid authenticated proof collection');
 const verdict=verifyRemediation({...contract,actions},records,now);
 const used=new Set(verdict.actions.flatMap(a=>a.checks.flatMap(c=>c.sources)));
 for(const record of records)if(used.has(record.sourceId))sources.push({...record,classification:'AUTHENTICATED_ATTESTATION'});
 return {...verdict,sources};
}
