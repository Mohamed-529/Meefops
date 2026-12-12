import {createHmac, randomBytes} from 'node:crypto';
import {contractIdentity} from './attestation-store.js';

const PROVIDERS = new Set(['github', 'bitbucket', 'gitlab']);
const REPO_RE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
export const credentialKey = id => 'proof-credential:v1:' + id;

function publicMeta(record) {
 if (!record || typeof record !== 'object') return { configured: false };
 return {
  configured: true,
  id: record.id,
  provider: record.provider,
  repository: record.repository,
  contractId: record.contractId,
  issueKeys: Array.isArray(record.issueKeys) ? record.issueKeys : [],
  createdAt: record.createdAt || null,
  rotatedAt: record.rotatedAt || null,
  revoked: record.revoked === true,
  revokedAt: record.revokedAt || null
 };
}

function validateRepoInput(input) {
 const provider = typeof input?.provider === 'string' ? input.provider.trim().toLowerCase() : '';
 const repository = typeof input?.repository === 'string' ? input.repository.trim() : '';
 if (!PROVIDERS.has(provider)) throw new Error('Unsupported CI/CD provider');
 if (!REPO_RE.test(repository) || repository.length > 200) throw new Error('Invalid repository identifier');
 return { provider, repository };
}

export function deriveContractSecret(masterKey, contractId, credentialId) {
 if (typeof masterKey !== 'string' || masterKey.length < 32) throw new Error('Master key required');
 return createHmac('sha256', masterKey).update(contractId + ':' + credentialId, 'utf8').digest('hex');
}

export function credentialService({
 getContract,
 getSecret,
 setSecret,
 now = Date.now,
 masterKey = () => process.env.MEEFOPS_PROOF_MASTER_KEY,
 generateSecret = (contractId, credentialId) => {
  const mk = typeof masterKey === 'function' ? masterKey() : masterKey;
  return typeof mk === 'string' && mk.length >= 32
   ? deriveContractSecret(mk, contractId, credentialId)
   : randomBytes(32).toString('hex');
 },
 generateId = () => 'cred-' + randomBytes(8).toString('hex')
}) {
 async function requireOwnedContract(context) {
  if (!context?.accountId || typeof context.accountId !== 'string') throw new Error('Authentication required');
  const contract = await getContract(context);
  if (!contract || contract.owner !== context.accountId) throw new Error('Saved remediation contract required');
  const contractId = contractIdentity(contract);
  const issueKeys = contract.actions.map(a => a.key);
  return { contract, contractId, issueKeys };
 }

 return {
  async status(context) {
   const { contractId } = await requireOwnedContract(context);
   const existing = await getSecret(credentialKey(contractId));
   return { contractId, ...publicMeta(existing) };
  },

  async provision(context, input) {
   const { contractId, issueKeys } = await requireOwnedContract(context);
   const { provider, repository } = validateRepoInput(input);
   const ts = new Date(now()).toISOString();
   const id = generateId();
   const secret = generateSecret(contractId, id);
   if (typeof secret !== 'string' || secret.length < 32) throw new Error('Weak secret rejected');
   const record = {
    id,
    secret,
    provider,
    repository,
    contractId,
    issueKeys,
    createdAt: ts,
    rotatedAt: null,
    revoked: false,
    revokedAt: null
   };
   await setSecret(credentialKey(contractId), record);
   // Never return the secret to UI or logs; return metadata only.
   return publicMeta(record);
  },

  async rotate(context) {
   const { contractId, issueKeys } = await requireOwnedContract(context);
   const existing = await getSecret(credentialKey(contractId));
   if (!existing || typeof existing !== 'object') throw new Error('No existing credential to rotate');
   const ts = new Date(now()).toISOString();
   const id = generateId();
   const secret = generateSecret(contractId, id);
   if (typeof secret !== 'string' || secret.length < 32) throw new Error('Weak secret rejected');
   const record = {
    id,
    secret,
    provider: existing.provider,
    repository: existing.repository,
    contractId,
    issueKeys,
    createdAt: existing.createdAt || ts,
    rotatedAt: ts,
    revoked: false,
    revokedAt: null
   };
   await setSecret(credentialKey(contractId), record);
   return publicMeta(record);
  },

  async revoke(context) {
   const { contractId } = await requireOwnedContract(context);
   const existing = await getSecret(credentialKey(contractId));
   if (!existing || typeof existing !== 'object') throw new Error('No existing credential to revoke');
   const ts = new Date(now()).toISOString();
   const record = {
    ...existing,
    secret: '',
    revoked: true,
    revokedAt: ts
   };
   await setSecret(credentialKey(contractId), record);
   return publicMeta(record);
  }
 };
}
