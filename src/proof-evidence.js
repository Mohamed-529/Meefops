import {issueKey} from './policy.js';
import {verifyRemediation} from './remediation.js';

export async function assessContract(contract,{readIssue,readPage},now=Date.now()){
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
 }
 // Work status and documentation are not independent test or deployment outcomes.
 return {...verifyRemediation({...contract,actions},[],now),sources};
}
