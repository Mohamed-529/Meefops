import {readAuthenticatedProof} from './forge-proof.js';
import {credentialService} from './credentials.js';
import api, {route} from '@forge/api';
import {eraseContractEvidence,eraseAccountData,eraseInstallationData,purgeExpiredEvidence} from './privacy.js';
import {kvs,WhereConditions} from '@forge/kvs';
import {contractService} from './contracts.js';
import ResolverModule from '@forge/resolver';
import {collectIssue} from './evidence.js';
const Resolver = ResolverModule?.default ?? ResolverModule;
const resolver=new Resolver();
resolver.define('incidentEvidence',async ({context})=>{
 const key=context.extension?.issue?.key;
 const evidence=await collectIssue(key,k=>api.asUser().requestJira(route`/rest/api/3/issue/${k}?fields=summary,status,priority,updated,created,assignee,resolution,issuelinks`));
 const {investigate}=await import('./intelligence.js');
 return {evidence,analysis:investigate(evidence)};
});
resolver.define('recentGraphContext',async ({context,payload})=>{
 const {recentContext}=await import('./graph.js');
 return recentContext(context.accountId,(q,v)=>api.asUser().requestTeamworkGraph(q,v),{after:payload?.after});
});
resolver.define('incidentGraphContext',async ({context})=>{
 const key=context.extension?.issue?.key;
 const evidence=await collectIssue(key,k=>api.asUser().requestJira(route`/rest/api/3/issue/${k}?fields=summary,status,issuelinks`));
 const {collectIncidentGraphContext}=await import('./graph.js');
 return collectIncidentGraphContext({
  cloudId:context.cloudId,
  incident:{key:evidence.id,issueId:evidence.issueId},
  actions:evidence.links.filter(l=>l.issueId).map(l=>({key:l.key,issueId:l.issueId}))
 },(q,v)=>api.asUser().requestTeamworkGraph(q,v));
});
resolver.define('incidentTimeline',async ({context})=>{
 const {collectTimeline}=await import('./timeline.js');
 return collectTimeline(context.extension?.issue?.key,k=>api.asUser().requestJira(route`/rest/api/3/issue/${k}/changelog?maxResults=50`));
});
const kvsPrivacyDeps={
 deleteSecret:key=>kvs.deleteSecret(key),
 listKeys:async(prefix,limit)=>(await kvs.query().where('key',WhereConditions.beginsWith(prefix)).limit(limit).getMany()).results.map(r=>r.key),
 listEntries:async(prefix,limit)=>(await kvs.query().where('key',WhereConditions.beginsWith(prefix)).limit(limit).getMany()).results,
 deleteKey:key=>kvs.delete(key)
};
const contracts=contractService({store:kvs,eraseEvidence:contract=>eraseContractEvidence(contract,kvsPrivacyDeps),readIssue:key=>collectIssue(key,k=>api.asUser().requestJira(route`/rest/api/3/issue/${k}?fields=issuelinks`))});
const credentials=credentialService({getContract:ctx=>contracts.get(ctx),getSecret:k=>kvs.getSecret(k),setSecret:(k,v)=>kvs.setSecret(k,v)});
resolver.define('getRemediationContract',({context})=>contracts.get(context));
resolver.define('deleteRemediationContract',({context,payload})=>{
 if(payload?.confirm!==true)throw Error('Confirmation required');
 return contracts.remove(context);
});
resolver.define('deleteAccountRemediationData',({context,payload})=>{
 if(payload?.confirm!==true)throw Error('Confirmation required');
 return eraseAccountData(context.accountId,kvsPrivacyDeps);
});
resolver.define('purgeExpiredEvidence',async({context})=>{
 const contract=await contracts.get(context);
 if(!contract)return {purged:0};
 return purgeExpiredEvidence(contract,kvsPrivacyDeps);
});
resolver.define('saveRemediationContract',({context,payload})=>contracts.save(context,payload));
resolver.define('getProofCredentialStatus',({context})=>credentials.status(context));
resolver.define('provisionProofCredential',({context,payload})=>credentials.provision(context,payload));
resolver.define('rotateProofCredential',({context})=>credentials.rotate(context));
resolver.define('revokeProofCredential',({context})=>credentials.revoke(context));
resolver.define('assessRemediation',async ({context})=>{
 const contract=await contracts.get(context);
 if(!contract)return null;
 const {assessContract}=await import('./proof-evidence.js');
 const {incidentDevelopmentArtifacts}=await import('./graph.js');
 return assessContract(contract,{
  readAuthenticatedProof,
  readIssue:key=>collectIssue(key,k=>api.asUser().requestJira(route`/rest/api/3/issue/${k}?fields=status,updated,issuelinks`)),
  readPage:async id=>{
   const response=await api.asUser().requestConfluence(route`/wiki/api/v2/pages/${id}`);
   if(!response.ok)throw new Error('Page unavailable');
   const page=await response.json();
   return {id:page.id,title:typeof page.title==='string'?page.title.slice(0,300):'',updated:page.version?.createdAt};
  },
  readGraphArtifacts:context.cloudId?({issueKey,issueId})=>incidentDevelopmentArtifacts({cloudId:context.cloudId,issueKey,issueId},(q,v)=>api.asUser().requestTeamworkGraph(q,v)):undefined
 });
});
export const handler=resolver.getDefinitions();
export async function onUninstalled(){
 return eraseInstallationData(kvsPrivacyDeps);
}
