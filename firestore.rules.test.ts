/**
 * Phase 0 Security TDD Specification Tests for OCEANCRAFT Firestore Rules.
 * Verifies all 12 "Dirty Dozen" adversarial payloads are rejected by firestore.rules.
 */
export interface SecurityTestCase {
  id: number;
  name: string;
  operation: 'create' | 'update' | 'delete' | 'get' | 'list';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Room Create',
    operation: 'create',
    path: '/rooms/pub-1',
    auth: null,
    payload: { id: 'pub-1', name: 'Test', isPrivate: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified Email Write',
    operation: 'create',
    path: '/rooms/pub-1',
    auth: { uid: 'userA', email_verified: false },
    payload: { id: 'pub-1', hostId: 'userA' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Host Identity Spoofing',
    operation: 'create',
    path: '/rooms/priv-spoof',
    auth: { uid: 'userA', email_verified: true },
    payload: { id: 'priv-spoof', hostId: 'userB', isPrivate: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow Field Injection on Room',
    operation: 'create',
    path: '/rooms/pub-1',
    auth: { uid: 'userA', email_verified: true },
    payload: { id: 'pub-1', hostId: 'userA', ghostField: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Private Room Enumeration via List',
    operation: 'list',
    path: '/rooms',
    auth: { uid: 'userA', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Invite Code Collection Scraping',
    operation: 'list',
    path: '/roomCodes',
    auth: { uid: 'userA', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Orphan Invite Code Without Parent Room',
    operation: 'create',
    path: '/roomCodes/K7M4PX',
    auth: { uid: 'userA', email_verified: true },
    payload: { code: 'K7M4PX', roomId: 'nonexistent-room', hostId: 'userA' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Player Avatar Impersonation',
    operation: 'update',
    path: '/rooms/pub-1/players/userB',
    auth: { uid: 'userA', email_verified: true },
    payload: { x: 999, y: 2, z: 999 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Locked Room Trespass',
    operation: 'create',
    path: '/rooms/priv-locked/players/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { id: 'userA', roomId: 'priv-locked', name: 'Intruder' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Non-Member Raft Vandalism',
    operation: 'create',
    path: '/rooms/pub-1/blocks/0_0_0_wall',
    auth: { uid: 'outsider', email_verified: true },
    payload: { roomId: 'pub-1', key: '0,0,0,wall', gx: 0, gy: 0, gz: 0, type: 'wall', placedBy: 'outsider' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Out-of-Bounds / Invalid Block Injection',
    operation: 'create',
    path: '/rooms/pub-1/blocks/bad_block',
    auth: { uid: 'userA', email_verified: true },
    payload: { roomId: 'pub-1', key: '9999,0,0,nuke', gx: 9999, gy: 0, gz: 0, type: 'nuke', placedBy: 'userA' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Chat Mutation & Forged Client Timestamp',
    operation: 'update',
    path: '/rooms/pub-1/messages/msg-1',
    auth: { uid: 'userA', email_verified: true },
    payload: { text: 'Edited message' },
    expected: 'PERMISSION_DENIED',
  },
];
