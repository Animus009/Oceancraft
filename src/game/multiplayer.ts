import { auth, isCloudAuthReady } from '../firebase';
import {
  createCloudPrivateRoom,
  fetchCloudPublicLobbies,
  FirebaseRoomSession,
  quickJoinCloudLobby,
  resolveCloudInviteCode,
} from './firebaseMultiplayer';
import type { BuildPieceType, ChatMessage, CustomIslandData, LobbySummary } from './types';

export interface RemotePlayerData {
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

export interface SyncedVoyageState {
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
  steering?: boolean;
}

export interface SyncedBlockData {
  key: string;
  gx: number;
  gy: number;
  gz: number;
  type: BuildPieceType;
  rot: number;
  hp: number;
  propId?: string;
  elementId?: string;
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

export interface RoomInitPayload {
  selfId: string;
  room: {
    id: string;
    name: string;
    code?: string;
    isPrivate: boolean;
    mode: 'survival' | 'sandbox' | 'tdm';
    seed: number;
    hostId: string;
    locked: boolean;
    allowBuild: boolean;
    allowPvp: boolean;
    maxPlayers: number;
  };
  voyage?: SyncedVoyageState;
  blocksVersion?: number;
  islandsVersion?: number;
  players: RemotePlayerData[];
  blocks: SyncedBlockData[];
  customIslands?: CustomIslandData[];
  pveState?: SyncedPveState;
  chat: ChatMessage[];
}

export interface MultiplayerCallbacks {
  onInit: (payload: RoomInitPayload) => void;
  onPlayerJoined: (player: RemotePlayerData, count: number) => void;
  onPlayerMoved: (player: RemotePlayerData) => void;
  onPlayerLeft: (playerId: string, count: number) => void;
  onBlockPlaced: (block: SyncedBlockData) => void;
  onBlockRemoved: (key: string) => void;
  onBlockHpUpdated?: (updates: Array<{ key: string; hp: number }>) => void;
  onHostChanged?: (hostId: string) => void;
  onVoyageUpdated?: (voyage: SyncedVoyageState) => void;
  onPlayerDamaged?: (ev: { attackerId: string; attackerName: string; damage: number; weapon: string }) => void;
  onIslandUpserted?: (island: CustomIslandData) => void;
  onIslandRemoved?: (islandId: string) => void;
  onPveSync?: (pve: SyncedPveState) => void;
  onPveDamage?: (ev: SyncedPveDamageEvent) => void;
  onChat: (msg: ChatMessage) => void;
  onRoomUpdated: (cfg: { locked: boolean; allowBuild: boolean; allowPvp: boolean }) => void;
  onError: (msg: string) => void;
  onDisconnect: () => void;
}

const API_BASE = ((import.meta.env.VITE_MP_SERVER_URL as string | undefined) || '').replace(/\/+$/, '');

function apiUrl(pathname: string): string {
  return `${API_BASE}${pathname}`;
}

function wsUrl(): string {
  if (API_BASE) {
    const u = new URL(API_BASE);
    const proto = u.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${u.host}/ws`;
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws`;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private fbSession: FirebaseRoomSession | null = null;
  private cb: MultiplayerCallbacks;
  private lastSendTs = 0;

  // HTTP fallback & auto-reconnect state
  private httpActive = false;
  private httpRoomId: string | null = null;
  private httpPlayerId: string | null = null;
  private httpSessionToken: string | null = null;
  private httpJoinToken: string | undefined = undefined;
  private httpPlayerName = '';
  private httpPollTimer: number | null = null;
  private httpPolling = false;
  private pendingPlayerState: Record<string, unknown> | null = null;
  private knownPlayerIds = new Set<string>();
  private knownBlockKeys = new Set<string>();
  private knownBlockHp = new Map<string, number>();
  private knownBlocksVersion = 0;
  private knownIslandIds = new Set<string>();
  private knownIslandsVersion = 0;
  private knownHostId: string | null = null;
  private seenChatIds = new Set<string>();
  private wsSelfId: string | null = null;
  private lastVoyageSendTs = 0;
  private lastPveSyncSendTs = 0;

  // Automatic WebSocket reconnect with exponential backoff
  private intentionalDisconnect = false;
  private reconnectAttempts = 0;
  private reconnectTimer: number | null = null;

  constructor(cb: MultiplayerCallbacks) {
    this.cb = cb;
  }

  public static async fetchPublicLobbies(): Promise<LobbySummary[]> {
    if (isCloudAuthReady()) {
      try {
        return await fetchCloudPublicLobbies();
      } catch {
        // Fall through to REST API if cloud fetch fails
      }
    }
    try {
      const res = await fetch(apiUrl('/api/lobbies'));
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.lobbies) && data.lobbies.length > 0) {
          return data.lobbies;
        }
      }
    } catch {
      // Fall through to static templates so UI is never blank
    }
    return fetchCloudPublicLobbies();
  }

  public static async quickJoin(
    mode: 'survival' | 'sandbox' | 'tdm',
  ): Promise<{ roomId: string; name: string; seed: number } | { error: string }> {
    if (isCloudAuthReady()) {
      try {
        return await quickJoinCloudLobby(mode);
      } catch (e) {
        return { error: e instanceof Error ? e.message : 'Cloud quick join failed.' };
      }
    }
    try {
      const res = await fetch(apiUrl('/api/quick-join'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode }),
      });
      const data = await res.json();
      if (!res.ok) return { error: data.error || 'Could not quick join.' };
      return data;
    } catch {
      return { error: 'Sign in with Google above to join Global Cloud Multiplayer (works on Vercel & all devices).' };
    }
  }

  public static async createPrivateRoom(opts: {
    name: string;
    mode: 'survival' | 'sandbox' | 'tdm';
    maxPlayers: number;
    password?: string;
    allowPvp: boolean;
    allowBuild: boolean;
  }): Promise<{ roomId: string; code: string; joinToken?: string; name: string; seed: number } | { error: string }> {
    if (isCloudAuthReady()) {
      try {
        return await createCloudPrivateRoom(opts);
      } catch (e) {
        return { error: e instanceof Error ? e.message : 'Could not create Cloud Private Room.' };
      }
    }
    try {
      const res = await fetch(apiUrl('/api/rooms/private'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(opts),
      });
      const data = await res.json();
      if (!res.ok) return { error: data.error || 'Could not create private room.' };
      return data;
    } catch {
      return { error: 'Sign in with Google above to create a Global Cloud Private Room.' };
    }
  }

  public static async resolveInviteCode(
    code: string,
    password?: string,
  ): Promise<{ roomId: string; code: string; joinToken?: string; name: string; mode: 'survival' | 'sandbox' | 'tdm'; seed: number } | { error: string }> {
    if (isCloudAuthReady()) {
      try {
        return await resolveCloudInviteCode(code, password);
      } catch (e) {
        return { error: e instanceof Error ? e.message : 'Could not resolve cloud invite code.' };
      }
    }
    try {
      const res = await fetch(apiUrl('/api/rooms/resolve-code'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, password }),
      });
      const data = await res.json();
      if (!res.ok) return { error: data.error || 'Invalid room code.' };
      return data;
    } catch {
      return { error: 'Sign in with Google above to join via Cloud Invite Code.' };
    }
  }

  public connect(roomId: string, playerName: string, joinToken?: string) {
    this.disconnect();
    this.intentionalDisconnect = false;
    this.reconnectAttempts = 0;

    // Primary transport: Global Firebase Firestore real-time sync
    const user = auth.currentUser;
    if (user && user.emailVerified) {
      const session = new FirebaseRoomSession(roomId, user.uid, playerName, this.cb);
      this.fbSession = session;
      void session.connect().catch((err) => {
        this.cb.onError(err instanceof Error ? err.message : 'Cloud multiplayer connection error.');
      });
      return;
    }

    // Secondary transport: WebSocket (/ws) with automatic reconnect & HTTP sync fallback (/api/mp/*)
    this.httpRoomId = roomId;
    this.httpPlayerName = playerName;
    this.httpJoinToken = joinToken;
    this.openWebSocket(roomId, playerName, joinToken);
  }

  private openWebSocket(roomId: string, playerName: string, joinToken?: string) {
    let opened = false;
    let fellBack = false;

    const triggerHttpFallback = () => {
      if (fellBack || opened || this.intentionalDisconnect) return;
      fellBack = true;
      if (this.ws) {
        try {
          this.ws.close();
        } catch {
          // ignore
        }
        this.ws = null;
      }
      void this.connectHttpFallback(roomId, playerName, joinToken);
    };

    try {
      const ws = new WebSocket(wsUrl());
      this.ws = ws;

      const fallbackTimeout = window.setTimeout(() => {
        if (!opened) triggerHttpFallback();
      }, 2500);

      ws.onopen = () => {
        opened = true;
        window.clearTimeout(fallbackTimeout);
        ws.send(JSON.stringify({ type: 'room:join', roomId, name: playerName, joinToken }));
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data));
          if (msg.type === 'room:init') {
            this.wsSelfId = String(msg.selfId || '');
            this.reconnectAttempts = 0;
            this.cb.onInit(msg as RoomInitPayload);
          } else if (msg.type === 'player:joined') this.cb.onPlayerJoined(msg.player, msg.playerCount);
          else if (msg.type === 'player:moved') this.cb.onPlayerMoved(msg.player);
          else if (msg.type === 'players:batch' && Array.isArray(msg.players)) {
            for (const p of msg.players as RemotePlayerData[]) {
              if (p.id !== this.wsSelfId) this.cb.onPlayerMoved(p);
            }
          } else if (msg.type === 'player:left') this.cb.onPlayerLeft(msg.playerId, msg.playerCount);
          else if (msg.type === 'raft:placed') this.cb.onBlockPlaced(msg.block as SyncedBlockData);
          else if (msg.type === 'raft:removed') this.cb.onBlockRemoved(msg.key);
          else if (msg.type === 'raft:hp' && Array.isArray(msg.updates)) {
            this.cb.onBlockHpUpdated?.(msg.updates as Array<{ key: string; hp: number }>);
          } else if (msg.type === 'room:host' && typeof msg.hostId === 'string') {
            this.cb.onHostChanged?.(msg.hostId);
          } else if (msg.type === 'raft:voyage' && msg.voyage) {
            this.cb.onVoyageUpdated?.(msg.voyage as SyncedVoyageState);
          } else if (msg.type === 'player:damaged') {
            this.cb.onPlayerDamaged?.({
              attackerId: String(msg.attackerId || ''),
              attackerName: String(msg.attackerName || 'Pirate'),
              damage: Number(msg.damage || 10),
              weapon: String(msg.weapon || 'Weapon'),
            });
          } else if (msg.type === 'island:upserted' && msg.island) {
            this.cb.onIslandUpserted?.(msg.island as CustomIslandData);
          } else if (msg.type === 'island:removed' && typeof msg.islandId === 'string') {
            this.cb.onIslandRemoved?.(msg.islandId);
          } else if (msg.type === 'pve:sync' && msg.pve) {
            this.cb.onPveSync?.(msg.pve as SyncedPveState);
          } else if (msg.type === 'pve:damage') {
            this.cb.onPveDamage?.({
              attackerId: String(msg.attackerId || ''),
              attackerName: String(msg.attackerName || 'Captain'),
              targetKind: msg.targetKind === 'boss' ? 'boss' : 'shark',
              targetId: String(msg.targetId || 'shark'),
              damage: Number(msg.damage || 15),
              weaponId: String(msg.weaponId || 'cutlass'),
            });
          } else if (msg.type === 'chat:message') this.cb.onChat(msg.message);
          else if (msg.type === 'room:updated') this.cb.onRoomUpdated(msg);
          else if (msg.type === 'error') this.cb.onError(msg.message || 'Multiplayer error');
        } catch {
          // Ignore malformed packets
        }
      };

      ws.onerror = () => {
        window.clearTimeout(fallbackTimeout);
        if (!opened) triggerHttpFallback();
      };

      ws.onclose = () => {
        window.clearTimeout(fallbackTimeout);
        if (!opened) {
          triggerHttpFallback();
          return;
        }
        if (this.ws === ws) {
          this.ws = null;
          if (this.intentionalDisconnect) {
            return;
          }
          // Exponential-backoff automatic reconnect (up to 4 retries) before falling back to HTTP or disconnecting
          if (this.reconnectAttempts < 4 && this.httpRoomId) {
            this.reconnectAttempts++;
            const delayMs = [1000, 2000, 4000, 8000][this.reconnectAttempts - 1] ?? 4000;
            this.cb.onError(`Connection lost — reconnecting to ocean (${this.reconnectAttempts}/4)...`);
            this.reconnectTimer = window.setTimeout(() => {
              this.reconnectTimer = null;
              if (!this.intentionalDisconnect && this.httpRoomId) {
                this.openWebSocket(this.httpRoomId, this.httpPlayerName, this.httpJoinToken);
              }
            }, delayMs);
          } else if (this.httpRoomId) {
            void this.connectHttpFallback(this.httpRoomId, this.httpPlayerName, this.httpJoinToken);
          } else {
            this.cb.onDisconnect();
          }
        }
      };
    } catch {
      triggerHttpFallback();
    }
  }

  private async connectHttpFallback(roomId: string, playerName: string, joinToken?: string) {
    try {
      const res = await fetch(apiUrl('/api/mp/join'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomId, name: playerName, joinToken }),
      });
      const data = await res.json();
      if (!res.ok) {
        this.cb.onError(data.error || 'Could not join multiplayer ocean.');
        this.cb.onDisconnect();
        return;
      }

      const init = data as RoomInitPayload & { sessionToken?: string };
      this.httpActive = true;
      this.httpRoomId = roomId;
      this.httpPlayerId = init.selfId;
      this.httpSessionToken = typeof init.sessionToken === 'string' ? init.sessionToken : null;
      this.knownPlayerIds = new Set(init.players.map((p) => p.id));
      this.knownBlockKeys = new Set(init.blocks.map((b) => b.key));
      this.knownBlockHp = new Map(init.blocks.map((b) => [b.key, b.hp]));
      this.knownBlocksVersion = Number(init.blocksVersion || 1);
      this.knownIslandIds = new Set((init.customIslands || []).map((i) => i.id));
      this.knownIslandsVersion = Number(init.islandsVersion || 1);
      this.knownHostId = init.room.hostId || null;
      this.seenChatIds = new Set(init.chat.map((c) => c.id));
      this.cb.onInit(init);

      this.httpPollTimer = window.setInterval(() => {
        void this.pollHttpRoom();
      }, 450);
    } catch {
      this.cb.onError('Multiplayer server unavailable. Sign in with Google for Global Cloud Multiplayer.');
      this.cb.onDisconnect();
    }
  }

  private async pollHttpRoom() {
    if (!this.httpActive || !this.httpRoomId || !this.httpPlayerId || this.httpPolling) return;
    this.httpPolling = true;
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (this.httpSessionToken) headers.Authorization = `Bearer ${this.httpSessionToken}`;
      const res = await fetch(apiUrl('/api/mp/poll'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          roomId: this.httpRoomId,
          playerId: this.httpPlayerId,
          blocksVersion: this.knownBlocksVersion,
          islandsVersion: this.knownIslandsVersion,
          state: this.pendingPlayerState,
        }),
      });
      if (res.status === 410 && this.httpRoomId) {
        this.httpPolling = false;
        this.stopHttpPollingOnly();
        await this.connectHttpFallback(this.httpRoomId, this.httpPlayerName, this.httpJoinToken);
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as {
        room: { hostId?: string | null; locked: boolean; allowBuild: boolean; allowPvp: boolean };
        voyage?: SyncedVoyageState;
        blocksVersion?: number;
        islandsVersion?: number;
        players: RemotePlayerData[];
        blocks?: SyncedBlockData[];
        customIslands?: CustomIslandData[];
        pveState?: SyncedPveState;
        hits?: Array<{ attackerId: string; attackerName: string; damage: number; weapon: string }>;
        pveDamage?: SyncedPveDamageEvent[];
        chat: ChatMessage[];
      };

      const nextPlayerIds = new Set<string>();
      for (const p of data.players) {
        nextPlayerIds.add(p.id);
        if (p.id === this.httpPlayerId) continue;
        if (!this.knownPlayerIds.has(p.id)) {
          this.cb.onPlayerJoined(p, data.players.length);
        } else {
          this.cb.onPlayerMoved(p);
        }
      }
      for (const oldId of this.knownPlayerIds) {
        if (oldId !== this.httpPlayerId && !nextPlayerIds.has(oldId)) {
          this.cb.onPlayerLeft(oldId, data.players.length);
        }
      }
      this.knownPlayerIds = nextPlayerIds;

      if (Array.isArray(data.blocks)) {
        const nextBlockKeys = new Set<string>();
        const hpChanges: Array<{ key: string; hp: number }> = [];
        for (const b of data.blocks) {
          nextBlockKeys.add(b.key);
          if (!this.knownBlockKeys.has(b.key)) {
            this.cb.onBlockPlaced(b);
          } else if (this.knownBlockHp.get(b.key) !== b.hp) {
            hpChanges.push({ key: b.key, hp: b.hp });
          }
          this.knownBlockHp.set(b.key, b.hp);
        }
        for (const oldKey of this.knownBlockKeys) {
          if (!nextBlockKeys.has(oldKey)) {
            this.cb.onBlockRemoved(oldKey);
            this.knownBlockHp.delete(oldKey);
          }
        }
        this.knownBlockKeys = nextBlockKeys;
        if (hpChanges.length > 0) {
          this.cb.onBlockHpUpdated?.(hpChanges);
        }
      }
      if (typeof data.blocksVersion === 'number') {
        this.knownBlocksVersion = data.blocksVersion;
      }

      if (Array.isArray(data.customIslands)) {
        const nextIslandIds = new Set<string>();
        for (const isl of data.customIslands) {
          nextIslandIds.add(isl.id);
          this.cb.onIslandUpserted?.(isl);
        }
        for (const oldId of this.knownIslandIds) {
          if (!nextIslandIds.has(oldId)) {
            this.cb.onIslandRemoved?.(oldId);
          }
        }
        this.knownIslandIds = nextIslandIds;
      }
      if (typeof data.islandsVersion === 'number') {
        this.knownIslandsVersion = data.islandsVersion;
      }
      if (data.pveState) {
        this.cb.onPveSync?.(data.pveState);
      }
      if (Array.isArray(data.pveDamage)) {
        for (const ev of data.pveDamage) {
          this.cb.onPveDamage?.(ev);
        }
      }

      if (Array.isArray(data.hits)) {
        for (const hit of data.hits) {
          this.cb.onPlayerDamaged?.({
            attackerId: String(hit.attackerId || ''),
            attackerName: String(hit.attackerName || 'Pirate'),
            damage: Number(hit.damage || 10),
            weapon: String(hit.weapon || 'Weapon'),
          });
        }
      }
      if (data.voyage) {
        this.cb.onVoyageUpdated?.(data.voyage);
      }

      for (const msg of data.chat) {
        if (!this.seenChatIds.has(msg.id)) {
          this.seenChatIds.add(msg.id);
          this.cb.onChat(msg);
        }
      }

      if (data.room) {
        if (data.room.hostId && data.room.hostId !== this.knownHostId) {
          this.knownHostId = data.room.hostId;
          this.cb.onHostChanged?.(data.room.hostId);
        }
        this.cb.onRoomUpdated(data.room);
      }
    } catch {
      // Transient network hiccup
    } finally {
      this.httpPolling = false;
    }
  }

  private stopHttpPollingOnly() {
    if (this.httpPollTimer !== null) {
      window.clearInterval(this.httpPollTimer);
      this.httpPollTimer = null;
    }
    this.httpActive = false;
  }

  private sendHttpAction(payload: Record<string, unknown>) {
    if (!this.httpActive || !this.httpRoomId || !this.httpPlayerId) return;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (this.httpSessionToken) headers.Authorization = `Bearer ${this.httpSessionToken}`;
    void fetch(apiUrl('/api/mp/action'), {
      method: 'POST',
      headers,
      body: JSON.stringify({
        roomId: this.httpRoomId,
        playerId: this.httpPlayerId,
        ...payload,
      }),
    }).catch(() => {});
  }

  public sendPlayerState(state: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    anim: string;
    heldItem: string;
    hp: number;
  }) {
    if (this.fbSession) {
      this.fbSession.queuePlayerState(state);
      return;
    }
    if (this.httpActive) {
      this.pendingPlayerState = state;
      return;
    }
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const now = performance.now();
    if (now - this.lastSendTs < 100) return;
    this.lastSendTs = now;
    this.ws.send(JSON.stringify({ type: 'player:state', ...state }));
  }

  public sendVoyageUpdate(voyage: SyncedVoyageState, force = false) {
    if (this.fbSession) {
      void this.fbSession.updateVoyage(voyage, force);
      return;
    }
    const now = performance.now();
    if (!force && now - this.lastVoyageSendTs < 350) return;
    this.lastVoyageSendTs = now;
    if (this.httpActive) {
      this.sendHttpAction({ type: 'raft:voyage', ...voyage });
      return;
    }
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'raft:voyage', ...voyage }));
  }

  public sendPlayerHit(targetId: string, damage: number, weapon: string) {
    if (this.fbSession) {
      void this.fbSession.sendPlayerHit(targetId, damage, weapon);
      return;
    }
    if (this.httpActive) {
      this.sendHttpAction({ type: 'player:hit', targetId, damage, weapon });
      return;
    }
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'player:hit', targetId, damage, weapon }));
  }

  public sendPlaceBlock(
    gx: number,
    gy: number,
    gz: number,
    blockType: BuildPieceType,
    rot: number,
    propId?: string,
    elementId?: string,
  ) {
    if (this.fbSession) {
      void this.fbSession.placeBlock(gx, gy, gz, blockType, rot, propId, elementId);
      return;
    }
    if (this.httpActive) {
      const isEdgeWall =
        blockType === 'wall' ||
        blockType === 'armor_wall' ||
        blockType === 'half_wall' ||
        blockType === 'window_wall' ||
        blockType === 'door_wall' ||
        blockType === 'archway' ||
        blockType === 'railing';
      const rotMod = isEdgeWall ? 8 : 4;
      const normRot = ((Math.round(rot) % rotMod) + rotMod) % rotMod;
      const isEdgeOrCorner = isEdgeWall || blockType === 'pillar';
      const key = isEdgeOrCorner ? `${gx},${gy},${gz},${blockType},r${normRot}` : `${gx},${gy},${gz},${blockType}`;
      this.knownBlockKeys.add(key);
      this.sendHttpAction({
        type: 'raft:place',
        gx,
        gy,
        gz,
        blockType,
        rot: normRot,
        ...(propId ? { propId } : {}),
        ...(elementId ? { elementId } : {}),
      });
      return;
    }
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(
      JSON.stringify({
        type: 'raft:place',
        gx,
        gy,
        gz,
        blockType,
        rot,
        ...(propId ? { propId } : {}),
        ...(elementId ? { elementId } : {}),
      }),
    );
  }

  public sendRemoveBlock(key: string) {
    if (this.fbSession) {
      void this.fbSession.removeBlock(key);
      return;
    }
    if (this.httpActive) {
      this.knownBlockKeys.delete(key);
      this.sendHttpAction({ type: 'raft:remove', key });
      return;
    }
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'raft:remove', key }));
  }

  public sendBlockHpUpdates(updates: Array<{ key: string; hp: number }>) {
    if (updates.length === 0) return;
    if (this.fbSession) {
      void this.fbSession.updateBlockHps(updates);
      return;
    }
    if (this.httpActive) {
      for (const u of updates) this.knownBlockHp.set(u.key, u.hp);
      this.sendHttpAction({ type: 'raft:hp', updates });
      return;
    }
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'raft:hp', updates }));
  }

  public sendIslandUpsert(island: CustomIslandData) {
    if (this.fbSession) {
      void this.fbSession.upsertCustomIsland(island);
      return;
    }
    if (this.httpActive) {
      this.knownIslandIds.add(island.id);
      this.sendHttpAction({ type: 'island:upsert', island });
      return;
    }
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'island:upsert', island }));
  }

  public sendIslandRemove(islandId: string) {
    if (this.fbSession) {
      void this.fbSession.removeCustomIsland(islandId);
      return;
    }
    if (this.httpActive) {
      this.knownIslandIds.delete(islandId);
      this.sendHttpAction({ type: 'island:remove', islandId });
      return;
    }
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'island:remove', islandId }));
  }

  public sendPveSync(pve: SyncedPveState) {
    if (this.fbSession) {
      void this.fbSession.sendPveSync(pve);
      return;
    }
    const now = performance.now();
    if (now - this.lastPveSyncSendTs < 900) return;
    this.lastPveSyncSendTs = now;
    if (this.httpActive) {
      this.sendHttpAction({ type: 'pve:sync', ...pve });
      return;
    }
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'pve:sync', ...pve }));
  }

  public sendPveDamage(ev: { targetKind: 'boss' | 'shark'; targetId: string; damage: number; weaponId: string }) {
    if (this.fbSession) {
      void this.fbSession.sendPveDamage(ev);
      return;
    }
    if (this.httpActive) {
      this.sendHttpAction({ type: 'pve:damage', ...ev });
      return;
    }
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'pve:damage', ...ev }));
  }

  public sendChat(text: string, channel: 'global' | 'team' = 'global') {
    if (this.fbSession) {
      void this.fbSession.sendChat(text, channel);
      return;
    }
    if (this.httpActive) {
      this.sendHttpAction({ type: 'chat:send', text, channel });
      return;
    }
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'chat:send', text, channel }));
  }

  public sendRoomConfig(cfg: { locked?: boolean; allowBuild?: boolean; allowPvp?: boolean }) {
    if (this.fbSession) {
      void this.fbSession.updateRoomConfig(cfg);
      return;
    }
    if (this.httpActive) {
      this.sendHttpAction({ type: 'room:config', ...cfg });
      return;
    }
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'room:config', ...cfg }));
  }

  public disconnect() {
    this.intentionalDisconnect = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.reconnectAttempts = 0;

    if (this.fbSession) {
      this.fbSession.disconnect();
      this.fbSession = null;
    }

    if (this.httpActive && this.httpRoomId && this.httpPlayerId) {
      const roomId = this.httpRoomId;
      const playerId = this.httpPlayerId;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (this.httpSessionToken) headers.Authorization = `Bearer ${this.httpSessionToken}`;
      void fetch(apiUrl('/api/mp/leave'), {
        method: 'POST',
        headers,
        body: JSON.stringify({ roomId, playerId }),
      }).catch(() => {});
    }
    this.stopHttpPollingOnly();
    this.httpRoomId = null;
    this.httpPlayerId = null;
    this.httpSessionToken = null;
    this.httpJoinToken = undefined;
    this.pendingPlayerState = null;

    if (this.ws) {
      try {
        if (this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify({ type: 'room:leave' }));
        }
        this.ws.close();
      } catch {
        // Ignore
      }
      this.ws = null;
    }
  }

  public isConnected(): boolean {
    return Boolean(this.fbSession?.isConnected()) || this.httpActive || Boolean(this.ws && this.ws.readyState === WebSocket.OPEN);
  }
}
