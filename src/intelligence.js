import {evaluateRecommendation, issueKey} from './policy.js';

export function investigate(evidence) {
 if (!evidence || evidence.source !== 'jira') throw new Error('Jira evidence required');
 const id = issueKey(evidence.id);
 const facts = ['status','priority','updated','created','ownership','resolution'].filter(field => typeof evidence[field] === 'string' && evidence[field].trim()).map(field => ({evidenceId:id,field,value:evidence[field]}));
 const gaps = ['deployment history','service logs','incident timeline'];
 if (!facts.some(f=>f.field==='priority')) gaps.unshift('recorded incident priority');
 if (!facts.some(f=>f.field==='status')) gaps.unshift('recorded incident status');
 const hypotheses = [{statement:'Root cause is not established by issue metadata alone.',confidence:'unknown',requiredEvidence:gaps}];
 const action = evidence.ownership==='Unassigned' ? 'suggest-owner' : !facts.some(f=>f.field==='priority') ? 'suggest-priority' : 'draft-postmortem';
 const recommendation = {action,evidenceIds:facts.length?[id]:[]};
 return {facts,hypotheses,recommendation,policy:evaluateRecommendation(recommendation,new Set(facts.length?[id]:[]))};
}
