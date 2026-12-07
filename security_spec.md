# AttritionLens Firestore Security Specification

## 1. Data Invariants

1. **Zero-Trust Default Deny**: Every document path not explicitly matched is denied (`allow read, write: if false`).
2. **Verified Identity Ownership**: Both `/savedViews/{viewId}` and `/actionItems/{itemId}` require `request.auth != null && request.auth.token.email_verified == true`, and `ownerId` MUST strictly equal `request.auth.uid` on create, read, list, update, and delete.
3. **Zero PII Storage**: Neither collection stores employee names, emails, phone numbers, or individual-level employee records—only aggregate workforce metrics and team-level retention initiatives.
4. **Immutable Ownership & Temporal Integrity**: `ownerId` and `createdAt` are immutable after creation; `createdAt == request.time` on create and `updatedAt == request.time` on create and update.
5. **Strict Schema & Volumetric Bounds**: All document keys must match the exact allowlist (`hasAll` + `hasOnly`), every string enforces explicit min/max `.size()` matching `firebase-blueprint.json`, numeric metrics enforce valid ranges, and document IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars).
6. **Action-Based Updates & Terminal State Locking**:
   - `savedViews` updates may ONLY modify `['name', 'notes', 'updatedAt']`.
   - `actionItems` updates may ONLY modify `['status', 'updatedAt']`, and once `existing().status == 'completed'`, all further updates are denied (terminal state lock).
7. **Server-Enforced List Queries**: `allow list` explicitly checks `existing().ownerId == request.auth.uid`, never delegating filtering trust to the client.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Vector | Target Collection | Malicious Payload / Operation | Expected Result |
|---|--------------|-------------------|-------------------------------|-----------------|
| 1 | Unauthenticated Read | `/savedViews/view_001` | `GET` with `auth = null` | `PERMISSION_DENIED` |
| 2 | Unverified Email Write | `/savedViews/view_002` | `CREATE` with `email_verified = false` | `PERMISSION_DENIED` |
| 3 | Identity Spoofing | `/savedViews/view_003` | `CREATE` with `ownerId: "victim-uid"` while signed in as `"attacker-uid"` | `PERMISSION_DENIED` |
| 4 | Cross-User Read | `/savedViews/view_001` | `GET` by `"other-uid"` on doc owned by `"user-a"` | `PERMISSION_DENIED` |
| 5 | Unscoped Collection Scraping | `/savedViews` | `LIST` query without `where('ownerId', '==', uid)` | `PERMISSION_DENIED` |
| 6 | Shadow / Ghost Field Injection | `/savedViews/view_004` | `CREATE` with extra field `isAdmin: true` | `PERMISSION_DENIED` |
| 7 | Document ID Poisoning | `/savedViews/../../etc/passwd` or 200-char ID | `CREATE` with invalid document ID | `PERMISSION_DENIED` |
| 8 | Denial-of-Wallet Oversized String | `/savedViews/view_005` | `CREATE` with `notes` length 5000 chars (`> 500`) | `PERMISSION_DENIED` |
| 9 | Client Timestamp Forgery | `/savedViews/view_006` | `CREATE` with `createdAt` != `request.time` | `PERMISSION_DENIED` |
| 10 | Immutable Field Tampering | `/savedViews/view_001` | `UPDATE` attempting to change `ownerId` or `attritionRate` | `PERMISSION_DENIED` |
| 11 | Value Poisoning on Allowed Update Field | `/actionItems/act_001` | `UPDATE` setting `status: "hacked_state"` (not in enum) | `PERMISSION_DENIED` |
| 12 | Terminal State Mutation | `/actionItems/act_done` | `UPDATE` changing `status` from `'completed'` back to `'in_progress'` | `PERMISSION_DENIED` |
