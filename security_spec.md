# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Identity Integrity**: Every student-authored record (`complaints`, `campusProblems`, `clearanceRequests`, `documentRequests`, `lostFoundItems`) must carry `uid == request.auth.uid` on creation and preserve `uid` as immutable thereafter.
2. **PII Isolation**: `/users/{userId}` contains email, phone, and student ID. Only the document owner (`userId == request.auth.uid`) or a verified administrator may read or update that profile. Non-owners cannot `get` or `list` `/users`.
3. **No Self-Assigned Roles**: Users registering a profile in `/users/{userId}` are strictly constrained to `role == 'student'` unless they are the verified bootstrap administrator, created by a verified administrator, or atomically accepting a pending `/adminInvites/{inviteCode}` matching their verified Google email while creating `/admins/{userId}` (`existsAfter`). Role elevations to `staff`, `department`, or `admin` are strictly controlled via `/admins/{userId}`, `/adminInvites/{inviteCode}`, and `/staffRoles/{userId}`.
4. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps on document writes must equal `request.time`. `createdAt` is immutable after creation.
5. **Terminal State Locking**: Once a complaint reaches `closed`, a campus problem reaches `closed`, a clearance request reaches `approved` or `rejected`, or a document request reaches `collected` or `rejected`, non-admin users cannot mutate the record.
6. **Strict Schema Enforcement**: Every `create` validates exact `keys().hasAll(...)` and `keys().hasOnly(...)` sets plus explicit `.size()` and regex bounds. Every `update` validates `isValidEntity(incoming())` and `affectedKeys().hasOnly(...)`.
7. **Secure List Queries**: No blanket `allow list: if isSignedIn();`. List queries validate `resource.data` directly (owner match, published status, or verified admin token/role).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Role Escalation on Registration**: Student creates `/users/{myUid}` with `{ role: "admin" }`. Expected: `PERMISSION_DENIED`.
2. **Profile Role Tampering on Update**: Student updates `/users/{myUid}` changing `role` from `"student"` to `"staff"`. Expected: `PERMISSION_DENIED`.
3. **PII Cross-Read Attack**: Student A calls `getDoc(doc(db, 'users', studentBUid))`. Expected: `PERMISSION_DENIED`.
4. **Admin Email Spoof (Unverified Email)**: Request with `token.email == 'israelayale01@gmail.com'` and `token.email_verified == false`. Expected: `PERMISSION_DENIED`.
5. **Identity Spoofing on Complaint**: Student A creates `/complaints/{id}` with `uid: studentBUid`. Expected: `PERMISSION_DENIED`.
6. **Shadow Field Injection**: Student creates `/complaints/{id}` with valid fields plus `isEscalatedByAdmin: true`. Expected: `PERMISSION_DENIED`.
7. **Value Poisoning on Update**: Student updates `/complaints/{id}` setting `subject` to a 5,000-character string. Expected: `PERMISSION_DENIED`.
8. **State Shortcutting on Clearance**: Student creates `/clearanceRequests/{id}` with `libraryStatus: "approved"`, `status: "approved"`. Expected: `PERMISSION_DENIED`.
9. **Terminal State Re-opening**: Student updates a `closed` complaint back to `submitted`. Expected: `PERMISSION_DENIED`.
10. **Timestamp Backdating**: Student creates `/documentRequests/{id}` with client-forged `createdAt` instead of `request.time`. Expected: `PERMISSION_DENIED`.
11. **Path ID Poisoning**: Client writes to `/complaints/` with a 200-char ID containing `$` or `/`. Expected: `PERMISSION_DENIED`.
12. **Unauthorized Announcement Publishing**: Student creates a document in `/announcements/{id}`. Expected: `PERMISSION_DENIED`.
