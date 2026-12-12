import {issueKey} from './policy.js';
export async function collectTimeline(key, request) {
 const id=issueKey(key);
 const response=await request(id);
 if(!response.ok) throw new Error('Change history unavailable');
 const body=await response.json();
 if(!Array.isArray(body?.values)) throw new Error('Invalid change history');
 const events=[];
 for(const entry of body.values.slice(0,50)){
  if(typeof entry?.id!=='string'||typeof entry.created!=='string'||!Number.isFinite(Date.parse(entry.created)))continue;
  for(const [index,item] of (Array.isArray(entry.items)?entry.items:[]).slice(0,30).entries()){
   if(!['status','priority','resolution','assignee'].includes(item?.field))continue;
   const value=v=>typeof v==='string'?v.slice(0,200):'';
   events.push({id:entry.id+':'+index,issueKey:id,at:entry.created,field:item.field,from:item.field==='assignee'?(item.from?'Assigned':'Unassigned'):value(item.fromString),to:item.field==='assignee'?(item.to?'Assigned':'Unassigned'):value(item.toString)});
  }
 }
 return {events:events.sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)),partial:body.isLast!==true||body.values.length>50||body.values.some(e=>Array.isArray(e?.items)&&e.items.length>30)};
}
