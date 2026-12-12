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
 return {source:'teamwork-graph',relationship:'recently-viewed-by-current-user',incidentRelated:false,items:result.edges.map(e=>e.node).filter(n=>['JiraWorkItem','ConfluencePage'].includes(n?.__typename)).map(n=>({id:n.id,title:n.title,type:n.__typename})),hasMore:result.pageInfo?.hasNextPage===true};
}
