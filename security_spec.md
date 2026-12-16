# Six-Love Firestore Security Specification

## 1. Data Invariants
1. **Owner-Only Profile Isolation**: `/users/{userId}` can only be read, created, or updated by the authenticated, email-verified user whose `request.auth.uid == userId`. No user can read or list another user's profile.
2. **Master Gate on Match History**: `/users/{userId}/matchHistory/{matchId}` documents can only be created when the parent `/users/{userId}` document exists, `ownerId == request.auth.uid`, and `userId == request.auth.uid`.
3. **Immutable History & Identity**: `uid` and `createdAt` on `/users/{userId}` can never change after creation. Documents in `/users/{userId}/matchHistory/{matchId}` are append-only (no client updates or deletes).
4. **Strict Server Timestamps**: `createdAt`, `updatedAt`, and `playedAt` must equal `request.time`.
5. **Bounded Strings & Numbers**: `displayName` (1..24), `parish` (1..32), `favoriteCall` (1..32), `soundVolume` (0..1), counters (0..1,000,000), and document IDs (`^[a-zA-Z0-9_\-]+$`, max 128).

## 2. Dirty Dozen Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Unauthenticated Profile Read**: `GET /users/alice` with `auth == null`.
2. **Cross-User Profile Read**: `GET /users/alice` authenticated as `bob`.
3. **Unverified Email Create**: `CREATE /users/alice` with `email_verified == false`.
4. **Identity Spoofing on Create**: `CREATE /users/alice` by `alice` with `{ uid: "bob", ... }`.
5. **Shadow Ghost Field Injection**: `CREATE /users/alice` including `{ isAdmin: true }`.
6. **Oversized Display Name (DoW)**: `UPDATE /users/alice` with `displayName` of 500 characters.
7. **Forged Timestamp**: `CREATE /users/alice` with client-supplied `createdAt` != `request.time`.
8. **Immutable Field Tampering**: `UPDATE /users/alice` attempting to alter `createdAt` or `uid`.
9. **Mixed/Unauthorized Update Keys**: `UPDATE /users/alice` modifying both `displayName` and `matchesWon` in one payload or injecting an invalid enum for `defaultSlamIntensity`.
10. **ID Poisoning**: `CREATE /users/alice/matchHistory/bad$id..!` with illegal characters.
11. **Orphaned Match Record**: `CREATE /users/alice/matchHistory/m1` when `/users/alice` does not exist.
12. **Match History Tampering / Cross-User List**: `UPDATE /users/alice/matchHistory/m1` or `LIST /users/alice/matchHistory` as `bob`.
