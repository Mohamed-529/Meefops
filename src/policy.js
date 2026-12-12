const allowed = new Set(['draft-postmortem','suggest-owner','suggest-priority']);
export function issueKey(value) {
 if(typeof value !== 'string' || !/^[A-Z][A-Z0-9_]{0,30}-[1-9][0-9]{0,12}$/.test(value)) throw new Error('Invalid issue key');
 return value;
}
export function evaluateRecommendation(input, trustedEvidenceIds = new Set()) {
 if(!input || !allowed.has(input.action)) return {decision:'BLOCK',reason:'Unknown action'};
 if(!(trustedEvidenceIds instanceof Set) || !Array.isArray(input.evidenceIds) || !input.evidenceIds.length || input.evidenceIds.length>50 || Array.from(input.evidenceIds).some(id=>typeof id!=='string'||!trustedEvidenceIds.has(id))) return {decision:'BLOCK',reason:'Unverified evidence'};
 return {decision:'REVIEW',reason:'Human review required; no write authorized',action:input.action};
}
