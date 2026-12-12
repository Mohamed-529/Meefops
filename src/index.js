import api, {route} from '@forge/api';
import {storage} from '@forge/api';
import {contractService} from './contracts.js';
import Resolver from '@forge/resolver';
import {collectIssue} from './evidence.js';
const resolver=new Resolver();
resolver.define('incidentEvidence',async ({context})=>{
 const key=context.extension?.issue?.key;
 const evidence=await collectIssue(key,k=>api.asUser().requestJira(route`/rest/api/3/issue/${k}?fields=summary,status,priority,updated,created,assignee,resolution,issuelinks`));
 const {investigate}=await import('./intelligence.js');
 return {evidence,analysis:investigate(evidence)};
});
resolver.define('recentGraphContext',async ({context})=>{
 const {recentContext}=await import('./graph.js');
 return recentContext(context.accountId,(q,v)=>api.asUser().requestTeamworkGraph(q,v));
});
resolver.define('incidentTimeline',async ({context})=>{
 const {collectTimeline}=await import('./timeline.js');
 return collectTimeline(context.extension?.issue?.key,k=>api.asUser().requestJira(route`/rest/api/3/issue/${k}/changelog?maxResults=50`));
});
const contracts=contractService({store:storage,readIssue:key=>collectIssue(key,k=>api.asUser().requestJira(route`/rest/api/3/issue/${k}?fields=issuelinks`))});
resolver.define('getRemediationContract',({context})=>contracts.get(context));
resolver.define('saveRemediationContract',({context,payload})=>contracts.save(context,payload));
export const handler=resolver.getDefinitions();
