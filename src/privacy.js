import {createHash} from 'node:crypto';
import {contractIdentity} from './attestation-store.js';

export const RETENTION_DAYS = 30;
export const RETENTION_MS = RETENTION_DAYS * 86400000;
const ownerPrefix = accountId => 'contract:v1:' + createHash('sha256').update(accountId).digest('hex') + ':';

// Delete only the exact contract namespace obtained from server-side ownership lookup.
// Remove the signing credential first (blocking concurrent ingestion), drain evidence
// in bounded batches, then verify no late concurrent write remained.
export async function eraseContractEvidence(contract, { deleteSecret, listKeys, deleteKey }) {
 const id = contractIdentity(contract);
 const prefix = 'proof:v1:' + id + ':';
 await deleteSecret('proof-credential:v1:' + id);
 let removed = 0;
 for (let batch = 0; batch < 100; batch++) {
  const keys = await listKeys(prefix, 100);
  if (!Array.isArray(keys) || keys.length > 100 || keys.some(k => typeof k !== 'string' || !k.startsWith(prefix))) throw Error('Invalid deletion scope');
  if (!keys.length) {
   // Concurrency double-check: ensure no in-flight write landed right before secret deletion.
   const late = await listKeys(prefix, 10);
   if (!Array.isArray(late) || late.some(k => typeof k !== 'string' || !k.startsWith(prefix))) throw Error('Invalid deletion scope');
   if (!late.length) return { removed };
   for (const key of late) { await deleteKey(key); removed++; }
   continue;
  }
  for (const key of keys) { await deleteKey(key); removed++; }
 }
 throw Error('Deletion incomplete; retry');
}

// Purge historical attestations older than retention window (default 30 days).
export async function purgeExpiredEvidence(contract, { listEntries, deleteKey, now = Date.now, maxAgeMs = RETENTION_MS }) {
 const id = contractIdentity(contract);
 const prefix = 'proof:v1:' + id + ':';
 const cutoff = now() - maxAgeMs;
 let purged = 0;
 const entries = await listEntries(prefix, 500);
 if (!Array.isArray(entries) || entries.length > 500) throw Error('Invalid retention scan');
 for (const entry of entries) {
  if (!entry || typeof entry.key !== 'string' || !entry.key.startsWith(prefix)) throw Error('Invalid deletion scope');
  const ts = Date.parse(entry.value?.receivedAt || entry.value?.executedAt || '');
  if (!Number.isFinite(ts) || ts < cutoff) {
   await deleteKey(entry.key);
   purged++;
  }
 }
 return { purged };
}

// Account-wide deletion: erase every saved contract, signing secret, and attestation owned by accountId.
export async function eraseAccountData(accountId, { listEntries, deleteSecret, listKeys, deleteKey }) {
 if (typeof accountId !== 'string' || !accountId || accountId.length > 256) throw Error('Authentication required');
 const prefix = ownerPrefix(accountId);
 let contractsRemoved = 0;
 let evidenceRemoved = 0;
 for (let batch = 0; batch < 50; batch++) {
  const entries = await listEntries(prefix, 100);
  if (!Array.isArray(entries) || entries.length > 100 || entries.some(e => typeof e?.key !== 'string' || !e.key.startsWith(prefix))) throw Error('Invalid deletion scope');
  if (!entries.length) return { contractsRemoved, evidenceRemoved };
  for (const entry of entries) {
   if (entry.value && entry.value.owner !== accountId) throw Error('Ownership mismatch');
   if (entry.value) {
    const res = await eraseContractEvidence(entry.value, { deleteSecret, listKeys, deleteKey });
    evidenceRemoved += res.removed;
   }
   await deleteKey(entry.key);
   contractsRemoved++;
  }
 }
 throw Error('Account deletion incomplete; retry');
}

// Uninstall lifecycle cleanup: drain all installation contracts, secrets, and orphaned proofs.
export async function eraseInstallationData({ listEntries, deleteSecret, listKeys, deleteKey }) {
 let contractsRemoved = 0;
 let evidenceRemoved = 0;
 for (let batch = 0; batch < 50; batch++) {
  const entries = await listEntries('contract:v1:', 100);
  if (!Array.isArray(entries) || entries.length > 100) throw Error('Invalid uninstall scan');
  if (!entries.length) break;
  for (const entry of entries) {
   if (typeof entry?.key !== 'string' || !entry.key.startsWith('contract:v1:')) throw Error('Invalid deletion scope');
   if (entry.value) {
    const res = await eraseContractEvidence(entry.value, { deleteSecret, listKeys, deleteKey });
    evidenceRemoved += res.removed;
   }
   await deleteKey(entry.key);
   contractsRemoved++;
  }
 }
 for (let batch = 0; batch < 50; batch++) {
  const orphans = await listKeys('proof:v1:', 100);
  if (!Array.isArray(orphans) || orphans.length > 100) throw Error('Invalid uninstall scan');
  if (!orphans.length) break;
  for (const key of orphans) {
   if (typeof key !== 'string' || !key.startsWith('proof:v1:')) throw Error('Invalid deletion scope');
   await deleteKey(key);
   evidenceRemoved++;
  }
 }
 return { contractsRemoved, evidenceRemoved };
}
