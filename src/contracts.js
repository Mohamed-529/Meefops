import {createHash} from 'node:crypto';
import {issueKey} from './policy.js';
const kinds=new Set(['test','deployment','monitoring','review']);
export function contractService({store,readIssue,eraseEvidence,now=Date.now}) {
 async function authorize(context){
  const account=context.accountId;
  if(typeof account!=='string'||!account||account.length>256)throw new Error('Authentication required');
  const incident=issueKey(context.extension?.issue?.key);
  const issue=await readIssue(incident);
  if(issue.id!==incident)throw new Error('Issue access required');
  const ownerHash=createHash('sha256').update(account).digest('hex');
  return {account,incident,issue,key:'contract:v1:'+ownerHash+':'+incident};
 }
 return {
  async get(context){
   const a=await authorize(context);
   return (await store.get(a.key))??null;
  },
  async remove(context){
   const a=await authorize(context);
   const existing=await store.get(a.key);
   if(!existing)return {deleted:false};
   if(existing.owner!==a.account||existing.incident!==a.incident)throw Error('Ownership mismatch');
   if(typeof eraseEvidence!=='function')throw Error('Deletion unavailable');
   await eraseEvidence(existing);
   await store.delete(a.key);
   return {deleted:true};
  },
  async save(context,input){
   const a=await authorize(context);
   if(!Array.isArray(input?.actions)||!input.actions.length||input.actions.length>20)throw new Error('Select 1 to 20 corrective actions');
   const linked=new Set(a.issue.links.map(l=>l.key));
   const seen=new Set();
   const actions=[];
   for(const action of input.actions){
    const key=issueKey(action?.key);
    if(key===a.incident||!linked.has(key)||seen.has(key))throw new Error('Action must be uniquely linked to incident');
    seen.add(key);
    if(typeof action.fixAt!=='string'||!Number.isFinite(Date.parse(action.fixAt))||Date.parse(action.fixAt)>now())throw new Error('Invalid fix timestamp');
    if(!Array.isArray(action.requires)||!action.requires.length||action.requires.length>4||Array.from(action.requires).some(k=>!kinds.has(k)))throw new Error('Invalid proof requirements');
    const pages=action.pages??[];
    if(!Array.isArray(pages)||pages.length>5||Array.from(pages).some(p=>typeof p!=='string'||!/^\d{1,30}$/.test(p)))throw new Error('Invalid documentation references');
    actions.push({key,pages:[...new Set(pages)],fixAt:new Date(action.fixAt).toISOString(),requires:[...new Set(action.requires)]});
   }
   for(const action of actions){const issue=await readIssue(action.key);if(issue.id!==action.key)throw new Error('Action access required');}
   const contract={incident:a.incident,owner:a.account,actions,updatedAt:new Date(now()).toISOString(),version:1};
   const previous=await store.get(a.key);
   if(previous&&eraseEvidence){
    if(previous.owner!==a.account||previous.incident!==a.incident)throw Error('Ownership mismatch');
    await eraseEvidence(previous);
   }
   await store.set(a.key,contract);
   return contract;
  }
 };
}
