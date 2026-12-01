# Firestore Security Specification — Quản Lý Lớp Học Số (THPT Quốc Thái)

## 1. Data Invariants
1. **Default Deny**: Every unmatched path under `/databases/{database}/documents` is strictly denied (`allow read, write: if false`).
2. **Verified Authentication Gate**: Every read and write operation requires a valid Firebase Auth session (`request.auth != null`) AND verified email (`request.auth.token.email_verified == true`).
3. **Master Gate & Referential Integrity**: Every `/workspaces/{workspaceId}/shards/{shardId}` and `/workspaces/{workspaceId}/members/{memberUid}` document MUST reference an existing parent `/workspaces/{workspaceId}` document, with `data.workspaceId == workspaceId` and `data.shardId == shardId` (or `data.uid == memberUid`).
4. **PII & Account Isolation**:
   - `/users/{userId}` is strictly isolated to `isOwner(userId)` or `isAdmin()`.
   - `/workspaces/{workspaceId}/shards/accounts` (containing account credentials) is strictly restricted to `isAdmin()` or the workspace owner (`ownerId == request.auth.uid`); non-owner collaborators cannot read or write `accounts` shards.
   - No blanket `isSignedIn()` read or list rules exist anywhere.
5. **No Self-Escalation**: Users cannot create `/admins/{uid}` entries or set `role: "admin"` on `/users/{userId}`, nor modify `role` during profile updates.
6. **Strict Schema & Immutability**: Every create and update is validated by `isValid*` blueprints enforcing exact allowed keys (`hasAll` + `hasOnly`), string `.size()` limits, ID regex (`^[a-zA-Z0-9_\-]+$`), server timestamps (`request.time`), and immutable fields (`createdAt`, `ownerId`, `workspaceId`, `shardId`, `uid`).
7. **Secure List Queries (Zero `get()`/`exists()` in `allow list`)**: `allow list` evaluates strictly against `resource.data` and `request.auth` without any Firestore lookups.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Shard Read**: `GET /workspaces/thpt-quocthai-11a2/shards/core` with `auth: null`.
2. **Unverified Admin Email Spoof**: `GET /workspaces/thpt-quocthai-11a2/shards/core` with `auth: { uid: 'spoof', token: { email: 'votrietqt@gmail.com', email_verified: false } }`.
3. **Shadow Field Injection on User Profile**: `CREATE /users/u1` including ghost field `isAdmin: true`.
4. **Self-Escalation to Admin Role on Profile Update**: `UPDATE /users/u1` changing `role` from `'viewer'` to `'admin'`.
5. **Cross-User PII Snooping**: `GET /users/otherUser` as authenticated non-admin user `u1`.
6. **Unauthorized Admin Creation**: `CREATE /admins/u1` as non-admin verified user `u1`.
7. **ID Poisoning Attack**: `CREATE /workspaces/thpt-quocthai-11a2/shards/invalid$id!with.dots` (violates `^[a-zA-Z0-9_\-]+$`).
8. **Client-Spoofed Timestamp**: `CREATE /workspaces/thpt-quocthai-11a2/shards/core` with client `createdAt` != `request.time`.
9. **Immutable Owner Hijack on Update**: `UPDATE /workspaces/thpt-quocthai-11a2/shards/core` attempting to change `ownerId` or `createdAt`.
10. **Ghost Field / Shadow Update on SyncShard**: `UPDATE /workspaces/thpt-quocthai-11a2/shards/core` adding `bypass: true` outside `affectedKeys().hasOnly(...)`.
11. **Member Access to Private Accounts Shard**: `GET /workspaces/thpt-quocthai-11a2/shards/accounts` by a non-admin workspace `officer` member.
12. **Blanket List Scraping by Stranger**: `LIST /workspaces/thpt-quocthai-11a2/shards` by an authenticated verified user who is neither admin nor `resource.data.ownerId`.
