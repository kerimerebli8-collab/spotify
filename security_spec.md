# Security Specification — Mənim Musiqim

## 1. Data Invariants
1. **Strict Private Ownership**: Every document under `/users/{userId}/...` belongs solely to `userId` (`request.auth.uid == userId`), and the user must have a verified email (`request.auth.token.email_verified == true`). No cross-user reads, writes, or list queries are ever permitted.
2. **Identity Integrity**: Every document's `ownerId` (or `uid` on `UserProfile`) must equal both the `{userId}` path parameter and `request.auth.uid`, and is immutable on update.
3. **Path Variable Hardening**: All document IDs (`userId`, `docId`, `trackId`, `playlistId`, `eventId`) must match `^[a-zA-Z0-9_\-]+$` and be `<= 128` characters.
4. **Strict Key & Type Enforcement**: All writes use `keys().hasAll(...) && keys().hasOnly(...)` on `create`, and action-based `affectedKeys().hasOnly(...)` on `update`, combined with `isValid[Entity](incoming())`.
5. **Temporal Integrity**: `createdAt`, `updatedAt`, and `playedAt` must equal `request.time` on creation; `createdAt` and `playedAt` are immutable; `updatedAt` must equal `request.time` on updates.
6. **Bounded Arrays & Strings**: `Playlist.trackIds` is capped at `<= 500` items with first-element type validation; all string fields have explicit `minLength` / `maxLength` bounds to prevent Denial of Wallet attacks.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-User Track Read**: Authenticated User B attempts `get` on `/users/userA/tracks/track1` -> `PERMISSION_DENIED`.
2. **Cross-User List Query**: Authenticated User B attempts `list` on `/users/userA/tracks` -> `PERMISSION_DENIED`.
3. **Unverified Email Write**: User with `email_verified: false` attempts `create` on `/users/userA/tracks/track1` -> `PERMISSION_DENIED`.
4. **Identity Spoofing on Create**: User A attempts `create` on `/users/userA/tracks/track1` with `ownerId: "userB"` -> `PERMISSION_DENIED`.
5. **OwnerId Hijack on Update**: User A attempts `update` on `/users/userA/tracks/track1` changing `ownerId` to `"userB"` -> `PERMISSION_DENIED`.
6. **Shadow / Ghost Field Injection**: User A attempts `create` on `/users/userA/tracks/track1` with an extra field `isAdmin: true` -> `PERMISSION_DENIED`.
7. **ID Poisoning**: User A attempts `create` at `/users/userA/tracks/../../other/doc` or 500-char ID -> `PERMISSION_DENIED`.
8. **Timestamp Forgery**: User A attempts `create` on `/users/userA/tracks/track1` with a backdated `createdAt` timestamp instead of `request.time` -> `PERMISSION_DENIED`.
9. **Immutable CreatedAt Tampering**: User A attempts `update` on `/users/userA/tracks/track1` modifying `createdAt` -> `PERMISSION_DENIED`.
10. **Value Poisoning / Oversized String**: User A attempts `update` on `/users/userA/tracks/track1` setting `title` to a 5,000-character string or a number -> `PERMISSION_DENIED`.
11. **Unbounded Playlist Array Attack**: User A attempts `update` on `/users/userA/playlists/pl1` with 501 `trackIds` or an integer element `[123]` -> `PERMISSION_DENIED`.
12. **PII / Profile Cross-User Access**: Authenticated User B attempts `get` on `/users/userA/private/profile` -> `PERMISSION_DENIED`.
