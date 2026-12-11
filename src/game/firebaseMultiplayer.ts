import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type { BuildPieceType, ChatMessage, CustomIslandData, IslandBiome, LobbySummary } from './types';
import type {
  MultiplayerCallbacks,
  RemotePlayerData,
  RoomInitPayload,
  SyncedBlockData,
  SyncedPveState,
  SyncedVoyageState,
} from './multiplayer';

const REGION_NAMES = [
  'Coral Horizon', 'Emerald Shoals', 'Suncrest Sea', 'Azure Trench', 'Tradewind Reach',
  'Tempest Atoll', 'Sunken Spire', 'Pelican Cove', 'Driftwood Bay', 'Gale Meridian',
  'Sapphire Reef', 'Tidebreaker', 'Mariner Pass', 'Nautilus Deep', 'Albatross Wake',
  'Kraken Sound', 'Cinder Cay', 'Golden Strait', 'Compass Isle', 'Maelstrom Edge',
  'Starboard Basin', 'Seaglass Haven', 'Abyssal Rim', 'Typhoon Gate', 'Horizon Prime',
];

const PLAYER_COLORS = [
  '#e09f3e', '#48cae4', '#e76f51', '#52b788', '#f4a261',
  '#90be6d', '#4ea8de', '#f9c74f', '#c77dff', '#ff6b8b',
  '#2ec4b6', '#ffb703', '#8ecae6', '#fb8500', '#80ed99',
  '#ff758f', '#a8dadc', '#ffd166', '#72efdd', '#f28482',
];

const ALLOWED_BLOCK_TYPES = new Set<string>([
  'foundation', 'iron_foundation', 'triangle_floor', 'triangle_iron', 'collection_net',
  'wall', 'armor_wall', 'half_wall', 'window_wall', 'door_wall', 'archway', 'pillar', 'stairs',
  'boarding_ramp', 'roof', 'triangle_roof', 'sloped_roof', 'railing', 'watchtower',
  'engine', 'turbo_engine', 'campfire', 'smelter', 'purifier', 'rain_catcher', 'chest',
  'cargo_crate', 'crop_plot', 'hammock', 'sail', 'wheel', 'anchor', 'cannon', 'ballista', 'lantern', 'flagpole',
  'trophy_pedestal', 'crafting_table', 'radar_computer', 'radar_antenna', 'raft_prop', 'base_element',
]);

const ALLOWED_BIOMES = new Set<IslandBiome>(['tropical', 'volcanic', 'frozen', 'desert', 'ancient']);
const SAFE_ID_RE = /^[a-zA-Z0-9_\-]{1,64}$/;
const SAFE_META_ID_RE = /^[a-zA-Z0-9_\-]{1,32}$/;

export interface PublicLobbyTemplate {
  id: string;
  name: string;
  mode: 'survival' | 'sandbox' | 'tdm';
  maxPlayers: number;
  seed: number;
  allowPvp: boolean;
}

export const PUBLIC_LOBBY_TEMPLATES: PublicLobbyTemplate[] = REGION_NAMES.map((region, i) => {
  const mode: 'survival' | 'sandbox' | 'tdm' = i < 18 ? 'survival' : i < 22 ? 'sandbox' : 'tdm';
  return {
    id: `pub-${i + 1}`,
    name: `${region} #${i + 1}`,
    mode,
    maxPlayers: mode === 'tdm' ? 20 : 50,
    seed: 104729 + i * 7919,
    allowPvp: mode === 'tdm',
  };
});

function sanitizeStr(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}

function blockKeyToDocId(key: string): string {
  return key.replace(/,/g, '_').replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 64);
}

function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

async function hashPassword(code: string, password: string): Promise<string> {
  const clean = password.trim();
  if (!clean) return '';
  const data = new TextEncoder().encode(`${code}:${clean}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function isPlayerFresh(lastSeen: unknown): boolean {
  if (!lastSeen) return true;
  if (typeof (lastSeen as Timestamp).toMillis === 'function') {
    return Date.now() - (lastSeen as Timestamp).toMillis() < 95_000;
  }
  return true;
}

function extractVoyageFromRoom(d: Record<string, unknown>): SyncedVoyageState {
  const w = String(d.weather || 'clear');
  const rawHelm = typeof d.helmsmanId === 'string' && SAFE_ID_RE.test(d.helmsmanId) ? d.helmsmanId : undefined;
  return {
    raftX: Number.isFinite(Number(d.raftX)) ? Number(d.raftX) : 0,
    raftZ: Number.isFinite(Number(d.raftZ)) ? Number(d.raftZ) : 0,
    raftYaw: Number.isFinite(Number(d.raftYaw)) ? Number(d.raftYaw) : 0,
    raftSpeed: Number.isFinite(Number(d.raftSpeed)) ? Number(d.raftSpeed) : 0,
    sailOpen: Boolean(d.sailOpen),
    anchorDropped: Boolean(d.anchorDropped),
    engineRunning: Boolean(d.engineRunning),
    weather:
      w === 'windy' || w === 'fog' || w === 'rain' || w === 'storm' || w === 'snow' || w === 'heatwave'
        ? w
        : 'clear',
    timeOfDay: Number.isFinite(Number(d.timeOfDay)) ? Number(d.timeOfDay) : 0.42,
    day: Number.isFinite(Number(d.day)) ? Number(d.day) : 1,
    ...(rawHelm ? { helmsmanId: rawHelm } : {}),
  };
}

function parseIslandDoc(d: Record<string, unknown>): CustomIslandData | null {
  const id = sanitizeStr(d.id, 64);
  if (!SAFE_ID_RE.test(id)) return null;
  const biomeRaw = sanitizeStr(d.biome, 16) as IslandBiome;
  const biome: IslandBiome = ALLOWED_BIOMES.has(biomeRaw) ? biomeRaw : 'tropical';
  return {
    id,
    name: sanitizeStr(d.name, 36) || 'Captain Isle',
    x: Number.isFinite(Number(d.x)) ? Number(d.x) : 0,
    z: Number.isFinite(Number(d.z)) ? Number(d.z) : 0,
    radius: Number.isFinite(Number(d.radius)) ? Math.max(14, Math.min(48, Number(d.radius))) : 22,
    peakHeight: Number.isFinite(Number(d.peakHeight)) ? Math.max(2, Math.min(16, Number(d.peakHeight))) : 5.5,
    biome,
    seed: Number.isFinite(Number(d.seed)) ? Math.max(1, Math.round(Number(d.seed))) : 1001,
    structures: Array.isArray(d.structures) ? (d.structures.slice(0, 16) as CustomIslandData['structures']) : ['dock', 'palms'],
    props: Array.isArray(d.props) ? (d.props.slice(0, 120) as CustomIslandData['props']) : [],
    baseBlocks: Array.isArray(d.baseBlocks) ? (d.baseBlocks.slice(0, 220) as CustomIslandData['baseBlocks']) : [],
    isHome: Boolean(d.isHome),
  };
}

export async function fetchCloudPublicLobbies(): Promise<LobbySummary[]> {
  const user = auth.currentUser;
  const counts = new Map<string, number>();

  if (user) {
    try {
      const q = query(collection(db, 'rooms'), where('isPrivate', '==', false), limit(25));
      const snap = await getDocs(q);
      const freshCutoff = Timestamp.fromMillis(Date.now() - 95_000);
      await Promise.all(
        snap.docs.map(async (roomDoc) => {
          try {
            const pq = query(
              collection(db, 'rooms', roomDoc.id, 'players'),
              where('lastSeen', '>=', freshCutoff),
              limit(50),
            );
            const c = await getCountFromServer(pq);
            counts.set(roomDoc.id, c.data().count);
          } catch {
            counts.set(roomDoc.id, 0);
          }
        }),
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'rooms');
    }
  }

  return PUBLIC_LOBBY_TEMPLATES.map((tpl) => ({
    id: tpl.id,
    name: tpl.name,
    mode: tpl.mode,
    players: counts.get(tpl.id) ?? 0,
    maxPlayers: tpl.maxPlayers,
    seed: tpl.seed,
    allowPvp: tpl.allowPvp,
  }));
}

export async function quickJoinCloudLobby(
  mode: 'survival' | 'sandbox' | 'tdm',
): Promise<{ roomId: string; name: string; seed: number } | { error: string }> {
  const lobbies = await fetchCloudPublicLobbies();
  const candidates = lobbies.filter((l) => l.mode === mode && l.players < l.maxPlayers);
  candidates.sort((a, b) => b.players - a.players);
  if (candidates.length === 0) {
    return { error: 'All cloud lobbies for this mode are currently full.' };
  }
  const chosen = candidates[0];
  return { roomId: chosen.id, name: chosen.name, seed: chosen.seed };
}

export async function createCloudPrivateRoom(opts: {
  name: string;
  mode: 'survival' | 'sandbox' | 'tdm';
  maxPlayers: number;
  password?: string;
  allowPvp: boolean;
  allowBuild: boolean;
}): Promise<{ roomId: string; code: string; name: string; seed: number } | { error: string }> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    return { error: 'Please sign in with Google first to create a Cloud Private Room.' };
  }

  const name = sanitizeStr(opts.name, 36) || 'Private Expedition';
  const mode = ['survival', 'sandbox', 'tdm'].includes(opts.mode) ? opts.mode : 'survival';
  const maxPlayers = Math.max(2, Math.min(50, Math.round(Number(opts.maxPlayers) || 12)));
  const seed = Math.floor(100000 + Math.random() * 899999);
  const code = generateInviteCode();
  const roomId = `priv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const passHash = await hashPassword(code, opts.password || '');

  const batch = writeBatch(db);
  const roomRef = doc(db, 'rooms', roomId);
  const codeRef = doc(db, 'roomCodes', code);

  batch.set(roomRef, {
    id: roomId,
    name,
    isPrivate: true,
    code,
    mode,
    maxPlayers,
    hostId: user.uid,
    locked: false,
    allowBuild: opts.allowBuild !== false,
    allowPvp: Boolean(opts.allowPvp),
    seed,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(codeRef, {
    code,
    roomId,
    hostId: user.uid,
    name,
    mode,
    seed,
    passHash,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `rooms/${roomId}`);
  }

  return { roomId, code, name, seed };
}

export async function resolveCloudInviteCode(
  rawCode: string,
  password?: string,
): Promise<{ roomId: string; code: string; name: string; mode: 'survival' | 'sandbox' | 'tdm'; seed: number } | { error: string }> {
  const user = auth.currentUser;
  if (!user) {
    return { error: 'Please sign in with Google first to join a Cloud Private Room.' };
  }
  const code = sanitizeStr(rawCode, 6).toUpperCase();
  if (!/^[A-Z2-9]{6}$/.test(code)) {
    return { error: 'Invite code must be 6 valid characters.' };
  }

  const codePath = `roomCodes/${code}`;
  let codeSnap;
  try {
    codeSnap = await getDoc(doc(db, 'roomCodes', code));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, codePath);
  }
  if (!codeSnap.exists()) {
    return { error: 'Invite code not found.' };
  }
  const codeData = codeSnap.data();
  const expectedHash = String(codeData.passHash || '');
  if (expectedHash) {
    const providedHash = await hashPassword(code, password || '');
    if (providedHash !== expectedHash) {
      return { error: 'Incorrect room password.' };
    }
  }

  const roomId = String(codeData.roomId);
  let roomSnap;
  try {
    roomSnap = await getDoc(doc(db, 'rooms', roomId));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `rooms/${roomId}`);
  }
  if (!roomSnap.exists()) {
    return { error: 'This private room no longer exists.' };
  }
  const rData = roomSnap.data();
  if (rData.locked && rData.hostId !== user.uid) {
    return { error: 'This private room is locked by the host.' };
  }

  return {
    roomId,
    code,
    name: String(rData.name),
    mode: rData.mode as 'survival' | 'sandbox' | 'tdm',
    seed: Number(rData.seed),
  };
}

export class FirebaseRoomSession {
  private roomId: string;
  private uid: string;
  private playerName: string;
  private cb: MultiplayerCallbacks;
  private unsubs: Unsubscribe[] = [];
  private active = false;
  private connectedAtMs = Date.now();

  private lastWriteTs = 0;
  private lastSentState: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    anim: string;
    heldItem: string;
    hp: number;
  } | null = null;
  private pendingState: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    anim: string;
    heldItem: string;
    hp: number;
  } | null = null;
  private heartbeatTimer: number | null = null;
  private selfTeam: 'neutral' | 'blue' | 'red' = 'neutral';
  private selfColor = PLAYER_COLORS[0];
  private roomIsPrivate = false;
  private roomHostId = '';
  private roomAllowBuild = true;
  private roomAllowPvp = false;
  private lastChatSentTs = 0;
  private lastBlockActionTs = 0;
  private lastVoyageWriteTs = 0;
  private lastHitSentTs = 0;
  private lastPveSyncTs = 0;
  private lastPveDmgTs = 0;
  private hostClaimInFlight = false;
  private pageHideHandler: (() => void) | null = null;

  private knownPlayers = new Set<string>();
  private playerTeams = new Map<string, 'neutral' | 'blue' | 'red'>();
  private knownBlocks = new Set<string>();
  private blockHpMap = new Map<string, number>();
  private blockMeta = new Map<string, { gx: number; gy: number; gz: number; type: BuildPieceType }>();
  private knownIslandIds = new Set<string>();
  private seenMessages = new Set<string>();
  private seenHitIds = new Set<string>();
  private seenPveIds = new Set<string>();

  constructor(roomId: string, uid: string, playerName: string, cb: MultiplayerCallbacks) {
    this.roomId = roomId;
    this.uid = uid;
    this.playerName = sanitizeStr(playerName, 22) || `Sailor ${uid.slice(0, 4)}`;
    this.cb = cb;
  }

  private async maybeClaimHost(activeIds: Set<string>) {
    if (!this.active || this.hostClaimInFlight) return;
    if (!this.roomHostId || this.roomHostId === this.uid || activeIds.has(this.roomHostId)) return;
    const sorted = Array.from(activeIds).sort();
    if (sorted[0] !== this.uid) return;
    this.hostClaimInFlight = true;
    try {
      await updateDoc(doc(db, 'rooms', this.roomId), {
        hostId: this.uid,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Previous host doc may still be pending cleanup or another captain claimed host simultaneously
    } finally {
      this.hostClaimInFlight = false;
    }
  }

  public async connect(): Promise<void> {
    this.connectedAtMs = Date.now();
    const roomRef = doc(db, 'rooms', this.roomId);
    let roomSnap;
    try {
      roomSnap = await getDoc(roomRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `rooms/${this.roomId}`);
    }

    let roomMeta: RoomInitPayload['room'];
    let initVoyage: SyncedVoyageState = {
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

    if (!roomSnap.exists()) {
      const tpl = PUBLIC_LOBBY_TEMPLATES.find((t) => t.id === this.roomId);
      if (!tpl) {
        this.cb.onError('Cloud lobby not found.');
        return;
      }
      try {
        await setDoc(roomRef, {
          id: tpl.id,
          name: tpl.name,
          isPrivate: false,
          code: '',
          mode: tpl.mode,
          maxPlayers: tpl.maxPlayers,
          hostId: this.uid,
          locked: false,
          allowBuild: true,
          allowPvp: tpl.allowPvp,
          seed: tpl.seed,
          ...initVoyage,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `rooms/${this.roomId}`);
      }
      roomMeta = {
        id: tpl.id,
        name: tpl.name,
        code: undefined,
        isPrivate: false,
        mode: tpl.mode,
        seed: tpl.seed,
        hostId: this.uid,
        locked: false,
        allowBuild: true,
        allowPvp: tpl.allowPvp,
        maxPlayers: tpl.maxPlayers,
      };
    } else {
      const d = roomSnap.data();
      if (d.locked && d.hostId !== this.uid) {
        this.cb.onError('This ocean room is locked by the host.');
        return;
      }
      initVoyage = extractVoyageFromRoom(d);
      roomMeta = {
        id: String(d.id),
        name: String(d.name),
        code: d.code ? String(d.code) : undefined,
        isPrivate: Boolean(d.isPrivate),
        mode: d.mode as 'survival' | 'sandbox' | 'tdm',
        seed: Number(d.seed),
        hostId: String(d.hostId),
        locked: Boolean(d.locked),
        allowBuild: Boolean(d.allowBuild),
        allowPvp: Boolean(d.allowPvp),
        maxPlayers: Number(d.maxPlayers),
      };
    }

    // Fetch existing players
    const playersQ = query(collection(db, 'rooms', this.roomId, 'players'), limit(50));
    let existingPlayersSnap;
    try {
      existingPlayersSnap = await getDocs(playersQ);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, `rooms/${this.roomId}/players`);
    }

    const activePlayers: RemotePlayerData[] = [];
    for (const d of existingPlayersSnap.docs) {
      const p = d.data();
      if (!isPlayerFresh(p.lastSeen)) continue;
      activePlayers.push({
        id: String(p.id),
        name: String(p.name),
        x: Number(p.x),
        y: Number(p.y),
        z: Number(p.z),
        yaw: Number(p.yaw),
        pitch: Number(p.pitch),
        anim: String(p.anim),
        heldItem: String(p.heldItem),
        team: p.team as 'neutral' | 'blue' | 'red',
        hp: Number(p.hp),
        color: String(p.color),
      });
    }

    const otherActivePlayers = activePlayers.filter((p) => p.id !== this.uid);
    if (otherActivePlayers.length >= roomMeta.maxPlayers) {
      this.cb.onError('This ocean room is currently full.');
      return;
    }

    this.roomIsPrivate = roomMeta.isPrivate;
    this.roomHostId = roomMeta.hostId;
    this.roomAllowBuild = roomMeta.allowBuild;
    this.roomAllowPvp = roomMeta.allowPvp;

    const colorIdx = Math.abs(this.uid.charCodeAt(0) + activePlayers.length) % PLAYER_COLORS.length;
    this.selfColor = PLAYER_COLORS[colorIdx];
    const blueCount = activePlayers.filter((p) => p.team === 'blue').length;
    const redCount = activePlayers.filter((p) => p.team === 'red').length;
    this.selfTeam = roomMeta.mode === 'tdm' ? (blueCount <= redCount ? 'blue' : 'red') : 'neutral';

    // Spread spawn coordinates around the roomy 4x4 starter deck center (+1.0, +1.0) so 10-20 captains never stack
    const spawnSlot = otherActivePlayers.length;
    const spawnRing = spawnSlot === 0 ? 0 : 1 + Math.floor((spawnSlot - 1) / 8);
    const spawnAngle = ((spawnSlot - 1) % 8) * (Math.PI / 4) + spawnRing * 0.35;
    const spawnRad = Math.min(3.5, spawnRing * 1.35);
    const deckCenterOffset = 1.0;
    const spawnX = Number(
      (initVoyage.raftX + deckCenterOffset + (spawnSlot === 0 ? 0 : Math.cos(spawnAngle) * spawnRad)).toFixed(2),
    );
    const spawnZ = Number(
      (initVoyage.raftZ + deckCenterOffset + (spawnSlot === 0 ? 0 : Math.sin(spawnAngle) * spawnRad)).toFixed(2),
    );

    const selfState: RemotePlayerData = {
      id: this.uid,
      name: this.playerName,
      x: spawnX,
      y: 1.8,
      z: spawnZ,
      yaw: initVoyage.raftYaw,
      pitch: 0,
      anim: 'idle',
      heldItem: 'hook',
      team: this.selfTeam,
      hp: 100,
      color: this.selfColor,
    };

    const playerRef = doc(db, 'rooms', this.roomId, 'players', this.uid);
    try {
      await setDoc(playerRef, {
        ...selfState,
        roomId: this.roomId,
        lastSeen: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `rooms/${this.roomId}/players/${this.uid}`);
    }

    // Fetch existing raft blocks (seed 4x4 starter foundations once if room has zero blocks)
    const blocksQ = query(
      collection(db, 'rooms', this.roomId, 'blocks'),
      where('roomId', '==', this.roomId),
      limit(700),
    );
    let blocksSnap;
    try {
      blocksSnap = await getDocs(blocksQ);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, `rooms/${this.roomId}/blocks`);
    }

    const initBlocks: SyncedBlockData[] = [];
    if (blocksSnap.empty) {
      const seedBatch = writeBatch(db);
      for (let gx = -1; gx <= 2; gx++) {
        for (let gz = -1; gz <= 2; gz++) {
          const gy = 0;
          const key = `${gx},${gy},${gz},foundation`;
          const bId = blockKeyToDocId(key);
          seedBatch.set(doc(db, 'rooms', this.roomId, 'blocks', bId), {
            roomId: this.roomId,
            key,
            gx,
            gy,
            gz,
            type: 'foundation',
            rot: 0,
            hp: 110,
            placedBy: this.uid,
            updatedAt: serverTimestamp(),
          });
          initBlocks.push({ key, gx, gy, gz, type: 'foundation', rot: 0, hp: 110 });
        }
      }
      try {
        await seedBatch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `rooms/${this.roomId}/blocks`);
      }
    } else {
      for (const bd of blocksSnap.docs) {
        const b = bd.data();
        initBlocks.push({
          key: String(b.key),
          gx: Number(b.gx),
          gy: Number(b.gy),
          gz: Number(b.gz),
          type: b.type as BuildPieceType,
          rot: Number(b.rot),
          hp: Number(b.hp),
          ...(typeof b.propId === 'string' && SAFE_META_ID_RE.test(b.propId) ? { propId: b.propId } : {}),
          ...(typeof b.elementId === 'string' && SAFE_META_ID_RE.test(b.elementId) ? { elementId: b.elementId } : {}),
        });
      }
    }

    // Fetch existing custom islands for this room
    const islandsQ = query(
      collection(db, 'rooms', this.roomId, 'islands'),
      where('roomId', '==', this.roomId),
      limit(8),
    );
    const initIslands: CustomIslandData[] = [];
    try {
      const islSnap = await getDocs(islandsQ);
      for (const d of islSnap.docs) {
        const parsed = parseIslandDoc(d.data());
        if (parsed) initIslands.push(parsed);
      }
    } catch {
      // Non-fatal if collection empty/unavailable
    }

    // Fetch newest 40 chat messages
    const msgQ = query(
      collection(db, 'rooms', this.roomId, 'messages'),
      orderBy('ts', 'desc'),
      limit(40),
    );
    let msgSnap;
    try {
      msgSnap = await getDocs(msgQ);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, `rooms/${this.roomId}/messages`);
    }

    const initChat: ChatMessage[] = msgSnap.docs
      .map((md) => {
        const m = md.data();
        return {
          id: String(m.id),
          senderId: String(m.senderId),
          senderName: String(m.senderName),
          channel: m.channel as 'global' | 'team' | 'system',
          text: String(m.text),
          ts: Number(m.ts),
        };
      })
      .sort((a, b) => a.ts - b.ts)
      .slice(-25);

    const mergedPlayers = activePlayers.filter((p) => p.id !== this.uid);
    mergedPlayers.push(selfState);

    this.knownPlayers = new Set(mergedPlayers.map((p) => p.id));
    this.playerTeams = new Map(mergedPlayers.map((p) => [p.id, p.team]));
    this.knownBlocks = new Set(initBlocks.map((b) => b.key));
    this.blockHpMap = new Map(initBlocks.map((b) => [b.key, b.hp]));
    this.blockMeta = new Map(initBlocks.map((b) => [b.key, { gx: b.gx, gy: b.gy, gz: b.gz, type: b.type }]));
    this.knownIslandIds = new Set(initIslands.map((i) => i.id));
    this.seenMessages = new Set(initChat.map((m) => m.id));
    this.active = true;

    const visibleInitChat = initChat.filter((m) => {
      if (m.channel !== 'team') return true;
      const team = this.playerTeams.get(m.senderId);
      return !team || team === this.selfTeam;
    });

    this.cb.onInit({
      selfId: this.uid,
      room: roomMeta,
      voyage: initVoyage,
      players: mergedPlayers,
      blocks: initBlocks,
      customIslands: initIslands,
      chat: visibleInitChat,
    });

    // If the previous host already left before we joined, claim host cleanly
    void this.maybeClaimHost(this.knownPlayers);

    // Attach real-time Firestore listeners (all bounded & cleaned up on disconnect)
    const unsubRoom = onSnapshot(
      roomRef,
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        const nextHostId = String(d.hostId || this.roomHostId);
        if (nextHostId && nextHostId !== this.roomHostId) {
          this.roomHostId = nextHostId;
          this.cb.onHostChanged?.(nextHostId);
        }
        this.roomAllowBuild = Boolean(d.allowBuild);
        this.roomAllowPvp = Boolean(d.allowPvp);
        this.cb.onRoomUpdated({
          locked: Boolean(d.locked),
          allowBuild: Boolean(d.allowBuild),
          allowPvp: Boolean(d.allowPvp),
        });
        if ('raftX' in d || 'sailOpen' in d || 'weather' in d) {
          this.cb.onVoyageUpdated?.(extractVoyageFromRoom(d));
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, `rooms/${this.roomId}`),
    );

    const unsubPlayers = onSnapshot(
      playersQ,
      (snap) => {
        const currentIds = new Set<string>();
        const liveList: RemotePlayerData[] = [];
        for (const docSnap of snap.docs) {
          const p = docSnap.data();
          if (!isPlayerFresh(p.lastSeen)) continue;
          const rp: RemotePlayerData = {
            id: String(p.id),
            name: String(p.name),
            x: Number(p.x),
            y: Number(p.y),
            z: Number(p.z),
            yaw: Number(p.yaw),
            pitch: Number(p.pitch),
            anim: String(p.anim),
            heldItem: String(p.heldItem),
            team: p.team as 'neutral' | 'blue' | 'red',
            hp: Number(p.hp),
            color: String(p.color),
          };
          currentIds.add(rp.id);
          liveList.push(rp);
        }

        for (const rp of liveList) {
          this.playerTeams.set(rp.id, rp.team);
          if (rp.id === this.uid) continue;
          if (!this.knownPlayers.has(rp.id)) {
            this.cb.onPlayerJoined(rp, liveList.length);
          } else {
            this.cb.onPlayerMoved(rp);
          }
        }
        for (const prevId of this.knownPlayers) {
          if (prevId !== this.uid && !currentIds.has(prevId)) {
            this.cb.onPlayerLeft(prevId, liveList.length);
          }
        }
        this.knownPlayers = currentIds;
        // Automatic deterministic host migration if the current host left the room
        void this.maybeClaimHost(currentIds);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, `rooms/${this.roomId}/players`),
    );

    const unsubBlocks = onSnapshot(
      blocksQ,
      (snap) => {
        const nextKeys = new Set<string>();
        const nextMeta = new Map<string, { gx: number; gy: number; gz: number; type: BuildPieceType }>();
        const hpChanges: Array<{ key: string; hp: number }> = [];
        for (const docSnap of snap.docs) {
          const b = docSnap.data();
          const key = String(b.key);
          const gx = Number(b.gx);
          const gy = Number(b.gy);
          const gz = Number(b.gz);
          const hp = Number(b.hp);
          const type = b.type as BuildPieceType;
          nextKeys.add(key);
          nextMeta.set(key, { gx, gy, gz, type });
          if (!this.knownBlocks.has(key)) {
            this.cb.onBlockPlaced({
              key,
              gx,
              gy,
              gz,
              type,
              rot: Number(b.rot),
              hp,
              ...(typeof b.propId === 'string' && SAFE_META_ID_RE.test(b.propId) ? { propId: b.propId } : {}),
              ...(typeof b.elementId === 'string' && SAFE_META_ID_RE.test(b.elementId) ? { elementId: b.elementId } : {}),
            });
          } else if (this.blockHpMap.get(key) !== hp) {
            hpChanges.push({ key, hp });
          }
          this.blockHpMap.set(key, hp);
        }
        for (const oldKey of this.knownBlocks) {
          if (!nextKeys.has(oldKey)) {
            this.cb.onBlockRemoved(oldKey);
            this.blockHpMap.delete(oldKey);
          }
        }
        this.knownBlocks = nextKeys;
        this.blockMeta = nextMeta;
        if (hpChanges.length > 0) {
          this.cb.onBlockHpUpdated?.(hpChanges);
        }
      },
      (error) => handleFirestoreError(error, OperationType.LIST, `rooms/${this.roomId}/blocks`),
    );

    const unsubIslands = onSnapshot(
      islandsQ,
      (snap) => {
        const nextIds = new Set<string>();
        for (const docSnap of snap.docs) {
          const raw = docSnap.data();
          const parsed = parseIslandDoc(raw);
          if (!parsed) continue;
          nextIds.add(parsed.id);
          if (raw.updatedBy !== this.uid || !this.knownIslandIds.has(parsed.id)) {
            this.cb.onIslandUpserted?.(parsed);
          }
        }
        for (const oldId of this.knownIslandIds) {
          if (!nextIds.has(oldId)) {
            this.cb.onIslandRemoved?.(oldId);
          }
        }
        this.knownIslandIds = nextIds;
      },
      (error) => handleFirestoreError(error, OperationType.LIST, `rooms/${this.roomId}/islands`),
    );

    // Incoming PvP hits scoped strictly to our own UID
    const hitsQ = query(
      collection(db, 'rooms', this.roomId, 'hits'),
      where('targetId', '==', this.uid),
      limit(15),
    );
    const unsubHits = onSnapshot(
      hitsQ,
      (snap) => {
        for (const docSnap of snap.docs) {
          const h = docSnap.data();
          const hid = String(h.id || docSnap.id);
          if (this.seenHitIds.has(hid)) continue;
          this.seenHitIds.add(hid);
          this.cb.onPlayerDamaged?.({
            attackerId: String(h.attackerId || ''),
            attackerName: String(h.attackerName || 'Pirate'),
            damage: Math.max(1, Math.min(65, Math.round(Number(h.damage || 10)))),
            weapon: sanitizeStr(h.weapon, 28) || 'Weapon',
          });
          // Clean up consumed hit doc
          void deleteDoc(doc(db, 'rooms', this.roomId, 'hits', docSnap.id)).catch(() => {});
        }
      },
      (error) => handleFirestoreError(error, OperationType.LIST, `rooms/${this.roomId}/hits`),
    );

    // Shared PvE boss & shark combat sync events
    const pveQ = query(
      collection(db, 'rooms', this.roomId, 'pveEvents'),
      where('roomId', '==', this.roomId),
      limit(25),
    );
    const unsubPve = onSnapshot(
      pveQ,
      (snap) => {
        for (const docSnap of snap.docs) {
          const e = docSnap.data();
          const eid = String(e.id || docSnap.id);
          if (this.seenPveIds.has(eid)) continue;
          this.seenPveIds.add(eid);
          const ts = Number(e.ts || 0);
          if (ts < this.connectedAtMs - 4000) continue;
          if (String(e.senderId) === this.uid) continue;
          if (e.kind === 'sync' && typeof e.sharkHp === 'number') {
            this.cb.onPveSync?.({
              sharkHp: Number(e.sharkHp),
              sharkX: Number(e.sharkX || 0),
              sharkZ: Number(e.sharkZ || 0),
              sharkState: String(e.sharkState || 'circle'),
              ...(typeof e.bossId === 'string' && e.bossId ? { bossId: e.bossId } : {}),
              ...(typeof e.bossHp === 'number' ? { bossHp: Number(e.bossHp) } : {}),
              ...(typeof e.bossMaxHp === 'number' ? { bossMaxHp: Number(e.bossMaxHp) } : {}),
              ...(typeof e.bossPhase === 'number' ? { bossPhase: Number(e.bossPhase) } : {}),
              ...(typeof e.bossX === 'number' ? { bossX: Number(e.bossX) } : {}),
              ...(typeof e.bossZ === 'number' ? { bossZ: Number(e.bossZ) } : {}),
              updatedAt: ts,
            });
          } else if (e.kind === 'damage') {
            this.cb.onPveDamage?.({
              attackerId: String(e.senderId || ''),
              attackerName: String(e.senderName || 'Captain'),
              targetKind: e.targetKind === 'boss' ? 'boss' : 'shark',
              targetId: String(e.targetId || 'shark'),
              damage: Math.max(1, Math.min(240, Math.round(Number(e.damage || 15)))),
              weaponId: sanitizeStr(e.weaponId, 32) || 'cutlass',
            });
          }
        }
      },
      (error) => handleFirestoreError(error, OperationType.LIST, `rooms/${this.roomId}/pveEvents`),
    );

    const unsubMsgs = onSnapshot(
      msgQ,
      (snap) => {
        const ordered = snap.docs
          .map((d) => {
            const m = d.data();
            return {
              id: String(m.id),
              senderId: String(m.senderId),
              senderName: String(m.senderName),
              channel: m.channel as 'global' | 'team' | 'system',
              text: String(m.text),
              ts: Number(m.ts),
            };
          })
          .sort((a, b) => a.ts - b.ts)
          .slice(-30);
        for (const m of ordered) {
          if (m.channel === 'team') {
            const senderTeam = this.playerTeams.get(m.senderId);
            if (senderTeam && senderTeam !== this.selfTeam) continue;
          }
          if (!this.seenMessages.has(m.id)) {
            this.seenMessages.add(m.id);
            this.cb.onChat(m);
          }
        }
      },
      (error) => handleFirestoreError(error, OperationType.LIST, `rooms/${this.roomId}/messages`),
    );

    this.unsubs = [unsubRoom, unsubPlayers, unsubBlocks, unsubIslands, unsubHits, unsubPve, unsubMsgs];

    this.pageHideHandler = () => {
      if (this.active && auth.currentUser?.uid === this.uid) {
        void deleteDoc(doc(db, 'rooms', this.roomId, 'players', this.uid)).catch(() => {});
      }
    };
    window.addEventListener('pagehide', this.pageHideHandler);

    // Responsive yet quota-safe adaptive sync loop (750ms–1600ms, only writing on real movement/state delta)
    this.heartbeatTimer = window.setInterval(() => {
      void this.flushPlayerState();
    }, 500);
  }

  public queuePlayerState(state: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    anim: string;
    heldItem: string;
    hp: number;
  }) {
    this.pendingState = state;
  }

  private async flushPlayerState() {
    if (!this.active || !this.pendingState) return;
    const now = Date.now();
    // Responsive adaptive interval: 750ms for small crews, scaling smoothly up to 1600ms for 10+ players
    const minIntervalMs = Math.max(750, Math.min(1600, this.knownPlayers.size * 140));
    if (now - this.lastWriteTs < minIntervalMs) return;

    const s = this.pendingState;
    const prev = this.lastSentState;

    const moved =
      !prev ||
      Math.hypot(s.x - prev.x, s.z - prev.z) > 0.35 ||
      Math.abs(s.y - prev.y) > 0.25 ||
      Math.abs(s.yaw - prev.yaw) > 0.2 ||
      s.anim !== prev.anim ||
      s.heldItem !== prev.heldItem ||
      Math.abs(s.hp - prev.hp) >= 2;

    const heartbeatDue = now - this.lastWriteTs >= 45_000;
    if (!moved && !heartbeatDue) return;

    this.lastWriteTs = now;
    this.lastSentState = { ...s };

    const ref = doc(db, 'rooms', this.roomId, 'players', this.uid);
    try {
      await updateDoc(ref, {
        name: this.playerName,
        x: Math.max(-50000, Math.min(50000, Number(s.x.toFixed(2)))),
        y: Math.max(-120, Math.min(400, Number(s.y.toFixed(2)))),
        z: Math.max(-50000, Math.min(50000, Number(s.z.toFixed(2)))),
        yaw: Math.max(-100, Math.min(100, Number(s.yaw.toFixed(2)))),
        pitch: Math.max(-10, Math.min(10, Number(s.pitch.toFixed(2)))),
        anim: sanitizeStr(s.anim, 16) || 'idle',
        heldItem: sanitizeStr(s.heldItem, 24) || 'hook',
        team: this.selfTeam,
        hp: Math.max(0, Math.min(200, Math.round(s.hp))),
        color: this.selfColor,
        lastSeen: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `rooms/${this.roomId}/players/${this.uid}`);
    }
  }

  public async updateVoyage(voyage: SyncedVoyageState, force = false) {
    if (!this.active) return;
    const now = Date.now();
    const minGap = force ? 900 : 2200;
    if (now - this.lastVoyageWriteTs < minGap) return;
    this.lastVoyageWriteTs = now;
    const helmsmanId = voyage.steering === true ? this.uid : voyage.steering === false ? '' : voyage.helmsmanId || '';
    try {
      await updateDoc(doc(db, 'rooms', this.roomId), {
        raftX: Math.max(-50000, Math.min(50000, Number(voyage.raftX.toFixed(2)))),
        raftZ: Math.max(-50000, Math.min(50000, Number(voyage.raftZ.toFixed(2)))),
        raftYaw: Math.max(-100, Math.min(100, Number(voyage.raftYaw.toFixed(3)))),
        raftSpeed: Math.max(-6, Math.min(18, Number(voyage.raftSpeed.toFixed(2)))),
        sailOpen: Boolean(voyage.sailOpen),
        anchorDropped: Boolean(voyage.anchorDropped),
        engineRunning: Boolean(voyage.engineRunning),
        weather: voyage.weather,
        timeOfDay: Math.max(0, Math.min(1, Number(voyage.timeOfDay.toFixed(4)))),
        day: Math.max(1, Math.min(9999, Math.round(voyage.day))),
        helmsmanId: SAFE_ID_RE.test(helmsmanId) ? helmsmanId : '',
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `rooms/${this.roomId}`);
    }
  }

  public async placeBlock(
    gx: number,
    gy: number,
    gz: number,
    blockType: BuildPieceType,
    rot: number,
    propId?: string,
    elementId?: string,
  ) {
    if (!this.active || !ALLOWED_BLOCK_TYPES.has(blockType)) return;
    if (!this.roomAllowBuild && this.roomHostId !== this.uid) return;
    const now = Date.now();
    if (now - this.lastBlockActionTs < 150) return;
    if (this.knownBlocks.size >= 700) {
      this.cb.onError('Cloud room reached the 700-block raft limit. Remove old pieces to build more.');
      return;
    }

    const rgx = Math.max(-64, Math.min(64, Math.round(gx)));
    const rgy = Math.max(0, Math.min(6, Math.round(gy)));
    const rgz = Math.max(-64, Math.min(64, Math.round(gz)));
    const isEdgeWall =
      blockType === 'wall' ||
      blockType === 'armor_wall' ||
      blockType === 'half_wall' ||
      blockType === 'window_wall' ||
      blockType === 'door_wall' ||
      blockType === 'archway' ||
      blockType === 'railing';
    const rotMod = isEdgeWall ? 8 : 4;
    const rrot = ((Math.round(rot) % rotMod) + rotMod) % rotMod;
    const isEdgeOrCorner = isEdgeWall || blockType === 'pillar';
    const key = isEdgeOrCorner ? `${rgx},${rgy},${rgz},${blockType},r${rrot}` : `${rgx},${rgy},${rgz},${blockType}`;
    if (this.knownBlocks.has(key)) return;

    this.lastBlockActionTs = now;
    const bId = blockKeyToDocId(key);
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

    const cleanPropId = propId && SAFE_META_ID_RE.test(propId) ? propId : undefined;
    const cleanElemId = elementId && SAFE_META_ID_RE.test(elementId) ? elementId : undefined;

    this.knownBlocks.add(key);
    this.blockHpMap.set(key, hp);
    this.blockMeta.set(key, { gx: rgx, gy: rgy, gz: rgz, type: blockType });

    try {
      await setDoc(doc(db, 'rooms', this.roomId, 'blocks', bId), {
        roomId: this.roomId,
        key,
        gx: rgx,
        gy: rgy,
        gz: rgz,
        type: blockType,
        rot: rrot,
        hp,
        ...(blockType === 'raft_prop' && cleanPropId ? { propId: cleanPropId } : {}),
        ...(blockType === 'base_element' && cleanElemId ? { elementId: cleanElemId } : {}),
        placedBy: this.uid,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      this.knownBlocks.delete(key);
      this.blockHpMap.delete(key);
      this.blockMeta.delete(key);
      handleFirestoreError(error, OperationType.CREATE, `rooms/${this.roomId}/blocks/${bId}`);
    }
  }

  public async removeBlock(key: string) {
    if (!this.active) return;
    if (!this.roomAllowBuild && this.roomHostId !== this.uid) return;
    const now = Date.now();
    if (now - this.lastBlockActionTs < 150) return;

    const isDeck = (t: BuildPieceType) =>
      t === 'foundation' || t === 'iron_foundation' || t === 'triangle_floor' || t === 'triangle_iron';
    const isUpper = (t: BuildPieceType) => t === 'roof' || t === 'triangle_roof' || t === 'sloped_roof';

    const target = this.blockMeta.get(key);
    if (target && isDeck(target.type)) {
      let deckCount = 0;
      for (const [k, b] of this.blockMeta.entries()) {
        if (isDeck(b.type)) deckCount++;
        if (k !== key && b.gx === target.gx && b.gz === target.gz) return;
      }
      if (deckCount <= 1) return;
    }
    if (target && isUpper(target.type)) {
      for (const [k, b] of this.blockMeta.entries()) {
        if (k !== key && b.gx === target.gx && b.gz === target.gz && b.gy >= target.gy) return;
      }
    }

    this.lastBlockActionTs = now;
    const bId = blockKeyToDocId(key);
    this.knownBlocks.delete(key);
    this.blockHpMap.delete(key);
    this.blockMeta.delete(key);
    try {
      await deleteDoc(doc(db, 'rooms', this.roomId, 'blocks', bId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `rooms/${this.roomId}/blocks/${bId}`);
    }
  }

  public async updateBlockHps(updates: Array<{ key: string; hp: number }>) {
    if (!this.active || updates.length === 0) return;
    const batch = writeBatch(db);
    let count = 0;
    for (const u of updates.slice(0, 12)) {
      if (!this.knownBlocks.has(u.key)) continue;
      const clamped = Math.max(1, Math.min(400, Math.round(u.hp)));
      if (this.blockHpMap.get(u.key) === clamped) continue;
      this.blockHpMap.set(u.key, clamped);
      const bId = blockKeyToDocId(u.key);
      batch.update(doc(db, 'rooms', this.roomId, 'blocks', bId), {
        hp: clamped,
        updatedAt: serverTimestamp(),
      });
      count++;
    }
    if (count === 0) return;
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `rooms/${this.roomId}/blocks`);
    }
  }

  public async sendPlayerHit(targetId: string, damage: number, weapon: string) {
    if (!this.active || !this.roomAllowPvp) return;
    if (!SAFE_ID_RE.test(targetId) || targetId === this.uid) return;
    const now = Date.now();
    if (now - this.lastHitSentTs < 180) return;
    this.lastHitSentTs = now;

    const hitId = `h-${now}-${Math.random().toString(36).slice(2, 6)}`;
    try {
      await setDoc(doc(db, 'rooms', this.roomId, 'hits', hitId), {
        id: hitId,
        roomId: this.roomId,
        attackerId: this.uid,
        attackerName: this.playerName,
        targetId,
        damage: Math.max(1, Math.min(65, Math.round(damage))),
        weapon: sanitizeStr(weapon, 28) || 'Weapon',
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `rooms/${this.roomId}/hits/${hitId}`);
    }
  }

  public async upsertCustomIsland(island: CustomIslandData) {
    if (!this.active) return;
    if (!this.roomAllowBuild && this.roomHostId !== this.uid) return;
    if (!SAFE_ID_RE.test(island.id)) return;
    if (!this.knownIslandIds.has(island.id) && this.knownIslandIds.size >= 8) return;

    this.knownIslandIds.add(island.id);
    const biome: IslandBiome = ALLOWED_BIOMES.has(island.biome) ? island.biome : 'tropical';
    try {
      await setDoc(doc(db, 'rooms', this.roomId, 'islands', island.id), {
        id: island.id,
        roomId: this.roomId,
        name: sanitizeStr(island.name, 36) || 'Captain Isle',
        x: Math.max(-50000, Math.min(50000, Number(island.x.toFixed(2)))),
        z: Math.max(-50000, Math.min(50000, Number(island.z.toFixed(2)))),
        radius: Math.max(14, Math.min(48, Number(island.radius.toFixed(1)))),
        peakHeight: Math.max(2, Math.min(16, Number(island.peakHeight.toFixed(2)))),
        biome,
        seed: Math.max(1, Math.min(99999999, Math.round(island.seed))),
        structures: (island.structures || ['dock', 'palms']).slice(0, 16),
        props: (island.props || []).slice(0, 120),
        baseBlocks: (island.baseBlocks || []).slice(0, 220),
        isHome: Boolean(island.isHome),
        createdAt: Date.now(),
        updatedBy: this.uid,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `rooms/${this.roomId}/islands/${island.id}`);
    }
  }

  public async removeCustomIsland(islandId: string) {
    if (!this.active) return;
    if (!this.roomAllowBuild && this.roomHostId !== this.uid) return;
    if (!SAFE_ID_RE.test(islandId)) return;
    this.knownIslandIds.delete(islandId);
    try {
      await deleteDoc(doc(db, 'rooms', this.roomId, 'islands', islandId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `rooms/${this.roomId}/islands/${islandId}`);
    }
  }

  public async sendPveSync(pve: SyncedPveState) {
    if (!this.active || this.roomHostId !== this.uid) return;
    const now = Date.now();
    if (now - this.lastPveSyncTs < 1800) return;
    this.lastPveSyncTs = now;
    const eventId = `pve-s-${now}-${Math.random().toString(36).slice(2, 5)}`;
    this.seenPveIds.add(eventId);
    try {
      await setDoc(doc(db, 'rooms', this.roomId, 'pveEvents', eventId), {
        id: eventId,
        roomId: this.roomId,
        senderId: this.uid,
        senderName: this.playerName,
        kind: 'sync',
        sharkHp: Math.max(0, Math.min(500, Math.round(pve.sharkHp))),
        sharkX: Math.max(-50000, Math.min(50000, Number(pve.sharkX.toFixed(2)))),
        sharkZ: Math.max(-50000, Math.min(50000, Number(pve.sharkZ.toFixed(2)))),
        sharkState: sanitizeStr(pve.sharkState, 16) || 'circle',
        ...(pve.bossId ? { bossId: sanitizeStr(pve.bossId, 64) } : {}),
        ...(typeof pve.bossHp === 'number' ? { bossHp: Math.max(0, Math.min(50000, Math.round(pve.bossHp))) } : {}),
        ...(typeof pve.bossMaxHp === 'number' ? { bossMaxHp: Math.max(1, Math.min(50000, Math.round(pve.bossMaxHp))) } : {}),
        ...(typeof pve.bossPhase === 'number' ? { bossPhase: Math.max(1, Math.min(5, Math.round(pve.bossPhase))) } : {}),
        ...(typeof pve.bossX === 'number' ? { bossX: Math.max(-50000, Math.min(50000, Number(pve.bossX.toFixed(2)))) } : {}),
        ...(typeof pve.bossZ === 'number' ? { bossZ: Math.max(-50000, Math.min(50000, Number(pve.bossZ.toFixed(2)))) } : {}),
        ts: now,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `rooms/${this.roomId}/pveEvents/${eventId}`);
    }
  }

  public async sendPveDamage(ev: { targetKind: 'boss' | 'shark'; targetId: string; damage: number; weaponId: string }) {
    if (!this.active) return;
    const now = Date.now();
    if (now - this.lastPveDmgTs < 250) return;
    this.lastPveDmgTs = now;
    const eventId = `pve-d-${now}-${Math.random().toString(36).slice(2, 5)}`;
    this.seenPveIds.add(eventId);
    try {
      await setDoc(doc(db, 'rooms', this.roomId, 'pveEvents', eventId), {
        id: eventId,
        roomId: this.roomId,
        senderId: this.uid,
        senderName: this.playerName,
        kind: 'damage',
        targetKind: ev.targetKind === 'boss' ? 'boss' : 'shark',
        targetId: sanitizeStr(ev.targetId, 64) || 'shark',
        damage: Math.max(1, Math.min(240, Math.round(ev.damage))),
        weaponId: sanitizeStr(ev.weaponId, 32) || 'cutlass',
        ts: now,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `rooms/${this.roomId}/pveEvents/${eventId}`);
    }
  }

  public async sendChat(text: string, channel: 'global' | 'team' = 'global') {
    if (!this.active) return;
    const now = Date.now();
    if (now - this.lastChatSentTs < 700) return;
    const clean = sanitizeStr(text, 220);
    if (!clean) return;
    this.lastChatSentTs = now;
    const safeChannel: 'global' | 'team' = channel === 'team' ? 'team' : 'global';
    const id = `m-${now}-${Math.random().toString(36).slice(2, 6)}`;
    try {
      await setDoc(doc(db, 'rooms', this.roomId, 'messages', id), {
        id,
        roomId: this.roomId,
        senderId: this.uid,
        senderName: this.playerName,
        channel: safeChannel,
        text: clean,
        ts: now,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `rooms/${this.roomId}/messages/${id}`);
    }
  }

  public async updateRoomConfig(cfg: { locked?: boolean; allowBuild?: boolean; allowPvp?: boolean }) {
    if (!this.active || this.roomHostId !== this.uid) return;
    const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (this.roomIsPrivate) {
      if (typeof cfg.locked === 'boolean') updates.locked = cfg.locked;
      if (typeof cfg.allowBuild === 'boolean') updates.allowBuild = cfg.allowBuild;
    }
    if (typeof cfg.allowPvp === 'boolean') updates.allowPvp = cfg.allowPvp;
    try {
      await updateDoc(doc(db, 'rooms', this.roomId), updates);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `rooms/${this.roomId}`);
    }
  }

  public disconnect() {
    this.active = false;
    if (this.pageHideHandler) {
      window.removeEventListener('pagehide', this.pageHideHandler);
      this.pageHideHandler = null;
    }
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    for (const u of this.unsubs) {
      try {
        u();
      } catch {
        // ignore
      }
    }
    this.unsubs = [];
    if (auth.currentUser?.uid === this.uid) {
      void deleteDoc(doc(db, 'rooms', this.roomId, 'players', this.uid)).catch(() => {});
    }
  }

  public isConnected(): boolean {
    return this.active;
  }
}
