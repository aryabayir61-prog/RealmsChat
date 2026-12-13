# Realms Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Verified Identity**: All database reads and writes require an authenticated Firebase user with `request.auth.token.email_verified == true`.
2. **PII Isolation**: User emails and audio/notification preferences live strictly under `/users_private/{userId}` (owner-only read/write, no list). Public chat identity lives under `/users_public/{userId}` and `/usernames/{username}` (no list).
3. **Username Uniqueness**: Creating `/users_public/{userId}` requires atomically reserving `/usernames/{username}` in the same write batch (`existsAfter`), and `username` is immutable once claimed.
4. **Master Gate Membership**: Subcollections under `/realms/{realmId}` (members, channels, channel messages, typing) require verified membership in `/realms/{realmId}/members/{request.auth.uid}`. Subcollections under `/dms/{dmId}` (messages, typing) require `request.auth.uid in get(.../dms/{dmId}).data.participantIds`.
5. **Bounded Arrays & String Limits**: No unbounded arrays exist in Firestore documents. `participantIds` is bounded to `[2..20]` UIDs; `friends` is exact size `2`; all strings enforce explicit `.size()` bounds.
6. **Temporal & Author Integrity**: `createdAt` and `updatedAt` must equal `request.time`, `createdAt` is immutable on update, and message `authorId` must equal `request.auth.uid`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Write**: Writing `/users_public/u1` without `request.auth`.
2. **Unverified Email Write**: Writing `/realms/r1` when `request.auth.token.email_verified == false`.
3. **Identity Spoofing**: Creating a message in `/realms/r1/channels/c1/messages/m1` with `authorId != request.auth.uid`.
4. **Shadow Field Injection**: Creating `/users_public/u1` with an extra `isAdmin: true` ghost field (`hasOnly` check rejects).
5. **PII Cross-Read**: User B calling `get` on `/users_private/userA`.
6. **Blanket List Scraping**: Calling `list` on `/users_public` or `/users_private`.
7. **ID Poisoning**: Creating `/realms/<1500-char-id>` (`isValidId` rejects `size() > 128`).
8. **Orphaned Realm Creation**: Creating `/realms/r1` without atomically creating `/realms/r1/members/{uid}` (`existsAfter` rejects).
9. **Unauthorized Channel Read**: Non-member calling `list` on `/realms/r1/channels/c1/messages`.
10. **Friend Auto-Accept Spoof**: Requester (`requesterId == uid`) updating a `pending` friend request to `accepted` (`recipientId == uid` check rejects).
11. **Timestamp Forgery**: Creating a message with backdated client `createdAt` instead of `request.time`.
12. **Immutable Field Tampering**: Updating `/realms/r1` to change `ownerId` or `inviteCode`.
