import {test} from 'node:test';
import assert from 'node:assert/strict';
import {recentContext} from '../src/graph.js';
test('reject graph errors',async()=>assert.rejects(()=>recentContext('u',async()=>({ok:true,json:async()=>({errors:[{}]})}))));
test('recent work is not incident evidence',async()=>{const r=await recentContext('u',async()=>({ok:true,json:async()=>({data:{atlassianUserRecentlyViewed:{edges:[{node:{__typename:'JiraWorkItem',id:'1',title:'Example'}}]}}})}));assert.equal(r.incidentRelated,false);assert.equal(r.items.length,1);});
