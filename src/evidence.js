import {issueKey} from './policy.js';
const clean = (v, max=300) => typeof v==='string'?v.trim().slice(0,max):'';
export async function collectIssue(key, requestIssue) {
 const safeKey=issueKey(key);
 const response=await requestIssue(safeKey);
 if(!response.ok) throw new Error('Jira evidence unavailable: '+response.status);
 const issue=await response.json();
 if(!issue || issue.key!==safeKey || typeof issue.id!=='string' || !issue.id) throw new Error('Unexpected issue identity');
 const fields=issue.fields??{};
 const links=[];
 const seen=new Set();
 for(const link of (Array.isArray(fields.issuelinks)?fields.issuelinks:[]).slice(0,50)){
  for(const direction of ['inward','outward']){
   const target=link?.[direction+'Issue'];
   if(!target)continue;
   let key;try{key=issueKey(target.key);}catch{continue;}
   const relation=clean(link.type?.[direction]);
   const identity=JSON.stringify([key,direction,relation]);
   if(key===safeKey||seen.has(identity))continue;
   seen.add(identity);
   links.push({key,issueId:clean(target.id,64),direction,relation,status:clean(target.fields?.status?.name)});
  }
 }
 return {id:safeKey,issueId:issue.id,source:'jira',summary:clean(fields.summary,500),status:clean(fields.status?.name),statusCategory:clean(fields.status?.statusCategory?.key),priority:clean(fields.priority?.name),updated:clean(fields.updated),created:clean(fields.created),ownership:fields.assignee===null?'Unassigned':fields.assignee?.accountId?'Assigned':'',resolution:clean(fields.resolution?.name),links,linksAvailable:Array.isArray(fields.issuelinks),linksTruncated:Array.isArray(fields.issuelinks)&&fields.issuelinks.length>50};
}
