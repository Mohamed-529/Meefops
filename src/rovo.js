import api,{route} from '@forge/api';
import {collectIssue} from './evidence.js';
import {collectTimeline} from './timeline.js';
import {investigate} from './intelligence.js';
export async function analyzeIncident(payload,context){
 const accountId = context?.accountId || context?.principal?.accountId;
 if(!accountId) throw new Error('User context required');
 const evidence=await collectIssue(payload?.issueKey,k=>api.asUser().requestJira(route`/rest/api/3/issue/${k}?fields=summary,status,priority,updated,created,assignee,resolution,issuelinks`));
 let timeline;
 try {timeline={available:true,...await collectTimeline(evidence.id,k=>api.asUser().requestJira(route`/rest/api/3/issue/${k}/changelog?maxResults=50`))};}
 catch {timeline={available:false,reason:'Jira change history could not be retrieved'};}
 return {evidence,analysis:investigate(evidence),timeline,writeAuthorized:false};
}
