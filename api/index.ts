import crypto from 'crypto';
import express from 'express';

export const MAX_PUBLIC_LOBBIES = 25;
export const MAX_PRIVATE_ROOMS = 200;
export const MAX_PLAYERS_PER_LOBBY = 50;

export const ALLOWED_BLOCK_TYPES = new Set([
  'foundation',
  'iron_foundation',
  'triangle_floor',
  'triangle_iron',
  'collection_net',
  'wall',
  'armor_wall',
  'half_wall',
  'window_wall',
  'door_wall',
  'archway',
  'pillar',
  'stairs',
  'boarding_ramp',
  'roof',
  'triangle_roof',
  'sloped_roof',
  'railing',
  'watchtower',
  'engine',
  'turbo_engine',
  'campfire',
  'smelter',
  'purifier',
  'rain_catcher',
  'chest',
  'cargo_crate',
  'crop_plot',
  'hammock',
  'sail',
  'wheel',
  'anchor',
  'cannon',
  'ballista',
  'lantern',
  'flagpole',
  'trophy_pedestal',
  'crafting_table',
  'radar_computer',
  'radar_antenna',
  'raft_prop',
  'base_element',
]);

const ALLOWED_ISLAND_BIOMES = new Set(['tropical', 'volcanic', 'frozen', 'desert', 'ancient']);
const ALLOWED_ISLAND_STRUCTURES = new Set([
  'dock',
  'house',
  'tavern',
  'watchtower',
  'temple',
  'palms',
  'campfire_plaza',
]);
const SAFE_ID_RE = /^[a-zA-Z0-9_\-]{1,64}$/;
const SAFE_META_ID_RE = /^[a-zA-Z0-9_\-]{1,32}$/;

export const PLAYER_COLORS = [
  '#e09f3e',
  '#48cae4',
  '#e76f51',
  '#52b788',
  '#f4a261',
  '#90be6d',
  '#4ea8de',
  '#f9c74f',
  '#c77dff',
  '#ff6b8b',
  '#2ec4b6',
  '#ffb703',
  '#8ecae6',
  '#fb8500',
  '#80ed99',
  '#ff758f',
  '#a8dadc',
  '#ffd166',
  '#72efdd',
  '#f28482',
];

export interface SocketLike {
  readyState: number;
  send(data: string): void;
  close(): void;
}

export interface RemotePlayerState {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  anim: string;
  heldItem: string;
  team: 'neutral' | 'blue' | 'red';
  hp: number;
  color: string;
}

export interface SyncedRaftBlock {
  key: string;
  gx: number;
  gy: number;
  gz: number;
  type: string;
  rot: number;
  hp: number;
  propId?: string;
  elementId?: string;
}

export interface SyncedCustomIslandProp {
  id: string;
  propId: string;
  lx: number;
  ly: number;
  lz: number;
  rot: number;
}

export interface SyncedIslandBaseBlock {
  id: string;
  type: string;
  gx: number;
  gy: number;
  gz: number;
  baseY: number;
  rot: number;
  propId?: string;
  elementId?: string;
}

export interface SyncedCustomIsland {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
  peakHeight: number;
  biome: 'tropical' | 'volcanic' | 'frozen' | 'desert' | 'ancient';
  seed: number;
  structures: Array<'dock' | 'house' | 'tavern' | 'watchtower' | 'temple' | 'palms' | 'campfire_plaza'>;
  props: SyncedCustomIslandProp[];
  baseBlocks: SyncedIslandBaseBlock[];
  createdAt: number;
  isHome?: boolean;
}

export interface SyncedPveState {
  sharkHp: number;
  sharkX: number;
  sharkZ: number;
  sharkState: string;
  bossId?: string;
  bossHp?: number;
  bossMaxHp?: number;
  bossPhase?: number;
  bossX?: number;
  bossZ?: number;
  updatedAt: number;
}

export interface SyncedPveDamageEvent {
  attackerId: string;
  attackerName: string;
  targetKind: 'boss' | 'shark';
  targetId: string;
  damage: number;
  weaponId: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderTeam?: 'neutral' | 'blue' | 'red';
  channel: 'global' | 'team' | 'system';
  text: string;
  ts: number;
}

export interface SyncedRaftVoyage {
  raftX: number;
  raftZ: number;
  raftYaw: number;
  raftSpeed: number;
  sailOpen: boolean;
  anchorDropped: boolean;
  engineRunning: boolean;
  weather: 'clear' | 'windy' | 'fog' | 'rain' | 'storm' | 'snow' | 'heatwave';
  timeOfDay: number;
  day: number;
  helmsmanId?: string;
}

export interface Room {
  id: string;
  name: string;
  isPrivate: boolean;
  code?: string;
  passwordSalt?: string;
  passwordHash?: string;
  validJoinTokens: Map<string, number>;
  sessionTokens: Map<string, string>;
  lastChatAt: Map<string, number>;
  lastBuildAt: Map<string, number>;
  lastHitAt: Map<string, number>;
  lastPveAt: Map<string, number>;
  mode: 'survival' | 'sandbox' | 'tdm';
  maxPlayers: number;
  hostId: string | null;
  helmsmanId: string | null;
  helmsmanUntil: number;
  locked: boolean;
  allowBuild: boolean;
  allowPvp: boolean;
  seed: number;
  players: Map<string, RemotePlayerState>;
  dirtyPlayers: Set<string>;
  playerLastSeen: Map<string, number>;
  sockets: Map<string, SocketLike>;
  pendingHits: Map<
    string,
    Array<{ targetId: string; attackerId: string; attackerName: string; damage: number; weapon: string }>
  >;
  pendingPveDamage: Map<string, SyncedPveDamageEvent[]>;
  blocks: Map<string, SyncedRaftBlock>;
  blocksVersion: number;
  customIslands: Map<string, SyncedCustomIsland>;
  islandsVersion: number;
  pveState: SyncedPveState | null;
  voyage: SyncedRaftVoyage;
  voyageDirty: boolean;
  chat: ChatMessage[];
  bannedIds: Set<string>;
  createdAt: number;
}

export const rooms = new Map<string, Room>();
export const codeToRoomId = new Map<string, string>();

export function createDefaultVoyage(): SyncedRaftVoyage {
  return {
    raftX: 0,
    raftZ: 0,
    raftYaw: 0,
    raftSpeed: 0,
    sailOpen: false,
    anchorDropped: false,
    engineRunning: false,
    weather: 'clear',
    timeOfDay: 0.42,
    day: 1,
  };
}

function hashRoomPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 32).toString('hex');
}

function safeEqualHex(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
  } catch {
    return false;
  }
}

export function issueJoinToken(room: Room): string {
  const now = Date.now();
  // Prune expired join tokens
  for (const [tok, exp] of room.validJoinTokens.entries()) {
    if (exp <= now) room.validJoinTokens.delete(tok);
  }
  const token = crypto.randomBytes(24).toString('hex');
  room.validJoinTokens.set(token, now + 5 * 60_000);
  return token;
}

export function verifyJoinAccess(room: Room, joinToken?: string, rawPassword?: string): boolean {
  if (!room.passwordHash || !room.passwordSalt) return true;
  if (joinToken && typeof joinToken === 'string') {
    const exp = room.validJoinTokens.get(joinToken);
    if (exp && exp > Date.now()) {
      return true;
    }
  }
  if (rawPassword && typeof rawPassword === 'string') {
    const candidate = hashRoomPassword(sanitizeText(rawPassword, 32), room.passwordSalt);
    return safeEqualHex(candidate, room.passwordHash);
  }
  return false;
}

export function verifySessionToken(room: Room, playerId: string, token: unknown): boolean {
  if (typeof token !== 'string' || !token) return false;
  const expected = room.sessionTokens.get(playerId);
  if (!expected) return false;
  return safeEqualHex(token, expected);
}

export function createDefaultRaftBlocks(): Map<string, SyncedRaftBlock> {
  const m = new Map<string, SyncedRaftBlock>();
  // Roomy 4x4 starting multiplayer raft (16 tiles) so 15-20 captains have plenty of deck space on board
  for (let gx = -1; gx <= 2; gx++) {
    for (let gz = -1; gz <= 2; gz++) {
      const key = `${gx},0,${gz},foundation`;
      m.set(key, { key, gx, gy: 0, gz, type: 'foundation', rot: 0, hp: 100 });
    }
  }
  return m;
}

const REGION_NAMES = [
  'Coral Horizon', 'Emerald Shoals', 'Suncrest Sea', 'Azure Trench', 'Tradewind Reach',
  'Tempest Atoll', 'Sunken Spire', 'Pelican Cove', 'Driftwood Bay', 'Gale Meridian',
  'Sapphire Reef', 'Tidebreaker', 'Mariner Pass', 'Nautilus Deep', 'Albatross Wake',
  'Kraken Sound', 'Cinder Cay', 'Golden Strait', 'Compass Isle', 'Maelstrom Edge',
  'Starboard Basin', 'Seaglass Haven', 'Abyssal Rim', 'Typhoon Gate', 'Horizon Prime',
];

for (let i = 0; i < MAX_PUBLIC_LOBBIES; i++) {
  const id = `pub-${i + 1}`;
  const mode: 'survival' | 'sandbox' | 'tdm' = i < 18 ? 'survival' : i < 22 ? 'sandbox' : 'tdm';
  rooms.set(id, {
    id,
    name: `${REGION_NAMES[i]} #${i + 1}`,
    isPrivate: false,
    validJoinTokens: new Map(),
    sessionTokens: new Map(),
    lastChatAt: new Map(),
    lastBuildAt: new Map(),
    lastHitAt: new Map(),
    lastPveAt: new Map(),
    mode,
    maxPlayers: mode === 'tdm' ? 20 : MAX_PLAYERS_PER_LOBBY,
    hostId: null,
    helmsmanId: null,
    helmsmanUntil: 0,
    locked: false,
    allowBuild: true,
    allowPvp: mode === 'tdm',
    seed: 104729 + i * 7919,
    players: new Map(),
    dirtyPlayers: new Set(),
    playerLastSeen: new Map(),
    sockets: new Map(),
    pendingHits: new Map(),
    pendingPveDamage: new Map(),
    blocks: createDefaultRaftBlocks(),
    blocksVersion: 1,
    customIslands: new Map(),
    islandsVersion: 1,
    pveState: null,
    voyage: createDefaultVoyage(),
    voyageDirty: false,
    chat: [],
    bannedIds: new Set(),
    createdAt: Date.now(),
  });
}

export function generateRoomCode(): string | null {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 32; attempt++) {
    let code = '';
    const bytes = crypto.randomBytes(6);
    for (let i = 0; i < 6; i++) {
      code += chars[bytes[i] % chars.length];
    }
    if (!codeToRoomId.has(code)) return code;
  }
  return null;
}

export function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}

function visibleChatForPlayer(room: Room, playerTeam: 'neutral' | 'blue' | 'red'): ChatMessage[] {
  return room.chat
    .filter((m) => m.channel !== 'team' || !m.senderTeam || m.senderTeam === playerTeam)
    .slice(-25)
    .map(({ senderTeam: _omit, ...rest }) => rest);
}

function pruneIdlePrivateRooms() {
  const now = Date.now();
  for (const r of rooms.values()) {
    if (!r.isPrivate) continue;
    pruneStaleHttpPlayers(r);
    if (r.players.size === 0 && now - r.createdAt > 10 * 60_000) {
      if (r.code) codeToRoomId.delete(r.code);
      rooms.delete(r.id);
    }
  }
}

export function broadcast(room: Room, payload: object, excludeId?: string) {
  const msg = JSON.stringify(payload);
  for (const [pid, ws] of room.sockets.entries()) {
    if (pid === excludeId) continue;
    if (ws.readyState === 1) {
      ws.send(msg);
    }
  }
}

export function pruneStaleHttpPlayers(room: Room) {
  const now = Date.now();
  for (const [pid, lastSeen] of room.playerLastSeen.entries()) {
    if (room.sockets.has(pid)) continue; // active WebSocket connection handles its own lifecycle
    if (now - lastSeen > 25_000) {
      removePlayerFromRoom(room, pid);
    }
  }
}

export function removePlayerFromRoom(room: Room, playerId: string) {
  const player = room.players.get(playerId);
  room.players.delete(playerId);
  room.dirtyPlayers.delete(playerId);
  room.playerLastSeen.delete(playerId);
  room.sessionTokens.delete(playerId);
  room.lastChatAt.delete(playerId);
  room.lastBuildAt.delete(playerId);
  room.lastHitAt.delete(playerId);
  room.lastPveAt.delete(playerId);
  room.pendingHits.delete(playerId);
  room.pendingPveDamage.delete(playerId);
  room.sockets.delete(playerId);
  if (room.helmsmanId === playerId) {
    room.helmsmanId = null;
    room.helmsmanUntil = 0;
    room.voyage.helmsmanId = undefined;
    room.voyageDirty = true;
  }
  if (room.hostId === playerId) {
    const nextHost = room.players.keys().next().value ?? null;
    room.hostId = nextHost;
    if (nextHost) {
      broadcast(room, { type: 'room:host', hostId: nextHost });
    }
  }
  broadcast(room, {
    type: 'player:left',
    playerId,
    playerCount: room.players.size,
  });
  if (player) {
    const sysMsg: ChatMessage = {
      id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      senderId: 'system',
      senderName: 'Harbor',
      channel: 'system',
      text: `${player.name} left the voyage.`,
      ts: Date.now(),
    };
    room.chat.push(sysMsg);
    if (room.chat.length > 50) room.chat.shift();
    broadcast(room, { type: 'chat:message', message: sysMsg });
  }
  if (room.isPrivate && room.players.size === 0 && Date.now() - room.createdAt > 600_000) {
    if (room.code) codeToRoomId.delete(room.code);
    rooms.delete(room.id);
  }
}

export function joinPlayerToRoom(
  room: Room,
  playerId: string,
  rawName: unknown,
  ws?: SocketLike,
  authOpts?: { joinToken?: string; password?: string },
): { ok: true; state: RemotePlayerState; sessionToken: string; initPayload: Record<string, unknown> } | { ok: false; error: string } {
  pruneStaleHttpPlayers(room);
  if (room.bannedIds.has(playerId)) {
    return { ok: false, error: 'You cannot join this room.' };
  }
  if (!verifyJoinAccess(room, authOpts?.joinToken, authOpts?.password)) {
    return { ok: false, error: 'Valid room invite password required to join this private room.' };
  }
  if (room.locked && room.hostId !== playerId) {
    return { ok: false, error: 'Room is locked.' };
  }
  if (room.players.size >= room.maxPlayers && !room.players.has(playerId)) {
    return { ok: false, error: 'Room is full.' };
  }

  const name = sanitizeText(rawName, 22) || `Sailor ${playerId.slice(-4)}`;
  const color = PLAYER_COLORS[room.players.size % PLAYER_COLORS.length];
  const blueCount = Array.from(room.players.values()).filter((p) => p.team === 'blue').length;
  const redCount = Array.from(room.players.values()).filter((p) => p.team === 'red').length;
  const team: 'neutral' | 'blue' | 'red' =
    room.mode === 'tdm' ? (blueCount <= redCount ? 'blue' : 'red') : 'neutral';

  const spawnSlot = room.players.size;
  const spawnRing = spawnSlot === 0 ? 0 : 1 + Math.floor((spawnSlot - 1) / 8);
  const spawnAngle = ((spawnSlot - 1) % 8) * (Math.PI / 4) + spawnRing * 0.35;
  const spawnRad = Math.min(3.5, spawnRing * 1.35);
  // Center spawn around the 4x4 deck center (+1.0, +1.0 in local raft coords)
  const deckCenterOffset = 1.0;
  const spawnX = room.voyage.raftX + deckCenterOffset + (spawnSlot === 0 ? 0 : Math.cos(spawnAngle) * spawnRad);
  const spawnZ = room.voyage.raftZ + deckCenterOffset + (spawnSlot === 0 ? 0 : Math.sin(spawnAngle) * spawnRad);

  const state: RemotePlayerState = {
    id: playerId,
    name,
    x: Number(spawnX.toFixed(2)),
    y: 1.8,
    z: Number(spawnZ.toFixed(2)),
    yaw: room.voyage.raftYaw,
    pitch: 0,
    anim: 'idle',
    heldItem: 'hook',
    team,
    hp: 100,
    color,
  };

  if (!room.hostId) room.hostId = playerId;
  room.players.set(playerId, state);
  room.playerLastSeen.set(playerId, Date.now());
  const sessionToken = crypto.randomBytes(24).toString('hex');
  room.sessionTokens.set(playerId, sessionToken);
  if (ws) room.sockets.set(playerId, ws);

  const initPayload = {
    type: 'room:init',
    selfId: playerId,
    sessionToken,
    room: {
      id: room.id,
      name: room.name,
      code: room.code,
      isPrivate: room.isPrivate,
      mode: room.mode,
      seed: room.seed,
      hostId: room.hostId,
      locked: room.locked,
      allowBuild: room.allowBuild,
      allowPvp: room.allowPvp,
      maxPlayers: room.maxPlayers,
    },
    voyage: room.voyage,
    blocksVersion: room.blocksVersion,
    islandsVersion: room.islandsVersion,
    players: Array.from(room.players.values()),
    blocks: Array.from(room.blocks.values()),
    customIslands: Array.from(room.customIslands.values()),
    ...(room.pveState ? { pveState: room.pveState } : {}),
    chat: visibleChatForPlayer(room, team),
  };

  broadcast(room, { type: 'player:joined', player: state, playerCount: room.players.size }, playerId);

  const sysMsg: ChatMessage = {
    id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    senderId: 'system',
    senderName: 'Harbor',
    channel: 'system',
    text: `${name} boarded ${room.name}.`,
    ts: Date.now(),
  };
  room.chat.push(sysMsg);
  if (room.chat.length > 50) room.chat.shift();
  broadcast(room, { type: 'chat:message', message: sysMsg });

  return { ok: true, state, sessionToken, initPayload };
}

export function applyPlayerState(room: Room, playerId: string, data: Record<string, unknown>) {
  const p = room.players.get(playerId);
  if (!p) return;
  room.playerLastSeen.set(playerId, Date.now());
  const x = Number(data.x);
  const y = Number(data.y);
  const z = Number(data.z);
  const yaw = Number(data.yaw);
  const pitch = Number(data.pitch);
  const hp = Number(data.hp);
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;
  p.x = Math.max(-50000, Math.min(50000, Number(x.toFixed(2))));
  p.y = Math.max(-120, Math.min(400, Number(y.toFixed(2))));
  p.z = Math.max(-50000, Math.min(50000, Number(z.toFixed(2))));
  p.yaw = Number.isFinite(yaw) ? Math.max(-100, Math.min(100, Number(yaw.toFixed(2)))) : 0;
  p.pitch = Number.isFinite(pitch) ? Math.max(-10, Math.min(10, Number(pitch.toFixed(2)))) : 0;
  p.anim = sanitizeText(data.anim, 16) || 'idle';
  p.heldItem = sanitizeText(data.heldItem, 24) || 'hook';
  p.hp = Number.isFinite(hp) ? Math.max(0, Math.min(200, Math.round(hp))) : 100;

  // Batch movement updates onto the 10Hz room tick instead of N² per-packet broadcasts
  room.dirtyPlayers.add(playerId);
}

export function flushRoomBatches() {
  for (const room of rooms.values()) {
    if (room.sockets.size === 0) {
      room.dirtyPlayers.clear();
      room.voyageDirty = false;
      continue;
    }
    if (room.dirtyPlayers.size > 0) {
      const moved: RemotePlayerState[] = [];
      for (const pid of room.dirtyPlayers) {
        const p = room.players.get(pid);
        if (p) moved.push(p);
      }
      room.dirtyPlayers.clear();
      if (moved.length > 0) {
        broadcast(room, { type: 'players:batch', players: moved });
      }
    }
    if (room.voyageDirty) {
      room.voyageDirty = false;
      broadcast(room, { type: 'raft:voyage', voyage: room.voyage });
    }
  }
}

export function applyVoyageUpdate(room: Room, playerId: string, data: Record<string, unknown>) {
  if (!room.players.has(playerId)) return;
  const now = Date.now();
  const v = room.voyage;
  const isHost = !room.hostId || room.hostId === playerId;
  const isSteering = data.steering === true;
  const releasedHelm = data.steering === false && room.helmsmanId === playerId;
  const togglingPropulsion =
    (typeof data.sailOpen === 'boolean' && data.sailOpen !== v.sailOpen) ||
    (typeof data.anchorDropped === 'boolean' && data.anchorDropped !== v.anchorDropped) ||
    (typeof data.engineRunning === 'boolean' && data.engineRunning !== v.engineRunning);

  // Release expired helmsman lease automatically
  if (room.helmsmanId && (now > room.helmsmanUntil || !room.players.has(room.helmsmanId))) {
    room.helmsmanId = null;
    room.helmsmanUntil = 0;
    v.helmsmanId = undefined;
  }

  if (releasedHelm) {
    room.helmsmanId = null;
    room.helmsmanUntil = 0;
    v.helmsmanId = undefined;
    room.voyageDirty = true;
  } else if (isSteering || togglingPropulsion) {
    // Allow any active crewmate to take the wheel/sails/anchor if nobody else actively holds the helm
    if (!room.helmsmanId || room.helmsmanId === playerId || now > room.helmsmanUntil) {
      room.helmsmanId = playerId;
      room.helmsmanUntil = now + (isSteering ? 3800 : 1800);
      v.helmsmanId = playerId;
    }
  }

  const canSteer =
    room.helmsmanId === playerId ||
    (isHost && (!room.helmsmanId || now > room.helmsmanUntil));

  if (canSteer) {
    const rx = Number(data.raftX);
    const rz = Number(data.raftZ);
    const ry = Number(data.raftYaw);
    const rs = Number(data.raftSpeed);
    if (Number.isFinite(rx)) v.raftX = Math.max(-50000, Math.min(50000, Number(rx.toFixed(2))));
    if (Number.isFinite(rz)) v.raftZ = Math.max(-50000, Math.min(50000, Number(rz.toFixed(2))));
    if (Number.isFinite(ry)) v.raftYaw = Math.max(-100, Math.min(100, Number(ry.toFixed(3))));
    if (Number.isFinite(rs)) v.raftSpeed = Math.max(-6, Math.min(18, Number(rs.toFixed(2))));
    if (typeof data.sailOpen === 'boolean') v.sailOpen = data.sailOpen;
    if (typeof data.anchorDropped === 'boolean') v.anchorDropped = data.anchorDropped;
    if (typeof data.engineRunning === 'boolean') v.engineRunning = data.engineRunning;
    room.voyageDirty = true;
  }

  // Weather, time of day, and day counter stay host-authoritative so all 10 captains share one sky
  if (isHost) {
    const w = sanitizeText(data.weather, 12);
    if (
      w === 'clear' ||
      w === 'windy' ||
      w === 'fog' ||
      w === 'rain' ||
      w === 'storm' ||
      w === 'snow' ||
      w === 'heatwave'
    ) {
      v.weather = w;
    }
    const tod = Number(data.timeOfDay);
    if (Number.isFinite(tod)) v.timeOfDay = Math.max(0, Math.min(1, Number(tod.toFixed(4))));
    const day = Number(data.day);
    if (Number.isFinite(day)) v.day = Math.max(1, Math.min(9999, Math.round(day)));
    room.voyageDirty = true;
  }
}

export function applyPlayerHit(
  room: Room,
  attackerId: string,
  data: Record<string, unknown>,
): { targetId: string; damage: number; weapon: string; attackerName: string } | null {
  if (!room.allowPvp) return null;
  const attacker = room.players.get(attackerId);
  const targetId = sanitizeText(data.targetId, 64);
  const target = room.players.get(targetId);
  if (!attacker || !target || targetId === attackerId) return null;
  if (room.mode === 'tdm' && attacker.team !== 'neutral' && attacker.team === target.team) return null;

  const now = Date.now();
  const prevHit = room.lastHitAt.get(attackerId) ?? 0;
  if (now - prevHit < 140) return null;
  room.lastHitAt.set(attackerId, now);

  const damage = Math.max(1, Math.min(65, Math.round(Number(data.damage) || 12)));
  const weapon = sanitizeText(data.weapon, 28) || 'Weapon';
  const payload = {
    type: 'player:damaged',
    targetId,
    attackerId,
    attackerName: attacker.name,
    damage,
    weapon,
  };
  const targetWs = room.sockets.get(targetId);
  if (targetWs && targetWs.readyState === 1) {
    targetWs.send(JSON.stringify(payload));
  } else {
    // Queue hit for HTTP-fallback players so they properly take damage on next /api/mp/poll
    const queue = room.pendingHits.get(targetId) ?? [];
    queue.push({ targetId, attackerId, attackerName: attacker.name, damage, weapon });
    if (queue.length > 10) queue.shift();
    room.pendingHits.set(targetId, queue);
  }
  return { targetId, damage, weapon, attackerName: attacker.name };
}

export function applyBlockHpUpdate(
  room: Room,
  playerId: string,
  data: Record<string, unknown>,
): Array<{ key: string; hp: number }> {
  if (!room.players.has(playerId)) return [];
  const rawList = Array.isArray(data.updates)
    ? data.updates
    : data.key !== undefined
      ? [{ key: data.key, hp: data.hp }]
      : [];
  if (rawList.length === 0) return [];

  const applied: Array<{ key: string; hp: number }> = [];
  for (const item of rawList.slice(0, 12)) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const key = sanitizeText(rec.key, 64);
    const block = room.blocks.get(key);
    if (!block) continue;
    const maxHp =
      block.type === 'armor_wall' ||
      block.type === 'iron_foundation' ||
      block.type === 'triangle_iron' ||
      block.type === 'turbo_engine'
        ? 320
        : block.type === 'watchtower' ||
            block.type === 'engine' ||
            block.type === 'radar_computer' ||
            block.type === 'radar_antenna' ||
            block.type === 'base_element'
          ? 220
          : block.type === 'half_wall'
            ? 160
            : 110;
    const nextHp = Number(rec.hp);
    if (!Number.isFinite(nextHp)) continue;
    const clamped = Math.max(1, Math.min(maxHp, Math.round(nextHp)));
    if (clamped !== block.hp) {
      block.hp = clamped;
      applied.push({ key, hp: clamped });
    }
  }
  if (applied.length > 0) {
    room.blocksVersion++;
    broadcast(room, { type: 'raft:hp', updates: applied, by: playerId, blocksVersion: room.blocksVersion });
  }
  return applied;
}

function isDeckBlockType(t: string): boolean {
  return t === 'foundation' || t === 'iron_foundation' || t === 'triangle_floor' || t === 'triangle_iron';
}

function isUpperFloorBlockType(t: string): boolean {
  return t === 'roof' || t === 'triangle_roof' || t === 'sloped_roof';
}

export function applyPlaceBlock(room: Room, playerId: string, data: Record<string, unknown>) {
  if (!room.allowBuild && room.hostId !== playerId) return null;
  const now = Date.now();
  const prevBuild = room.lastBuildAt.get(playerId) ?? 0;
  if (now - prevBuild < 80) return null;
  room.lastBuildAt.set(playerId, now);

  const gx = Math.round(Number(data.gx));
  const gy = Math.round(Number(data.gy));
  const gz = Math.round(Number(data.gz));
  const blockType = sanitizeText(data.blockType, 28);
  const isEdgeWall =
    blockType === 'wall' ||
    blockType === 'armor_wall' ||
    blockType === 'half_wall' ||
    blockType === 'window_wall' ||
    blockType === 'door_wall' ||
    blockType === 'archway' ||
    blockType === 'railing';
  const rotMod = isEdgeWall ? 8 : 4;
  const rot = ((Math.round(Number(data.rot) || 0) % rotMod) + rotMod) % rotMod;
  if (
    !ALLOWED_BLOCK_TYPES.has(blockType) ||
    !Number.isFinite(gx) ||
    !Number.isFinite(gy) ||
    !Number.isFinite(gz) ||
    Math.abs(gx) > 64 ||
    Math.abs(gz) > 64 ||
    gy < 0 ||
    gy > 6 ||
    room.blocks.size >= 900
  ) {
    return null;
  }
  const isEdgeOrCorner = isEdgeWall || blockType === 'pillar';
  const key = isEdgeOrCorner ? `${gx},${gy},${gz},${blockType},r${rot}` : `${gx},${gy},${gz},${blockType}`;
  if (room.blocks.has(key)) return null;

  const rawPropId = sanitizeText(data.propId, 32);
  const rawElementId = sanitizeText(data.elementId, 32);
  const propId = blockType === 'raft_prop' && SAFE_META_ID_RE.test(rawPropId) ? rawPropId : undefined;
  const elementId = blockType === 'base_element' && SAFE_META_ID_RE.test(rawElementId) ? rawElementId : undefined;

  const hp =
    blockType === 'armor_wall' ||
    blockType === 'iron_foundation' ||
    blockType === 'triangle_iron' ||
    blockType === 'turbo_engine'
      ? 320
      : blockType === 'watchtower' ||
          blockType === 'engine' ||
          blockType === 'radar_computer' ||
          blockType === 'radar_antenna' ||
          blockType === 'base_element'
        ? 220
        : blockType === 'half_wall'
          ? 160
          : 110;
  const block: SyncedRaftBlock = {
    key,
    gx,
    gy,
    gz,
    type: blockType,
    rot,
    hp,
    ...(propId ? { propId } : {}),
    ...(elementId ? { elementId } : {}),
  };
  room.blocks.set(key, block);
  room.blocksVersion++;
  broadcast(room, { type: 'raft:placed', block, by: playerId, blocksVersion: room.blocksVersion });
  return block;
}

export function applyRemoveBlock(room: Room, playerId: string, rawKey: unknown): string | null {
  if (!room.allowBuild && room.hostId !== playerId) return null;
  const now = Date.now();
  const prevBuild = room.lastBuildAt.get(playerId) ?? 0;
  if (now - prevBuild < 120) return null;
  room.lastBuildAt.set(playerId, now);

  const key = sanitizeText(rawKey, 64);
  const existing = room.blocks.get(key);
  if (!existing) return null;
  if (isDeckBlockType(existing.type)) {
    let deckCount = 0;
    for (const b of room.blocks.values()) {
      if (isDeckBlockType(b.type)) deckCount++;
      if (b.key !== key && b.gx === existing.gx && b.gz === existing.gz) return null;
    }
    if (deckCount <= 1) return null;
  }
  if (isUpperFloorBlockType(existing.type)) {
    for (const b of room.blocks.values()) {
      if (b.key !== key && b.gx === existing.gx && b.gz === existing.gz && b.gy >= existing.gy) {
        return null;
      }
    }
  }
  room.blocks.delete(key);
  room.blocksVersion++;
  broadcast(room, { type: 'raft:removed', key, by: playerId, blocksVersion: room.blocksVersion });
  return key;
}

function sanitizeCustomIsland(raw: unknown): SyncedCustomIsland | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = sanitizeText(r.id, 64);
  if (!SAFE_ID_RE.test(id)) return null;
  const name = sanitizeText(r.name, 36) || 'Captain Haven';
  const x = Number(r.x);
  const z = Number(r.z);
  const radius = Number(r.radius);
  const peakHeight = Number(r.peakHeight);
  const seed = Number(r.seed);
  const biomeRaw = sanitizeText(r.biome, 16);
  if (!Number.isFinite(x) || !Number.isFinite(z) || !ALLOWED_ISLAND_BIOMES.has(biomeRaw)) return null;

  const structures: SyncedCustomIsland['structures'] = [];
  if (Array.isArray(r.structures)) {
    for (const s of r.structures.slice(0, 16)) {
      const sv = sanitizeText(s, 20);
      if (ALLOWED_ISLAND_STRUCTURES.has(sv)) {
        structures.push(sv as SyncedCustomIsland['structures'][number]);
      }
    }
  }

  const props: SyncedCustomIslandProp[] = [];
  if (Array.isArray(r.props)) {
    for (const item of r.props.slice(0, 120)) {
      if (!item || typeof item !== 'object') continue;
      const p = item as Record<string, unknown>;
      const pid = sanitizeText(p.id, 64);
      const propId = sanitizeText(p.propId, 32);
      const lx = Number(p.lx);
      const ly = Number(p.ly);
      const lz = Number(p.lz);
      const rot = Math.round(Number(p.rot) || 0);
      if (!SAFE_ID_RE.test(pid) || !SAFE_META_ID_RE.test(propId)) continue;
      if (!Number.isFinite(lx) || !Number.isFinite(ly) || !Number.isFinite(lz)) continue;
      props.push({
        id: pid,
        propId,
        lx: Math.max(-80, Math.min(80, Number(lx.toFixed(2)))),
        ly: Math.max(-10, Math.min(80, Number(ly.toFixed(2)))),
        lz: Math.max(-80, Math.min(80, Number(lz.toFixed(2)))),
        rot: ((rot % 4) + 4) % 4,
      });
    }
  }

  const baseBlocks: SyncedIslandBaseBlock[] = [];
  if (Array.isArray(r.baseBlocks)) {
    for (const item of r.baseBlocks.slice(0, 220)) {
      if (!item || typeof item !== 'object') continue;
      const b = item as Record<string, unknown>;
      const bid = sanitizeText(b.id, 64);
      const type = sanitizeText(b.type, 28);
      const gx = Math.round(Number(b.gx));
      const gy = Math.round(Number(b.gy));
      const gz = Math.round(Number(b.gz));
      const baseY = Number(b.baseY);
      const rot = Math.round(Number(b.rot) || 0);
      if (!SAFE_ID_RE.test(bid) || !ALLOWED_BLOCK_TYPES.has(type)) continue;
      if (!Number.isFinite(gx) || !Number.isFinite(gy) || !Number.isFinite(gz) || !Number.isFinite(baseY)) continue;
      const rawPropId = sanitizeText(b.propId, 32);
      const rawElementId = sanitizeText(b.elementId, 32);
      baseBlocks.push({
        id: bid,
        type,
        gx: Math.max(-32, Math.min(32, gx)),
        gy: Math.max(0, Math.min(6, gy)),
        gz: Math.max(-32, Math.min(32, gz)),
        baseY: Math.max(-5, Math.min(60, Number(baseY.toFixed(2)))),
        rot: ((rot % 8) + 8) % 8,
        ...(SAFE_META_ID_RE.test(rawPropId) ? { propId: rawPropId } : {}),
        ...(SAFE_META_ID_RE.test(rawElementId) ? { elementId: rawElementId } : {}),
      });
    }
  }

  return {
    id,
    name,
    x: Math.max(-50000, Math.min(50000, Number(x.toFixed(2)))),
    z: Math.max(-50000, Math.min(50000, Number(z.toFixed(2)))),
    radius: Number.isFinite(radius) ? Math.max(14, Math.min(48, Number(radius.toFixed(1)))) : 22,
    peakHeight: Number.isFinite(peakHeight) ? Math.max(2, Math.min(16, Number(peakHeight.toFixed(2)))) : 5.5,
    biome: biomeRaw as SyncedCustomIsland['biome'],
    seed: Number.isFinite(seed) ? Math.max(1, Math.min(99999999, Math.round(seed))) : 1001,
    structures: structures.length > 0 ? structures : ['dock', 'palms'],
    props,
    baseBlocks,
    createdAt: Number.isFinite(Number(r.createdAt)) && Number(r.createdAt) > 0 ? Math.round(Number(r.createdAt)) : Date.now(),
    ...(r.isHome === true ? { isHome: true } : {}),
  };
}

export function applyIslandUpsert(
  room: Room,
  playerId: string,
  rawIsland: unknown,
): SyncedCustomIsland | null {
  if (!room.players.has(playerId)) return null;
  if (!room.allowBuild && room.hostId !== playerId) return null;
  const now = Date.now();
  const prevBuild = room.lastBuildAt.get(playerId) ?? 0;
  if (now - prevBuild < 80) return null;
  room.lastBuildAt.set(playerId, now);

  const island = sanitizeCustomIsland(rawIsland);
  if (!island) return null;
  if (!room.customIslands.has(island.id) && room.customIslands.size >= 8) {
    return null;
  }
  room.customIslands.set(island.id, island);
  room.islandsVersion++;
  broadcast(room, { type: 'island:upserted', island, by: playerId, islandsVersion: room.islandsVersion }, playerId);
  return island;
}

export function applyIslandRemove(room: Room, playerId: string, rawId: unknown): string | null {
  if (!room.players.has(playerId)) return null;
  if (!room.allowBuild && room.hostId !== playerId) return null;
  const id = sanitizeText(rawId, 64);
  if (!SAFE_ID_RE.test(id) || !room.customIslands.has(id)) return null;
  room.customIslands.delete(id);
  room.islandsVersion++;
  broadcast(room, { type: 'island:removed', islandId: id, by: playerId, islandsVersion: room.islandsVersion }, playerId);
  return id;
}

export function applyPveSync(room: Room, playerId: string, data: Record<string, unknown>): SyncedPveState | null {
  if (!room.players.has(playerId)) return null;
  if (room.hostId && room.hostId !== playerId) return null;
  const sharkHp = Number(data.sharkHp);
  const sharkX = Number(data.sharkX);
  const sharkZ = Number(data.sharkZ);
  if (!Number.isFinite(sharkHp) || !Number.isFinite(sharkX) || !Number.isFinite(sharkZ)) return null;

  const pve: SyncedPveState = {
    sharkHp: Math.max(0, Math.min(500, Math.round(sharkHp))),
    sharkX: Math.max(-50000, Math.min(50000, Number(sharkX.toFixed(2)))),
    sharkZ: Math.max(-50000, Math.min(50000, Number(sharkZ.toFixed(2)))),
    sharkState: sanitizeText(data.sharkState, 16) || 'circle',
    updatedAt: Date.now(),
  };
  const bossId = sanitizeText(data.bossId, 64);
  if (bossId && SAFE_ID_RE.test(bossId)) {
    pve.bossId = bossId;
    const bhp = Number(data.bossHp);
    const bmax = Number(data.bossMaxHp);
    const bphase = Number(data.bossPhase);
    const bx = Number(data.bossX);
    const bz = Number(data.bossZ);
    if (Number.isFinite(bhp)) pve.bossHp = Math.max(0, Math.min(50000, Math.round(bhp)));
    if (Number.isFinite(bmax)) pve.bossMaxHp = Math.max(1, Math.min(50000, Math.round(bmax)));
    if (Number.isFinite(bphase)) pve.bossPhase = Math.max(1, Math.min(5, Math.round(bphase)));
    if (Number.isFinite(bx)) pve.bossX = Math.max(-50000, Math.min(50000, Number(bx.toFixed(2))));
    if (Number.isFinite(bz)) pve.bossZ = Math.max(-50000, Math.min(50000, Number(bz.toFixed(2))));
  }
  room.pveState = pve;
  broadcast(room, { type: 'pve:sync', pve }, playerId);
  return pve;
}

export function applyPveDamage(
  room: Room,
  playerId: string,
  data: Record<string, unknown>,
): SyncedPveDamageEvent | null {
  const attacker = room.players.get(playerId);
  if (!attacker) return null;
  const now = Date.now();
  const prevPve = room.lastPveAt.get(playerId) ?? 0;
  if (now - prevPve < 90) return null;
  room.lastPveAt.set(playerId, now);

  const targetKind = data.targetKind === 'boss' ? 'boss' : data.targetKind === 'shark' ? 'shark' : null;
  if (!targetKind) return null;
  const targetId = sanitizeText(data.targetId, 64) || 'shark';
  const damage = Math.max(1, Math.min(240, Math.round(Number(data.damage) || 15)));
  const weaponId = sanitizeText(data.weaponId, 32) || 'cutlass';

  const ev: SyncedPveDamageEvent = {
    attackerId: playerId,
    attackerName: attacker.name,
    targetKind,
    targetId,
    damage,
    weaponId,
  };
  broadcast(room, { type: 'pve:damage', ...ev }, playerId);
  // Queue for HTTP-fallback peers (especially if the host is on HTTP polling)
  for (const pid of room.players.keys()) {
    if (pid === playerId || room.sockets.has(pid)) continue;
    const q = room.pendingPveDamage.get(pid) ?? [];
    q.push(ev);
    if (q.length > 16) q.shift();
    room.pendingPveDamage.set(pid, q);
  }
  return ev;
}

export function applyChatSend(
  room: Room,
  playerId: string,
  rawText: unknown,
  rawChannel: unknown,
): ChatMessage | null {
  const now = Date.now();
  const prevChat = room.lastChatAt.get(playerId) ?? 0;
  if (now - prevChat < 650) return null;
  const text = sanitizeText(rawText, 220);
  if (!text) return null;
  const sender = room.players.get(playerId);
  if (!sender) return null;
  room.lastChatAt.set(playerId, now);

  const channel = rawChannel === 'team' ? 'team' : 'global';
  const msg: ChatMessage = {
    id: `c-${now}-${Math.random().toString(36).slice(2, 6)}`,
    senderId: playerId,
    senderName: sender.name,
    senderTeam: sender.team,
    channel,
    text,
    ts: now,
  };
  room.chat.push(msg);
  if (room.chat.length > 60) room.chat.shift();
  const { senderTeam: _omit, ...publicMsg } = msg;
  if (channel === 'team') {
    for (const [pid, pws] of room.sockets.entries()) {
      const target = room.players.get(pid);
      if (target && target.team === sender.team && pws.readyState === 1) {
        pws.send(JSON.stringify({ type: 'chat:message', message: publicMsg }));
      }
    }
  } else {
    broadcast(room, { type: 'chat:message', message: publicMsg });
  }
  return publicMsg;
}

export function applyRoomConfig(room: Room, playerId: string, data: Record<string, unknown>) {
  if (room.hostId !== playerId) return;
  // Never allow locking or disabling building on public lobbies
  if (room.isPrivate) {
    if (typeof data.locked === 'boolean') room.locked = data.locked;
    if (typeof data.allowBuild === 'boolean') room.allowBuild = data.allowBuild;
  }
  if (typeof data.allowPvp === 'boolean') room.allowPvp = data.allowPvp;
  broadcast(room, {
    type: 'room:updated',
    locked: room.locked,
    allowBuild: room.allowBuild,
    allowPvp: room.allowPvp,
  });
}

function getPublicLobbySummary() {
  const list: Array<{
    id: string;
    name: string;
    mode: string;
    players: number;
    maxPlayers: number;
    seed: number;
    allowPvp: boolean;
  }> = [];
  for (const r of rooms.values()) {
    if (!r.isPrivate) {
      pruneStaleHttpPlayers(r);
      list.push({
        id: r.id,
        name: r.name,
        mode: r.mode,
        players: r.players.size,
        maxPlayers: r.maxPlayers,
        seed: r.seed,
        allowPvp: r.allowPvp,
      });
    }
  }
  return list;
}

export function createApiApp() {
  const app = express();
  app.use(express.json({ limit: '192kb' }));

  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    let totalPlayers = 0;
    for (const r of rooms.values()) {
      pruneStaleHttpPlayers(r);
      totalPlayers += r.players.size;
    }
    res.json({
      ok: true,
      runtime: process.env.VERCEL ? 'vercel-serverless' : 'node-server',
      configuredPublicLobbies: MAX_PUBLIC_LOBBIES,
      slotsPerLobby: MAX_PLAYERS_PER_LOBBY,
      totalConfiguredSlots: MAX_PUBLIC_LOBBIES * MAX_PLAYERS_PER_LOBBY,
      activePlayers: totalPlayers,
    });
  });

  app.get('/api/lobbies', (_req, res) => {
    res.json({ lobbies: getPublicLobbySummary() });
  });

  app.post('/api/quick-join', (req, res) => {
    if (process.env.VERCEL) {
      res.status(503).json({
        error: 'Sign in with Google above to join Global Cloud Multiplayer (Vercel serverless does not host guest lobbies).',
      });
      return;
    }
    const requestedMode = ['survival', 'sandbox', 'tdm'].includes(req.body?.mode)
      ? req.body.mode
      : 'survival';
    const candidates = Array.from(rooms.values()).filter((r) => {
      pruneStaleHttpPlayers(r);
      return !r.isPrivate && !r.locked && r.mode === requestedMode && r.players.size < r.maxPlayers;
    });
    candidates.sort((a, b) => b.players.size - a.players.size);
    if (candidates.length === 0) {
      res.status(503).json({ error: 'All lobbies for this mode are currently full. Queued.' });
      return;
    }
    const chosen = candidates[0];
    res.json({
      roomId: chosen.id,
      name: chosen.name,
      mode: chosen.mode,
      seed: chosen.seed,
      players: chosen.players.size,
      maxPlayers: chosen.maxPlayers,
    });
  });

  app.post('/api/rooms/private', (req, res) => {
    if (process.env.VERCEL) {
      res.status(503).json({
        error: 'Sign in with Google above to create a Global Cloud Private Room so friends on any device can join your invite code.',
      });
      return;
    }
    pruneIdlePrivateRooms();
    let privateCount = 0;
    for (const r of rooms.values()) {
      if (r.isPrivate) privateCount++;
    }
    if (privateCount >= MAX_PRIVATE_ROOMS) {
      res.status(503).json({ error: 'Private ocean capacity reached. Please try again shortly.' });
      return;
    }

    const name = sanitizeText(req.body?.name, 36) || 'Private Expedition';
    const mode: 'survival' | 'sandbox' | 'tdm' = ['survival', 'sandbox', 'tdm'].includes(req.body?.mode)
      ? req.body.mode
      : 'survival';
    const maxPlayers = Math.max(2, Math.min(50, Math.round(Number(req.body?.maxPlayers) || 12)));
    const rawPassword = sanitizeText(req.body?.password, 32) || undefined;
    const allowPvp = Boolean(req.body?.allowPvp);
    const allowBuild = req.body?.allowBuild !== false;
    const seed =
      Number.isFinite(Number(req.body?.seed)) && Number(req.body?.seed) >= 1
        ? Math.min(99999999, Math.floor(Number(req.body.seed)))
        : Math.floor(100000 + Math.random() * 899999);

    const code = generateRoomCode();
    if (!code) {
      res.status(503).json({ error: 'Could not allocate an invite code right now. Please retry.' });
      return;
    }

    const passwordSalt = rawPassword ? crypto.randomBytes(16).toString('hex') : undefined;
    const passwordHash = rawPassword && passwordSalt ? hashRoomPassword(rawPassword, passwordSalt) : undefined;
    const id = `priv-${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;
    const room: Room = {
      id,
      name,
      isPrivate: true,
      code,
      passwordSalt,
      passwordHash,
      validJoinTokens: new Map(),
      sessionTokens: new Map(),
      lastChatAt: new Map(),
      lastBuildAt: new Map(),
      lastHitAt: new Map(),
      lastPveAt: new Map(),
      mode,
      maxPlayers,
      hostId: null,
      helmsmanId: null,
      helmsmanUntil: 0,
      locked: false,
      allowBuild,
      allowPvp,
      seed,
      players: new Map(),
      dirtyPlayers: new Set(),
      playerLastSeen: new Map(),
      sockets: new Map(),
      pendingHits: new Map(),
      pendingPveDamage: new Map(),
      blocks: createDefaultRaftBlocks(),
      blocksVersion: 1,
      customIslands: new Map(),
      islandsVersion: 1,
      pveState: null,
      voyage: createDefaultVoyage(),
      voyageDirty: false,
      chat: [],
      bannedIds: new Set(),
      createdAt: Date.now(),
    };
    const joinToken = issueJoinToken(room);
    rooms.set(id, room);
    codeToRoomId.set(code, id);

    res.json({
      roomId: id,
      code,
      joinToken,
      name: room.name,
      mode: room.mode,
      seed: room.seed,
      maxPlayers: room.maxPlayers,
      hasPassword: Boolean(passwordHash),
    });
  });

  app.post('/api/rooms/resolve-code', (req, res) => {
    if (process.env.VERCEL) {
      res.status(503).json({
        error: 'Sign in with Google above to join a friend via Global Cloud Invite Code.',
      });
      return;
    }
    const code = sanitizeText(req.body?.code, 10).toUpperCase();
    const password = sanitizeText(req.body?.password, 32);
    const roomId = codeToRoomId.get(code);
    if (!roomId) {
      res.status(404).json({ error: 'Invite code not found.' });
      return;
    }
    const room = rooms.get(roomId);
    if (!room) {
      res.status(404).json({ error: 'Room no longer exists.' });
      return;
    }
    pruneStaleHttpPlayers(room);
    if (room.locked) {
      res.status(403).json({ error: 'This private room is currently locked by the host.' });
      return;
    }
    if (room.passwordHash && room.passwordSalt) {
      const candidate = hashRoomPassword(password, room.passwordSalt);
      if (!safeEqualHex(candidate, room.passwordHash)) {
        res.status(401).json({ error: 'Incorrect room password.' });
        return;
      }
    }
    if (room.players.size >= room.maxPlayers) {
      res.status(409).json({ error: 'This private room is full.' });
      return;
    }
    const joinToken = issueJoinToken(room);
    res.json({
      roomId: room.id,
      code: room.code,
      joinToken,
      name: room.name,
      mode: room.mode,
      seed: room.seed,
      players: room.players.size,
      maxPlayers: room.maxPlayers,
    });
  });

  // HTTP Multiplayer Fallback Sync endpoints (authenticated via per-session cryptographic token)
  app.post('/api/mp/join', (req, res) => {
    if (process.env.VERCEL) {
      res.status(503).json({
        error: 'Sign in with Google above for Global Cloud Multiplayer on Vercel.',
      });
      return;
    }
    const roomId = sanitizeText(req.body?.roomId, 64);
    const joinToken = sanitizeText(req.body?.joinToken, 128);
    const password = sanitizeText(req.body?.password, 32);
    const room = rooms.get(roomId);
    if (!room) {
      res.status(404).json({ error: 'Lobby not found.' });
      return;
    }
    const playerId = `h-${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;
    const result = joinPlayerToRoom(room, playerId, req.body?.name, undefined, { joinToken, password });
    if (!result.ok) {
      res.status(403).json({ error: result.error });
      return;
    }
    res.json(result.initPayload);
  });

  app.post('/api/mp/poll', (req, res) => {
    const roomId = sanitizeText(req.body?.roomId, 64);
    const playerId = sanitizeText(req.body?.playerId, 64);
    const bearer = req.headers.authorization?.startsWith('Bearer ')
      ? req.headers.authorization.slice(7).trim()
      : req.body?.sessionToken;
    const room = rooms.get(roomId);
    if (!room) {
      res.status(404).json({ error: 'Lobby not found.' });
      return;
    }
    const player = room.players.get(playerId);
    if (!player) {
      res.status(410).json({ error: 'Session expired. Rejoining...' });
      return;
    }
    if (!verifySessionToken(room, playerId, bearer)) {
      res.status(401).json({ error: 'Invalid session token.' });
      return;
    }
    pruneStaleHttpPlayers(room);
    if (req.body?.state && typeof req.body.state === 'object') {
      applyPlayerState(room, playerId, req.body.state as Record<string, unknown>);
    } else {
      room.playerLastSeen.set(playerId, Date.now());
    }
    const knownBlocksVersion = Number(req.body?.blocksVersion);
    const includeBlocks = !Number.isFinite(knownBlocksVersion) || knownBlocksVersion !== room.blocksVersion;
    const knownIslandsVersion = Number(req.body?.islandsVersion);
    const includeIslands = !Number.isFinite(knownIslandsVersion) || knownIslandsVersion !== room.islandsVersion;
    const pendingHits = room.pendingHits.get(playerId) ?? [];
    if (pendingHits.length > 0) {
      room.pendingHits.delete(playerId);
    }
    const pendingPveDamage = room.pendingPveDamage.get(playerId) ?? [];
    if (pendingPveDamage.length > 0) {
      room.pendingPveDamage.delete(playerId);
    }
    res.json({
      room: {
        hostId: room.hostId,
        locked: room.locked,
        allowBuild: room.allowBuild,
        allowPvp: room.allowPvp,
      },
      voyage: room.voyage,
      blocksVersion: room.blocksVersion,
      islandsVersion: room.islandsVersion,
      players: Array.from(room.players.values()),
      ...(includeBlocks ? { blocks: Array.from(room.blocks.values()) } : {}),
      ...(includeIslands ? { customIslands: Array.from(room.customIslands.values()) } : {}),
      ...(room.pveState ? { pveState: room.pveState } : {}),
      ...(pendingHits.length > 0 ? { hits: pendingHits } : {}),
      ...(pendingPveDamage.length > 0 ? { pveDamage: pendingPveDamage } : {}),
      chat: visibleChatForPlayer(room, player.team),
    });
  });

  app.post('/api/mp/action', (req, res) => {
    const roomId = sanitizeText(req.body?.roomId, 64);
    const playerId = sanitizeText(req.body?.playerId, 64);
    const bearer = req.headers.authorization?.startsWith('Bearer ')
      ? req.headers.authorization.slice(7).trim()
      : req.body?.sessionToken;
    const type = sanitizeText(req.body?.type, 32);
    const room = rooms.get(roomId);
    if (!room || !room.players.has(playerId)) {
      res.status(404).json({ error: 'Room session not found.' });
      return;
    }
    if (!verifySessionToken(room, playerId, bearer)) {
      res.status(401).json({ error: 'Invalid session token.' });
      return;
    }
    room.playerLastSeen.set(playerId, Date.now());
    if (type === 'raft:place') {
      const block = applyPlaceBlock(room, playerId, req.body);
      res.json({ ok: Boolean(block), block, blocksVersion: room.blocksVersion });
      return;
    }
    if (type === 'raft:remove') {
      const key = applyRemoveBlock(room, playerId, req.body?.key);
      res.json({ ok: Boolean(key), key, blocksVersion: room.blocksVersion });
      return;
    }
    if (type === 'raft:hp') {
      const updates = applyBlockHpUpdate(room, playerId, req.body);
      res.json({ ok: updates.length > 0, updates, blocksVersion: room.blocksVersion });
      return;
    }
    if (type === 'raft:voyage') {
      applyVoyageUpdate(room, playerId, req.body);
      res.json({ ok: true });
      return;
    }
    if (type === 'player:hit') {
      const hit = applyPlayerHit(room, playerId, req.body);
      res.json({ ok: Boolean(hit) });
      return;
    }
    if (type === 'island:upsert') {
      const island = applyIslandUpsert(room, playerId, req.body?.island);
      res.json({ ok: Boolean(island), island, islandsVersion: room.islandsVersion });
      return;
    }
    if (type === 'island:remove') {
      const islandId = applyIslandRemove(room, playerId, req.body?.islandId);
      res.json({ ok: Boolean(islandId), islandId, islandsVersion: room.islandsVersion });
      return;
    }
    if (type === 'pve:sync') {
      const pve = applyPveSync(room, playerId, req.body);
      res.json({ ok: Boolean(pve) });
      return;
    }
    if (type === 'pve:damage') {
      const ev = applyPveDamage(room, playerId, req.body);
      res.json({ ok: Boolean(ev) });
      return;
    }
    if (type === 'chat:send') {
      const message = applyChatSend(room, playerId, req.body?.text, req.body?.channel);
      res.json({ ok: Boolean(message), message });
      return;
    }
    if (type === 'room:config') {
      applyRoomConfig(room, playerId, req.body);
      res.json({ ok: true });
      return;
    }
    res.status(400).json({ error: 'Unknown action type.' });
  });

  app.post('/api/mp/leave', (req, res) => {
    const roomId = sanitizeText(req.body?.roomId, 64);
    const playerId = sanitizeText(req.body?.playerId, 64);
    const bearer = req.headers.authorization?.startsWith('Bearer ')
      ? req.headers.authorization.slice(7).trim()
      : req.body?.sessionToken;
    const room = rooms.get(roomId);
    if (room && playerId && verifySessionToken(room, playerId, bearer)) {
      removePlayerFromRoom(room, playerId);
    }
    res.json({ ok: true });
  });

  return app;
}

const app = createApiApp();
export default app;
