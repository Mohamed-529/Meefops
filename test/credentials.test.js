import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {credentialService, credentialKey, deriveContractSecret} from '../src/credentials.js';
import {validateAttestation} from '../src/attestation.js';

const nowMs = Date.parse('2026-12-12T10:00:00Z');
const contract = {
 owner: 'user-1',
 incident: 'ITO-9592',
 updatedAt: '2026-12-12T09:00:00.000Z',
 actions: [{ key: 'ITO-9589', fixAt: '2026-12-10T10:00:00.000Z', requires: ['test'], pages: [] }]
};
const ctx = { accountId: 'user-1', extension: { issue: { key: 'ITO-9592' } } };

function setup(masterKey) {
 const secrets = new Map();
 const service = credentialService({
  getContract: async c => (c.accountId === contract.owner ? contract : null),
  getSecret: async k => secrets.get(k),
  setSecret: async (k, v) => { secrets.set(k, v); },
  now: () => nowMs,
  masterKey: () => masterKey
 });
 return { service, secrets };
}

test('provision stores encrypted secret and never leaks secret in any return value', async () => {
 const { service, secrets } = setup('m'.repeat(64));
 const initial = await service.status(ctx);
 assert.equal(initial.configured, false);
 assert.equal(initial.secret, undefined);

 const created = await service.provision(ctx, { provider: 'github', repository: 'Mohamed-529/Meefops' });
 assert.equal(created.configured, true);
 assert.equal(created.revoked, false);
 assert.equal(created.secret, undefined);
 assert.equal(created.oneTimeSecret, undefined);

 const status = await service.status(ctx);
 assert.equal(status.configured, true);
 assert.equal(status.provider, 'github');
 assert.equal(status.repository, 'Mohamed-529/Meefops');
 assert.equal(status.secret, undefined);

 const stored = secrets.get(credentialKey(created.contractId));
 assert.equal(stored.secret, deriveContractSecret('m'.repeat(64), created.contractId, created.id));
});

test('rotation invalidates old secret and issues a valid new secret', async () => {
 const { service, secrets } = setup();
 const created = await service.provision(ctx, { provider: 'github', repository: 'Mohamed-529/Meefops' });
 const oldSecret = secrets.get(credentialKey(created.contractId)).secret;
 const rotated = await service.rotate(ctx);
 assert.notEqual(rotated.id, created.id);
 assert.ok(rotated.rotatedAt);
 assert.equal(rotated.secret, undefined);

 const stored = secrets.get(credentialKey(created.contractId));
 assert.notEqual(stored.secret, oldSecret);
 const payload = JSON.stringify({
  version: 1, id: 'a1', provider: 'github', repository: 'Mohamed-529/Meefops',
  issueKey: 'ITO-9589', contractId: created.contractId, commit: 'a'.repeat(40),
  runId: 'run-1', kind: 'test', outcome: 'pass',
  executedAt: '2026-12-12T09:59:00Z', issuedAt: '2026-12-12T10:00:00Z',
  nonce: 'n-rot-1', environment: 'ci', digest: 'b'.repeat(64)
 });
 const oldSig = 'sha256=' + createHmac('sha256', oldSecret).update(payload).digest('hex');
 const newSig = 'sha256=' + createHmac('sha256', stored.secret).update(payload).digest('hex');
 assert.equal(validateAttestation(payload, oldSig, stored, nowMs).code, 'INVALID_SIGNATURE');
 assert.equal(validateAttestation(payload, newSig, stored, nowMs).ok, true);
});

test('revocation clears secret and immediately blocks attestation validation', async () => {
 const { service, secrets } = setup();
 const created = await service.provision(ctx, { provider: 'github', repository: 'Mohamed-529/Meefops' });
 const oldSecret = secrets.get(credentialKey(created.contractId)).secret;
 const revoked = await service.revoke(ctx);
 assert.equal(revoked.revoked, true);
 assert.ok(revoked.revokedAt);
 assert.equal(revoked.secret, undefined);

 const stored = secrets.get(credentialKey(created.contractId));
 assert.equal(stored.secret, '');
 assert.equal(stored.revoked, true);

 const payload = JSON.stringify({
  version: 1, id: 'a2', provider: 'github', repository: 'Mohamed-529/Meefops',
  issueKey: 'ITO-9589', contractId: created.contractId, commit: 'a'.repeat(40),
  runId: 'run-2', kind: 'test', outcome: 'pass',
  executedAt: '2026-12-12T09:59:00Z', issuedAt: '2026-12-12T10:00:00Z',
  nonce: 'n-rev-1', environment: 'ci', digest: 'b'.repeat(64)
 });
 const sig = 'sha256=' + createHmac('sha256', oldSecret).update(payload).digest('hex');
 assert.equal(validateAttestation(payload, sig, stored, nowMs).code, 'INVALID_CREDENTIAL');
});

test('non-owner and invalid provider/repo are rejected', async () => {
 const { service } = setup();
 await assert.rejects(() => service.provision({ accountId: 'other-user' }, { provider: 'github', repository: 'a/b' }), /contract required/i);
 await assert.rejects(() => service.provision(ctx, { provider: 'jenkins', repository: 'a/b' }), /provider/i);
 await assert.rejects(() => service.provision(ctx, { provider: 'github', repository: 'invalid repo' }), /repository/i);
});
