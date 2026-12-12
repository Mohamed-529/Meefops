import {issueKey} from './policy.js';
export async function collectIssue(key, requestIssue) {
 const safeKey=issueKey(key);
 const response=await requestIssue(safeKey);
 if(!response.ok) throw new Error('Jira evidence unavailable: '+response.status);
 const issue=await response.json();
 if(issue.key!==safeKey || !issue.id) throw new Error('Unexpected issue identity');
 const fields=issue.fields??{};
 return {id:issue.key,source:'jira',summary:String(fields.summary??''),status:String(fields.status?.name??''),priority:String(fields.priority?.name??''),updated:String(fields.updated??'')};
}
