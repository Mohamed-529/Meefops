import api, {route} from '@forge/api';
import Resolver from '@forge/resolver';
import {collectIssue} from './evidence.js';
const resolver=new Resolver();
resolver.define('incidentEvidence',async ({context})=>{
 const key=context.extension?.issue?.key;
 return collectIssue(key,k=>api.asUser().requestJira(route`/rest/api/3/issue/${k}?fields=summary,status,priority,updated`));
});
export const handler=resolver.getDefinitions();
