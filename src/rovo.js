import {readAuthenticatedProof} from './forge-proof.js';
import api,{route} from '@forge/api';
import {collectIssue} from './evidence.js';
import {collectTimeline} from './timeline.js';
import {investigate} from './intelligence.js';
import {contractService} from './contracts.js';
import {assessContract} from './proof-evidence.js';
import {kvs} from '@forge/kvs';
import {auditReport} from './audit-report.js';

const readIssue=key=>collectIssue(key,k=>api.asUser().requestJira(route`/rest/api/3/issue/${k}?fields=summary,status,priority,updated,created,assignee,resolution,issuelinks`));
export async function analyzeIncident(payload,context){
 const accountId=context?.accountId||context?.principal?.accountId;
 if(!accountId)throw new Error('User context required');
 const evidence=await readIssue(payload?.issueKey);
 let timeline;
 try{timeline={available:true,...await collectTimeline(evidence.id,k=>api.asUser().requestJira(route`/rest/api/3/issue/${k}/changelog?maxResults=50`))};}
 catch{timeline={available:false,reason:'Jira change history could not be retrieved'};}
 return {evidence,analysis:investigate(evidence),timeline,writeAuthorized:false};
}

// Read-only Rovo/MCP action. Issue identity is user supplied, never taken from source text.
export async function auditRemediation(payload,context){
 const accountId=context?.accountId||context?.principal?.accountId;
 if(!accountId)throw new Error('User context required');
 const {issueKey}=await import('./policy.js');
 const incident=issueKey(payload?.issueKey);
 const service=contractService({store:kvs,readIssue});
 const scoped={accountId,extension:{issue:{key:incident}}};
 const contract=await service.get(scoped);
 if(!contract)return {incident,status:'NO_CONTRACT',message:'No remediation contract is saved for this user and incident.',writeAuthorized:false};
 const result=await assessContract(contract,{
  readAuthenticatedProof,
  readIssue,
  readPage:async id=>{
   const response=await api.asUser().requestConfluence(route`/wiki/api/v2/pages/${id}`);
   if(!response.ok)throw new Error('Page unavailable');
   const page=await response.json();
   return {id:page.id,title:typeof page.title==='string'?page.title.slice(0,300):'',updated:page.version?.createdAt};
  }
 });
 return auditReport(incident,result);
}
