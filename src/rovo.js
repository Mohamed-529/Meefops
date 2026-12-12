import api,{route} from '@forge/api';
import {collectIssue} from './evidence.js';
import {investigate} from './intelligence.js';
export async function analyzeIncident(payload,context){
 if(!context?.accountId) throw new Error('User context required');
 const evidence=await collectIssue(payload?.issueKey,k=>api.asUser().requestJira(route`/rest/api/3/issue/${k}?fields=summary,status,priority,updated,created,assignee,resolution,issuelinks`));
 return {evidence,analysis:investigate(evidence),writeAuthorized:false};
}
