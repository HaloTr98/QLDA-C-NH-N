# Security Specification — CRM Quản Lý Dự Án Media

## 1. Data Invariants
1. **Strict Single-Tenant Isolation**: Every document in `/users/{userId}/mediaJobs/{jobId}`, `/users/{userId}/meta/{metaId}`, and `/users/{userId}/notes/{noteId}` belongs strictly to `{userId}` and must satisfy `request.auth.uid == userId`, `request.auth.token.email_verified == true`, and `data.ownerId == request.auth.uid`.
2. **No Cross-User Access**: No user can read, list, create, update, or delete another user's CRM records, revenue data, client contacts, or notes.
3. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` can never be altered after document creation; `createdAt` on create and `updatedAt` on create/update must strictly equal `request.time`.
4. **Volumetric & Enum Bounds**: All strings enforce strict `.size()` bounds matching `firebase-blueprint.json`; `status` and `mediaType` must match exact allowlists; financial amounts must be finite numbers within bounded ranges.
5. **Path Variable Hardening**: Every single-document path ID (`userId`, `jobId`, `metaId`, `noteId`) must match `^[a-zA-Z0-9_\-]+$` and length `<= 128`.
6. **Zero Shadow Fields**: Document creation enforces `keys().hasAll(...) && keys().hasOnly(...)` and updates enforce explicit action-based `affectedKeys().hasOnly(...)`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Unauthenticated Read**: `GET /users/uid1/mediaJobs/job1` with `auth = null`.
2. **Unverified Email Write**: `CREATE /users/uid1/mediaJobs/job1` where `auth.token.email_verified = false`.
3. **Cross-Tenant Read**: `GET /users/uid1/mediaJobs/job1` authenticated as `uid2`.
4. **Cross-Tenant List**: `LIST /users/uid1/mediaJobs` authenticated as `uid2`.
5. **Identity Spoofing on Create**: `CREATE /users/uid1/mediaJobs/job1` as `uid1` with `ownerId: "uid2"`.
6. **Shadow Field Injection**: `CREATE /users/uid1/mediaJobs/job1` with extra ghost key `isAdmin: true`.
7. **ID Poisoning**: `CREATE /users/uid1/mediaJobs/bad..id$with/junk` with non-matching ID regex.
8. **Oversized String Exhaustion**: `CREATE /users/uid1/mediaJobs/job1` with `name.length = 500` (> 200 max).
9. **Invalid Status Enum**: `UPDATE /users/uid1/mediaJobs/job1` setting `status: "Hacked"`.
10. **Immutable Field Tampering**: `UPDATE /users/uid1/mediaJobs/job1` attempting to modify `createdAt` or `ownerId`.
11. **Client-Forged Timestamp**: `CREATE /users/uid1/mediaJobs/job1` with `createdAt: Timestamp(2020-01-01)` instead of `request.time`.
12. **Type/Value Poisoning on Update**: `UPDATE /users/uid1/mediaJobs/job1` setting `quoteAmount: "1000000"` (string instead of number) or negative `-500000`.
