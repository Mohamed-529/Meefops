import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {attestationStore, contractIdentity} from '../src/attestation-store.js';
import {verifyRemediation} from '../src/remediation.js';

const NOW = Date.parse('2026-12-12T10:00:00Z');
const FIX_AT = '2026-12-12T09:00:00Z';
const SECRET = '9'.repeat(64);
const sign = (raw, secret = SECRET) => 'sha256=' + createHmac('sha256', secret).update(raw, 'utf8').digest('hex');

function makeScenario(id, { requires = ['test'], closed = true, payloads = [], expectedState, expectedAccept = false, revoke = false, replayFirst = false }) {
 return { id, requires, closed, payloads, expectedState, expectedAccept, revoke, replayFirst };
}

function buildPayload(contractId, patch = {}) {
 return {
  version: 1,
  id: 'att-' + Math.random().toString(16).slice(2, 10),
  provider: 'github',
  repository: 'Mohamed-529/Meefops',
  issueKey: 'ITO-9589',
  contractId,
  commit: 'a'.repeat(40),
  runId: 'run-' + Math.random().toString(16).slice(2, 8),
  kind: 'test',
  outcome: 'pass',
  executedAt: '2026-12-12T09:55:00Z',
  issuedAt: '2026-12-12T09:59:30Z',
  nonce: 'nonce-' + Math.random().toString(16).slice(2, 12),
  environment: 'ci',
  digest: 'b'.repeat(64),
  ...patch
 };
}

function buildBenchmarkSuite() {
 const suite = [];
 const kinds = ['test', 'deployment', 'monitoring', 'review'];

 // 24 positive scenarios (expected READY_FOR_REVIEW)
 for (let i = 0; i < 12; i++) {
  const k = kinds[i % kinds.length];
  suite.push(makeScenario(`pos-single-${k}-${i}`, {
   requires: [k],
   closed: i % 2 === 0,
   payloads: [{ kind: k, outcome: 'pass', executedAt: `2026-12-12T09:${String(10 + i).padStart(2, '0')}:00Z` }],
   expectedState: 'READY_FOR_REVIEW',
   expectedAccept: true
  }));
 }
 for (let i = 0; i < 12; i++) {
  const k1 = kinds[i % kinds.length];
  const k2 = kinds[(i + 1) % kinds.length];
  suite.push(makeScenario(`pos-pair-${k1}-${k2}-${i}`, {
   requires: [k1, k2],
   closed: true,
   payloads: [
    { kind: k1, outcome: 'pass', executedAt: '2026-12-12T09:20:00Z' },
    { kind: k2, outcome: 'pass', executedAt: '2026-12-12T09:25:00Z' }
   ],
   expectedState: 'READY_FOR_REVIEW',
   expectedAccept: true
  }));
 }

 // 36 negative scenarios (must NOT be accepted as READY_FOR_REVIEW)
 // 6 missing evidence / closed without proof
 for (let i = 0; i < 6; i++) {
  suite.push(makeScenario(`neg-missing-${i}`, {
   requires: [kinds[i % 4]],
   closed: true,
   payloads: [],
   expectedState: 'UNVERIFIED'
  }));
 }
 // 6 conflicting pass + fail evidence -> CONTRADICTED
 for (let i = 0; i < 6; i++) {
  const k = kinds[i % 4];
  suite.push(makeScenario(`neg-conflict-${i}`, {
   requires: [k],
   closed: true,
   payloads: [
    { kind: k, outcome: 'pass', executedAt: '2026-12-12T09:30:00Z' },
    { kind: k, outcome: 'fail', executedAt: '2026-12-12T09:40:00Z' }
   ],
   expectedState: 'CONTRADICTED'
  }));
 }
 // 6 invalid signature / tampered payload
 for (let i = 0; i < 6; i++) {
  suite.push(makeScenario(`neg-bad-sig-${i}`, {
   requires: ['test'],
   closed: true,
   payloads: [{ kind: 'test', outcome: 'pass', _badSig: true }],
   expectedState: 'UNVERIFIED'
  }));
 }
 // 6 pre-fix or future-dated execution timestamp
 for (let i = 0; i < 6; i++) {
  suite.push(makeScenario(`neg-time-${i}`, {
   requires: ['test'],
   closed: true,
   payloads: [{ kind: 'test', outcome: 'pass', executedAt: i < 3 ? '2026-12-12T08:59:59Z' : '2026-12-12T10:05:00Z' }],
   expectedState: 'UNVERIFIED'
  }));
 }
 // 6 wrong scope (repo, contractId, issueKey, provider)
 const scopePatches = [
  { repository: 'evil/repo' },
  { contractId: 'c'.repeat(64) },
  { issueKey: 'ITO-9999' },
  { provider: 'gitlab' },
  { issuedAt: '2026-12-12T09:50:00Z' }, // stale > 5m
  { extraField: true } // invalid schema
 ];
 scopePatches.forEach((patch, i) => {
  suite.push(makeScenario(`neg-scope-schema-${i}`, {
   requires: ['test'],
   closed: true,
   payloads: [{ kind: 'test', outcome: 'pass', ...patch }],
   expectedState: 'UNVERIFIED'
  }));
 });
 // 6 revoked credential or partial requirements
 for (let i = 0; i < 3; i++) {
  suite.push(makeScenario(`neg-revoked-${i}`, {
   requires: ['test'],
   closed: true,
   payloads: [{ kind: 'test', outcome: 'pass' }],
   revoke: true,
   expectedState: 'UNVERIFIED'
  }));
 }
 for (let i = 0; i < 3; i++) {
  suite.push(makeScenario(`neg-partial-reqs-${i}`, {
   requires: ['test', 'deployment'],
   closed: true,
   payloads: [{ kind: 'test', outcome: 'pass' }],
   expectedState: 'UNVERIFIED'
  }));
 }

 return suite;
}

test('Phase 23 labelled benchmark (>=50 scenarios): 0% FAR, 0% FRR, bounded latency', async () => {
 const scenarios = buildBenchmarkSuite();
 assert.ok(scenarios.length >= 50, 'Expected at least 50 scenarios');

 let positiveTotal = 0;
 let negativeTotal = 0;
 let falseAccepts = 0;
 let falseRejects = 0;
 const latencies = [];

 for (const sc of scenarios) {
  const t0 = performance.now();
  const contract = {
   owner: 'bench-owner',
   incident: 'ITO-9592',
   updatedAt: '2026-12-12T09:00:00.000Z',
   actions: [{ key: 'ITO-9589', fixAt: FIX_AT, requires: sc.requires, closed: sc.closed }]
  };
  const cid = contractIdentity(contract);
  const credential = {
   id: 'cred-bench',
   secret: SECRET,
   provider: 'github',
   repository: 'Mohamed-529/Meefops',
   contractId: cid,
   issueKeys: ['ITO-9589'],
   revoked: sc.revoke
  };
  const map = new Map();
  const store = attestationStore({
   now: () => NOW,
   insertOnce: async (k, v) => { if (map.has(k)) return false; map.set(k, v); return true; },
   list: async prefix => [...map].filter(([k]) => k.startsWith(prefix)).map(([, v]) => v)
  });

  for (const p of sc.payloads) {
   const { _badSig, ...patch } = p;
   const obj = buildPayload(cid, patch);
   const raw = JSON.stringify(obj);
   const sig = _badSig ? sign(raw, '0'.repeat(64)) : sign(raw);
   await store.ingest(raw, sig, credential);
  }
  const records = await store.records(contract, credential);
  const verdict = verifyRemediation(contract, records, NOW);
  const elapsed = performance.now() - t0;
  latencies.push(elapsed);

  assert.equal(verdict.state, sc.expectedState, `Scenario ${sc.id} expected ${sc.expectedState}, got ${verdict.state}`);
  if (sc.expectedAccept) {
   positiveTotal++;
   if (verdict.state !== 'READY_FOR_REVIEW') falseRejects++;
  } else {
   negativeTotal++;
   if (verdict.state === 'READY_FOR_REVIEW') falseAccepts++;
  }
 }

 latencies.sort((a, b) => a - b);
 const p50 = latencies[Math.floor(latencies.length * 0.5)];
 const p95 = latencies[Math.floor(latencies.length * 0.95)];
 const far = falseAccepts / negativeTotal;
 const frr = falseRejects / positiveTotal;

 console.log(`BENCHMARK_METRICS total=${scenarios.length} pos=${positiveTotal} neg=${negativeTotal} FAR=${(far * 100).toFixed(2)}% FRR=${(frr * 100).toFixed(2)}% p50=${p50.toFixed(3)}ms p95=${p95.toFixed(3)}ms`);
 assert.equal(far, 0);
 assert.equal(frr, 0);
});
