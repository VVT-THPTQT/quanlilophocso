/**
 * Security Rules Verification Suite (Phase 0 TDD Specification)
 * Validates the 12 "Dirty Dozen" adversarial payloads defined in security_spec.md
 * against firestore.rules when executed under @firebase/rules-unit-testing.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Shard Read',
    operation: 'get',
    path: '/workspaces/thpt-quocthai-11a2/shards/core',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified Admin Email Spoof',
    operation: 'get',
    path: '/workspaces/thpt-quocthai-11a2/shards/core',
    auth: { uid: 'spoof-uid', email: 'votrietqt@gmail.com', email_verified: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Shadow Field Injection on User Profile',
    operation: 'create',
    path: '/users/user-1',
    auth: { uid: 'user-1', email: 'u1@example.com', email_verified: true },
    payload: {
      uid: 'user-1',
      email: 'u1@example.com',
      displayName: 'User One',
      role: 'viewer',
      isAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Self-Escalation to Admin Role on Profile Update',
    operation: 'update',
    path: '/users/user-1',
    auth: { uid: 'user-1', email: 'u1@example.com', email_verified: true },
    payload: { role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Cross-User PII Snooping',
    operation: 'get',
    path: '/users/user-2',
    auth: { uid: 'user-1', email: 'u1@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Unauthorized Admin Creation',
    operation: 'create',
    path: '/admins/user-1',
    auth: { uid: 'user-1', email: 'u1@example.com', email_verified: true },
    payload: { uid: 'user-1', email: 'u1@example.com', grantedBy: 'user-1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'ID Poisoning Attack',
    operation: 'create',
    path: '/workspaces/thpt-quocthai-11a2/shards/bad$id.poison',
    auth: { uid: 'admin-uid', email: 'votrietqt@gmail.com', email_verified: true },
    payload: { shardId: 'bad$id.poison', workspaceId: 'thpt-quocthai-11a2', domain: 'core' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Client-Spoofed Timestamp on Shard Create',
    operation: 'create',
    path: '/workspaces/thpt-quocthai-11a2/shards/core',
    auth: { uid: 'admin-uid', email: 'votrietqt@gmail.com', email_verified: true },
    payload: {
      shardId: 'core',
      workspaceId: 'thpt-quocthai-11a2',
      domain: 'core',
      ownerId: 'admin-uid',
      ownerEmail: 'votrietqt@gmail.com',
      data: {},
      itemCount: 0,
      updatedBy: 'admin-uid',
      updatedByEmail: 'votrietqt@gmail.com',
      clientTimestamp: 1700000000000,
      createdAt: '2020-01-01T00:00:00Z',
      updatedAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Immutable Owner Hijack on Shard Update',
    operation: 'update',
    path: '/workspaces/thpt-quocthai-11a2/shards/core',
    auth: { uid: 'officer-1', email: 'officer@example.com', email_verified: true },
    payload: { ownerId: 'officer-1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Ghost Field / Shadow Update on SyncShard',
    operation: 'update',
    path: '/workspaces/thpt-quocthai-11a2/shards/core',
    auth: { uid: 'admin-uid', email: 'votrietqt@gmail.com', email_verified: true },
    payload: { bypass: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Member Access to Private Accounts Shard',
    operation: 'get',
    path: '/workspaces/thpt-quocthai-11a2/shards/accounts',
    auth: { uid: 'officer-1', email: 'officer@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Blanket List Scraping by Stranger',
    operation: 'list',
    path: '/workspaces/thpt-quocthai-11a2/shards',
    auth: { uid: 'stranger-1', email: 'stranger@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
];
