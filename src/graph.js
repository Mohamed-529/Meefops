import {issueKey as validateIssueKey} from './policy.js';

const MAX_ITEMS = 25;
const MAX_ISSUES = 10;
const clean = (v, max = 300) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const safeUrl = (v) => {
 if (typeof v !== 'string') return '';
 const s = v.trim();
 return /^https?:\/\/[^\s]{1,2000}$/i.test(s) ? s : '';
};

export const query = `query meefops_recentWork($userId: ID!, $after: String) {
 atlassianUserRecentlyViewed(userId: $userId, since: "P7D", first: 25, after: $after) {
  edges { node { __typename ... on JiraWorkItem { id key title: summary webUrl } ... on ConfluencePage { id title webUrl } } }
  pageInfo { hasNextPage endCursor }
 }
}`;

export const devArtifactsQuery = `query meefops_devArtifacts($id: ID!, $first: Int, $after: String) {
 jiraWorkItemDevelopmentArtifacts(id: $id, first: $first, after: $after) {
  edges {
   node {
    __typename
    ... on ExternalPullRequest { id title displayName status url lastUpdatedAt createdAt repositoryId provider { name } }
    ... on ExternalCommit { id hash message displayName url createdAt repositoryId provider { name } }
    ... on ExternalBuild { id displayName buildNumber state url lastUpdatedAt createdAt provider { name } }
    ... on ExternalDeployment { id displayName label state environment { displayName type } url lastUpdatedAt createdAt provider { name } }
    ... on ExternalRepository { id name displayName url lastUpdatedAt provider { name } }
   }
  }
  pageInfo { hasNextPage endCursor }
 }
}`;

export function jiraWorkItemAri(cloudId, issueId) {
 if (typeof cloudId !== 'string' || !/^[a-zA-Z0-9-]{8,64}$/.test(cloudId)) throw new Error('Invalid cloudId');
 if (typeof issueId !== 'string' || !/^\d{1,20}$/.test(issueId)) throw new Error('Invalid Jira issueId');
 return 'ari:cloud:jira:' + cloudId + ':issue/' + issueId;
}

export function classifyGraphError(errors) {
 const list = Array.isArray(errors) ? errors : [];
 const codes = list.map(e => e?.extensions?.code);
 const classes = list.map(e => e?.extensions?.classification);
 if (codes.some(c => ['FORBIDDEN', 'UNAUTHENTICATED'].includes(c)) || list.some(e => e?.extensions?.statusCode === 401 || e?.extensions?.statusCode === 403)) return 'ACCESS';
 if (codes.some(c => c === 'GRAPHQL_VALIDATION_FAILED') || classes.some(c => c === 'ValidationError')) return 'SCHEMA';
 return 'INCOMPLETE';
}

function normalizeArtifact(node, targetKey) {
 if (!node || typeof node !== 'object' || typeof node.id !== 'string' || !node.id.trim()) return null;
 const id = node.id.trim().slice(0, 256);
 const provider = clean(node.provider?.name, 80);
 const url = safeUrl(node.url);
 const observedAt = clean(node.lastUpdatedAt || node.createdAt, 64);
 const base = {
  id,
  issueKey: targetKey,
  provider,
  url,
  observedAt,
  classification: 'DEVELOPMENT_ARTIFACT',
  independentProof: false
 };
 if (node.__typename === 'ExternalPullRequest') {
  const title = clean(node.title || node.displayName, 300);
  if (!title) return null;
  return { ...base, artifactType: 'pull-request', title, state: clean(node.status, 40) };
 }
 if (node.__typename === 'ExternalCommit') {
  const hash = clean(node.hash, 64);
  const title = clean(node.message || node.displayName || (hash ? hash.slice(0, 12) : ''), 300);
  if (!title) return null;
  return { ...base, artifactType: 'commit', title, state: hash ? hash.slice(0, 12) : '' };
 }
 if (node.__typename === 'ExternalBuild') {
  const title = clean(node.displayName || (Number.isInteger(node.buildNumber) ? 'Build #' + node.buildNumber : ''), 300);
  if (!title) return null;
  return { ...base, artifactType: 'build', title, state: clean(node.state, 40) };
 }
 if (node.__typename === 'ExternalDeployment') {
  const title = clean(node.displayName || node.label, 300);
  if (!title) return null;
  const env = clean(node.environment?.displayName || node.environment?.type, 80);
  return { ...base, artifactType: 'deployment', title, state: clean(node.state, 40), environment: env };
 }
 if (node.__typename === 'ExternalRepository') {
  const title = clean(node.name || node.displayName, 300);
  if (!title) return null;
  return { ...base, artifactType: 'repository', title, state: '' };
 }
 return null;
}

export async function recentContext(accountId, request, options = {}) {
 if (typeof accountId !== 'string' || !accountId) throw new Error('User required');
 const after = typeof options.after === 'string' && options.after.trim() && options.after.length <= 512 ? options.after.trim() : undefined;
 const variables = after ? { userId: 'ari:cloud:identity::user/' + accountId, after } : { userId: 'ari:cloud:identity::user/' + accountId };
 const response = await request(query, variables);
 if (!response.ok) throw new Error('Graph unavailable');
 const body = await response.json();
 if (body.errors?.length || !body.data?.atlassianUserRecentlyViewed) {
  throw new Error('Graph query incomplete: ' + classifyGraphError(body.errors));
 }
 const result = body.data.atlassianUserRecentlyViewed;
 if (!Array.isArray(result.edges)) throw new Error('Invalid graph results');
 const seen = new Set();
 const items = [];
 for (const edge of result.edges.slice(0, MAX_ITEMS)) {
  const n = edge?.node;
  if (!['JiraWorkItem', 'ConfluencePage'].includes(n?.__typename) || typeof n.id !== 'string' || !n.id || typeof n.title !== 'string' || seen.has(n.id)) continue;
  seen.add(n.id);
  items.push({ id: n.id, title: n.title.slice(0, 500), type: n.__typename, key: clean(n.key, 64), url: safeUrl(n.webUrl) });
 }
 const endCursor = clean(result.pageInfo?.endCursor, 512);
 return {
  source: 'teamwork-graph',
  relationship: 'recently-viewed-by-current-user',
  incidentRelated: false,
  independentProof: false,
  items,
  hasMore: result.pageInfo?.hasNextPage === true || result.edges.length > MAX_ITEMS,
  endCursor
 };
}

export async function incidentDevelopmentArtifacts({ cloudId, issueKey, issueId }, request, options = {}) {
 const safeKey = validateIssueKey(issueKey);
 const ari = jiraWorkItemAri(cloudId, issueId);
 const first = Number.isInteger(options.first) && options.first >= 1 ? Math.min(options.first, MAX_ITEMS) : MAX_ITEMS;
 const after = typeof options.after === 'string' && options.after.trim() && options.after.length <= 512 ? options.after.trim() : undefined;
 const variables = after ? { id: ari, first, after } : { id: ari, first };
 const response = await request(devArtifactsQuery, variables);
 if (!response.ok) {
  const code = response.status === 401 || response.status === 403 ? 'ACCESS' : 'UNAVAILABLE';
  throw new Error('Graph development artifacts failed: ' + code);
 }
 const body = await response.json();
 if (body.errors?.length || !body.data?.jiraWorkItemDevelopmentArtifacts) {
  throw new Error('Graph development artifacts incomplete: ' + classifyGraphError(body.errors));
 }
 const result = body.data.jiraWorkItemDevelopmentArtifacts;
 if (!Array.isArray(result.edges)) throw new Error('Invalid graph artifact results');
 const seen = new Set();
 const artifacts = [];
 for (const edge of result.edges.slice(0, MAX_ITEMS)) {
  const item = normalizeArtifact(edge?.node, safeKey);
  if (!item || seen.has(item.id)) continue;
  seen.add(item.id);
  artifacts.push(item);
 }
 const endCursor = clean(result.pageInfo?.endCursor, 512);
 return {
  source: 'teamwork-graph',
  relationship: 'jira-work-item-development-artifacts',
  issueKey: safeKey,
  ari,
  independentProof: false,
  artifacts,
  hasMore: result.pageInfo?.hasNextPage === true || result.edges.length > MAX_ITEMS,
  endCursor
 };
}

export async function collectIncidentGraphContext({ cloudId, incident, actions = [] }, request) {
 const targets = [];
 const seenKeys = new Set();
 const addTarget = (entry, role) => {
  if (!entry || typeof entry.key !== 'string' || typeof entry.issueId !== 'string') return;
  let safeKey;
  try { safeKey = validateIssueKey(entry.key); } catch { return; }
  if (seenKeys.has(safeKey) || !/^\d{1,20}$/.test(entry.issueId)) return;
  seenKeys.add(safeKey);
  targets.push({ key: safeKey, issueId: entry.issueId, role });
 };
 addTarget(incident, 'incident');
 for (const action of (Array.isArray(actions) ? actions : []).slice(0, MAX_ISSUES - 1)) {
  addTarget(action, 'linked-action');
 }
 const artifacts = [];
 const seenArtifactKeys = new Set();
 const issues = [];
 let partial = false;
 for (const target of targets.slice(0, MAX_ISSUES)) {
  try {
   const res = await incidentDevelopmentArtifacts({ cloudId, issueKey: target.key, issueId: target.issueId }, request);
   issues.push({ issueKey: target.key, role: target.role, available: true, count: res.artifacts.length, hasMore: res.hasMore });
   if (res.hasMore) partial = true;
   for (const a of res.artifacts) {
    const dedupeKey = target.key + '::' + a.id;
    if (seenArtifactKeys.has(dedupeKey)) continue;
    seenArtifactKeys.add(dedupeKey);
    artifacts.push({ ...a, role: target.role });
   }
  } catch (err) {
   partial = true;
   const msg = typeof err?.message === 'string' ? err.message : '';
   const reason = msg.includes('ACCESS') ? 'ACCESS' : msg.includes('SCHEMA') ? 'SCHEMA' : 'UNAVAILABLE';
   issues.push({ issueKey: target.key, role: target.role, available: false, reason, count: 0, hasMore: false });
  }
 }
 return {
  source: 'teamwork-graph',
  relationship: 'incident-development-context',
  independentProof: false,
  issues,
  artifacts,
  partial
 };
}
