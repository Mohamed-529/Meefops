export const query = `query MeefopsContext($userId: ID!) {
 atlassianUserRecentlyViewed(userId: $userId, since: "P7D", first: 25) {
 edges { node { __typename ... on JiraWorkItem { id title } ... on ConfluencePage { id title } } }
 pageInfo { hasNextPage endCursor }
 }
}`;
export async function recentContext(accountId,request) {
 if(typeof accountId!=='string'||!accountId) throw new Error('User required');
 const response=await request(query,{userId:'ari:cloud:identity::user/'+accountId});
 if(!response.ok) throw new Error('Graph unavailable');
 const body=await response.json();
 if(body.errors?.length || !body.data?.atlassianUserRecentlyViewed) throw new Error('Graph query incomplete');
 const result=body.data.atlassianUserRecentlyViewed;
 if(!Array.isArray(result.edges)) throw new Error('Invalid graph results');
 const seen=new Set();
 const items=[];
 for(const edge of result.edges.slice(0,25)){
  const n=edge?.node;
  if(!['JiraWorkItem','ConfluencePage'].includes(n?.__typename)||typeof n.id!=='string'||!n.id||typeof n.title!=='string'||seen.has(n.id))continue;
  seen.add(n.id);
  items.push({id:n.id,title:n.title.slice(0,500),type:n.__typename});
 }
 return {source:'teamwork-graph',relationship:'recently-viewed-by-current-user',incidentRelated:false,items,hasMore:result.pageInfo?.hasNextPage===true||result.edges.length>25};
}
