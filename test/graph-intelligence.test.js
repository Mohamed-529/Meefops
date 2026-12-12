import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
 query,
 devArtifactsQuery,
 jiraWorkItemAri,
 recentContext,
 incidentDevelopmentArtifacts,
 collectIncidentGraphContext
} from '../src/graph.js';
import {assessContract} from '../src/proof-evidence.js';

const cloudId = '65563d3c-e936-4cec-b2f5-42caae2218b3';

test('Graph queries use valid company_operation names and JiraWorkItem summary alias', () => {
 assert.match(query, /query\s+meefops_recentWork\b/);
 assert.match(query, /JiraWorkItem\s*\{[^}]*title:\s*summary/);
 assert.match(devArtifactsQuery, /query\s+meefops_devArtifacts\b/);
 assert.match(devArtifactsQuery, /jiraWorkItemDevelopmentArtifacts/);
});

test('jiraWorkItemAri builds verified ARI and rejects invalid identifiers', () => {
 assert.equal(jiraWorkItemAri(cloudId, '65220'), 'ari:cloud:jira:' + cloudId + ':issue/65220');
 assert.throws(() => jiraWorkItemAri('bad', '65220'));
 assert.throws(() => jiraWorkItemAri(cloudId, 'ITO-9592'));
 assert.throws(() => jiraWorkItemAri(cloudId, '../123'));
});

test('recentContext supports cursor pagination and strips unsafe URLs', async () => {
 let capturedVars;
 const req = async (_q, vars) => {
  capturedVars = vars;
  return {
   ok: true,
   json: async () => ({
    data: {
     atlassianUserRecentlyViewed: {
      edges: [
       { node: { __typename: 'JiraWorkItem', id: 'j1', key: 'ITO-9592', title: 'Billing dup', webUrl: 'https://site.atlassian.net/browse/ITO-9592' } },
       { node: { __typename: 'ConfluencePage', id: 'c1', title: 'Runbook', webUrl: 'javascript:alert(1)' } }
      ],
      pageInfo: { hasNextPage: true, endCursor: 'cursor-2' }
     }
    }
   })
  };
 };
 const res = await recentContext('712020:abc', req, { after: 'cursor-1' });
 assert.equal(capturedVars.after, 'cursor-1');
 assert.equal(res.items.length, 2);
 assert.equal(res.items[0].key, 'ITO-9592');
 assert.equal(res.items[0].url, 'https://site.atlassian.net/browse/ITO-9592');
 assert.equal(res.items[1].url, '');
 assert.equal(res.hasMore, true);
 assert.equal(res.endCursor, 'cursor-2');
 assert.equal(res.independentProof, false);
});

test('incidentDevelopmentArtifacts normalizes PR, commit, build, deployment, repo and deduplicates', async () => {
 const edges = [
  { node: { __typename: 'ExternalPullRequest', id: 'pr-1', title: 'Fix billing idempotency', status: 'MERGED', url: 'https://github.com/org/repo/pull/42', lastUpdatedAt: '2026-12-10T11:00:00Z', provider: { name: 'GitHub' } } },
  { node: { __typename: 'ExternalPullRequest', id: 'pr-1', title: 'Duplicate PR', status: 'MERGED' } },
  { node: { __typename: 'ExternalCommit', id: 'cm-1', hash: 'abcdef1234567890', message: 'Add dedupe key', url: 'https://github.com/org/repo/commit/abcdef', createdAt: '2026-12-10T10:30:00Z', provider: { name: 'GitHub' } } },
  { node: { __typename: 'ExternalBuild', id: 'bd-1', displayName: 'CI #99', state: 'SUCCESSFUL', url: 'https://github.com/org/repo/actions/runs/99', lastUpdatedAt: '2026-12-10T11:05:00Z', provider: { name: 'GitHub Actions' } } },
  { node: { __typename: 'ExternalDeployment', id: 'dp-1', displayName: 'Prod deploy', state: 'SUCCESSFUL', environment: { displayName: 'production', type: 'PRODUCTION' }, url: 'javascript:evil()', lastUpdatedAt: '2026-12-10T11:10:00Z', provider: { name: 'GitHub' } } },
  { node: { __typename: 'ExternalRepository', id: 'rp-1', name: 'org/billing-service', url: 'https://github.com/org/billing-service', provider: { name: 'GitHub' } } },
  { node: { __typename: 'ExternalDesign', id: 'ds-1', displayName: 'Ignored design' } },
  null,
  { node: { __typename: 'ExternalBuild', id: '', displayName: 'Missing id' } }
 ];
 const req = async () => ({ ok: true, json: async () => ({ data: { jiraWorkItemDevelopmentArtifacts: { edges, pageInfo: { hasNextPage: false, endCursor: '' } } } }) });
 const res = await incidentDevelopmentArtifacts({ cloudId, issueKey: 'ITO-9589', issueId: '65221' }, req);
 assert.equal(res.artifacts.length, 5);
 assert.equal(res.independentProof, false);
 assert.deepEqual(res.artifacts.map(a => a.artifactType), ['pull-request', 'commit', 'build', 'deployment', 'repository']);
 assert.equal(res.artifacts[3].environment, 'production');
 assert.equal(res.artifacts[3].url, '');
 assert.ok(res.artifacts.every(a => a.classification === 'DEVELOPMENT_ARTIFACT' && a.independentProof === false && a.issueKey === 'ITO-9589'));
});

test('incidentDevelopmentArtifacts classifies schema, permission, empty and malformed errors safely', async () => {
 const schemaReq = async () => ({ ok: true, json: async () => ({ errors: [{ extensions: { code: 'GRAPHQL_VALIDATION_FAILED' } }] }) });
 await assert.rejects(() => incidentDevelopmentArtifacts({ cloudId, issueKey: 'ITO-1', issueId: '10' }, schemaReq), /SCHEMA/);

 const authReq = async () => ({ ok: false, status: 403 });
 await assert.rejects(() => incidentDevelopmentArtifacts({ cloudId, issueKey: 'ITO-1', issueId: '10' }, authReq), /ACCESS/);

 const graphAuthReq = async () => ({ ok: true, json: async () => ({ errors: [{ extensions: { code: 'FORBIDDEN' } }] }) });
 await assert.rejects(() => incidentDevelopmentArtifacts({ cloudId, issueKey: 'ITO-1', issueId: '10' }, graphAuthReq), /ACCESS/);

 const malformedReq = async () => ({ ok: true, json: async () => ({ data: { jiraWorkItemDevelopmentArtifacts: { edges: null } } }) });
 await assert.rejects(() => incidentDevelopmentArtifacts({ cloudId, issueKey: 'ITO-1', issueId: '10' }, malformedReq), /Invalid graph artifact results/);

 const emptyReq = async () => ({ ok: true, json: async () => ({ data: { jiraWorkItemDevelopmentArtifacts: { edges: [], pageInfo: { hasNextPage: false } } } }) });
 const empty = await incidentDevelopmentArtifacts({ cloudId, issueKey: 'ITO-1', issueId: '10' }, emptyReq);
 assert.equal(empty.artifacts.length, 0);
 assert.equal(empty.hasMore, false);
});

test('collectIncidentGraphContext handles partial multi-issue failures and bounds queries', async () => {
 const req = async (_q, vars) => {
  if (vars.id.endsWith('/100')) {
   return { ok: true, json: async () => ({ data: { jiraWorkItemDevelopmentArtifacts: { edges: [{ node: { __typename: 'ExternalPullRequest', id: 'pr-100', title: 'Hotfix', status: 'OPEN' } }], pageInfo: { hasNextPage: false } } } }) };
  }
  return { ok: false, status: 403 };
 };
 const res = await collectIncidentGraphContext({
  cloudId,
  incident: { key: 'ITO-1', issueId: '100' },
  actions: [{ key: 'ITO-2', issueId: '200' }, { key: 'ITO-1', issueId: '100' }]
 }, req);
 assert.equal(res.partial, true);
 assert.equal(res.independentProof, false);
 assert.equal(res.issues.length, 2);
 assert.equal(res.issues[0].available, true);
 assert.equal(res.issues[1].available, false);
 assert.equal(res.issues[1].reason, 'ACCESS');
 assert.equal(res.artifacts.length, 1);
 assert.equal(res.artifacts[0].role, 'incident');
});

test('assessContract attaches Teamwork Graph artifacts as context only, never as passing CI proof', async () => {
 const contract = {
  owner: 'owner',
  incident: 'ITO-9592',
  actions: [{ key: 'ITO-9589', fixAt: '2026-12-10T10:00:00Z', requires: ['test', 'deployment'], pages: [] }]
 };
 const issues = {
  'ITO-9592': { id: 'ITO-9592', issueId: '65220', status: 'Open', statusCategory: 'indeterminate', updated: '2026-12-10T10:00:00Z', links: [{ key: 'ITO-9589', issueId: '65221' }] },
  'ITO-9589': { id: 'ITO-9589', issueId: '65221', status: 'Completed', statusCategory: 'done', updated: '2026-12-10T11:00:00Z', links: [] }
 };
 const readGraphArtifacts = async ({ issueKey }) => ({
  artifacts: [
   { id: 'bd-1', issueKey, artifactType: 'build', title: 'CI #99', state: 'SUCCESSFUL', provider: 'GitHub', observedAt: '2026-12-10T11:05:00Z' },
   { id: 'dp-1', issueKey, artifactType: 'deployment', title: 'Prod', state: 'SUCCESSFUL', environment: 'production', observedAt: '2026-12-10T11:10:00Z' },
   { id: 'pr-other', issueKey: 'ITO-9999', artifactType: 'pull-request', title: 'Unrelated PR', state: 'MERGED' }
  ]
 });
 const verdict = await assessContract(contract, { readIssue: async k => issues[k], readPage: async () => { throw new Error('unused'); }, readGraphArtifacts }, Date.parse('2026-12-12T12:00:00Z'));
 assert.equal(verdict.state, 'UNVERIFIED');
 assert.equal(verdict.actions[0].closureMismatch, true);
 const graphSources = verdict.sources.filter(s => s.kind === 'teamwork-graph');
 assert.equal(graphSources.length, 2);
 assert.ok(graphSources.every(s => s.classification === 'DEVELOPMENT_ARTIFACT' && s.actionKey === 'ITO-9589'));
});
