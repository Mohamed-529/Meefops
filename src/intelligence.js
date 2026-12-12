import {evaluateRecommendation} from './policy.js';
export function investigate(evidence) {
 if(!evidence || evidence.source!=='jira' || !evidence.id) throw new Error('Jira evidence required');
 const facts=[{evidenceId:evidence.id,field:'status',value:evidence.status},{evidenceId:evidence.id,field:'priority',value:evidence.priority}];
 const hypotheses=[{statement:'Root cause is not established by issue metadata alone.',confidence:'unknown',requiredEvidence:['deployment history','service logs','incident timeline']}];
 const recommendation={action:'draft-postmortem',evidenceIds:[evidence.id]};
 return {facts,hypotheses,recommendation,policy:evaluateRecommendation(recommendation,new Set([evidence.id]))};
}
