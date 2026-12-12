import {test} from 'node:test';
import assert from 'node:assert/strict';
import {recentContext} from '../src/graph.js';
const request=edges=>async()=>({ok:true,json:async()=>({data:{atlassianUserRecentlyViewed:{edges,pageInfo:{hasNextPage:false}}}})});
test('graph filters malformed and duplicate records',async()=>{const node={id:'a',title:'Issue',__typename:'JiraWorkItem'};const r=await recentContext('user',request([{node},{node},null,{node:{id:'b',__typename:'ConfluencePage'}}]));assert.equal(r.items.length,1);assert.equal(r.incidentRelated,false);});
test('graph rejects missing edges',async()=>assert.rejects(()=>recentContext('user',request(null))));
test('graph bounds returned records',async()=>{const r=await recentContext('user',request(Array.from({length:30},(_,i)=>({node:{id:String(i),title:'Page',__typename:'ConfluencePage'}}))));assert.equal(r.items.length,25);assert.equal(r.hasMore,true);});
