# OCEANCRAFT Firestore Security Specification

## 1. Data Invariants
1. **No Anonymous / Unverified Writes**: Every create, update, and delete requires `request.auth != null && request.auth.token.email_verified == true`.
2. **Private Room Privacy**: Listing `/rooms` strictly enforces `resource.data.isPrivate == false`. Listing `/roomCodes` is always denied (`allow list: if false`); players resolve private rooms only by exact 6-character code `get`.
3. **Room-Player Master Gate**: A player document at `/rooms/{roomId}/players/{playerId}` can only be created or updated by `playerId == request.auth.uid`, and only when parent `/rooms/{roomId}` exists and is not locked (unless the user is `hostId`).
4. **Raft Block Membership & Build Permission**: Creating or deleting blocks in `/rooms/{roomId}/blocks/{blockId}` requires the caller to have an active player doc in `/rooms/{roomId}/players/{request.auth.uid}` AND parent room `allowBuild == true` (or caller is `hostId`). Block coordinates are bounded (`|gx| <= 64`, `|gz| <= 64`, `0 <= gy <= 6`) and types restricted to the 20 valid raft pieces.
5. **Immutable Chat**: Chat messages in `/rooms/{roomId}/messages/{messageId}` require active room membership, `senderId == request.auth.uid`, `text.size() <= 220`, and forbid updates (`allow update: if false`).
6. **Temporal Integrity**: `createdAt`, `updatedAt`, and `lastSeen` MUST equal `request.time`.
7. **Atomic Invite Creation**: Creating `/roomCodes/{code}` requires `existsAfter(/databases/$(database)/documents/rooms/$(incoming().roomId))`.
8. **Zero PII Exposure**: No email, phone, or address fields are stored in any multiplayer collection.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Room Create**: Creating `/rooms/pub-1` with `auth = null`.
2. **Unverified Email Write**: Creating `/rooms/pub-1` with `email_verified = false`.
3. **Host Identity Spoofing**: User A creating `/rooms/priv-evil` with `hostId: "user-B"`.
4. **Shadow Field Injection on Room**: Creating `/rooms/pub-1` with extra ghost field `isAdmin: true`.
5. **Private Room Enumeration**: Listing `/rooms` without `where('isPrivate', '==', false)` or reading private rooms via `list`.
6. **Invite Code Scraping**: Listing `/roomCodes` collection.
7. **Orphan Invite Code**: Creating `/roomCodes/ABC234` without atomically creating `/rooms/{roomId}`.
8. **Player Avatar Impersonation**: User A writing to `/rooms/pub-1/players/user-B`.
9. **Locked Room Trespass**: Non-host creating `/rooms/priv-locked/players/user-A` when parent `locked == true`.
10. **Non-Member Raft Vandalism**: User not in `/rooms/pub-1/players/{uid}` trying to place or delete a block in `/rooms/pub-1/blocks/{blockId}`.
11. **Out-of-Bounds / Invalid Block Injection**: Placing a block with `gx: 9999` or `type: "nuke"` or oversized `key`.
12. **Chat Tampering & Forged Timestamp**: Updating an existing message in `/rooms/pub-1/messages/{id}` or sending a client-forged `createdAt` timestamp instead of `request.time`.
