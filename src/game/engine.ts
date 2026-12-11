import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { OceanAudioEngine, type SoundSlotKey } from './audio';
import { BOSS_REGISTRY, getBossById } from './bosses';
import { buildBossArena3D, updateBossArena3D, type ActiveBossArena } from './bossSystem/arenaBuilder';
import { animateBrobloxBoss, buildBrobloxBossRig, type BrobloxBossRig } from './bossSystem/modelBuilder';
import { disposeAllBossMaterials } from './bossSystem/textures';
import type { BossAnimState } from './bossSystem/types';
import { crazyGames } from './crazygames';
import {
  BUILD_PIECE_MAP,
  CRAFTING_RECIPES,
  CREW_JOB_LABELS,
  ITEMS,
  RAFT_THEMES,
  RAFT_THEME_MAP,
  createInitialQuests,
  generateCrewCandidate,
} from './data';
import {
  RAFT_STORY_HEIGHT,
  RAFT_TILE_SIZE,
  buildCrewToolMesh,
  buildFloatingDebrisMesh,
  buildHumanoidMesh,
  buildPirateShipMesh,
  buildRaftBlockMesh,
  buildSharkMesh,
  buildViewmodelMesh,
} from './models';
import {
  MultiplayerClient,
  type RemotePlayerData,
  type RoomInitPayload,
  type SyncedVoyageState,
} from './multiplayer';
import type { MonumentBossActor } from './monuments';
import { createOceanEnvironment, sampleWaveHeight, sampleWaveSlope, type OceanEnvironment } from './ocean';
import {
  CUSTOM_ISLAND_EXPAND_COST,
  CUSTOM_ISLAND_FOUND_COST,
  CUSTOM_ISLAND_STRUCTURE_COSTS,
  CustomIslandManager,
} from './customIslands';
import { BASE_ELEMENT_MAP, BASE_ELEMENTS } from './baseElements';
import { PhysicsWorld } from './physics';
import { RAFT_PROP_MAP, RAFT_PROPS } from './raftProps';
import { loadMostRecentWorldState, saveWorldState } from './storage';
import { createMaterialBank, type ProceduralMaterialBank } from './textures';
import type {
  ActiveBossHud,
  BossDefinition,
  BuildPieceType,
  ChatMessage,
  CrewCommand,
  CrewJob,
  CrewMember,
  CustomIslandData,
  CustomIslandStructureType,
  GameMode,
  GameSettings,
  HudSnapshot,
  InventorySlot,
  IslandBiome,
  QuestDef,
  RadarTrackedTarget,
  RaftBlock,
  RaftThemeId,
  SaveGameData,
  ScreenState,
  TDMState,
  WeatherType,
} from './types';
import { WorldChunkStreamer } from './worldChunks';

interface FloatingDebris {
  id: number;
  kind: 'wood' | 'plastic' | 'leaf' | 'barrel' | 'crate' | 'scrap';
  mesh: THREE.Group;
  x: number;
  z: number;
  bobY: number;
  bobVel: number;
  mass: number;
  rotSpeed: number;
  hooked: boolean;
}

interface Projectile {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  damage: number;
  owner: 'player' | 'enemy' | 'blue' | 'red';
  ownerName: string;
  weaponName: string;
  weaponId?: string;
  life: number;
  explosive?: boolean;
  skipped?: boolean;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
}

interface ActivePirate {
  id: string;
  mesh: THREE.Group;
  hp: number;
  maxHp: number;
  pos: THREE.Vector3;
  knockVel: THREE.Vector3;
  localOffset: THREE.Vector2;
  onRaft: boolean;
  attackCd: number;
}

interface ActiveBossEntity {
  def: BossDefinition;
  mesh: THREE.Group;
  rig: BrobloxBossRig;
  arena: ActiveBossArena;
  animState: BossAnimState;
  hp: number;
  maxHp: number;
  pos: THREE.Vector3;
  yaw: number;
  phase: number;
  attackTimer: number;
  abilityIndex: number;
  telegraphText: string | null;
  telegraphTimer: number;
  chargeVel: THREE.Vector3;
  chargeTimer: number;
  shockwaveHitDone: boolean;
  dying: boolean;
  deathTimer: number;
}

interface TDMBot {
  id: string;
  name: string;
  team: 'blue' | 'red';
  mesh: THREE.Group;
  pos: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  fireCd: number;
  respawnTimer: number;
  strafeDir: number;
  strafeTimer: number;
}

interface CrewActor {
  data: CrewMember;
  mesh: THREE.Group;
  targetX: number;
  targetZ: number;
  faceYaw: number | null;
  working: boolean;
  workAnimTime: number;
  workDuration: number;
  toolMesh: THREE.Group | null;
  workLine: THREE.Line;
  workLineGeo: THREE.BufferGeometry;
  workLineTarget: THREE.Vector3;
  showWorkLine: boolean;
  snaggedDebris: FloatingDebris | null;
  badgeSprite: THREE.Sprite;
  badgeCanvas: HTMLCanvasElement;
  badgeTex: THREE.CanvasTexture;
  lastBadgeKey: string;
  celebrateTimer: number;
}

const HOOK_ROPE_SEGS = 14;

interface RemoteAvatar {
  data: RemotePlayerData;
  mesh: THREE.Group;
  targetPos: THREE.Vector3;
  targetYaw: number;
  walkPhase: number;
  nameSprite: THREE.Sprite;
  nameTex: THREE.CanvasTexture;
  heldProp: THREE.Group | null;
  heldItemId: string;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onChatMessage: (msg: ChatMessage) => void;
  onPauseToggle: () => void;
  onOpenPanel: (panel: 'inventory' | 'map' | 'build' | 'crew' | 'bosses' | 'chat' | 'radar' | 'island' | null) => void;
  onRequestMidgameAd?: () => void;
}

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _openFrameRay = new THREE.Ray();
const _openFrameBox = new THREE.Box3();
const _openFrameHit = new THREE.Vector3();
const _handWorld = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class OceanCraftEngine {
  private container: HTMLElement;
  private cb: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private mats: ProceduralMaterialBank;
  private oceanEnv: OceanEnvironment;
  private audio: OceanAudioEngine;
  private worldStreamer: WorldChunkStreamer;
  private mpClient: MultiplayerClient;

  // Frame loop state
  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private elapsed = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private currentFps = 60;
  private lastHudPush = 0;
  private hitstopTimer = 0;
  private screenShake = 0;

  // Game mode & UI pause state
  private screen: ScreenState = 'menu';
  private paused = false;
  private modalOpen = false;
  private externalAdPause = false;
  private chatDisabled = false;
  private mode: GameMode = 'survival';
  private settings: GameSettings;
  private seed = 104729;
  private playerName = 'Mariner';

  // Time & dynamic weather system
  private day = 1;
  private timeOfDay = 0.42; // Bright sunlit morning/noon on start
  private weather: WeatherType = 'clear';
  private nextWeather: WeatherType = 'windy';
  private weatherTimer = 42;
  private stormFactor = 0;
  private windAngle = 0.35;
  private targetWindAngle = 0.35;
  private windSpeedKnots = 8;

  // Player state
  private playerPos = new THREE.Vector3(1.2, 2.2, 1.2);
  private playerVel = new THREE.Vector3();
  private playerYaw = Math.PI * 0.12;
  private playerPitch = -0.14;
  private onGround = true;
  private underwater = false;
  private wasInWater = false;
  private flying = false;
  private lastSpaceTap = 0;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private slideTimer = 0;
  private slideDir = new THREE.Vector3();
  private leanAngle = 0;
  private bobPhase = 0;
  private pointerLocked = false;
  private lastPointerLockExitAt = 0;
  private pointerLockPending = false;
  private draggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private peakAirFallSpeed = 0;
  private landDip = 0;
  private stepTimer = 0;
  private survivalHazardTimer = 0;
  private swimSplashTimer = 0;
  private swayLagX = 0;
  private swayLagY = 0;
  private prevCamYaw = 0;
  private prevCamPitch = 0;

  // Survival stats
  private hp = 100;
  private maxHp = 100;
  private hunger = 100;
  private thirst = 100;
  private stamina = 100;
  private oxygen = 100;
  private coins = 40;

  // Inventory & hotbar
  private hotbarIndex = 0;
  private hotbar: (InventorySlot | null)[] = new Array(9).fill(null);
  private inventory: (InventorySlot | null)[] = new Array(24).fill(null);

  // Raft & building + multi-point hydrodynamic spring buoyancy physics
  private raftGroup = new THREE.Group();
  private raftPos = new THREE.Vector3(0, 0, 0);
  private raftYaw = 0;
  private raftYawVel = 0;
  private raftDeltaPos = new THREE.Vector3();
  private raftDeltaYaw = 0;
  private raftGroundBounceCd = 0;
  private raftSpeed = 0;
  private raftHeaveY = 0;
  private raftHeaveVel = 0;
  private raftPitch = 0;
  private raftPitchVel = 0;
  private raftRoll = 0;
  private raftRollVel = 0;
  private physicsWorld: PhysicsWorld;
  private physicsAudioCd = 0;
  private wakeSpawnTimer = 0;
  private sailOpen = false;
  private engineRunning = false;
  private engineSmokeTimer = 0;
  private anchorDropped = false;
  private steering = false;
  private blocks = new Map<string, RaftBlock>();
  private blockMeshes = new Map<string, THREE.Group>();
  private raftTheme: RaftThemeId = 'teak';
  private selectedBuildPiece: BuildPieceType = 'foundation';
  private selectedPropId = 'prop_001';
  private selectedBaseElementId = 'elem_001';
  private trackedRadarTarget: Omit<RadarTrackedTarget, 'distanceM' | 'bearingDeg'> | null = null;
  private customIslands!: CustomIslandManager;
  private homeRouteActive = false;
  private homeAutopilot = false;
  private homeRouteGroup = new THREE.Group();
  private homeRouteBuoys: THREE.Group[] = [];
  private homeRouteBuoyBeaconMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
  private homeRouteBuoyRingMat = new THREE.MeshBasicMaterial({ color: 0x38e2ff });
  private buildRotation = 0;
  private manualBuildRotKey: string | null = null;
  private ghostMesh: THREE.Group | null = null;
  private ghostInner: THREE.Group | null = null;
  private islandGhostMesh: THREE.Group | null = null;
  private islandGhostTarget: {
    islandId: string;
    islandName: string;
    gx: number;
    gy: number;
    gz: number;
    baseY: number;
    worldX: number;
    worldY: number;
    worldZ: number;
    rot: number;
    valid: boolean;
    reason?: string;
  } | null = null;
  private ghostMat: THREE.MeshBasicMaterial;
  private ghostTarget: { gx: number; gy: number; gz: number; rot: number; valid: boolean } | null = null;
  private ghostFailReason = '';
  private buildRaycaster = new THREE.Raycaster();
  private aimedBlockKey: string | null = null;
  private undoStack: Array<{ action: 'place' | 'remove'; block: RaftBlock }> = [];
  private redoStack: Array<{ action: 'place' | 'remove'; block: RaftBlock }> = [];

  // Held viewmodel + firearm recoil, muzzle flash & ADS aiming
  private viewmodelAnchor = new THREE.Group();
  private viewmodelMesh: THREE.Group | null = null;
  private currentViewmodelId = '';
  private swingAnim = 0;
  private actionCooldown = 0;
  private muzzleFlashGroup = new THREE.Group();
  private muzzleFlashLight = new THREE.PointLight(0xffb74d, 0, 7.5);
  private muzzleFlashTimer = 0;
  private gunRecoilZ = 0;
  private gunRecoilPitch = 0;
  private aimingDownSights = false;
  private adsBlend = 0;

  // Grappling hook state (14-segment catenary rope)
  private hookState: 'idle' | 'flying' | 'reeling' = 'idle';
  private hookPos = new THREE.Vector3();
  private hookVel = new THREE.Vector3();
  private hookTargetDebris: FloatingDebris | null = null;
  private hookWakeTimer = 0;
  private hookHeadMesh: THREE.Mesh;
  private hookRopeLine: THREE.Line;
  private hookRopeGeo: THREE.BufferGeometry;

  // Debris, Shark, Pirates, Bosses, Crew, TDM, Multiplayer
  private debrisList: FloatingDebris[] = [];
  private nextDebrisId = 1;
  private sharkMesh: THREE.Group;
  private sharkAngle = 0;
  private sharkPos = new THREE.Vector3(14, -0.35, -10);
  private sharkHp = 90;
  private sharkState: 'circle' | 'bite' | 'flee' = 'circle';
  private sharkTimer = 14;
  private sharkTargetBlockKey: string | null = null;
  private sharkLatched = false;
  private sharkChompTick = 0;
  private sharkPlayerBiteCd = 0;

  private pirateShipMesh: THREE.Group | null = null;
  private pirateShipPos = new THREE.Vector3();
  private pirateShipHp = 0;
  private pirateShipActive = false;
  private pirateRaidTimer = 120;
  private pirates: ActivePirate[] = [];
  private pirateAlert: string | null = null;

  private activeBoss: ActiveBossEntity | null = null;
  private activeMonumentBoss: MonumentBossActor | null = null;
  private defeatedBossIds = new Set<number>();
  private discoveredBossIds = new Set<number>();
  private trackedBossId: number | null = null;

  private crewActors: CrewActor[] = [];
  private quests: QuestDef[] = createInitialQuests();
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private particleGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  private burstMatCache = new Map<number, THREE.MeshBasicMaterial>();
  private tracerGeo = new THREE.BoxGeometry(0.055, 0.055, 0.78);
  private cannonballGeo = new THREE.SphereGeometry(0.24, 7, 6);
  private projMatPlayer = new THREE.MeshBasicMaterial({ color: 0xffe066 });
  private projMatEnemy = new THREE.MeshBasicMaterial({ color: 0xff595e });
  private projMatBlue = new THREE.MeshBasicMaterial({ color: 0x4cc9f0 });
  private projMatRed = new THREE.MeshBasicMaterial({ color: 0xff595e });

  // TDM 5v5
  private tdmGroup = new THREE.Group();
  private tdmBots: TDMBot[] = [];
  private tdmState: TDMState | null = null;

  // Multiplayer
  private remoteAvatars = new Map<string, RemoteAvatar>();
  private mpRoomInfo: HudSnapshot['multiplayerRoom'] = null;
  private mpSelfId: string | null = null;
  private mpVoyageSyncTimer = 0;
  private remoteVoyageTarget: SyncedVoyageState | null = null;
  private sharedMaterials = new Set<THREE.Material>();

  // Input state
  private keys = new Set<string>();
  private mobileMove = { x: 0, y: 0 };
  private mobileSprint = false;
  private interactPrompt: string | null = null;
  private statusToast: string | null = null;
  private toastTimer = 0;

  constructor(container: HTMLElement, settings: GameSettings, cb: EngineCallbacks) {
    this.container = container;
    this.settings = settings;
    this.cb = cb;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    const isTouchGpu = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    const maxPr = isTouchGpu ? 1.25 : 1.5;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, maxPr));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && settings.graphicsPreset !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    // Mandatory studio reflection environment via RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      72,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.1,
      520,
    );
    this.scene.add(this.camera);

    this.mats = createMaterialBank(this.renderer);
    for (const val of Object.values(this.mats)) {
      if (val instanceof THREE.Material) this.sharedMaterials.add(val);
    }
    this.oceanEnv = createOceanEnvironment(this.scene, this.isSoftwareGl);
    this.audio = new OceanAudioEngine();
    this.audio.applySettings(settings);
    this.audio.loadCustomSoundsFromStorage().catch(() => {});
    this.worldStreamer = new WorldChunkStreamer(this.scene, this.mats, this.seed);
    this.customIslands = new CustomIslandManager(this.scene, this.mats);

    this.scene.add(this.raftGroup);
    this.scene.add(this.tdmGroup);
    this.scene.add(this.homeRouteGroup);

    // First-person held viewmodel + crisp 3D firearm muzzle flash rig attached to camera
    this.viewmodelAnchor.position.set(0.42, -0.36, -0.62);
    this.camera.add(this.viewmodelAnchor);

    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xffe484,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const flashCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), flashMat);
    const flashSpikesA = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.045, 0.045), flashMat);
    const flashSpikesB = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.34, 0.045), flashMat);
    const flashCone = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.28, 6), flashMat);
    flashCone.rotation.x = -Math.PI / 2;
    flashCone.position.z = -0.14;
    this.muzzleFlashGroup.add(flashCore, flashSpikesA, flashSpikesB, flashCone, this.muzzleFlashLight);
    this.muzzleFlashGroup.visible = false;
    this.viewmodelAnchor.add(this.muzzleFlashGroup);

    // Ghost building preview material
    this.ghostMat = new THREE.MeshBasicMaterial({
      color: 0x38d9a9,
      transparent: true,
      opacity: 0.45,
      wireframe: false,
      depthWrite: false,
    });
    this.sharedMaterials.add(this.ghostMat);

    // Grappling hook projectile & 14-segment catenary rope line
    this.hookHeadMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), this.mats.iron);
    this.hookHeadMesh.visible = false;
    this.scene.add(this.hookHeadMesh);

    const ropePts: THREE.Vector3[] = [];
    for (let i = 0; i <= HOOK_ROPE_SEGS; i++) ropePts.push(new THREE.Vector3());
    this.hookRopeGeo = new THREE.BufferGeometry().setFromPoints(ropePts);
    this.hookRopeLine = new THREE.Line(
      this.hookRopeGeo,
      new THREE.LineBasicMaterial({ color: 0xd9b984 }),
    );
    this.hookRopeLine.frustumCulled = false;
    this.hookRopeLine.visible = false;
    this.scene.add(this.hookRopeLine);

    // Reef Shark
    this.sharkMesh = buildSharkMesh(1.0, '#466173', '#dce8ee', this.mats);
    this.scene.add(this.sharkMesh);

    // 3D Rigid-Body & Hydrodynamics Physics Engine
    this.physicsWorld = new PhysicsWorld(this.scene);

    // Multiplayer client
    this.mpClient = new MultiplayerClient({
      onInit: (payload) => this.handleMpInit(payload),
      onPlayerJoined: (player, count) => this.handleMpPlayerJoined(player, count),
      onPlayerMoved: (player) => this.handleMpPlayerMoved(player),
      onPlayerLeft: (id, count) => this.handleMpPlayerLeft(id, count),
      onBlockPlaced: (b) => {
        this.placeBlockDirect(b.gx, b.gy, b.gz, b.type, b.rot, false, b.propId, b.elementId);
        const placed = this.blocks.get(b.key);
        if (placed && typeof b.hp === 'number' && b.hp < placed.maxHp) {
          placed.hp = Math.max(1, Math.min(placed.maxHp, b.hp));
          this.updateBlockDamageVisual(placed);
        }
      },
      onBlockRemoved: (key) => this.removeBlockByKey(key, false),
      onBlockHpUpdated: (updates) => this.handleMpBlockHpUpdated(updates),
      onHostChanged: (hostId) => {
        if (this.mpRoomInfo) {
          const becameHost = hostId === this.mpSelfId && !this.mpRoomInfo.isHost;
          this.mpRoomInfo = { ...this.mpRoomInfo, isHost: hostId === this.mpSelfId };
          if (becameHost) {
            this.showToast('You are now the Voyage Captain (Host) — weather & room controls unlocked!');
          }
          this.pushHudNow();
        }
      },
      onVoyageUpdated: (voyage) => this.handleMpVoyageUpdated(voyage),
      onPlayerDamaged: (ev) => this.handleMpPlayerDamaged(ev),
      onIslandUpserted: (island) => this.handleMpIslandUpserted(island),
      onIslandRemoved: (islandId) => this.handleMpIslandRemoved(islandId),
      onPveSync: (pve) => this.handleMpPveSync(pve),
      onPveDamage: (ev) => this.handleMpPveDamage(ev),
      onChat: (msg) => this.cb.onChatMessage(msg),
      onRoomUpdated: (cfg) => {
        if (this.mpRoomInfo) {
          this.mpRoomInfo = { ...this.mpRoomInfo, ...cfg };
          this.pushHudNow();
        }
      },
      onError: (err) => this.showToast(err),
      onDisconnect: () => {
        if (this.mpRoomInfo) {
          this.mpRoomInfo = { ...this.mpRoomInfo, connected: false };
          this.pushHudNow();
        }
      },
    });

    // Stage the scenic Title Screen showcase raft & surrounding islands
    this.setupTitleShowcase();
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTime = performance.now();
    this.tick();
  }

  private setupTitleShowcase() {
    this.clearRaftBlocks();
    this.clearDebris();
    this.raftPos.set(0, 0, 0);
    this.raftYaw = 0;

    // Build an iconic sunlit showcase raft for the live animated Title Screen
    for (let gx = -1; gx <= 2; gx++) {
      for (let gz = -1; gz <= 2; gz++) {
        this.placeBlockDirect(gx, 0, gz, 'foundation', 0, false);
      }
    }
    this.placeBlockDirect(0, 0, -1, 'wall', 0, false);
    this.placeBlockDirect(1, 0, -1, 'window_wall', 0, false);
    this.placeBlockDirect(2, 0, -1, 'door_wall', 0, false);
    this.placeBlockDirect(1, 0, 0, 'campfire', 0, false);
    this.placeBlockDirect(-1, 0, 0, 'crop_plot', 0, false);
    this.placeBlockDirect(2, 0, 1, 'purifier', 0, false);
    this.placeBlockDirect(0, 0, 2, 'wheel', 0, false);
    this.placeBlockDirect(1, 0, 1, 'sail', 0, false);
    this.placeBlockDirect(-1, 0, 2, 'chest', 0, false);
    this.placeBlockDirect(2, 0, 2, 'cannon', 2, false);

    this.worldStreamer.setSeed(this.seed);
    this.worldStreamer.update(0, 0, 180);
    for (let i = 0; i < 16; i++) this.spawnDebris(true);
  }

  // ==================== PUBLIC MODE START / LIFECYCLE ====================

  public startNewGame(mode: GameMode, opts?: { seed?: number; playerName?: string; roomId?: string; joinToken?: string }) {
    this.audio.unlock();
    this.mpClient.disconnect();
    this.clearRemoteAvatars();
    this.mpRoomInfo = null;
    this.mode = mode;
    this.screen = 'playing';
    this.paused = false;
    this.modalOpen = false;
    this.seed = opts?.seed ?? Math.floor(100000 + Math.random() * 899999);
    if (opts?.playerName) this.playerName = opts.playerName;

    this.resetCoreWorldState();

    if (mode === 'tdm') {
      this.setupTDMArena();
    } else {
      this.clearTDMArena();
      this.worldStreamer.setSeed(this.seed);
      this.buildStarterRaft(mode === 'sandbox');
      this.worldStreamer.update(0, 0, this.settings.renderDistance);
      for (let i = 0; i < 24; i++) this.spawnDebris(true);

      if (mode === 'sandbox') {
        this.populateSandboxInventory();
        this.showToast('Sandbox Mode active: Unlimited resources, flight (double Space), and World Director.');
      } else {
        this.populateSurvivalInventory();
        const isTouchUi =
          typeof window !== 'undefined' &&
          (navigator.maxTouchPoints > 0 || window.matchMedia?.('(pointer: coarse)').matches);
        this.showToast(
          isTouchUi
            ? 'Survive the sea! Tap Hook to snag floating planks & barrels.'
            : 'Survive the sea! Cast your Hook (Left Click) to snag floating planks & barrels.',
        );
      }

      if (mode === 'multiplayer' && opts?.roomId) {
        this.mpClient.connect(opts.roomId, this.playerName, opts.joinToken);
        this.showToast('Connecting to OCEANCRAFT multiplayer ocean...');
      }
    }

    this.refreshViewmodel();
    this.pushHudNow();
  }

  public async loadSavedGame(): Promise<boolean> {
    this.audio.unlock();
    const save = await loadMostRecentWorldState();
    if (!save) return false;

    this.mpClient.disconnect();
    this.clearRemoteAvatars();
    this.mpRoomInfo = null;
    this.clearTDMArena();
    this.mode = save.mode === 'sandbox' ? 'sandbox' : 'survival';
    this.screen = 'playing';
    this.paused = false;
    this.modalOpen = false;
    this.seed = save.seed;

    this.resetCoreWorldState();
    // Restore saved day, time of day, weather, and captain name AFTER resetCoreWorldState
    this.day = save.day || 1;
    this.timeOfDay = typeof save.timeOfDay === 'number' ? save.timeOfDay : 0.42;
    this.weather = save.weather || 'clear';
    this.playerName = save.playerName || 'Mariner';

    this.worldStreamer.setSeed(this.seed, save.discoveredPoiIds || [], save.conqueredMonumentIds || []);
    this.raftPos.set(save.raftPos.x, 0, save.raftPos.z);
    this.raftYaw = save.raftPos.yaw || 0;
    this.playerPos.set(save.playerPos.x, save.playerPos.y, save.playerPos.z);
    this.playerYaw = save.playerPos.yaw || 0;
    this.hp = save.stats.hp;
    this.hunger = save.stats.hunger;
    this.thirst = save.stats.thirst;
    this.coins = save.stats.coins;
    this.hotbar = save.hotbar.slice(0, 9);
    while (this.hotbar.length < 9) this.hotbar.push(null);
    this.inventory = save.inventory.slice(0, 24);
    while (this.inventory.length < 24) this.inventory.push(null);
    this.defeatedBossIds = new Set(save.defeatedBossIds || []);
    this.discoveredBossIds = new Set(save.discoveredBossIds || []);
    this.quests = save.quests?.length ? save.quests : createInitialQuests();

    this.clearRaftBlocks();
    this.setRaftTheme(save.raftTheme || 'teak', false);
    for (const b of save.blocks) {
      const placed = this.placeBlockDirect(b.gx, b.gy, b.gz, b.type, b.rot, false, b.meta?.propId, b.meta?.elementId);
      if (placed) {
        placed.hp = b.hp;
        placed.meta = b.meta;
      }
    }
    this.customIslands.loadAll(save.customIslands || []);

    this.clearCrew();
    for (const cm of save.crew || []) {
      this.addCrewActor(cm);
    }

    this.worldStreamer.update(this.playerPos.x, this.playerPos.z, this.settings.renderDistance);
    for (let i = 0; i < 22; i++) this.spawnDebris(true);
    this.refreshViewmodel();
    this.showToast(`Loaded Day ${this.day} voyage!`);
    this.pushHudNow();
    return true;
  }

  public async saveCurrentGame(): Promise<boolean> {
    if (this.mode === 'tdm') return false;
    const data: SaveGameData = {
      version: 1,
      savedAt: Date.now(),
      mode: this.mode,
      seed: this.seed,
      day: this.day,
      timeOfDay: this.timeOfDay,
      weather: this.weather,
      playerName: this.playerName,
      playerPos: { x: this.playerPos.x, y: this.playerPos.y, z: this.playerPos.z, yaw: this.playerYaw },
      raftPos: { x: this.raftPos.x, z: this.raftPos.z, yaw: this.raftYaw },
      stats: { hp: this.hp, hunger: this.hunger, thirst: this.thirst, coins: this.coins },
      hotbar: this.hotbar,
      inventory: this.inventory,
      blocks: Array.from(this.blocks.values()),
      raftTheme: this.raftTheme,
      crew: this.crewActors.map((c) => c.data),
      defeatedBossIds: Array.from(this.defeatedBossIds),
      discoveredBossIds: Array.from(this.discoveredBossIds),
      discoveredPoiIds: this.worldStreamer.getDiscoveredIds(),
      conqueredMonumentIds: this.worldStreamer.getConqueredMonumentIds(),
      customIslands: this.customIslands.getAll(),
      quests: this.quests,
    };
    const ok = await saveWorldState(this.mode === 'sandbox' ? 'sandbox' : 'survival', data);
    if (ok) this.showToast('Voyage saved to local harbor!');
    return ok;
  }

  public returnToMenu() {
    this.mpClient.disconnect();
    this.clearRemoteAvatars();
    this.mpRoomInfo = null;
    this.clearTDMArena();
    this.clearBoss();
    this.activeMonumentBoss = null;
    this.clearPirateRaid();
    this.clearCrew();
    this.screen = 'menu';
    this.paused = false;
    this.modalOpen = false;
    this.exitPointerLock();
    this.setupTitleShowcase();
    this.pushHudNow();
  }

  private resetCoreWorldState() {
    this.clearRaftBlocks();
    this.customIslands?.clear();
    this.trackedRadarTarget = null;
    this.homeRouteActive = false;
    this.homeAutopilot = false;
    this.clearHomeRouteVisuals();
    this.clearDebris();
    this.clearProjectiles();
    this.clearBoss();
    this.activeMonumentBoss = null;
    this.clearPirateRaid();
    this.clearCrew();

    this.raftPos.set(0, 0, 0);
    this.raftYaw = 0;
    this.raftYawVel = 0;
    this.raftDeltaPos.set(0, 0, 0);
    this.raftDeltaYaw = 0;
    this.raftGroundBounceCd = 0;
    this.raftSpeed = 0;
    this.sailOpen = false;
    this.engineRunning = false;
    this.engineSmokeTimer = 0;
    this.anchorDropped = false;
    this.steering = false;
    this.aimedBlockKey = null;
    this.raftHeaveY = 0;
    this.raftHeaveVel = 0;
    this.raftPitch = 0;
    this.raftPitchVel = 0;
    this.raftRoll = 0;
    this.raftRollVel = 0;
    this.physicsWorld.clear();

    this.playerPos.set(1.2, 2.2, 1.2);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = 0;
    this.playerPitch = -0.1;
    this.flying = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.slideTimer = 0;
    this.wasInWater = false;
    this.hp = 100;
    this.maxHp = 100;
    this.hunger = 100;
    this.thirst = 100;
    this.stamina = 100;
    this.oxygen = 100;
    this.coins = 50;
    this.day = 1;
    this.timeOfDay = 0.42;
    this.weather = 'clear';
    this.nextWeather = this.rollNextWeather('clear');
    this.weatherTimer = 42;
    this.windAngle = 0.35;
    this.targetWindAngle = 0.35;
    this.windSpeedKnots = 8;
    this.hotbarIndex = 0;
    this.hotbar = new Array(9).fill(null);
    this.inventory = new Array(24).fill(null);
    this.quests = createInitialQuests();
    this.undoStack = [];
    this.redoStack = [];
    this.sharkHp = 90;
    this.sharkState = 'circle';
    this.sharkTimer = 18;
    this.sharkTargetBlockKey = null;
    this.sharkLatched = false;
    this.sharkChompTick = 0;
    this.sharkPlayerBiteCd = 0;
    this.pirateRaidTimer = 135;
    this.discoveredBossIds = new Set<number>();
    this.defeatedBossIds = new Set<number>();
    this.trackedBossId = null;
    this.raftTheme = 'teak';
    this.mats.applyRaftTheme('teak');
  }

  private buildStarterRaft(expandedSandbox: boolean) {
    // Classic 2x2 wooden starting raft (or 3x3 with stations in Sandbox)
    const maxC = expandedSandbox ? 2 : 1;
    for (let gx = 0; gx <= maxC; gx++) {
      for (let gz = 0; gz <= maxC; gz++) {
        this.placeBlockDirect(gx, 0, gz, 'foundation', 0, false);
      }
    }
    if (expandedSandbox) {
      this.placeBlockDirect(1, 0, 0, 'sail', 0, false);
      this.placeBlockDirect(1, 0, 2, 'wheel', 0, false);
      this.placeBlockDirect(0, 0, 1, 'campfire', 0, false);
      this.placeBlockDirect(2, 0, 1, 'purifier', 0, false);
      this.physicsWorld.spawnProp('barrel', new THREE.Vector3(0.1, 0.9, 0.1));
      this.physicsWorld.spawnProp('crate', new THREE.Vector3(4.5, 0.9, 4.5));
      this.physicsWorld.spawnProp('coconut', new THREE.Vector3(0.3, 0.7, 4.4));
    } else {
      // Spawn interactive physical deck cargo that rides swells and can be pushed, kicked, or knocked overboard
      this.physicsWorld.spawnProp('barrel', new THREE.Vector3(-0.35, 0.85, -0.35));
      this.physicsWorld.spawnProp('crate', new THREE.Vector3(2.85, 0.85, -0.35));
    }
  }

  private populateSurvivalInventory() {
    this.hotbar[0] = { itemId: 'hook', count: 1, durability: 100 };
    this.hotbar[1] = { itemId: 'hammer', count: 1, durability: 100 };
    this.hotbar[2] = { itemId: 'wooden_spear', count: 1, durability: 100 };
    this.hotbar[3] = { itemId: 'axe', count: 1, durability: 100 };
    this.hotbar[4] = { itemId: 'fishing_rod', count: 1, durability: 100 };
    this.hotbar[5] = { itemId: 'cup_water', count: 2 };
    this.hotbar[6] = { itemId: 'cooked_fish', count: 2 };
    this.hotbar[7] = { itemId: 'flintlock', count: 1, ammo: 8, durability: 100 };
    this.hotbar[8] = { itemId: 'repair_kit', count: 1 };
    this.addItem('wood', 10);
    this.addItem('plastic', 8);
    this.addItem('leaf', 8);
    this.addItem('rope', 4);
    this.addItem('bullet', 24);
  }

  private populateSandboxInventory() {
    this.hotbar[0] = { itemId: 'hammer', count: 1, durability: 100 };
    this.hotbar[1] = { itemId: 'hook_iron', count: 1, durability: 100 };
    this.hotbar[2] = { itemId: 'axe', count: 1, durability: 100 };
    this.hotbar[3] = { itemId: 'repeater_carbine', count: 1, ammo: 10, durability: 100 };
    this.hotbar[4] = { itemId: 'musket', count: 1, ammo: 6, durability: 100 };
    this.hotbar[5] = { itemId: 'blunderbuss', count: 1, ammo: 5, durability: 100 };
    this.hotbar[6] = { itemId: 'twin_pistols', count: 1, ammo: 12, durability: 100 };
    this.hotbar[7] = { itemId: 'leviathan_trident', count: 1, durability: 100 };
    this.hotbar[8] = { itemId: 'medkit', count: 10 };
    this.addItem('repair_kit', 10);
    this.addItem('fishing_rod', 1);
    this.addItem('cutlass', 1);
    this.addItem('cup_water', 8);
    for (const id of ['wood', 'plastic', 'leaf', 'rope', 'scrap', 'stone', 'metal', 'bullet', 'arrow', 'boss_essence']) {
      this.addItem(id, 99);
    }
  }

  // ==================== INVENTORY & CRAFTING ====================

  public getItemCount(itemId: string): number {
    if (this.mode === 'sandbox') return 999;
    let total = 0;
    for (const s of this.hotbar) if (s?.itemId === itemId) total += s.count;
    for (const s of this.inventory) if (s?.itemId === itemId) total += s.count;
    return total;
  }

  public addItem(itemId: string, amount: number): boolean {
    const def = ITEMS[itemId];
    if (!def || amount <= 0) return false;
    let rem = amount;

    // Stack onto existing slots first
    const allSlots = [this.hotbar, this.inventory];
    if (def.maxStack > 1) {
      for (const arr of allSlots) {
        for (const s of arr) {
          if (s && s.itemId === itemId && s.count < def.maxStack) {
            const add = Math.min(rem, def.maxStack - s.count);
            s.count += add;
            rem -= add;
            if (rem <= 0) return true;
          }
        }
      }
    }

    // Put in empty slots (prefer hotbar for tools/weapons, inventory for resources)
    const order = def.category === 'tool' || def.category === 'weapon' ? [this.hotbar, this.inventory] : [this.inventory, this.hotbar];
    for (const arr of order) {
      for (let i = 0; i < arr.length; i++) {
        if (!arr[i]) {
          const put = Math.min(rem, def.maxStack);
          arr[i] = {
            itemId,
            count: put,
            durability: def.category === 'tool' || def.category === 'weapon' ? 100 : undefined,
            ammo: def.magSize,
          };
          rem -= put;
          if (rem <= 0) return true;
        }
      }
    }
    return rem < amount;
  }

  /**
   * Guarantees a rare/unique boss weapon drop always reaches the player even if
   * all hotbar and backpack slots are full (replaces a common resource slot if needed).
   */
  private grantUniqueRewardItem(itemId: string): boolean {
    if (this.addItem(itemId, 1)) return true;
    const def = ITEMS[itemId];
    if (!def) return false;

    // Prefer replacing a common resource or consumable slot in the backpack over losing a unique relic weapon
    let replaceIdx = this.inventory.findIndex((s) => {
      if (!s) return true;
      const sDef = ITEMS[s.itemId];
      return sDef && sDef.category !== 'weapon' && sDef.category !== 'tool' && sDef.rarity === 'common';
    });
    if (replaceIdx < 0) {
      replaceIdx = this.inventory.findIndex((s) => {
        if (!s) return true;
        const sDef = ITEMS[s.itemId];
        return sDef && sDef.rarity !== 'legendary' && sDef.rarity !== 'epic';
      });
    }
    if (replaceIdx < 0) replaceIdx = this.inventory.length - 1;

    this.inventory[replaceIdx] = {
      itemId,
      count: 1,
      durability: def.category === 'tool' || def.category === 'weapon' ? 100 : undefined,
      ammo: def.magSize,
    };
    return true;
  }

  public consumeItems(cost: Record<string, number>): boolean {
    if (this.mode === 'sandbox') return true;
    for (const [id, needed] of Object.entries(cost)) {
      if (this.getItemCount(id) < needed) return false;
    }
    for (const [id, needed] of Object.entries(cost)) {
      let rem = needed;
      for (const arr of [this.inventory, this.hotbar]) {
        for (let i = 0; i < arr.length; i++) {
          const s = arr[i];
          if (s && s.itemId === id) {
            const take = Math.min(rem, s.count);
            s.count -= take;
            rem -= take;
            if (s.count <= 0) arr[i] = null;
            if (rem <= 0) break;
          }
        }
        if (rem <= 0) break;
      }
    }
    return true;
  }

  public craftRecipe(recipeId: string): boolean {
    const rec = CRAFTING_RECIPES.find((r) => r.id === recipeId);
    if (!rec) return false;
    if (rec.requiresBench && this.mode !== 'sandbox') {
      let nearBench = false;
      for (const b of this.blocks.values()) {
        if (b.type === 'crafting_table') {
          const bx = this.raftPos.x + b.gx * RAFT_TILE_SIZE;
          const bz = this.raftPos.z + b.gz * RAFT_TILE_SIZE;
          if (Math.hypot(this.playerPos.x - bx, this.playerPos.z - bz) <= 7.5) {
            nearBench = true;
            break;
          }
        }
      }
      if (!nearBench) {
        this.audio.playNpcWarning();
        this.showToast(`Stand near a Crafting Bench on your raft to craft ${rec.name}`);
        return false;
      }
    }
    if (!this.consumeItems(rec.cost)) {
      this.audio.playNpcWarning();
      this.showToast('Not enough resources to craft ' + rec.name);
      return false;
    }
    this.addItem(rec.outputId, rec.outputCount);
    this.audio.playCraft();
    this.showToast(`Crafted ${rec.name}`);
    this.refreshViewmodel();
    this.pushHudNow();
    return true;
  }

  public equipSlotToHotbar(invIdx: number, targetHotbarIdx: number) {
    const tmp = this.hotbar[targetHotbarIdx];
    this.hotbar[targetHotbarIdx] = this.inventory[invIdx];
    this.inventory[invIdx] = tmp;
    this.refreshViewmodel();
    this.pushHudNow();
  }

  public useConsumableAt(source: 'hotbar' | 'inventory', idx: number) {
    const arr = source === 'hotbar' ? this.hotbar : this.inventory;
    const slot = arr[idx];
    if (!slot) return;
    if (slot.itemId === 'repair_kit') {
      this.useRepairKit(arr, idx);
      return;
    }
    const def = ITEMS[slot.itemId];
    if (!def || def.category !== 'consumable') return;
    const needsHunger = Boolean(def.hungerRestore && this.hunger < 99.5);
    const needsThirst = Boolean(def.thirstRestore && this.thirst < 99.5);
    const needsHealth = Boolean(def.healthRestore && this.hp < this.maxHp - 0.5);
    if (this.mode !== 'sandbox' && !needsHunger && !needsThirst && !needsHealth) {
      this.audio.playNpcWarning();
      this.showToast(`Already at full stats — saved ${def.name}`);
      return;
    }
    if (def.hungerRestore) this.hunger = Math.min(100, this.hunger + def.hungerRestore);
    if (def.thirstRestore) this.thirst = Math.min(100, this.thirst + def.thirstRestore);
    if (def.healthRestore) this.hp = Math.min(this.maxHp, this.hp + def.healthRestore);
    if (this.mode !== 'sandbox') {
      slot.count -= 1;
      if (slot.count <= 0) arr[idx] = null;
    }
    this.audio.playEatDrink();
    this.advanceQuest('q_sustain', 1);
    this.showToast(`Consumed ${def.name}`);
    this.refreshViewmodel();
    this.pushHudNow();
  }

  private updateBlockDamageVisual(block: RaftBlock) {
    const mesh = this.blockMeshes.get(block.key);
    if (!mesh) return;
    const hpRatio = THREE.MathUtils.clamp(block.hp / Math.max(1, block.maxHp), 0, 1);
    const existing = mesh.getObjectByName('damage_crack_marker');

    if (hpRatio >= 0.995) {
      mesh.position.y = block.gy * RAFT_STORY_HEIGHT;
      mesh.rotation.z = 0;
      if (existing) {
        mesh.remove(existing);
        this.disposeObjectTree(existing);
      }
      return;
    }

    const dmg = 1 - hpRatio;
    mesh.position.y = block.gy * RAFT_STORY_HEIGHT - dmg * 0.085;
    mesh.rotation.z = dmg * 0.055;

    let marker = existing as THREE.Group | undefined;
    if (!marker) {
      marker = new THREE.Group();
      marker.name = 'damage_crack_marker';
      marker.position.set(0, 0.24, 0);

      const gashMat = this.mats.splinterWood;
      const notchMat = this.mats.splinterWood;
      const glowMat = new THREE.MeshBasicMaterial({ color: 0xff6b35 });

      const gashA = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.028, 0.14), gashMat);
      gashA.rotation.y = 0.56;
      const gashB = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.028, 0.12), gashMat);
      gashB.rotation.y = -0.62;
      gashB.position.set(0.14, 0.004, -0.08);

      const tooth1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.036, 0.24), notchMat);
      tooth1.position.set(-0.42, 0.005, 0.26);
      tooth1.rotation.y = 0.4;
      const tooth2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.036, 0.22), notchMat);
      tooth2.position.set(0.46, 0.005, -0.22);
      tooth2.rotation.y = -0.35;

      const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.034, 0.075), glowMat);
      glowStrip.name = 'damage_crack_glow';
      glowStrip.position.set(0, 0.012, 0);
      glowStrip.rotation.y = 0.56;

      marker.add(gashA, gashB, tooth1, tooth2, glowStrip);
      marker.traverse((child) => {
        child.userData.blockKey = block.key;
      });
      mesh.add(marker);
    }

    const glow = marker.getObjectByName('damage_crack_glow') as THREE.Mesh | undefined;
    if (glow && glow.material instanceof THREE.MeshBasicMaterial) {
      glow.material.color.setHex(hpRatio < 0.5 ? 0xff3b30 : 0xff9f1c);
      glow.scale.set(0.65 + dmg * 0.45, 1, 0.75 + dmg * 0.55);
    }
  }

  private getDamagedRaftBlocks(): RaftBlock[] {
    const list: RaftBlock[] = [];
    for (const b of this.blocks.values()) {
      if (b.hp < b.maxHp - 0.5) list.push(b);
    }
    return list;
  }

  private useRepairKit(arr: (InventorySlot | null)[], slotIdx: number): boolean {
    if (this.actionCooldown > 0) return false;
    const slot = arr[slotIdx];
    if (!slot || slot.itemId !== 'repair_kit') return false;

    const damaged = this.getDamagedRaftBlocks();
    if (damaged.length === 0) {
      this.audio.playNpcWarning();
      this.showToast('All raft tiles are at 100% HP — saved Raft Repair Kit!');
      return false;
    }

    // Prioritize directly aimed damaged tile, otherwise pick nearest damaged tile to the player
    let primary: RaftBlock | null = null;
    if (this.aimedBlockKey) {
      const aimed = this.blocks.get(this.aimedBlockKey);
      if (aimed && aimed.hp < aimed.maxHp - 0.5) primary = aimed;
    }

    const tmpCenter = new THREE.Vector3();
    let bestDist = Infinity;
    if (!primary) {
      for (const b of damaged) {
        this.getBlockWorldCenter(b, tmpCenter);
        const d = tmpCenter.distanceTo(this.playerPos);
        if (d < bestDist) {
          bestDist = d;
          primary = b;
        }
      }
    } else {
      this.getBlockWorldCenter(primary, tmpCenter);
      bestDist = tmpCenter.distanceTo(this.playerPos);
    }

    const onRaft = this.isPointOverRaft(this.playerPos.x, this.playerPos.z);
    if (!primary || (!onRaft && bestDist > 11.5)) {
      this.audio.playNpcWarning();
      this.showToast('Move closer to your damaged raft tiles to patch them!');
      return false;
    }

    const primaryPos = new THREE.Vector3();
    this.getBlockWorldCenter(primary, primaryPos);

    // Patch primary tile plus up to 2 adjacent damaged tiles within 4.8m
    const toPatch: RaftBlock[] = [primary];
    const neighbors = damaged
      .filter((b) => b.key !== primary!.key)
      .map((b) => {
        const c = new THREE.Vector3();
        this.getBlockWorldCenter(b, c);
        return { block: b, dist: c.distanceTo(primaryPos) };
      })
      .filter((entry) => entry.dist <= 4.8)
      .sort((a, b) => a.dist - b.dist);

    for (let i = 0; i < Math.min(2, neighbors.length); i++) {
      toPatch.push(neighbors[i].block);
    }

    for (const b of toPatch) {
      b.hp = b.maxHp;
      this.updateBlockDamageVisual(b);
      this.getBlockWorldCenter(b, tmpCenter);
      tmpCenter.y += 0.35;
      this.spawnBurst(tmpCenter.clone(), 0x38d9a9, 12);
      this.spawnBurst(tmpCenter.clone(), 0xe6b86a, 8);
    }
    if (this.mode === 'multiplayer' && this.mpClient.isConnected()) {
      this.mpClient.sendBlockHpUpdates(toPatch.map((b) => ({ key: b.key, hp: Math.round(b.hp) })));
    }

    if (this.mode !== 'sandbox') {
      slot.count -= 1;
      if (slot.count <= 0) arr[slotIdx] = null;
    }

    this.swingAnim = 1;
    this.actionCooldown = 0.55;
    this.audio.playRepair();
    this.audio.playCraft();

    const remaining = this.getDamagedRaftBlocks().length;
    const remNote = remaining > 0 ? ` (${remaining} damaged tile${remaining > 1 ? 's' : ''} left)` : '';
    this.showToast(`Patched ${toPatch.length} raft tile${toPatch.length > 1 ? 's' : ''} to 100% HP!${remNote}`);
    this.refreshViewmodel();
    this.pushHudNow();
    return true;
  }

  public selectHotbarSlot(index: number) {
    if (index < 0 || index > 8) return;
    if (this.hotbarIndex !== index) {
      this.audio.playUiClick();
    }
    this.hotbarIndex = index;
    this.refreshViewmodel();
    this.pushHudNow();
  }

  public selectBuildPiece(type: BuildPieceType) {
    this.selectedBuildPiece = type;
    this.audio.playUiClick();
    // Automatically switch to Build Hammer if present on hotbar
    const hammerIdx = this.hotbar.findIndex((s) => s?.itemId === 'hammer');
    if (hammerIdx >= 0) this.hotbarIndex = hammerIdx;
    this.manualBuildRotKey = null;
    this.rebuildGhostMesh();
    this.refreshViewmodel();
    this.pushHudNow();
  }

  public selectRaftProp(propId: string) {
    const def = RAFT_PROP_MAP[propId] || RAFT_PROPS[0];
    this.selectedPropId = def.id;
    this.selectedBuildPiece = 'raft_prop';
    this.audio.playUiClick();
    const hammerIdx = this.hotbar.findIndex((s) => s?.itemId === 'hammer');
    if (hammerIdx >= 0) this.hotbarIndex = hammerIdx;
    this.manualBuildRotKey = null;
    this.rebuildGhostMesh();
    this.refreshViewmodel();
    this.showToast(`Selected Prop #${def.index}: ${def.name} — aim at Raft or Custom Island to place!`);
    this.pushHudNow();
  }

  public selectBaseElement(elementId: string) {
    const def = BASE_ELEMENT_MAP[elementId] || BASE_ELEMENTS[0];
    this.selectedBaseElementId = def.id;
    this.selectedBuildPiece = 'base_element';
    this.audio.playUiClick();
    const hammerIdx = this.hotbar.findIndex((s) => s?.itemId === 'hammer');
    if (hammerIdx >= 0) this.hotbarIndex = hammerIdx;
    this.manualBuildRotKey = null;
    this.rebuildGhostMesh();
    this.refreshViewmodel();
    this.showToast(`Selected Element #${def.index}: ${def.name} (${def.category}) — build on Raft or Custom Island!`);
    this.pushHudNow();
  }

  public rotateBuildPiece() {
    if (this.ghostTarget && this.isEdgeWallPiece(this.selectedBuildPiece)) {
      const allowed = this.getAllowedWallRotsForTile(this.ghostTarget.gx, this.ghostTarget.gy, this.ghostTarget.gz);
      const curIdx = allowed.indexOf(this.ghostTarget.rot);
      const nextRot = allowed[(curIdx + 1) % allowed.length];
      this.buildRotation = nextRot;
      this.manualBuildRotKey = `${this.ghostTarget.gx},${this.ghostTarget.gy},${this.ghostTarget.gz},${this.selectedBuildPiece}`;
    } else if (this.ghostTarget && this.selectedBuildPiece === 'pillar') {
      const allowed = this.getAllowedPillarRotsForTile(this.ghostTarget.gx, this.ghostTarget.gy, this.ghostTarget.gz);
      const curIdx = allowed.indexOf(this.ghostTarget.rot);
      const nextRot = allowed[(curIdx + 1) % allowed.length];
      this.buildRotation = nextRot;
      this.manualBuildRotKey = `${this.ghostTarget.gx},${this.ghostTarget.gy},${this.ghostTarget.gz},${this.selectedBuildPiece}`;
    } else {
      this.buildRotation = (this.buildRotation + 1) % 4;
      if (this.ghostTarget) {
        this.manualBuildRotKey = `${this.ghostTarget.gx},${this.ghostTarget.gy},${this.ghostTarget.gz},${this.selectedBuildPiece}`;
      }
    }
    this.audio.playUiClick();
    this.updateBuildGhost();
    this.pushHudNow();
  }

  public setRaftTheme(themeId: RaftThemeId, announce = true) {
    if (!RAFT_THEME_MAP[themeId]) return;
    this.raftTheme = themeId;
    this.mats.applyRaftTheme(themeId);
    if (announce) {
      this.audio.playUiClick();
      this.showToast(`Raft hull & sails painted: ${RAFT_THEME_MAP[themeId].name}!`);
    }
    this.pushHudNow();
  }

  private isDeckType(type: BuildPieceType): boolean {
    return (
      type === 'foundation' ||
      type === 'iron_foundation' ||
      type === 'triangle_floor' ||
      type === 'triangle_iron' ||
      type === 'collection_net'
    );
  }

  private isTriangleType(type: BuildPieceType): boolean {
    return type === 'triangle_floor' || type === 'triangle_iron' || type === 'triangle_roof';
  }

  private isUpperFloorType(type: BuildPieceType): boolean {
    return type === 'roof' || type === 'triangle_roof' || type === 'sloped_roof';
  }

  private isSupportPiece(type: BuildPieceType): boolean {
    return (
      type === 'wall' ||
      type === 'armor_wall' ||
      type === 'window_wall' ||
      type === 'door_wall' ||
      type === 'archway' ||
      type === 'pillar' ||
      type === 'stairs'
    );
  }

  private isEdgeWallPiece(type: BuildPieceType): boolean {
    return (
      type === 'wall' ||
      type === 'armor_wall' ||
      type === 'half_wall' ||
      type === 'window_wall' ||
      type === 'door_wall' ||
      type === 'archway' ||
      type === 'railing'
    );
  }

  private normalizeBlockRot(type: BuildPieceType, rot: number): number {
    const mod = this.isEdgeWallPiece(type) ? 8 : 4;
    return ((Math.round(rot) % mod) + mod) % mod;
  }

  private getBlockAngleRad(type: BuildPieceType, rot: number): number {
    const norm = this.normalizeBlockRot(type, rot);
    if (this.isEdgeWallPiece(type) && norm >= 4) {
      return (norm - 4) * (Math.PI / 2) + Math.PI / 4;
    }
    return norm * (Math.PI / 2);
  }

  private applyBlockMeshTransform(outer: THREE.Group, inner: THREE.Object3D, type: BuildPieceType, rot: number) {
    const norm = this.normalizeBlockRot(type, rot);
    outer.rotation.y = this.getBlockAngleRad(type, norm);
    if (this.isEdgeWallPiece(type) && norm >= 4) {
      // Shift wall from local -Z edge to the triangle diagonal hypotenuse & stretch by sqrt(2) to meet both corners flush
      inner.position.set(0, 0, RAFT_TILE_SIZE * 0.5 - 0.22);
      inner.scale.set(Math.SQRT2, 1, 1);
    } else {
      inner.position.set(0, 0, 0);
      inner.scale.set(1, 1, 1);
    }
  }

  private getSupportingFloorAt(gx: number, gy: number, gz: number): RaftBlock | undefined {
    return gy === 0 ? this.getDeckAt(gx, gz) : this.getUpperFloorAt(gx, gy, gz);
  }

  private getAllowedWallRotsForTile(gx: number, gy: number, gz: number): number[] {
    const floor = this.getSupportingFloorAt(gx, gy, gz);
    if (floor && this.isTriangleType(floor.type)) {
      const t = ((Math.round(floor.rot) % 4) + 4) % 4;
      return [t, (t + 1) % 4, 4 + t];
    }
    return [0, 1, 2, 3];
  }

  private getAllowedPillarRotsForTile(gx: number, gy: number, gz: number): number[] {
    const floor = this.getSupportingFloorAt(gx, gy, gz);
    if (floor && this.isTriangleType(floor.type)) {
      const t = ((Math.round(floor.rot) % 4) + 4) % 4;
      return [t, (t + 1) % 4, (t + 3) % 4];
    }
    return [0, 1, 2, 3];
  }

  private distanceToWallEdge(rot: number, ox: number, oz: number): number {
    const halfS = RAFT_TILE_SIZE * 0.5;
    if (rot === 0) return Math.abs(oz + halfS);
    if (rot === 1) return Math.abs(ox + halfS);
    if (rot === 2) return Math.abs(oz - halfS);
    if (rot === 3) return Math.abs(ox - halfS);
    const t = ((rot - 4) % 4 + 4) % 4;
    const theta = t * (Math.PI / 2);
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    const rx = ox * c - oz * s;
    const rz = ox * s + oz * c;
    return Math.abs(rx + rz) / Math.SQRT2;
  }

  private distanceToPillarCorner(rot: number, ox: number, oz: number): number {
    const theta = (rot % 4) * (Math.PI / 2);
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    const pLocal = -RAFT_TILE_SIZE * 0.5 + 0.18;
    const cx = pLocal * c + pLocal * s;
    const cz = -pLocal * s + pLocal * c;
    return Math.hypot(ox - cx, oz - cz);
  }

  private makeBlockKey(gx: number, gy: number, gz: number, type: BuildPieceType, rot: number): string {
    const normRot = this.normalizeBlockRot(type, rot);
    if (this.isEdgeWallPiece(type) || type === 'pillar') {
      return `${gx},${gy},${gz},${type},r${normRot}`;
    }
    return `${gx},${gy},${gz},${type}`;
  }

  private hasEdgeWallOnSide(gx: number, gy: number, gz: number, rot: number): RaftBlock | undefined {
    const normRot = ((Math.round(rot) % 8) + 8) % 8;
    for (const b of this.blocks.values()) {
      if (
        b.gx === gx &&
        b.gy === gy &&
        b.gz === gz &&
        this.isEdgeWallPiece(b.type) &&
        ((Math.round(b.rot) % 8) + 8) % 8 === normRot
      ) {
        return b;
      }
    }
    return undefined;
  }

  private hasDeckAt(gx: number, gz: number): boolean {
    return Boolean(this.getDeckAt(gx, gz));
  }

  private getDeckAt(gx: number, gz: number): RaftBlock | undefined {
    return (
      this.blocks.get(`${gx},0,${gz},foundation`) ||
      this.blocks.get(`${gx},0,${gz},iron_foundation`) ||
      this.blocks.get(`${gx},0,${gz},triangle_floor`) ||
      this.blocks.get(`${gx},0,${gz},triangle_iron`) ||
      this.blocks.get(`${gx},0,${gz},collection_net`)
    );
  }

  private hasUpperFloorAt(gx: number, gy: number, gz: number): boolean {
    return Boolean(this.getUpperFloorAt(gx, gy, gz));
  }

  private getUpperFloorAt(gx: number, gy: number, gz: number): RaftBlock | undefined {
    return (
      this.blocks.get(`${gx},${gy},${gz},roof`) ||
      this.blocks.get(`${gx},${gy},${gz},triangle_roof`) ||
      this.blocks.get(`${gx},${gy},${gz},sloped_roof`)
    );
  }

  // ==================== RAFT BUILDING ====================

  private placeBlockDirect(
    gx: number,
    gy: number,
    gz: number,
    type: BuildPieceType,
    rot: number,
    syncToServer: boolean,
    propId?: string,
    elementId?: string,
  ): RaftBlock | null {
    const normRot = this.normalizeBlockRot(type, rot);
    const key = this.makeBlockKey(gx, gy, gz, type, normRot);
    if (this.blocks.has(key)) return null;
    const resolvedPropId = type === 'raft_prop' ? (propId || this.selectedPropId) : undefined;
    const resolvedElementId = type === 'base_element' ? (elementId || this.selectedBaseElementId) : undefined;
    const maxHp =
      type === 'armor_wall' || type === 'iron_foundation' || type === 'triangle_iron' || type === 'turbo_engine'
        ? 320
        : type === 'watchtower' || type === 'engine' || type === 'radar_computer' || type === 'radar_antenna' || type === 'base_element'
          ? 220
          : type === 'half_wall'
            ? 160
            : 110;
    const block: RaftBlock = {
      key,
      gx,
      gy,
      gz,
      type,
      rot: normRot,
      hp: maxHp,
      maxHp,
      meta:
        type === 'raft_prop'
          ? { propId: resolvedPropId }
          : type === 'base_element'
            ? { elementId: resolvedElementId }
            : type === 'purifier' || type === 'rain_catcher'
              ? { waterCharge: 1 }
              : type === 'crop_plot'
                ? { cropGrowth: 1 }
                : type === 'cannon' || type === 'trophy_pedestal' || type === 'ballista' || type === 'hammock'
                  ? { cooldownUntil: 0 }
                  : undefined,
    };
    const outer = new THREE.Group();
    const inner = buildRaftBlockMesh(type, this.mats, resolvedPropId, resolvedElementId);
    outer.add(inner);
    outer.position.set(gx * RAFT_TILE_SIZE, gy * RAFT_STORY_HEIGHT, gz * RAFT_TILE_SIZE);
    this.applyBlockMeshTransform(outer, inner, type, normRot);
    outer.userData.blockKey = key;
    outer.traverse((child) => {
      child.userData.blockKey = key;
    });
    this.raftGroup.add(outer);
    this.blocks.set(key, block);
    this.blockMeshes.set(key, outer);

    // If the local player just placed a wall or station near themselves, gently push them clear so they never get stuck
    if (syncToServer && !this.isDeckType(type) && !this.isUpperFloorType(type)) {
      this.resolveRaftCollisions(this.playerPos);
    }

    if (syncToServer && this.mpClient.isConnected()) {
      this.mpClient.sendPlaceBlock(gx, gy, gz, type, normRot, resolvedPropId, resolvedElementId);
    }
    return block;
  }

  private removeBlockByKey(key: string, syncToServer: boolean, refundMaterials = false): RaftBlock | null {
    const block = this.blocks.get(key);
    if (!block) return null;
    // Prevent removing the very last foundation or a foundation supporting structures above it
    if (this.isDeckType(block.type)) {
      let foundCount = 0;
      for (const b of this.blocks.values()) {
        if (this.isDeckType(b.type)) foundCount++;
        if (b.key !== key && b.gx === block.gx && b.gz === block.gz) {
          this.showToast('Clear walls and stations on this tile before removing the deck!');
          return null;
        }
      }
      if (foundCount <= 1) {
        this.showToast('Cannot remove your final raft deck tile!');
        return null;
      }
    }
    // Prevent removing an upper floor/roof while walls, pillars, stations, or higher stories rest on it
    if (this.isUpperFloorType(block.type)) {
      for (const b of this.blocks.values()) {
        if (b.key === key) continue;
        if (b.gx === block.gx && b.gz === block.gz && b.gy >= block.gy) {
          this.audio.playNpcWarning();
          this.showToast('Clear pieces built on this upper floor before removing it!');
          return null;
        }
      }
    }
    // Prevent floating upper-story roofs when demolishing their only supporting wall/pillar/stairs/archway
    if (this.isSupportPiece(block.type)) {
      const roofAbove = this.getUpperFloorAt(block.gx, block.gy + 1, block.gz);
      if (roofAbove) {
        let otherSupport = false;
        for (const b of this.blocks.values()) {
          if (b.key === key) continue;
          const sameTileSupport =
            b.gx === block.gx && b.gy === block.gy && b.gz === block.gz && this.isSupportPiece(b.type);
          const adjRoof =
            this.isUpperFloorType(b.type) &&
            b.gy === block.gy + 1 &&
            Math.abs(b.gx - block.gx) + Math.abs(b.gz - block.gz) === 1;
          if (sameTileSupport || adjRoof) {
            otherSupport = true;
            break;
          }
        }
        if (!otherSupport) {
          this.audio.playNpcWarning();
          this.showToast('Remove the unsupported upper roof before demolishing this support!');
          return null;
        }
      }
    }
    const mesh = this.blockMeshes.get(key);
    if (mesh) {
      this.raftGroup.remove(mesh);
      this.disposeObjectTree(mesh);
      this.blockMeshes.delete(key);
    }
    this.blocks.delete(key);
    if (this.aimedBlockKey === key) this.aimedBlockKey = null;
    if (refundMaterials && this.mode !== 'sandbox') {
      const def = BUILD_PIECE_MAP[block.type];
      if (def) {
        for (const [itemId, qty] of Object.entries(def.cost)) {
          const back = Math.max(1, Math.floor(qty * 0.5));
          this.addItem(itemId, back);
        }
      }
    }
    if (syncToServer && this.mpClient.isConnected()) {
      this.mpClient.sendRemoveBlock(key);
    }
    return block;
  }

  public undoBuild() {
    if (this.mode !== 'sandbox') return;
    const last = this.undoStack.pop();
    if (!last) return;
    if (last.action === 'place') {
      this.removeBlockByKey(last.block.key, true);
      this.redoStack.push(last);
      this.showToast('Undid placement');
    } else {
      this.placeBlockDirect(
        last.block.gx,
        last.block.gy,
        last.block.gz,
        last.block.type,
        last.block.rot,
        true,
        last.block.meta?.propId,
        last.block.meta?.elementId,
      );
      this.redoStack.push(last);
      this.showToast('Restored removed piece');
    }
    this.pushHudNow();
  }

  public redoBuild() {
    if (this.mode !== 'sandbox') return;
    const item = this.redoStack.pop();
    if (!item) return;
    if (item.action === 'place') {
      this.placeBlockDirect(
        item.block.gx,
        item.block.gy,
        item.block.gz,
        item.block.type,
        item.block.rot,
        true,
        item.block.meta?.propId,
        item.block.meta?.elementId,
      );
      this.undoStack.push(item);
    } else {
      this.removeBlockByKey(item.block.key, true);
      this.undoStack.push(item);
    }
    this.pushHudNow();
  }

  private disposeObjectTree(root: THREE.Object3D) {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
        if (obj.geometry) obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && !this.sharedMaterials.has(m)) {
            m.dispose();
          }
        }
      }
    });
  }

  private clearRaftBlocks() {
    for (const m of this.blockMeshes.values()) {
      this.raftGroup.remove(m);
      this.disposeObjectTree(m);
    }
    this.blockMeshes.clear();
    this.blocks.clear();
    this.aimedBlockKey = null;
  }

  private rebuildGhostMesh() {
    if (this.ghostMesh) {
      this.raftGroup.remove(this.ghostMesh);
      this.disposeObjectTree(this.ghostMesh);
      this.ghostMesh = null;
      this.ghostInner = null;
    }
    if (this.islandGhostMesh) {
      this.scene.remove(this.islandGhostMesh);
      this.disposeObjectTree(this.islandGhostMesh);
      this.islandGhostMesh = null;
    }
    const propArg = this.selectedBuildPiece === 'raft_prop' ? this.selectedPropId : undefined;
    const elemArg = this.selectedBuildPiece === 'base_element' ? this.selectedBaseElementId : undefined;

    const outer = new THREE.Group();
    const inner = buildRaftBlockMesh(this.selectedBuildPiece, this.mats, propArg, elemArg);
    inner.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.material = this.ghostMat;
        o.castShadow = false;
        o.receiveShadow = false;
      }
    });
    outer.add(inner);
    outer.visible = false;
    this.raftGroup.add(outer);
    this.ghostMesh = outer;
    this.ghostInner = inner;

    // World-space ghost for snapping multi-story bases onto Player Custom Islands
    const islOuter = new THREE.Group();
    const islInner = buildRaftBlockMesh(this.selectedBuildPiece, this.mats, propArg, elemArg);
    islInner.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.material = this.ghostMat;
        o.castShadow = false;
        o.receiveShadow = false;
      }
    });
    islOuter.add(islInner);
    islOuter.visible = false;
    this.scene.add(islOuter);
    this.islandGhostMesh = islOuter;
  }

  private getActiveBuildCostAndName(): { cost: Record<string, number>; name: string } {
    if (this.selectedBuildPiece === 'raft_prop') {
      const def = RAFT_PROP_MAP[this.selectedPropId] || RAFT_PROPS[0];
      return { cost: def.cost, name: def.name };
    }
    if (this.selectedBuildPiece === 'base_element') {
      const def = BASE_ELEMENT_MAP[this.selectedBaseElementId] || BASE_ELEMENTS[0];
      return { cost: def.cost, name: def.name };
    }
    const pieceDef = BUILD_PIECE_MAP[this.selectedBuildPiece];
    return { cost: pieceDef.cost, name: pieceDef.name };
  }

  private tryUpdateIslandBaseGhost(): boolean {
    if (!this.islandGhostMesh) return false;
    this.islandGhostMesh.visible = false;
    this.islandGhostTarget = null;
    if (this.customIslands.getAll().length === 0) return false;

    this.camera.getWorldDirection(_forward);
    // March gently along camera look ray (2.2m to 10.5m) to find the Custom Island surface under crosshair
    let bestIsland: CustomIslandData | null = null;
    let aimX = 0;
    let aimY = 0;
    let aimZ = 0;
    for (let dist = 2.6; dist <= 10.5; dist += 0.65) {
      const px = this.camera.position.x + _forward.x * dist;
      const py = this.camera.position.y + _forward.y * dist;
      const pz = this.camera.position.z + _forward.z * dist;
      const isl = this.customIslands.findIslandAt(px, pz, 2);
      if (!isl) continue;
      const floorH = Math.max(
        this.customIslands.getTerrainHeightAt(px, pz),
        this.customIslands.getStructureFloorHeightAt(px, py + 0.5, pz),
      );
      if (floorH > -0.45 && (py <= floorH + 2.8 || dist >= 5.2)) {
        bestIsland = isl;
        aimX = px;
        aimY = Math.max(floorH, py);
        aimZ = pz;
        break;
      }
    }
    if (!bestIsland) {
      // Fallback: check straight ahead at 4.8m if standing on a Custom Island
      const fx = this.camera.position.x + _forward.x * 4.8;
      const fy = this.camera.position.y + _forward.y * 4.8;
      const fz = this.camera.position.z + _forward.z * 4.8;
      const isl = this.customIslands.findIslandAt(fx, fz, 2);
      if (isl && this.customIslands.getTerrainHeightAt(fx, fz) > -0.35) {
        bestIsland = isl;
        aimX = fx;
        aimY = fy;
        aimZ = fz;
      }
    }
    if (!bestIsland) return false;

    const rot = ((Math.round(this.buildRotation) % 4) + 4) % 4;
    const snap = this.customIslands.computeBaseSnap(
      bestIsland.id,
      aimX,
      aimY,
      aimZ,
      this.selectedBuildPiece,
      this.selectedBuildPiece === 'base_element' ? this.selectedBaseElementId : undefined,
      rot,
    );
    if (!snap) return false;

    let valid = snap.valid;
    let failReason = snap.reason || '';
    const { cost: activeCost, name: activeName } = this.getActiveBuildCostAndName();
    if (valid && this.mode !== 'sandbox') {
      const missing: string[] = [];
      for (const [id, n] of Object.entries(activeCost)) {
        const have = this.getItemCount(id);
        if (have < n) missing.push(`${n - have} ${ITEMS[id]?.name ?? id}`);
      }
      if (missing.length > 0) {
        valid = false;
        failReason = `Need ${missing.join(', ')} to build ${activeName} on ${bestIsland.name}.`;
      }
    }

    this.ghostFailReason = failReason;
    this.ghostMat.color.setHex(valid ? 0x2ee6a6 : 0xf05252);
    this.islandGhostMesh.position.set(snap.worldX, snap.worldY + 0.03, snap.worldZ);
    this.islandGhostMesh.rotation.set(0, rot * (Math.PI / 2), 0);
    this.islandGhostMesh.visible = true;
    this.islandGhostTarget = {
      islandId: bestIsland.id,
      islandName: bestIsland.name,
      gx: snap.gx,
      gy: snap.gy,
      gz: snap.gz,
      baseY: snap.baseY,
      worldX: snap.worldX,
      worldY: snap.worldY,
      worldZ: snap.worldZ,
      rot,
      valid,
      reason: failReason,
    };
    return true;
  }

  private updateBuildGhost() {
    const held = this.hotbar[this.hotbarIndex];
    const inBuild = this.screen === 'playing' && held?.itemId === 'hammer' && this.mode !== 'tdm';
    if (!inBuild) {
      if (this.ghostMesh) this.ghostMesh.visible = false;
      if (this.islandGhostMesh) this.islandGhostMesh.visible = false;
      this.ghostTarget = null;
      this.islandGhostTarget = null;
      this.ghostFailReason = '';
      if (this.screen === 'playing' && held?.itemId === 'repair_kit' && this.mode !== 'tdm') {
        this.camera.getWorldDirection(_forward);
        this.raftGroup.updateMatrixWorld(true);
        this.buildRaycaster.set(this.camera.position, _forward);
        this.buildRaycaster.near = 0.15;
        this.buildRaycaster.far = 11.5;
        const hits = this.buildRaycaster.intersectObjects(Array.from(this.blockMeshes.values()), true);
        let found: string | null = null;
        for (const h of hits) {
          let cur: THREE.Object3D | null = h.object;
          while (cur && !found) {
            const k = cur.userData?.blockKey as string | undefined;
            if (k && this.blocks.has(k)) found = k;
            cur = cur.parent;
          }
          if (found) break;
        }
        this.aimedBlockKey = found;
      } else {
        this.aimedBlockKey = null;
      }
      return;
    }
    if (!this.ghostMesh) this.rebuildGhostMesh();
    if (!this.ghostMesh) return;

    // 1. Real 3D raycast against placed raft blocks for exact placement snapping & 100%-reliable RMB deletion
    this.camera.getWorldDirection(_forward);
    this.raftGroup.updateMatrixWorld(true);
    this.buildRaycaster.set(this.camera.position, _forward);
    this.buildRaycaster.near = 0.15;
    this.buildRaycaster.far = 12.5;

    const blockMeshList = Array.from(this.blockMeshes.values());
    const hits = this.buildRaycaster.intersectObjects(blockMeshList, true);
    let hitBlock: RaftBlock | null = null;
    let hitLocalPoint: THREE.Vector3 | null = null;
    let hitLocalNormal: THREE.Vector3 | null = null;
    let meshHitDist = Infinity;

    for (const h of hits) {
      let cur: THREE.Object3D | null = h.object;
      let foundKey: string | undefined;
      while (cur && !foundKey) {
        foundKey = cur.userData?.blockKey as string | undefined;
        cur = cur.parent;
      }
      if (foundKey && this.blocks.has(foundKey)) {
        hitBlock = this.blocks.get(foundKey)!;
        meshHitDist = h.distance;
        hitLocalPoint = h.point.clone();
        this.raftGroup.worldToLocal(hitLocalPoint);
        if (h.face) {
          const worldNorm = h.face.normal.clone().transformDirection(h.object.matrixWorld);
          const invRaftQuat = this.raftGroup.getWorldQuaternion(new THREE.Quaternion()).invert();
          hitLocalNormal = worldNorm.applyQuaternion(invRaftQuat).normalize();
        }
        break;
      }
    }

    // 2. Camera ray in raft-local space (used for open-frame RMB picking & clean placement fallback)
    _rayOrigin.copy(this.camera.position);
    _vec3B.copy(this.camera.position).add(_forward);
    this.raftGroup.worldToLocal(_rayOrigin);
    this.raftGroup.worldToLocal(_vec3B);
    _rayDir.copy(_vec3B).sub(_rayOrigin).normalize();

    // 2b. Open-frame ray-box picking so aiming through a Doorway, Archway, Window, Railing, Pillar, or Stairs
    // ALWAYS selects that structure cleanly for right-click delete instead of missing through the opening!
    let aimedKey: string | null = hitBlock ? hitBlock.key : null;
    let bestOpenDist = Math.min(12.2, hitBlock && !this.isDeckType(hitBlock.type) ? meshHitDist - 0.12 : meshHitDist + 0.12);
    const halfS = RAFT_TILE_SIZE * 0.5;
    for (const b of this.blocks.values()) {
      if (
        b.type !== 'door_wall' &&
        b.type !== 'archway' &&
        b.type !== 'window_wall' &&
        b.type !== 'railing' &&
        b.type !== 'stairs' &&
        b.type !== 'boarding_ramp' &&
        b.type !== 'pillar'
      ) {
        continue;
      }
      const bx = b.gx * RAFT_TILE_SIZE;
      const by = b.gy * RAFT_STORY_HEIGHT;
      const bz = b.gz * RAFT_TILE_SIZE;
      const normRot = this.normalizeBlockRot(b.type, b.rot);
      const isDiagWall = this.isEdgeWallPiece(b.type) && normRot >= 4;
      const theta = this.getBlockAngleRad(b.type, normRot);
      const c = Math.cos(theta);
      const s = Math.sin(theta);

      // Transform raft-local ray into block-local space (inverse Three.js Y rotation)
      const ox = _rayOrigin.x - bx;
      const oy = _rayOrigin.y - by;
      const oz = _rayOrigin.z - bz;
      _openFrameRay.origin.set(ox * c - oz * s, oy, ox * s + oz * c);
      _openFrameRay.direction.set(
        _rayDir.x * c - _rayDir.z * s,
        _rayDir.y,
        _rayDir.x * s + _rayDir.z * c,
      );

      if (b.type === 'pillar') {
        _openFrameBox.min.set(-halfS, 0, -halfS);
        _openFrameBox.max.set(-halfS + 0.44, RAFT_STORY_HEIGHT, -halfS + 0.44);
      } else if (b.type === 'stairs') {
        _openFrameBox.min.set(-halfS * 0.9, 0, -halfS);
        _openFrameBox.max.set(halfS * 0.9, RAFT_STORY_HEIGHT, halfS);
      } else if (b.type === 'boarding_ramp') {
        _openFrameBox.min.set(-halfS * 0.9, -0.35, -halfS * 1.25);
        _openFrameBox.max.set(halfS * 0.9, 1.05, halfS * 0.95);
      } else if (isDiagWall) {
        const frameH = b.type === 'railing' ? 1.08 : RAFT_STORY_HEIGHT;
        _openFrameBox.min.set(-halfS * Math.SQRT2, 0, -0.28);
        _openFrameBox.max.set(halfS * Math.SQRT2, frameH, 0.1);
      } else {
        const frameH = b.type === 'railing' ? 1.08 : RAFT_STORY_HEIGHT;
        _openFrameBox.min.set(-halfS, 0, -halfS);
        _openFrameBox.max.set(halfS, frameH, -halfS + 0.3);
      }

      const hitPt = _openFrameRay.intersectBox(_openFrameBox, _openFrameHit);
      if (hitPt) {
        const dist = _openFrameRay.origin.distanceTo(hitPt);
        if (dist >= 0.15 && dist < bestOpenDist) {
          bestOpenDist = dist;
          aimedKey = b.key;
        }
      }
    }
    this.aimedBlockKey = aimedKey;

    const playerStory = Math.max(0, Math.min(4, Math.floor((_rayOrigin.y - 1.05) / RAFT_STORY_HEIGHT)));
    const isDeckPiece = this.isDeckType(this.selectedBuildPiece);
    const isUpperPiece = this.isUpperFloorType(this.selectedBuildPiece);

    const intersectStoryPlane = (yPlane: number): { x: number; z: number } | null => {
      if (Math.abs(_rayDir.y) < 0.025) return null;
      const t = (yPlane - _rayOrigin.y) / _rayDir.y;
      if (t < 0.6 || t > 12.0) return null;
      return {
        x: _rayOrigin.x + _rayDir.x * t,
        z: _rayOrigin.z + _rayDir.z * t,
      };
    };

    let gx = 0;
    let gy = isDeckPiece ? 0 : playerStory;
    let gz = 0;

    if (isDeckPiece) {
      gy = 0;
      if (hitBlock && this.isDeckType(hitBlock.type) && hitLocalNormal && Math.abs(hitLocalNormal.y) < 0.55) {
        // Aiming directly at the side edge of an existing deck tile -> snap immediately to that neighbor!
        const nx = Math.abs(hitLocalNormal.x) >= Math.abs(hitLocalNormal.z) ? Math.sign(hitLocalNormal.x) : 0;
        const nz = nx === 0 ? Math.sign(hitLocalNormal.z) : 0;
        gx = hitBlock.gx + nx;
        gz = hitBlock.gz + nz;
      } else {
        const planeHit = intersectStoryPlane(0.14);
        const px = planeHit ? planeHit.x : _rayOrigin.x + _rayDir.x * 4.2;
        const pz = planeHit ? planeHit.z : _rayOrigin.z + _rayDir.z * 4.2;
        gx = Math.round(px / RAFT_TILE_SIZE);
        gz = Math.round(pz / RAFT_TILE_SIZE);

        // Smart Edge Snap: if the targeted deck tile is already occupied, auto-snap to the nearest open cardinal edge!
        if (this.hasDeckAt(gx, gz)) {
          const ox = px - gx * RAFT_TILE_SIZE;
          const oz = pz - gz * RAFT_TILE_SIZE;
          const candidates: Array<[number, number, number]> = [
            [gx + 1, gz, ox],
            [gx - 1, gz, -ox],
            [gx, gz + 1, oz],
            [gx, gz - 1, -oz],
          ];
          candidates.sort((a, b) => b[2] - a[2]);
          for (const [cx, cz] of candidates) {
            if (!this.hasDeckAt(cx, cz)) {
              gx = cx;
              gz = cz;
              break;
            }
          }
        }
      }
    } else if (isUpperPiece) {
      if (hitBlock && this.isUpperFloorType(hitBlock.type) && hitLocalNormal && Math.abs(hitLocalNormal.y) < 0.55) {
        // Extending an upper roof outward from its side face
        const nx = Math.abs(hitLocalNormal.x) >= Math.abs(hitLocalNormal.z) ? Math.sign(hitLocalNormal.x) : 0;
        const nz = nx === 0 ? Math.sign(hitLocalNormal.z) : 0;
        gx = hitBlock.gx + nx;
        gy = hitBlock.gy;
        gz = hitBlock.gz + nz;
      } else if (hitBlock && this.isSupportPiece(hitBlock.type)) {
        // Aiming at a wall, pillar, archway, doorway, or stairs -> snap roof cleanly right on top!
        gx = hitBlock.gx;
        gy = Math.min(4, hitBlock.gy + 1);
        gz = hitBlock.gz;
      } else if (hitBlock && this.isUpperFloorType(hitBlock.type) && hitLocalPoint) {
        // Standing on / aiming at top of an upper roof -> smart snap to adjacent open upper slot
        gy = hitBlock.gy;
        const ox = hitLocalPoint.x - hitBlock.gx * RAFT_TILE_SIZE;
        const oz = hitLocalPoint.z - hitBlock.gz * RAFT_TILE_SIZE;
        const candidates: Array<[number, number, number]> = [
          [hitBlock.gx + 1, hitBlock.gz, ox],
          [hitBlock.gx - 1, hitBlock.gz, -ox],
          [hitBlock.gx, hitBlock.gz + 1, oz],
          [hitBlock.gx, hitBlock.gz - 1, -oz],
        ];
        candidates.sort((a, b) => b[2] - a[2]);
        gx = hitBlock.gx;
        gz = hitBlock.gz;
        for (const [cx, cz] of candidates) {
          if (!this.hasUpperFloorAt(cx, gy, cz)) {
            gx = cx;
            gz = cz;
            break;
          }
        }
      } else {
        gy = Math.max(1, Math.min(4, _rayDir.y > -0.1 ? playerStory + 1 : playerStory));
        const planeHit = intersectStoryPlane(gy * RAFT_STORY_HEIGHT + 0.08);
        const px = planeHit ? planeHit.x : _rayOrigin.x + _rayDir.x * 4.0;
        const pz = planeHit ? planeHit.z : _rayOrigin.z + _rayDir.z * 4.0;
        gx = Math.round(px / RAFT_TILE_SIZE);
        gz = Math.round(pz / RAFT_TILE_SIZE);
      }
    } else {
      // Walls, Pillars, Railings, Stairs, Engines, Stations & Decor
      if (hitBlock && (this.isDeckType(hitBlock.type) || this.isUpperFloorType(hitBlock.type))) {
        gx = hitBlock.gx;
        gy = hitBlock.gy;
        gz = hitBlock.gz;
      } else if (hitBlock && this.isSupportPiece(hitBlock.type) && hitLocalPoint) {
        gx = hitBlock.gx;
        gz = hitBlock.gz;
        const localYInStory = hitLocalPoint.y - hitBlock.gy * RAFT_STORY_HEIGHT;
        if (
          (this.isEdgeWallPiece(this.selectedBuildPiece) || this.selectedBuildPiece === 'pillar') &&
          localYInStory > RAFT_STORY_HEIGHT * 0.65 &&
          this.hasUpperFloorAt(hitBlock.gx, hitBlock.gy + 1, hitBlock.gz)
        ) {
          gy = hitBlock.gy + 1;
        } else {
          gy = hitBlock.gy;
        }
      } else {
        const tryUpper = _rayDir.y > 0.22 && playerStory < 4;
        gy = tryUpper ? playerStory + 1 : playerStory;
        const planeHit = intersectStoryPlane(gy * RAFT_STORY_HEIGHT + 0.24);
        const px = planeHit ? planeHit.x : _rayOrigin.x + _rayDir.x * 4.0;
        const pz = planeHit ? planeHit.z : _rayOrigin.z + _rayDir.z * 4.0;
        gx = Math.round(px / RAFT_TILE_SIZE);
        gz = Math.round(pz / RAFT_TILE_SIZE);
        if (gy > playerStory && !this.hasUpperFloorAt(gx, gy, gz)) {
          gy = playerStory;
          const lowerHit = intersectStoryPlane(gy * RAFT_STORY_HEIGHT + 0.24);
          if (lowerHit) {
            gx = Math.round(lowerHit.x / RAFT_TILE_SIZE);
            gz = Math.round(lowerHit.z / RAFT_TILE_SIZE);
          }
        }
      }
    }

    // Smart rotation resolution: auto-snap walls/pillars to the aimed open edge (including 45° triangle diagonals!)
    // while always respecting manual R rotation overrides on the current tile.
    const tileRotKey = `${gx},${gy},${gz},${this.selectedBuildPiece}`;
    const hasManualOverride = this.manualBuildRotKey === tileRotKey;
    let effectiveRot = this.normalizeBlockRot(this.selectedBuildPiece, this.buildRotation);

    if (this.isEdgeWallPiece(this.selectedBuildPiece)) {
      const allowed = this.getAllowedWallRotsForTile(gx, gy, gz);
      if (hasManualOverride && allowed.includes(effectiveRot)) {
        // Keep the player's explicit R rotation on this tile
      } else {
        // Determine aimed point relative to the tile center so the wall snaps right to the edge you're looking at
        const storyPlaneHit = hitLocalPoint ?? intersectStoryPlane(gy * RAFT_STORY_HEIGHT + 0.24);
        const ox = storyPlaneHit ? storyPlaneHit.x - gx * RAFT_TILE_SIZE : 0;
        const oz = storyPlaneHit ? storyPlaneHit.z - gz * RAFT_TILE_SIZE : 0;
        const openEdges = allowed.filter((r) => !this.hasEdgeWallOnSide(gx, gy, gz, r));
        const pool = openEdges.length > 0 ? openEdges : allowed;
        let bestRot = pool[0];
        let bestDist = Infinity;
        for (const r of pool) {
          const d = this.distanceToWallEdge(r, ox, oz);
          if (d < bestDist) {
            bestDist = d;
            bestRot = r;
          }
        }
        effectiveRot = bestRot;
      }
    } else if (this.selectedBuildPiece === 'pillar') {
      const allowed = this.getAllowedPillarRotsForTile(gx, gy, gz);
      if (hasManualOverride && allowed.includes(effectiveRot)) {
        // Keep manual R corner choice
      } else {
        const storyPlaneHit = hitLocalPoint ?? intersectStoryPlane(gy * RAFT_STORY_HEIGHT + 0.24);
        const ox = storyPlaneHit ? storyPlaneHit.x - gx * RAFT_TILE_SIZE : 0;
        const oz = storyPlaneHit ? storyPlaneHit.z - gz * RAFT_TILE_SIZE : 0;
        const openCorners = allowed.filter((r) => !this.blocks.has(this.makeBlockKey(gx, gy, gz, 'pillar', r)));
        const pool = openCorners.length > 0 ? openCorners : allowed;
        let bestRot = pool[0];
        let bestDist = Infinity;
        for (const r of pool) {
          const d = this.distanceToPillarCorner(r, ox, oz);
          if (d < bestDist) {
            bestDist = d;
            bestRot = r;
          }
        }
        effectiveRot = bestRot;
      }
    } else if (this.selectedBuildPiece === 'triangle_roof' && !hasManualOverride) {
      // Automatically match an underlying triangle deck/roof orientation unless manually rotated with R
      const belowFloor = gy <= 1 ? this.getDeckAt(gx, gz) : this.getUpperFloorAt(gx, gy - 1, gz);
      if (belowFloor && this.isTriangleType(belowFloor.type)) {
        effectiveRot = ((Math.round(belowFloor.rot) % 4) + 4) % 4;
      }
    }

    const key = this.makeBlockKey(gx, gy, gz, this.selectedBuildPiece, effectiveRot);
    let valid = !this.blocks.has(key);
    let failReason = valid ? '' : 'A piece of this type is already placed on this edge — press R to rotate to another edge.';
    if (valid && this.isEdgeWallPiece(this.selectedBuildPiece)) {
      const sameEdge = this.hasEdgeWallOnSide(gx, gy, gz, effectiveRot);
      if (sameEdge) {
        valid = false;
        failReason = `${BUILD_PIECE_MAP[sameEdge.type].name} already occupies this edge — press R to rotate to an open side.`;
      }
    }

    if (isDeckPiece) {
      gy = 0;
      const deckExistsHere = this.hasDeckAt(gx, gz);
      const adj =
        this.hasDeckAt(gx + 1, gz) ||
        this.hasDeckAt(gx - 1, gz) ||
        this.hasDeckAt(gx, gz + 1) ||
        this.hasDeckAt(gx, gz - 1);
      if (deckExistsHere) {
        valid = false;
        failReason = 'A deck tile already exists here — aim at open water beside your raft edge.';
      } else if (!adj) {
        valid = false;
        failReason = 'Aim right next to an existing raft edge to snap a new deck tile.';
      }
    } else if (isUpperPiece) {
      if (gy <= 0) gy = 1;
      if (this.hasUpperFloorAt(gx, gy, gz)) {
        valid = false;
        failReason = 'An upper floor or roof is already placed on this slot.';
      } else {
        let hasSupportBelow = false;
        for (const b of this.blocks.values()) {
          if (b.gx === gx && b.gy === gy - 1 && b.gz === gz && this.isSupportPiece(b.type)) {
            hasSupportBelow = true;
            break;
          }
        }
        const hasAdjRoof =
          this.hasUpperFloorAt(gx + 1, gy, gz) ||
          this.hasUpperFloorAt(gx - 1, gy, gz) ||
          this.hasUpperFloorAt(gx, gy, gz + 1) ||
          this.hasUpperFloorAt(gx, gy, gz - 1);
        if (!hasSupportBelow && !hasAdjRoof) {
          valid = false;
          failReason = 'Roofs must snap onto a Wall, Pillar, Archway, or Stairs below — or beside an adjacent Roof.';
        }
      }
    } else {
      // Non-deck, non-roof placement validation
      if (gy === 0) {
        if (!this.hasDeckAt(gx, gz)) {
          valid = false;
          failReason = 'Place this piece directly onto a raft deck tile.';
        }
      } else if (!this.hasUpperFloorAt(gx, gy, gz)) {
        valid = false;
        failReason = 'Build an Upper Roof Deck here first before placing upper-story pieces.';
      }

      // Prevent stacking two bulky stations on the exact same tile (walls/pillars/railings CAN share a tile with a station)
      if (valid && BUILD_PIECE_MAP[this.selectedBuildPiece].isStation) {
        for (const b of this.blocks.values()) {
          if (b.gx === gx && b.gy === gy && b.gz === gz && BUILD_PIECE_MAP[b.type].isStation) {
            valid = false;
            failReason = `${BUILD_PIECE_MAP[b.type].name} already occupies this tile.`;
            break;
          }
        }
      }
    }

    const { cost: activeCost, name: activeName } = this.getActiveBuildCostAndName();
    if (valid && this.mode !== 'sandbox') {
      const missing: string[] = [];
      for (const [id, n] of Object.entries(activeCost)) {
        const have = this.getItemCount(id);
        if (have < n) missing.push(`${n - have} ${ITEMS[id]?.name ?? id}`);
      }
      if (missing.length > 0) {
        valid = false;
        failReason = `Need ${missing.join(', ')} to build ${activeName}.`;
      }
    }

    // If not aiming at a valid raft slot (or standing on a Custom Island and looking at the island),
    // smoothly switch to the Custom Island Base multi-story snapping ghost!
    if (!valid && this.tryUpdateIslandBaseGhost()) {
      this.ghostMesh.visible = false;
      this.ghostTarget = null;
      return;
    }
    if (this.islandGhostMesh) this.islandGhostMesh.visible = false;
    this.islandGhostTarget = null;

    this.ghostFailReason = failReason;
    this.ghostMat.color.setHex(valid ? 0x2ee6a6 : 0xf05252);
    this.ghostMesh.position.set(gx * RAFT_TILE_SIZE, gy * RAFT_STORY_HEIGHT + 0.02, gz * RAFT_TILE_SIZE);
    if (this.ghostInner) {
      this.applyBlockMeshTransform(this.ghostMesh, this.ghostInner, this.selectedBuildPiece, effectiveRot);
    } else {
      this.ghostMesh.rotation.y = this.getBlockAngleRad(this.selectedBuildPiece, effectiveRot);
    }
    this.ghostMesh.visible = true;
    this.ghostTarget = { gx, gy, gz, rot: effectiveRot, valid };
  }

  // ==================== CREW NPC SYSTEM ====================

  private clearCrew() {
    for (const c of this.crewActors) {
      this.raftGroup.remove(c.mesh);
      this.scene.remove(c.workLine);
      c.workLineGeo.dispose();
      c.badgeTex.dispose();
      (c.badgeSprite.material as THREE.SpriteMaterial).dispose();
    }
    this.crewActors = [];
  }

  private getFoundationBlocks(): RaftBlock[] {
    const out: RaftBlock[] = [];
    for (const b of this.blocks.values()) {
      if (this.isDeckType(b.type)) out.push(b);
    }
    return out;
  }

  private clampLocalPointToRaft(lx: number, lz: number): { x: number; z: number; tile: RaftBlock | null } {
    const foundations = this.getFoundationBlocks();
    if (foundations.length === 0) return { x: 0, z: 0, tile: null };

    const gx = Math.round(lx / RAFT_TILE_SIZE);
    const gz = Math.round(lz / RAFT_TILE_SIZE);
    const exact = this.getDeckAt(gx, gz);
    if (exact) {
      const cx = exact.gx * RAFT_TILE_SIZE;
      const cz = exact.gz * RAFT_TILE_SIZE;
      const margin = RAFT_TILE_SIZE * 0.44;
      return {
        x: THREE.MathUtils.clamp(lx, cx - margin, cx + margin),
        z: THREE.MathUtils.clamp(lz, cz - margin, cz + margin),
        tile: exact,
      };
    }

    // Clamp onto the nearest existing foundation tile so crew NEVER walk off into thin air!
    let best = foundations[0];
    let bestD = Infinity;
    for (const f of foundations) {
      const fx = f.gx * RAFT_TILE_SIZE;
      const fz = f.gz * RAFT_TILE_SIZE;
      const d = (fx - lx) * (fx - lx) + (fz - lz) * (fz - lz);
      if (d < bestD) {
        bestD = d;
        best = f;
      }
    }
    const cx = best.gx * RAFT_TILE_SIZE;
    const cz = best.gz * RAFT_TILE_SIZE;
    const margin = RAFT_TILE_SIZE * 0.4;
    return {
      x: THREE.MathUtils.clamp(lx, cx - margin, cx + margin),
      z: THREE.MathUtils.clamp(lz, cz - margin, cz + margin),
      tile: best,
    };
  }

  private attachCrewTool(actor: CrewActor) {
    const armR = actor.mesh.getObjectByName('arm_r');
    if (!armR) return;
    if (actor.toolMesh) {
      armR.remove(actor.toolMesh);
      actor.toolMesh = null;
    }
    const tool = buildCrewToolMesh(actor.data.job, this.mats);
    armR.add(tool);
    actor.toolMesh = tool;
  }

  private drawCrewBadge(actor: CrewActor, statusText: string, progress01: number) {
    const pct = Math.round(THREE.MathUtils.clamp(progress01, 0, 1) * 20);
    const key = `${actor.data.name}|${actor.data.job}|${statusText}|${pct}`;
    if (key === actor.lastBadgeKey) return;
    actor.lastBadgeKey = key;

    const canvas = actor.badgeCanvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Rounded dark-nautical pill card
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = 'rgba(7, 24, 39, 0.86)';
    ctx.strokeStyle = 'rgba(218, 168, 86, 0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(6, 6, w - 12, h - 12, 16);
    ctx.fill();
    ctx.stroke();

    // Name & Job header
    const jobLabel = CREW_JOB_LABELS[actor.data.job].label;
    ctx.fillStyle = '#f8f0dc';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${actor.data.name} · ${jobLabel}`, w / 2, 38);

    // Live work status line
    ctx.fillStyle = '#72efdd';
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText(statusText.slice(0, 28), w / 2, 68);

    // Live golden work progress bar
    const barX = 28;
    const barY = 82;
    const barW = w - 56;
    const barH = 11;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fillRect(barX, barY, barW, barH);
    ctx.fillStyle = '#f4c063';
    ctx.fillRect(barX, barY, barW * (pct / 20), barH);

    actor.badgeTex.needsUpdate = true;
  }

  private findPerimeterTiles(): Array<{ tile: RaftBlock; outX: number; outZ: number }> {
    const foundations = this.getFoundationBlocks();
    const edges: Array<{ tile: RaftBlock; outX: number; outZ: number }> = [];
    const dirs: Array<[number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const f of foundations) {
      for (const [dx, dz] of dirs) {
        if (!this.hasDeckAt(f.gx + dx, f.gz + dz)) {
          edges.push({ tile: f, outX: dx, outZ: dz });
        }
      }
    }
    return edges;
  }

  private assignCrewWorkTarget(actor: CrewActor) {
    const foundations = this.getFoundationBlocks();
    if (foundations.length === 0) return;

    const job = actor.data.job;
    const allBlocks = Array.from(this.blocks.values());

    // Helper: pick stand spot slightly offset from a station block on a valid foundation
    const standNearBlock = (b: RaftBlock) => {
      const bx = b.gx * RAFT_TILE_SIZE;
      const bz = b.gz * RAFT_TILE_SIZE;
      const clamped = this.clampLocalPointToRaft(bx + 0.68, bz + 0.68);
      actor.targetX = clamped.x;
      actor.targetZ = clamped.z;
      actor.faceYaw = Math.atan2(bx - clamped.x, bz - clamped.z);
    };

    if (job === 'cook') {
      const fire = allBlocks.find((b) => b.type === 'campfire' || b.type === 'smelter');
      if (fire) {
        standNearBlock(fire);
        return;
      }
    } else if (job === 'farmer') {
      const plot = allBlocks.find((b) => b.type === 'crop_plot' || b.type === 'rain_catcher');
      if (plot) {
        standNearBlock(plot);
        return;
      }
    } else if (job === 'engineer') {
      const st =
        allBlocks.find((b) => b.type === 'smelter') ||
        allBlocks.find((b) => b.type === 'crafting_table') ||
        allBlocks.find((b) => b.type === 'purifier') ||
        allBlocks.find((b) => b.type === 'rain_catcher') ||
        allBlocks.find((b) => b.type === 'ballista') ||
        allBlocks.find((b) => b.type === 'sail');
      if (st) {
        standNearBlock(st);
        return;
      }
    } else if (job === 'navigator') {
      const helm = allBlocks.find((b) => b.type === 'wheel') || allBlocks.find((b) => b.type === 'sail');
      if (helm) {
        standNearBlock(helm);
        actor.faceYaw = Math.PI; // Look forward over bow
        return;
      }
      // Stand at bow-most tile looking ahead
      let bow = foundations[0];
      for (const f of foundations) if (f.gz < bow.gz) bow = f;
      actor.targetX = bow.gx * RAFT_TILE_SIZE;
      actor.targetZ = bow.gz * RAFT_TILE_SIZE - 0.65;
      actor.faceYaw = Math.PI;
      return;
    } else if (job === 'builder') {
      const damaged = allBlocks.find((b) => b.hp < b.maxHp);
      if (damaged) {
        standNearBlock(damaged);
        return;
      }
    } else if (job === 'fisher') {
      const edges = this.findPerimeterTiles();
      if (edges.length > 0) {
        const pick = edges[Math.floor(Math.random() * edges.length)];
        actor.targetX = pick.tile.gx * RAFT_TILE_SIZE + pick.outX * (RAFT_TILE_SIZE * 0.34);
        actor.targetZ = pick.tile.gz * RAFT_TILE_SIZE + pick.outZ * (RAFT_TILE_SIZE * 0.34);
        actor.faceYaw = Math.atan2(pick.outX, pick.outZ);
        return;
      }
    } else if (job === 'collector') {
      // Find nearest floating debris in the sea and move to the closest raft edge facing it!
      let nearestDebris: FloatingDebris | null = null;
      let bestDist = 34;
      for (const d of this.debrisList) {
        if (d.hooked) continue;
        const dist = Math.hypot(d.x - this.raftPos.x, d.z - this.raftPos.z);
        if (dist < bestDist) {
          bestDist = dist;
          nearestDebris = d;
        }
      }
      const edges = this.findPerimeterTiles();
      if (nearestDebris && edges.length > 0) {
        _vec3A.set(nearestDebris.x, this.raftPos.y, nearestDebris.z);
        this.raftGroup.worldToLocal(_vec3A);
        let bestEdge = edges[0];
        let edgeDist = Infinity;
        for (const e of edges) {
          const ex = e.tile.gx * RAFT_TILE_SIZE + e.outX * 0.8;
          const ez = e.tile.gz * RAFT_TILE_SIZE + e.outZ * 0.8;
          const dd = Math.hypot(ex - _vec3A.x, ez - _vec3A.z);
          if (dd < edgeDist) {
            edgeDist = dd;
            bestEdge = e;
          }
        }
        actor.targetX = bestEdge.tile.gx * RAFT_TILE_SIZE + bestEdge.outX * (RAFT_TILE_SIZE * 0.34);
        actor.targetZ = bestEdge.tile.gz * RAFT_TILE_SIZE + bestEdge.outZ * (RAFT_TILE_SIZE * 0.34);
        actor.faceYaw = Math.atan2(_vec3A.x - actor.targetX, _vec3A.z - actor.targetZ);
        return;
      } else if (edges.length > 0) {
        const pick = edges[Math.floor(Math.random() * edges.length)];
        actor.targetX = pick.tile.gx * RAFT_TILE_SIZE + pick.outX * (RAFT_TILE_SIZE * 0.34);
        actor.targetZ = pick.tile.gz * RAFT_TILE_SIZE + pick.outZ * (RAFT_TILE_SIZE * 0.34);
        actor.faceYaw = Math.atan2(pick.outX, pick.outZ);
        return;
      }
    } else if (job === 'medic') {
      _vec3A.copy(this.playerPos);
      this.raftGroup.worldToLocal(_vec3A);
      const clamped = this.clampLocalPointToRaft(_vec3A.x + 0.85, _vec3A.z + 0.85);
      actor.targetX = clamped.x;
      actor.targetZ = clamped.z;
      actor.faceYaw = Math.atan2(_vec3A.x - clamped.x, _vec3A.z - clamped.z);
      return;
    }

    // Fallback: patrol a valid foundation tile
    const tile = foundations[Math.floor(Math.random() * foundations.length)];
    actor.targetX = tile.gx * RAFT_TILE_SIZE + (Math.random() - 0.5) * 0.9;
    actor.targetZ = tile.gz * RAFT_TILE_SIZE + (Math.random() - 0.5) * 0.9;
    actor.faceYaw = null;
  }

  private addCrewActor(member: CrewMember) {
    const foundations = this.getFoundationBlocks();
    // Always spawn solidly on an existing raft foundation tile (spread across tiles so crew don't overlap or float in mid-air!)
    const spawnTile =
      foundations.length > 0
        ? foundations[this.crewActors.length % foundations.length]
        : { gx: 0, gz: 0 };
    const spread = ((this.crewActors.length % 4) - 1.5) * 0.32;
    const spawnX = spawnTile.gx * RAFT_TILE_SIZE + spread;
    const spawnZ = spawnTile.gz * RAFT_TILE_SIZE + ((this.crewActors.length % 2) * 0.5 - 0.25);

    member.localX = spawnX / RAFT_TILE_SIZE;
    member.localZ = spawnZ / RAFT_TILE_SIZE;
    if (member.workTimer > 3 || member.workTimer <= 0) member.workTimer = 2.2;

    const mesh = buildHumanoidMesh({
      skinColor: member.skinColor,
      outfitColor: member.outfitColor,
      hatColor: member.hatColor,
      hairColor: member.hairColor,
      mats: this.mats,
    });
    // Seat boots flush on top of 0.24m foundation deck
    mesh.position.set(spawnX, 0.24, spawnZ);

    // Overhead status badge sprite so players can see each crew member's live work progress
    const badgeCanvas = document.createElement('canvas');
    badgeCanvas.width = 360;
    badgeCanvas.height = 108;
    const badgeTex = new THREE.CanvasTexture(badgeCanvas);
    badgeTex.colorSpace = THREE.SRGBColorSpace;
    const badgeMat = new THREE.SpriteMaterial({ map: badgeTex, transparent: true, depthTest: false });
    const badgeSprite = new THREE.Sprite(badgeMat);
    badgeSprite.position.set(0, 2.48, 0);
    badgeSprite.scale.set(1.75, 0.52, 1);
    mesh.add(badgeSprite);

    this.raftGroup.add(mesh);

    // Visible fishing/grappling work line (for Fisher & Collector jobs)
    const linePts: THREE.Vector3[] = [];
    for (let i = 0; i <= 8; i++) linePts.push(new THREE.Vector3());
    const workLineGeo = new THREE.BufferGeometry().setFromPoints(linePts);
    const workLine = new THREE.Line(
      workLineGeo,
      new THREE.LineBasicMaterial({ color: 0xe6cfa8 }),
    );
    workLine.frustumCulled = false;
    workLine.visible = false;
    this.scene.add(workLine);

    const actor: CrewActor = {
      data: member,
      mesh,
      targetX: spawnX,
      targetZ: spawnZ,
      faceYaw: null,
      working: false,
      workAnimTime: 0,
      workDuration: 4.8,
      toolMesh: null,
      workLine,
      workLineGeo,
      workLineTarget: new THREE.Vector3(),
      showWorkLine: false,
      snaggedDebris: null,
      badgeSprite,
      badgeCanvas,
      badgeTex,
      lastBadgeKey: '',
      celebrateTimer: 1.65,
    };

    this.attachCrewTool(actor);
    this.assignCrewWorkTarget(actor);
    this.drawCrewBadge(actor, `Aboard! Starting ${CREW_JOB_LABELS[member.job].label}...`, 0.15);
    this.crewActors.push(actor);
  }

  public recruitRescueCrew(): boolean {
    if (this.crewActors.length >= 10) {
      this.showToast('Crew roster is full (10/10).');
      return false;
    }
    const cost = 75 + this.crewActors.length * 25;
    if (this.coins < cost) {
      this.showToast(`Need ${cost} Coins to hire a new sailor (all crew hires require payment).`);
      return false;
    }
    this.coins -= cost;
    const member = generateCrewCandidate(Date.now() + this.crewActors.length * 91, `${Date.now()}`);
    this.addCrewActor(member);
    this.advanceQuest('q_crew', 1);
    this.audio.playCrewReaction();
    this.showToast(`Hired ${member.name} (${CREW_JOB_LABELS[member.job].label}) for ${cost} Coins!`);
    this.pushHudNow();
    return true;
  }

  public setCrewJob(crewId: string, job: CrewJob) {
    const actor = this.crewActors.find((c) => c.data.id === crewId);
    if (!actor) return;
    if (actor.snaggedDebris) {
      actor.snaggedDebris.hooked = false;
      actor.snaggedDebris = null;
    }
    actor.data.job = job;
    // Automatically put them into active work/defend mode so assigning a job ALWAYS starts work immediately
    actor.data.command = job === 'guard' || job === 'hunter' ? 'defend' : 'work';
    actor.data.workTimer = 2.0;
    actor.workDuration = job === 'guard' || job === 'hunter' ? 2.2 : 4.8;
    actor.working = false;
    actor.celebrateTimer = 1.1;
    actor.showWorkLine = false;
    actor.workLine.visible = false;
    actor.data.lastAction = `Starting ${CREW_JOB_LABELS[job].label} shift...`;

    this.attachCrewTool(actor);
    this.assignCrewWorkTarget(actor);
    this.drawCrewBadge(actor, `Working: ${CREW_JOB_LABELS[job].label}`, 0.25);
    this.audio.playCrewReaction();
    this.showToast(`${actor.data.name} equipped tools and started working as ${CREW_JOB_LABELS[job].label}!`);
    this.pushHudNow();
  }

  public setCrewCommand(crewId: string, command: CrewCommand) {
    const actor = this.crewActors.find((c) => c.data.id === crewId);
    if (!actor) return;
    actor.data.command = command;
    if (command === 'work' || command === 'defend') {
      actor.data.workTimer = Math.min(actor.data.workTimer, 2.0);
      this.assignCrewWorkTarget(actor);
    }
    this.pushHudNow();
  }

  public dismissCrew(crewId: string) {
    const idx = this.crewActors.findIndex((c) => c.data.id === crewId);
    if (idx < 0) return;
    const c = this.crewActors[idx];
    if (c.snaggedDebris) c.snaggedDebris.hooked = false;
    this.raftGroup.remove(c.mesh);
    this.scene.remove(c.workLine);
    c.workLineGeo.dispose();
    c.badgeTex.dispose();
    (c.badgeSprite.material as THREE.SpriteMaterial).dispose();
    this.crewActors.splice(idx, 1);
    this.pushHudNow();
  }

  private updateCrewAI(dt: number) {
    if (this.crewActors.length === 0 || this.mode === 'tdm') return;
    const foundations = this.getFoundationBlocks();
    if (foundations.length === 0) return;

    for (const actor of this.crewActors) {
      const { data, mesh } = actor;
      actor.workAnimTime += dt;
      if (actor.celebrateTimer > 0) actor.celebrateTimer = Math.max(0, actor.celebrateTimer - dt);

      // 1. Update movement target based on command
      if (data.command === 'follow') {
        _vec3A.copy(this.playerPos);
        this.raftGroup.worldToLocal(_vec3A);
        const clamped = this.clampLocalPointToRaft(_vec3A.x, _vec3A.z);
        actor.targetX = clamped.x;
        actor.targetZ = clamped.z;
        actor.faceYaw = null;
      }

      // 2. Smoothly walk to assigned workstation (clamped strictly to valid raft deck tiles!)
      const dx = actor.targetX - mesh.position.x;
      const dz = actor.targetZ - mesh.position.z;
      const dist = Math.hypot(dx, dz);

      const torso = mesh.getObjectByName('torso');
      const head = mesh.getObjectByName('head');
      const ll = mesh.getObjectByName('leg_l');
      const lr = mesh.getObjectByName('leg_r');
      const al = mesh.getObjectByName('arm_l');
      const ar = mesh.getObjectByName('arm_r');
      let hopY = 0;

      if (actor.celebrateTimer > 0) {
        // Lively hire/reassignment celebration hop & cheer wave!
        const cPhase = actor.celebrateTimer * 9.5;
        hopY = Math.abs(Math.sin(cPhase)) * 0.24;
        if (ll) ll.rotation.x = Math.sin(cPhase) * 0.28;
        if (lr) lr.rotation.x = -Math.sin(cPhase) * 0.28;
        if (al) {
          al.rotation.x = -2.45 + Math.sin(cPhase * 1.4) * 0.35;
          al.rotation.z = 0.32;
        }
        if (ar) {
          ar.rotation.x = -2.55 - Math.sin(cPhase * 1.4) * 0.35;
          ar.rotation.z = -0.32;
        }
        if (torso) {
          torso.rotation.x = -0.08;
          torso.rotation.y = Math.sin(cPhase * 0.7) * 0.22;
        }
        if (head) {
          head.rotation.y = Math.sin(cPhase * 0.9) * 0.3;
          head.rotation.x = -0.1;
        }
      } else if (dist > 0.28 && data.command !== 'stay') {
        actor.working = false;
        const step = Math.min(dist, 2.9 * dt);
        const nextX = mesh.position.x + (dx / dist) * step;
        const nextZ = mesh.position.z + (dz / dist) * step;
        const safe = this.clampLocalPointToRaft(nextX, nextZ);
        mesh.position.x = safe.x;
        mesh.position.z = safe.z;
        mesh.rotation.y = Math.atan2(dx, dz);

        // Articulated walking stride with torso bob & counter-twist
        const walkPhase = this.elapsed * 9.2 + actor.workAnimTime;
        const swing = Math.sin(walkPhase) * 0.56;
        hopY = Math.abs(Math.sin(walkPhase)) * 0.045;
        if (ll) ll.rotation.x = swing;
        if (lr) lr.rotation.x = -swing;
        if (al) {
          al.rotation.x = -swing * 0.75;
          al.rotation.z = 0.06;
        }
        if (ar) {
          ar.rotation.x = swing * 0.52 - 0.35;
          ar.rotation.z = -0.06;
        }
        if (torso) {
          torso.rotation.x = 0.08;
          torso.rotation.y = -swing * 0.16;
        }
        if (head) {
          head.rotation.y = Math.sin(this.elapsed * 1.6 + actor.workAnimTime) * 0.2;
          head.rotation.x = 0;
        }
      } else {
        // Arrived at workstation — perform expressive full-body job animation!
        actor.working = true;
        if (ll) ll.rotation.x = THREE.MathUtils.damp(ll.rotation.x, 0, 10, dt);
        if (lr) lr.rotation.x = THREE.MathUtils.damp(lr.rotation.x, 0, 10, dt);
        if (al) al.rotation.z = THREE.MathUtils.damp(al.rotation.z, 0.06, 8, dt);
        if (ar) ar.rotation.z = THREE.MathUtils.damp(ar.rotation.z, -0.06, 8, dt);
        if (actor.faceYaw !== null) {
          mesh.rotation.y = THREE.MathUtils.damp(mesh.rotation.y, actor.faceYaw, 8, dt);
        }

        const t = actor.workAnimTime;
        const breathe = Math.sin(t * 2.6) * 0.035;
        if (data.job === 'builder' || data.job === 'engineer') {
          const strike = Math.sin(t * 9.5);
          if (ar) ar.rotation.x = -1.2 + strike * 0.78;
          if (al) al.rotation.x = -0.5 + Math.cos(t * 4.5) * 0.22;
          if (torso) {
            torso.rotation.x = 0.16 + Math.max(0, strike) * 0.16;
            torso.rotation.y = strike * 0.14;
          }
          if (head) {
            head.rotation.x = 0.24;
            head.rotation.y = strike * 0.08;
          }
        } else if (data.job === 'fisher') {
          const sway = Math.sin(t * 2.8);
          if (ar) ar.rotation.x = -1.0 + sway * 0.22;
          if (al) al.rotation.x = -0.8 + sway * 0.14;
          if (torso) {
            torso.rotation.x = 0.06 + breathe;
            torso.rotation.y = Math.sin(t * 1.1) * 0.12;
          }
          if (head) {
            head.rotation.x = 0.16;
            head.rotation.y = Math.sin(t * 1.4) * 0.26;
          }
        } else if (data.job === 'collector') {
          const pull = Math.sin(t * 6.8);
          if (ar) ar.rotation.x = -1.1 + pull * 0.42;
          if (al) al.rotation.x = -1.0 - pull * 0.42;
          if (torso) {
            torso.rotation.x = 0.12 - pull * 0.1;
            torso.rotation.y = pull * 0.18;
          }
          if (head) {
            head.rotation.x = 0.18;
            head.rotation.y = 0;
          }
        } else if (data.job === 'cook') {
          const stir = Math.sin(t * 5.4);
          if (ar) {
            ar.rotation.x = -1.0 + stir * 0.28;
            ar.rotation.z = -0.15 + Math.cos(t * 5.4) * 0.16;
          }
          if (al) al.rotation.x = -0.58 + breathe * 2;
          if (torso) {
            torso.rotation.x = 0.18;
            torso.rotation.y = stir * 0.1;
          }
          if (head) {
            head.rotation.x = 0.28;
            head.rotation.y = Math.sin(t * 1.8) * 0.16;
          }
        } else if (data.job === 'farmer') {
          const tend = Math.sin(t * 4.4);
          if (ar) ar.rotation.x = -0.92 + tend * 0.36;
          if (al) al.rotation.x = -0.46 + Math.cos(t * 4.4) * 0.24;
          if (torso) {
            torso.rotation.x = 0.28 + tend * 0.08;
            torso.rotation.y = tend * 0.12;
          }
          if (head) {
            head.rotation.x = 0.32;
            head.rotation.y = Math.sin(t * 2.1) * 0.2;
          }
        } else if (data.job === 'navigator') {
          if (ar) ar.rotation.x = -1.52;
          if (al) al.rotation.x = -0.3 + breathe;
          if (torso) {
            torso.rotation.x = -0.04;
            torso.rotation.y = Math.sin(t * 1.0) * 0.24;
          }
          if (head) {
            head.rotation.x = -0.08;
            head.rotation.y = Math.sin(t * 1.0) * 0.38;
          }
        } else if (data.job === 'medic') {
          if (ar) ar.rotation.x = -1.02 + Math.sin(t * 4.2) * 0.26;
          if (al) al.rotation.x = -0.88 + Math.cos(t * 4.2) * 0.26;
          if (torso) {
            torso.rotation.x = 0.08 + breathe;
            torso.rotation.y = Math.sin(t * 2.2) * 0.1;
          }
          if (head) {
            head.rotation.x = 0.12;
            head.rotation.y = Math.sin(t * 1.9) * 0.22;
          }
        } else {
          // Guard / Hunter vigilant patrol stance
          if (ar) ar.rotation.x = -1.12 + Math.sin(t * 3.8) * 0.18;
          if (al) al.rotation.x = -0.5 + Math.cos(t * 3.8) * 0.12;
          if (torso) {
            torso.rotation.x = 0.06 + breathe;
            torso.rotation.y = Math.sin(t * 1.4) * 0.26;
          }
          if (head) {
            head.rotation.x = 0;
            head.rotation.y = Math.sin(t * 1.4) * 0.44;
          }
        }
      }

      // Always keep boots firmly planted on raft deck planks (never floating!)
      const finalSafe = this.clampLocalPointToRaft(mesh.position.x, mesh.position.z);
      mesh.position.set(finalSafe.x, 0.24 + hopY, finalSafe.z);
      data.localX = mesh.position.x / RAFT_TILE_SIZE;
      data.localZ = mesh.position.z / RAFT_TILE_SIZE;

      // 3. Visual cast line for Fisher & active debris reeling for Collector
      mesh.getWorldPosition(_handWorld);
      _handWorld.y += 1.32;
      const handWorld = _handWorld;
      actor.showWorkLine = false;

      if (data.command !== 'follow' && data.command !== 'stay') {
        if (data.job === 'fisher' && actor.working) {
          const castDist = 5.5;
          const castX = handWorld.x + Math.sin(mesh.rotation.y + this.raftYaw) * castDist;
          const castZ = handWorld.z + Math.cos(mesh.rotation.y + this.raftYaw) * castDist;
          const wy = sampleWaveHeight(castX, castZ, this.elapsed, this.stormFactor);
          actor.workLineTarget.set(castX, wy, castZ);
          actor.showWorkLine = true;
        } else if (data.job === 'collector' && actor.working) {
          // Physically latch onto and reel real floating debris across the water!
          if (!actor.snaggedDebris || !this.debrisList.includes(actor.snaggedDebris)) {
            actor.snaggedDebris = null;
            let best: FloatingDebris | null = null;
            let bestD = 32;
            for (const d of this.debrisList) {
              if (d.hooked) continue;
              const dd = Math.hypot(d.x - handWorld.x, d.z - handWorld.z);
              if (dd < bestD) {
                bestD = dd;
                best = d;
              }
            }
            if (best) {
              best.hooked = true;
              actor.snaggedDebris = best;
              data.lastAction = `Reeling ${best.kind}...`;
            }
          }

          if (actor.snaggedDebris) {
            const d = actor.snaggedDebris;
            const toX = handWorld.x - d.x;
            const toZ = handWorld.z - d.z;
            const distD = Math.hypot(toX, toZ) || 1;
            const pull = (8.5 / d.mass) * dt;
            d.x += (toX / distD) * Math.min(distD, pull);
            d.z += (toZ / distD) * Math.min(distD, pull);

            const wy = sampleWaveHeight(d.x, d.z, this.elapsed, this.stormFactor);
            actor.workLineTarget.set(d.x, wy + 0.15, d.z);
            actor.showWorkLine = true;

            // Turn crew member to face the debris being reeled
            _vec3A.set(d.x, this.raftPos.y, d.z);
            this.raftGroup.worldToLocal(_vec3A);
            actor.faceYaw = Math.atan2(_vec3A.x - mesh.position.x, _vec3A.z - mesh.position.z);

            if (distD < 2.2) {
              const kindName = d.kind;
              this.collectDebris(d);
              actor.snaggedDebris = null;
              data.lastAction = `Reeled in ${kindName}!`;
              data.workTimer = 3.5;
              this.spawnBurst(actor.workLineTarget, 0xc8f0ff, 6);
              this.assignCrewWorkTarget(actor);
            }
          }
        }
      }

      if (actor.showWorkLine) {
        actor.workLine.visible = true;
        const pts = actor.workLineGeo.attributes.position as THREE.BufferAttribute;
        for (let s = 0; s <= 8; s++) {
          const u = s / 8;
          const x = THREE.MathUtils.lerp(handWorld.x, actor.workLineTarget.x, u);
          const z = THREE.MathUtils.lerp(handWorld.z, actor.workLineTarget.z, u);
          const sag = Math.sin(u * Math.PI) * (data.job === 'fisher' ? 0.55 : 0.35);
          const y = THREE.MathUtils.lerp(handWorld.y, actor.workLineTarget.y, u) - sag;
          pts.setXYZ(s, x, y, z);
        }
        pts.needsUpdate = true;
      } else {
        actor.workLine.visible = false;
      }

      // 4. Active Job Work Cycle Execution (runs reliably for every assigned job!)
      if (data.command !== 'stay') {
        data.workTimer -= dt;
      }

      const workProg = 1 - THREE.MathUtils.clamp(data.workTimer / Math.max(1, actor.workDuration), 0, 1);
      this.drawCrewBadge(actor, data.lastAction, workProg);

      if (data.workTimer <= 0 && data.command !== 'stay') {
        const isCombatJob = data.job === 'guard' || data.job === 'hunter';
        actor.workDuration = isCombatJob ? 2.1 : 4.6 + Math.random() * 1.4;
        data.workTimer = actor.workDuration;

        if (data.job === 'fisher') {
          this.addItem('raw_fish', 1);
          data.lastAction = 'Caught +1 Raw Fish';
          this.spawnBurst(actor.showWorkLine ? actor.workLineTarget : handWorld, 0x90e0ef, 7);
          this.audio.playSplash();
        } else if (data.job === 'collector') {
          if (!actor.snaggedDebris) {
            const loot = ['wood', 'plastic', 'leaf'][Math.floor(Math.random() * 3)];
            this.addItem(loot, 2);
            data.lastAction = `Salvaged +2 ${ITEMS[loot].name.split(' ')[0]}`;
            this.spawnBurst(handWorld, 0xffe08a, 6);
            this.assignCrewWorkTarget(actor);
          }
        } else if (data.job === 'builder') {
          let repaired = 0;
          for (const b of this.blocks.values()) {
            if (b.hp < b.maxHp) {
              b.hp = Math.min(b.maxHp, b.hp + 45);
              this.updateBlockDamageVisual(b);
              repaired++;
            }
          }
          if (repaired > 0) {
            data.lastAction = `Repaired ${repaired} tiles`;
            this.audio.playRepair();
          } else {
            const bonus = Math.random() < 0.65 ? 'wood' : 'rope';
            this.addItem(bonus, 1);
            data.lastAction = `Reinforced hull (+1 ${ITEMS[bonus].name.split(' ')[0]})`;
          }
          this.spawnBurst(handWorld, 0xf4c063, 7);
          this.assignCrewWorkTarget(actor);
        } else if (data.job === 'cook') {
          if (this.consumeItems({ raw_fish: 1 })) {
            this.addItem('cooked_fish', 1);
            data.lastAction = 'Grilled +1 Reef Fish';
            this.spawnBurst(handWorld, 0xff8c24, 8);
          } else {
            // Even without raw fish, actively boils seawater / prepares fresh rations!
            this.addItem('cup_water', 1);
            data.lastAction = 'Boiled +1 Pure Water';
            this.spawnBurst(handWorld, 0x72efdd, 6);
          }
        } else if (data.job === 'farmer') {
          this.addItem('coconut', 1);
          this.addItem('leaf', 1);
          data.lastAction = 'Harvested Coconut & Leaf';
          this.spawnBurst(handWorld, 0x80ed99, 7);
        } else if (data.job === 'engineer') {
          const item = Math.random() < 0.7 ? 'scrap' : 'rope';
          this.addItem(item, 1);
          data.lastAction = `Crafted +1 ${ITEMS[item].name.split(' ')[0]}`;
          this.spawnBurst(handWorld, 0xffd166, 7);
        } else if (data.job === 'medic') {
          this.hp = Math.min(this.maxHp, this.hp + 14);
          this.stamina = Math.min(100, this.stamina + 20);
          data.lastAction = 'Healed crew (+14 HP)';
          this.spawnBurst(handWorld, 0x52b788, 9);
        } else if (data.job === 'navigator') {
          const nextBoss = BOSS_REGISTRY.find((b) => !this.discoveredBossIds.has(b.id));
          this.coins += 8;
          if (nextBoss) {
            this.discoveredBossIds.add(nextBoss.id);
            data.lastAction = `Charted ${nextBoss.name.slice(0, 14)} (+8g)`;
          } else {
            data.lastAction = 'Charted trade route (+8g)';
          }
          this.spawnBurst(handWorld, 0x64c4e8, 6);
        } else if (isCombatJob) {
          // Actively engage pirates, bosses, pirate ships, or sharks!
          if (this.pirates.length > 0) {
            const target = this.pirates[0];
            const dir = target.pos.clone().add(new THREE.Vector3(0, 1.1, 0)).sub(handWorld).normalize();
            this.spawnProjectile(handWorld, dir, 44, 26, 'player', data.name, 'Crew Harpoon');
            data.lastAction = 'Firing at pirate!';
          } else if (this.activeBoss) {
            const dir = this.activeBoss.pos.clone().add(new THREE.Vector3(0, 2.0, 0)).sub(handWorld).normalize();
            this.spawnProjectile(handWorld, dir, 46, 30, 'player', data.name, 'Crew Harpoon');
            data.lastAction = `Shooting ${this.activeBoss.def.name.slice(0, 12)}`;
          } else if (this.pirateShipActive && this.pirateShipPos.distanceTo(handWorld) < 58) {
            const dir = this.pirateShipPos.clone().add(new THREE.Vector3(0, 2.2, 0)).sub(handWorld).normalize();
            this.spawnProjectile(handWorld, dir, 46, 28, 'player', data.name, 'Crew Bolt');
            data.lastAction = 'Shelling pirate ship!';
          } else if (this.sharkMesh.visible && this.sharkPos.distanceTo(handWorld) < 22) {
            const dir = this.sharkPos.clone().sub(handWorld).normalize();
            this.spawnProjectile(handWorld, dir, 42, 24, 'player', data.name, 'Shark Spear');
            data.lastAction = 'Spearing reef shark!';
          } else {
            data.lastAction = 'Guarding raft deck';
            this.assignCrewWorkTarget(actor);
          }
        }
        this.drawCrewBadge(actor, data.lastAction, 1);
      }
    }
  }

  // ==================== BROBLOX 500-BOSS SYSTEM ====================

  public spawnBossById(bossId: number, nearPlayer = true) {
    const def = getBossById(bossId);
    if (!def) return;
    // Close summon-cancel loophole in Survival: cannot despawn an active boss mid-fight by summoning another
    if (this.activeBoss && !this.activeBoss.dying && this.mode === 'survival') {
      const activeDist = Math.hypot(
        this.activeBoss.pos.x - this.playerPos.x,
        this.activeBoss.pos.z - this.playerPos.z,
      );
      if (activeDist < 130) {
        this.audio.playNpcWarning();
        this.showToast(`Already fighting ${this.activeBoss.def.name}! Defeat it or sail away (>140m) to disengage.`);
        return;
      }
    }
    // Uncharted non-featured bosses in Survival require either sailing to them (Track) or spending 1 Boss Core
    if (nearPlayer && this.mode === 'survival' && !this.discoveredBossIds.has(def.id) && !def.blueprint.featured) {
      if (!this.consumeItems({ boss_essence: 1 })) {
        this.audio.playNpcWarning();
        this.showToast('Uncharted boss! Track & sail to its waters for free, or spend 1 Boss Core to summon it here.');
        return;
      }
    }
    this.clearBoss();
    this.discoveredBossIds.add(def.id);
    this.trackedBossId = def.id;

    const maxAniso = this.isSoftwareGl ? 1 : Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    const lowMem = this.isSoftwareGl || this.settings.graphicsPreset === 'low';
    const rig = buildBrobloxBossRig(def, maxAniso, lowMem);
    const mesh = rig.root;

    const spawnDist = nearPlayer ? 32 : 0;
    const rawBx = nearPlayer ? this.playerPos.x + Math.sin(this.playerYaw) * -spawnDist : def.worldX;
    const rawBz = nearPlayer ? this.playerPos.z + Math.cos(this.playerYaw) * -spawnDist : def.worldZ;
    // Guarantee the boss and its 3D arena ALWAYS rise in deep open water, never inside an island
    const openWater = this.worldStreamer.findOpenWaterPosition(rawBx, rawBz, 44);
    const bx = openWater.x;
    const bz = openWater.z;
    mesh.position.set(bx, 0, bz);
    this.scene.add(mesh);

    // Build thematic 3D open-ocean Boss Arena around the open-water encounter zone
    const arenaCenter = new THREE.Vector3(bx, 0, bz);
    const arena = buildBossArena3D(def, arenaCenter);
    this.scene.add(arena.group);

    this.activeBoss = {
      def,
      mesh,
      rig,
      arena,
      animState: {
        action: 'intro',
        actionTimer: 1.85,
        actionDuration: 1.85,
        phase: 1,
        enraged: false,
        speedRatio: 0,
        hitFlash: 0,
      },
      hp: def.maxHp,
      maxHp: def.maxHp,
      pos: new THREE.Vector3(bx, 0, bz),
      yaw: Math.atan2(this.playerPos.x - bx, this.playerPos.z - bz),
      phase: 1,
      attackTimer: 2.2,
      abilityIndex: 0,
      telegraphText: `${def.name} rises in ${def.blueprint.arenaName}!`,
      telegraphTimer: 2.0,
      chargeVel: new THREE.Vector3(),
      chargeTimer: 0,
      shockwaveHitDone: false,
      dying: false,
      deathTimer: 0,
    };

    const ap = def.blueprint.audioProfile;
    this.audio.playBossCue(ap.basePitch, ap.timbre, 'intro');
    this.audio.setCombatIntensity(0.85);
    this.screenShake = Math.max(this.screenShake, 0.24);
    this.showToast(`BOSS AWAKENED: ${def.name} (${def.rank} · Lv.${def.level}) — ${def.blueprint.arenaName}`);
    this.pushHudNow();
  }

  public trackBossOnCompass(bossId: number) {
    const def = getBossById(bossId);
    if (!def) return;
    this.trackedBossId = bossId;
    const known = this.discoveredBossIds.has(bossId) || def.blueprint.featured;
    this.trackedRadarTarget = {
      id: `boss-${def.id}`,
      name: known ? def.name : `Uncharted ${def.categoryLabel} Boss`,
      kind: 'boss',
      x: def.worldX,
      z: def.worldZ,
      bossId: def.id,
      subtitle: `${def.rank} · Lv.${def.level}`,
    };
    this.showToast(
      known
        ? `Tracking ${def.name} (${def.rank} · Lv.${def.level}) on your Map & Compass`
        : `Charted coordinates for Uncharted ${def.categoryLabel} Boss (Lv.${def.level}) on your Map & Compass`,
    );
    this.pushHudNow();
  }

  // ==================== RAFT RADAR COMPUTER & ANTENNA SYSTEM ====================

  public getRadarStats(): { computers: number; antennas: number; rangeMeters: number } {
    let computers = 0;
    let antennas = 0;
    for (const block of this.blocks.values()) {
      if (block.type === 'radar_computer') computers++;
      else if (block.type === 'radar_antenna') antennas++;
    }
    const islCounts = this.customIslands.getRadarCounts();
    computers += islCounts.computers;
    antennas += islCounts.antennas;
    const rangeMeters =
      computers === 0 && this.mode !== 'sandbox'
        ? 0
        : antennas >= 2
          ? 20000
          : antennas === 1
            ? 1400
            : 260;
    return { computers, antennas, rangeMeters };
  }

  public trackRadarTarget(
    target: Omit<RadarTrackedTarget, 'distanceM' | 'bearingDeg'> | null,
  ) {
    if (!target) {
      this.trackedRadarTarget = null;
      this.trackedBossId = null;
      this.showToast('Radar lock cleared.');
      this.pushHudNow();
      return;
    }
    this.trackedRadarTarget = { ...target };
    if (target.kind === 'boss' && target.bossId) {
      this.trackedBossId = target.bossId;
    }
    this.audio.playCraft();
    this.showToast(`Radar locked on ${target.name} — follow bearing on top compass!`);
    this.pushHudNow();
  }

  public runRadarDeepScan(): number {
    const stats = this.getRadarStats();
    if (stats.computers === 0 && this.mode !== 'sandbox') {
      this.audio.playNpcWarning();
      this.showToast('Build a Raft Radar Computer first to scan the ocean!');
      return 0;
    }
    const effectiveRange = this.mode === 'sandbox' ? Math.max(stats.rangeMeters, 20000) : stats.rangeMeters;
    let newlyRevealed = 0;
    let nearestBoss: BossDefinition | null = null;
    let nearestBossDist = Infinity;

    for (const boss of BOSS_REGISTRY) {
      if (this.defeatedBossIds.has(boss.id)) continue;
      const dist = Math.hypot(boss.worldX - this.playerPos.x, boss.worldZ - this.playerPos.z);
      if (dist <= effectiveRange) {
        if (!this.discoveredBossIds.has(boss.id)) {
          this.discoveredBossIds.add(boss.id);
          newlyRevealed++;
        }
        if (dist < nearestBossDist) {
          nearestBossDist = dist;
          nearestBoss = boss;
        }
      }
    }

    this.audio.playCraft();
    if (newlyRevealed > 0) {
      this.showToast(
        `Radar Pulse complete! Revealed ${newlyRevealed} ocean boss signal${newlyRevealed === 1 ? '' : 's'} within ${
          effectiveRange >= 15000 ? 'Full Archipelago' : `${effectiveRange}m`
        }.`,
      );
    } else if (nearestBoss) {
      this.showToast(
        `Radar Sweep active (${effectiveRange >= 15000 ? 'Full Archipelago' : `${effectiveRange}m`}). Closest boss: ${nearestBoss.name} (${Math.round(nearestBossDist)}m).`,
      );
    } else {
      this.showToast(
        `No new bosses within ${effectiveRange}m. Build a Signal Radar Antenna on your raft to boost range!`,
      );
    }
    this.pushHudNow();
    return newlyRevealed;
  }

  // ==================== PLAYER CUSTOM ISLAND BUILDER ====================

  public foundCustomIsland(name: string, biome: IslandBiome): CustomIslandData | null {
    if (this.mode === 'tdm') return null;
    if (this.customIslands.getAll().length >= 8) {
      this.audio.playNpcWarning();
      this.showToast('You have reached the 8 Custom Islands limit. Remove one to found another.');
      return null;
    }
    if (this.mode !== 'sandbox' && !this.consumeItems(CUSTOM_ISLAND_FOUND_COST)) {
      this.audio.playNpcWarning();
      this.showToast('Need Stone 6, Wood 6, Coral Sand 4, Leaves 4 to raise a Custom Island!');
      return null;
    }

    // Place the new island 42m ahead of the raft in clean open water
    const fwdX = -Math.sin(this.playerYaw);
    const fwdZ = -Math.cos(this.playerYaw);
    const desiredX = this.raftPos.x + fwdX * 44;
    const desiredZ = this.raftPos.z + fwdZ * 44;
    const openPos = this.worldStreamer.findOpenWaterPosition(desiredX, desiredZ, 38);

    // Ensure it doesn't overlap an existing custom island
    let finalX = openPos.x;
    let finalZ = openPos.z;
    for (let attempt = 0; attempt < 8; attempt++) {
      const clash = this.customIslands.findIslandAt(finalX, finalZ, 28);
      if (!clash) break;
      const ang = attempt * 0.85;
      finalX = openPos.x + Math.cos(ang) * (46 + attempt * 10);
      finalZ = openPos.z + Math.sin(ang) * (46 + attempt * 10);
    }

    const created = this.customIslands.foundIsland({
      name: name.trim() || `Captain's Haven ${this.customIslands.getAll().length + 1}`,
      x: finalX,
      z: finalZ,
      biome,
      radius: 22,
      peakHeight: 5.5,
    });

    this.spawnBurst(new THREE.Vector3(created.x, 3, created.z), 0x72efdd, 24);
    this.audio.playCraft();
    this.trackedRadarTarget = {
      id: created.id,
      name: created.name,
      kind: 'custom_island',
      x: created.x,
      z: created.z,
      subtitle: `${created.biome} Custom Island`,
    };
    this.showToast(`Founded your island "${created.name}" right ahead! Sail over and decorate it with 500 props.`);
    this.syncCustomIslandToRoom(created);
    this.pushHudNow();
    return created;
  }

  public expandCustomIsland(id: string): boolean {
    const island = this.customIslands.getById(id);
    if (!island) return false;
    if (island.radius >= 40) {
      this.showToast(`${island.name} is already at maximum size (40m)!`);
      return false;
    }
    if (this.mode !== 'sandbox' && !this.consumeItems(CUSTOM_ISLAND_EXPAND_COST)) {
      this.audio.playNpcWarning();
      this.showToast('Need Coral Sand 6, Stone 6, Wood 4 to expand island shores!');
      return false;
    }
    const nextRadius = island.radius < 30 ? 30 : 40;
    const updated = this.customIslands.updateIsland(id, { radius: nextRadius });
    if (updated) this.syncCustomIslandToRoom(updated);
    this.audio.playCraft();
    this.showToast(`Expanded ${island.name} to ${nextRadius}m radius!`);
    this.pushHudNow();
    return true;
  }

  public updateCustomIslandStyle(
    id: string,
    patch: { name?: string; biome?: IslandBiome; peakHeight?: number; isHome?: boolean },
  ): boolean {
    const updated = this.customIslands.updateIsland(id, patch);
    if (!updated) return false;
    this.syncCustomIslandToRoom(updated);
    this.audio.playBuild();
    if (patch.isHome) {
      this.showToast(`${updated.name} set as your Home Island!`);
    } else if (patch.biome) {
      this.showToast(`${updated.name} transformed into ${patch.biome} biome.`);
    } else if (patch.peakHeight !== undefined) {
      this.showToast(`${updated.name} terrain elevation reshaped.`);
    }
    this.pushHudNow();
    return true;
  }

  public addCustomIslandStructure(id: string, structure: CustomIslandStructureType): boolean {
    const island = this.customIslands.getById(id);
    if (!island) return false;
    if (structure !== 'palms' && island.structures.includes(structure)) {
      this.showToast(`${island.name} already has a ${CUSTOM_ISLAND_STRUCTURE_COSTS[structure].name}!`);
      return false;
    }
    const spec = CUSTOM_ISLAND_STRUCTURE_COSTS[structure];
    if (this.mode !== 'sandbox' && !this.consumeItems(spec.cost)) {
      this.audio.playNpcWarning();
      this.showToast(`Not enough materials to build ${spec.name}!`);
      return false;
    }
    this.customIslands.addStructure(id, structure);
    const updated = this.customIslands.getById(id);
    if (updated) this.syncCustomIslandToRoom(updated);
    this.audio.playCraft();
    this.showToast(`Built ${spec.name} on ${island.name}!`);
    this.pushHudNow();
    return true;
  }

  public removeCustomIsland(id: string): boolean {
    const island = this.customIslands.getById(id);
    if (!island) return false;
    const ok = this.customIslands.removeIsland(id);
    if (ok) {
      if (this.trackedRadarTarget?.id === id) {
        this.trackedRadarTarget = null;
      }
      if (this.mpClient.isConnected() && this.mode === 'multiplayer') {
        this.mpClient.sendIslandRemove(id);
      }
      this.showToast(`Reclaimed ${island.name} back to the ocean.`);
      this.pushHudNow();
    }
    return ok;
  }

  public sailToCustomIsland(id: string) {
    const island = this.customIslands.getById(id);
    if (!island) return;
    this.trackedRadarTarget = {
      id: island.id,
      name: island.name,
      kind: 'custom_island',
      x: island.x,
      z: island.z,
      subtitle: `${island.biome} Custom Island`,
    };
    if (this.mode === 'sandbox') {
      const targetX = island.x;
      const targetZ = island.z + island.radius + 14;
      const dx = targetX - this.raftPos.x;
      const dz = targetZ - this.raftPos.z;
      this.raftPos.x = targetX;
      this.raftPos.z = targetZ;
      this.playerPos.x += dx;
      this.playerPos.z += dz;
      this.raftGroup.position.copy(this.raftPos);
      this.showToast(`Anchored right beside ${island.name}'s dock!`);
    } else {
      this.showToast(`Compass & Radar locked onto ${island.name}. Set sail!`);
    }
    this.pushHudNow();
  }

  public setRouteToHomeIsland(islandId?: string): boolean {
    if (this.mode === 'tdm') return false;
    if (islandId) {
      this.customIslands.updateIsland(islandId, { isHome: true });
    }
    const home = this.customIslands.getHomeIsland();
    if (!home) {
      this.audio.playNpcWarning();
      this.showToast('Found a Custom Island first (Build → My Islands) before setting a Route Home!');
      return false;
    }
    this.homeRouteActive = true;
    const dockX = home.x;
    const dockZ = home.z + home.radius + 11;
    this.trackedRadarTarget = {
      id: home.id,
      name: `★ Home: ${home.name}`,
      kind: 'custom_island',
      x: dockX,
      z: dockZ,
      subtitle: 'Home Island Route Beacon',
    };
    this.ensureHomeRouteBuoys();
    this.updateHomeRouteVisuals();
    const dist = Math.round(Math.hypot(dockX - this.raftPos.x, dockZ - this.raftPos.z));
    this.audio.playCraft();
    this.showToast(`Home Route charted to ${home.name} (${dist}m)! Follow the glowing sea buoys or engage Autopilot.`);
    this.pushHudNow();
    return true;
  }

  public clearHomeRoute() {
    this.homeRouteActive = false;
    this.homeAutopilot = false;
    this.clearHomeRouteVisuals();
    if (this.trackedRadarTarget?.subtitle === 'Home Island Route Beacon') {
      this.trackedRadarTarget = null;
    }
    this.audio.playUiClick();
    this.showToast('Home Island route cleared.');
    this.pushHudNow();
  }

  public toggleHomeAutopilot(): boolean {
    if (this.mode === 'tdm') return false;
    const home = this.customIslands.getHomeIsland();
    if (!home) {
      this.audio.playNpcWarning();
      this.showToast('Found a Custom Island first (Build → My Islands) to sail home on Autopilot!');
      return false;
    }
    if (!this.homeAutopilot) {
      if (!this.homeRouteActive) {
        this.setRouteToHomeIsland(home.id);
      }
      this.anchorDropped = false;
      this.steering = false;
      this.sailOpen = true;
      this.homeAutopilot = true;
      this.audio.playSailToggle();
      this.showToast(`Home Autopilot engaged! Steering automatically to ${home.name}'s dock.`);
    } else {
      this.homeAutopilot = false;
      this.audio.playUiClick();
      this.showToast('Home Autopilot disengaged — manual helm control restored.');
    }
    this.pushHudNow();
    return this.homeAutopilot;
  }

  private clearHomeRouteVisuals() {
    for (const buoy of this.homeRouteBuoys) {
      this.homeRouteGroup.remove(buoy);
      this.disposeObjectTree(buoy);
    }
    this.homeRouteBuoys = [];
    this.homeRouteGroup.visible = false;
  }

  private ensureHomeRouteBuoys() {
    if (this.homeRouteBuoys.length > 0) {
      this.homeRouteGroup.visible = true;
      return;
    }
    const count = 12;
    for (let i = 0; i < count; i++) {
      const buoy = new THREE.Group();
      const floatBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.55, 0.42, 8),
        this.mats.darkWood,
      );
      floatBase.position.y = 0.08;
      buoy.add(floatBase);

      const glowRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.56, 0.08, 6, 12),
        this.homeRouteBuoyRingMat,
      );
      glowRing.rotation.x = Math.PI / 2;
      glowRing.position.y = 0.24;
      buoy.add(glowRing);

      const mast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.08, 1.55, 6),
        this.mats.brass,
      );
      mast.position.y = 0.95;
      buoy.add(mast);

      const lantern = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.28, 0),
        this.homeRouteBuoyBeaconMat,
      );
      lantern.position.y = 1.82;
      lantern.userData.buoyLantern = true;
      buoy.add(lantern);

      buoy.visible = false;
      this.homeRouteGroup.add(buoy);
      this.homeRouteBuoys.push(buoy);
    }
    this.homeRouteGroup.visible = true;
  }

  private updateHomeRouteVisuals() {
    if (!this.homeRouteActive) {
      this.homeRouteGroup.visible = false;
      return;
    }
    const home = this.customIslands.getHomeIsland();
    if (!home) {
      this.homeRouteActive = false;
      this.homeAutopilot = false;
      this.clearHomeRouteVisuals();
      return;
    }
    this.ensureHomeRouteBuoys();
    const dockX = home.x;
    const dockZ = home.z + home.radius + 11;
    const dx = dockX - this.raftPos.x;
    const dz = dockZ - this.raftPos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 10) {
      for (const b of this.homeRouteBuoys) b.visible = false;
      return;
    }
    const maxVisibleDist = Math.min(dist, 240);
    const dirX = dx / dist;
    const dirZ = dz / dist;
    const n = this.homeRouteBuoys.length;
    for (let i = 0; i < n; i++) {
      const buoy = this.homeRouteBuoys[i];
      const frac = (i + 1) / (n + 1);
      const stepDist = 11 + frac * Math.max(8, maxVisibleDist - 15);
      if (stepDist >= dist - 4) {
        buoy.visible = false;
        continue;
      }
      const bx = this.raftPos.x + dirX * stepDist;
      const bz = this.raftPos.z + dirZ * stepDist;
      const waveY = sampleWaveHeight(bx, bz, this.elapsed, this.stormFactor);
      buoy.visible = true;
      buoy.position.set(bx, waveY + Math.sin(this.elapsed * 2.6 + i * 0.7) * 0.14, bz);
      buoy.rotation.y = this.elapsed * 1.1 + i * 0.5;
    }
  }

  private clearBoss() {
    if (this.activeBoss) {
      this.scene.remove(this.activeBoss.mesh);
      this.scene.remove(this.activeBoss.arena.group);
      this.activeBoss.rig.dispose();
      this.activeBoss.arena.dispose();
      this.activeBoss = null;
      this.audio.setCombatIntensity(0);
    }
  }

  private getSignatureWeaponItemId(boss: BossDefinition): string | null {
    if (boss.id === 1) return 'leviathan_trident';
    if (boss.id === 2) return 'pirate_king_cutlass';
    if (boss.id === 3) return 'guardian_halberd';
    if (boss.id === 4) return 'worldbreaker_hammer';
    if (boss.id === 5) return 'void_scythe';
    const wt = boss.blueprint.rewardWeaponType;
    if (wt === 'trident') return 'leviathan_trident';
    if (wt === 'cutlass' || wt === 'dual_cutlass') return 'pirate_king_cutlass';
    if (wt === 'halberd' || wt === 'rune_staff') return 'guardian_halberd';
    if (wt === 'warhammer' || wt === 'battleaxe') return 'worldbreaker_hammer';
    if (wt === 'scythe' || wt === 'void_blade' || wt === 'greatsword') return 'void_scythe';
    return 'leviathan_trident';
  }

  private damageBoss(amount: number, weaponId: string, fromRemote = false) {
    if (!this.activeBoss || this.activeBoss.dying) return;
    const b = this.activeBoss;
    let mult = 1;
    if (
      (b.def.weakness === 'spear' &&
        (weaponId.includes('spear') || weaponId === 'guardian_halberd' || weaponId === 'tidebreaker_glaive')) ||
      (b.def.weakness === 'firearm' &&
        (weaponId === 'flintlock' ||
          weaponId === 'twin_pistols' ||
          weaponId === 'musket' ||
          weaponId === 'repeater_carbine' ||
          weaponId === 'blunderbuss' ||
          weaponId === 'broadside_handcannon' ||
          weaponId === 'sunfire_lance' ||
          weaponId === 'frostbite_bow')) ||
      (b.def.weakness === 'blade' &&
        (weaponId.includes('cutlass') ||
          weaponId === 'void_scythe' ||
          weaponId === 'magma_cleaver' ||
          weaponId === 'abyssal_stormblade')) ||
      (b.def.weakness === 'harpoon' &&
        (weaponId === 'leviathan_trident' || weaponId === 'tidebreaker_glaive')) ||
      (b.def.weakness === 'explosive' &&
        (weaponId === 'worldbreaker_hammer' || weaponId === 'broadside_handcannon'))
    ) {
      mult = 1.45;
    }

    // Apply Unique Journey Weapon Perks against 500-Bosses too!
    let bonusBurnDmg = 0;
    if (!fromRemote && weaponId === 'tidebreaker_glaive') {
      this.hp = Math.min(this.maxHp, this.hp + 4);
      this.thirst = Math.min(100, this.thirst + 6);
    } else if (weaponId === 'magma_cleaver') {
      bonusBurnDmg = 16;
      this.spawnBurst(b.pos.clone().add(new THREE.Vector3(0, 2.2 * b.def.scale, 0)), 0xff6b00, 10);
    } else if (weaponId === 'frostbite_bow') {
      b.chargeTimer = Math.max(0, b.chargeTimer - 0.35);
      b.attackTimer = Math.max(b.attackTimer, 0.75);
      this.spawnBurst(b.pos.clone().add(new THREE.Vector3(0, 2.2 * b.def.scale, 0)), 0x90e0ef, 8);
    }

    // Heavy boss armor & phase resilience — bosses are formidable raid encounters!
    const blockMult = b.animState.action === 'block' ? 0.32 : 1.0;
    const phaseArmorMult = b.phase >= 3 ? 0.72 : b.phase === 2 ? 0.85 : 1.0;
    const rawMitigated = amount * mult + bonusBurnDmg - b.def.defense * 0.42;
    const dealt = Math.max(3, Math.round(rawMitigated * blockMult * phaseArmorMult));
    b.hp = Math.max(0, b.hp - dealt);
    if (!fromRemote && this.mpClient.isConnected() && this.mode === 'multiplayer') {
      this.mpClient.sendPveDamage({
        targetKind: 'boss',
        targetId: String(b.def.id),
        damage: amount,
        weaponId,
      });
    }
    b.animState.hitFlash = 1.0;
    if (b.animState.action === 'idle' || b.animState.action === 'walk' || b.animState.action === 'run') {
      b.animState.action = 'damage';
      b.animState.actionDuration = 0.2;
      b.animState.actionTimer = 0.2;
    }

    this.audio.playBossHit();
    if (!fromRemote) {
      this.hitstopTimer = 0.032;
      this.screenShake = Math.max(this.screenShake, 0.14);
    }
    this.spawnBurst(b.pos.clone().add(new THREE.Vector3(0, 2.4 * b.def.scale, 0)), 0xffbe0b, 12);

    // Multi-phase transitions (Phase 1 Awakening -> Phase 2 Enraged -> Phase 3 Ultimate Fury + Surge Heal)
    const hpRatio = b.hp / b.maxHp;
    const newPhase = b.def.phases >= 3 && hpRatio < 0.38 ? 3 : b.def.phases >= 2 && hpRatio < 0.7 ? 2 : 1;
    if (newPhase > b.phase && b.hp > 0) {
      b.phase = newPhase;
      b.hp = Math.min(b.maxHp, b.hp + Math.round(b.maxHp * 0.05));
      b.animState.phase = newPhase;
      b.animState.enraged = newPhase >= 2;
      b.animState.action = 'phase_transition';
      b.animState.actionDuration = 1.35;
      b.animState.actionTimer = 1.35;
      b.arena.hazardActive = true;
      b.arena.hazardProgress = 0;
      b.arena.hazardMaxRadius = 27;
      b.shockwaveHitDone = false;
      const phaseTitle = newPhase === 2 ? 'ENRAGED ARMOR' : 'ULTIMATE FURY';
      b.telegraphText = `${b.def.name} enters Phase ${newPhase}: ${phaseTitle}!`;
      b.telegraphTimer = 2.6;
      const ap = b.def.blueprint.audioProfile;
      this.audio.playBossCue(ap.basePitch, ap.timbre, 'enrage');
      this.screenShake = Math.max(this.screenShake, 0.38);
      this.spawnBurst(b.pos.clone().add(new THREE.Vector3(0, 2.5, 0)), new THREE.Color(b.def.accentColor).getHex(), 30);
      this.showToast(`${b.def.name} entered Phase ${b.phase} (${phaseTitle}) — armor & fury surged!`);
    }

    if (b.hp <= 0 && !b.dying) {
      b.dying = true;
      b.deathTimer = 1.65;
      b.animState.action = 'death';
      b.animState.actionDuration = 1.65;
      b.animState.actionTimer = 1.65;
      b.telegraphText = `${b.def.name} has been vanquished!`;
      b.telegraphTimer = 2.0;
      const ap = b.def.blueprint.audioProfile;
      this.audio.playBossCue(ap.basePitch, ap.timbre, 'death');
      this.spawnBurst(b.pos.clone().add(new THREE.Vector3(0, 2.5, 0)), 0x48cae4, 34);
    }
    this.pushHudNow();
  }

  private completeBossDefeat(b: ActiveBossEntity) {
    const firstKill = !this.defeatedBossIds.has(b.def.id);
    this.defeatedBossIds.add(b.def.id);
    // Prevent infinite full-gold re-farming: first victory awards 100%, rematches award 35% bounty
    const earnedCoins = firstKill ? b.def.rewardCoins : Math.max(15, Math.round(b.def.rewardCoins * 0.35));
    this.coins += earnedCoins;
    this.addItem('boss_essence', Math.max(1, Math.ceil(b.def.tier / 2)));
    if (firstKill) this.addItem('boss_trophy', 1);
    this.addItem('metal', firstKill ? 3 : 1);

    // Award usable signature weapon on first kill (or guaranteed for the 5 featured bosses)
    const sigItemId = this.getSignatureWeaponItemId(b.def);
    let weaponNotice = '';
    if (sigItemId && (firstKill || b.def.blueprint.featured) && this.getItemCount(sigItemId) === 0) {
      this.grantUniqueRewardItem(sigItemId);
      weaponNotice = ` & ${ITEMS[sigItemId]?.name || b.def.rewardWeaponName}!`;
    }

    this.advanceQuest('q_boss', 1);
    this.audio.playBossRewardDrop();
    this.audio.playVictoryFanfare();
    crazyGames.triggerHappytime();
    this.showToast(
      `VICTORY! Defeated ${b.def.name}! +${earnedCoins}g, ${b.def.rewardMaterial}${weaponNotice}`,
    );
    this.clearBoss();
    this.pushHudNow();
  }

  private updateBoss(dt: number) {
    // Discover distant bosses during ocean expeditions (sighting at 120m, awaken combat at 54m)
    if (!this.activeBoss && this.mode !== 'tdm') {
      for (let i = 0; i < BOSS_REGISTRY.length; i++) {
        const def = BOSS_REGISTRY[i];
        if (!def || this.defeatedBossIds.has(def.id)) continue;
        const d = Math.hypot(def.worldX - this.playerPos.x, def.worldZ - this.playerPos.z);
        if (d < 120 && !this.discoveredBossIds.has(def.id)) {
          this.discoveredBossIds.add(def.id);
          this.trackedBossId = def.id;
          this.showToast(`Expedition Discovery! ${def.name} (Lv.${def.level}) spotted in deep water (${Math.round(d)}m away)`);
          this.pushHudNow();
        }
        if (d < 54) {
          this.spawnBossById(def.id, false);
          break;
        }
      }
      if (!this.activeBoss) return;
    }
    if (this.activeBoss && !this.activeBoss.dying) {
      const fleeDist = Math.hypot(
        this.activeBoss.pos.x - this.playerPos.x,
        this.activeBoss.pos.z - this.playerPos.z,
      );
      if (fleeDist > 155) {
        this.showToast(`Disengaged from ${this.activeBoss.def.name}.`);
        this.clearBoss();
        this.pushHudNow();
        return;
      }
    }

    const b = this.activeBoss;
    if (!b) return;

    // Update arena animations & shockwave ring
    updateBossArena3D(b.arena, dt, this.elapsed, b.pos);

    // Hit flash & telegraph timers
    if (b.animState.hitFlash > 0) b.animState.hitFlash = Math.max(0, b.animState.hitFlash - dt * 3.5);
    if (b.telegraphTimer > 0) {
      b.telegraphTimer -= dt;
      if (b.telegraphTimer <= 0) b.telegraphText = null;
    }

    // Handle dramatic death collapse before granting rewards and cleaning up arena
    if (b.dying) {
      b.deathTimer -= dt;
      b.animState.actionTimer = Math.max(0, b.deathTimer);
      animateBrobloxBoss(b.rig, b.animState, dt, this.elapsed);
      if (b.deathTimer <= 0) {
        this.completeBossDefeat(b);
      }
      return;
    }

    // Action animation timer countdown
    if (b.animState.actionTimer > 0) {
      b.animState.actionTimer -= dt;
      if (b.animState.actionTimer <= 0) {
        b.animState.action = 'idle';
        b.animState.actionDuration = 0;
      }
    }

    // Shockwave expanding hazard check (jump or sail back to dodge!)
    if (b.arena.hazardActive && !b.shockwaveHitDone && b.arena.hazardProgress > 0.32 && b.arena.hazardProgress < 0.88) {
      const ringR = b.arena.hazardProgress * b.arena.hazardMaxRadius;
      const pDist = Math.hypot(this.playerPos.x - b.pos.x, this.playerPos.z - b.pos.z);
      const playerLow = this.playerPos.y < b.pos.y + 3.4;
      if (Math.abs(pDist - ringR) < 2.9 && playerLow) {
        b.shockwaveHitDone = true;
        this.damagePlayer(Math.round(b.def.damage * 1.32), `${b.def.name} Shockwave`);
        this.screenShake = Math.max(this.screenShake, 0.3);
      }
    }

    const dx = this.playerPos.x - b.pos.x;
    const dz = this.playerPos.z - b.pos.z;
    const dist = Math.max(0.01, Math.hypot(dx, dz));
    const targetYaw = Math.atan2(dx, dz);
    // Smooth shortest-angle yaw turn
    const deltaYaw = Math.atan2(Math.sin(targetYaw - b.yaw), Math.cos(targetYaw - b.yaw));
    b.yaw += deltaYaw * Math.min(1, dt * 6.0);

    const speedMult = 1 + (b.phase - 1) * 0.36;
    const lockedInAnim = b.animState.action === 'intro' || b.animState.action === 'phase_transition';
    let movingSpeedRatio = 0;

    if (!lockedInAnim) {
      if (b.chargeTimer > 0) {
        b.chargeTimer -= dt;
        b.pos.x += b.chargeVel.x * dt;
        b.pos.z += b.chargeVel.z * dt;
        movingSpeedRatio = 1.35;
        if (dist < 4.9 * b.def.scale) {
          b.chargeTimer = 0;
          this.damagePlayer(Math.round(b.def.damage * 1.42), `${b.def.name} Charge`);
          this.screenShake = Math.max(this.screenShake, 0.34);
        }
      } else {
        const desiredDist = b.def.attackRange * 0.78;
        if (dist > desiredDist) {
          const step = b.def.speed * speedMult * dt;
          b.pos.x += (dx / dist) * step;
          b.pos.z += (dz / dist) * step;
          movingSpeedRatio = b.phase >= 2 ? 1.05 : 0.78;
        } else {
          // Relentless tactical arena strafe around player/raft
          const strafeSign = b.phase % 2 === 0 ? -1 : 1;
          const perpX = (-dz / dist) * strafeSign;
          const perpZ = (dx / dist) * strafeSign;
          b.pos.x += perpX * b.def.speed * 0.66 * speedMult * dt;
          b.pos.z += perpZ * b.def.speed * 0.66 * speedMult * dt;
          movingSpeedRatio = 0.56;
        }
      }

      // Prevent boss from ever clipping inside island shorelines — steer smoothly along open water
      const hitIsland = this.worldStreamer.resolveBossIslandCollision(b.pos, 8 + b.def.scale * 3.5);
      if (hitIsland && b.chargeTimer > 0) {
        b.chargeTimer = 0;
      }

      // Keep boss within a sane tether of its arena so it never drifts away or gets stuck
      const arenaDx = b.pos.x - b.arena.center.x;
      const arenaDz = b.pos.z - b.arena.center.z;
      const arenaDist = Math.hypot(arenaDx, arenaDz);
      if (arenaDist > b.arena.radius * 1.35) {
        b.arena.center.lerp(b.pos, dt * 0.45);
        this.worldStreamer.resolveBossIslandCollision(b.arena.center, b.arena.radius + 8);
        b.arena.group.position.set(b.arena.center.x, 0, b.arena.center.z);
      }
    }

    const wy = sampleWaveHeight(b.pos.x, b.pos.z, this.elapsed, this.stormFactor);
    b.pos.y = wy - 0.1;
    b.mesh.position.copy(b.pos);
    b.mesh.rotation.y = b.yaw;

    b.animState.speedRatio = movingSpeedRatio;
    if (b.animState.action === 'idle' && movingSpeedRatio > 0.15) {
      b.animState.action = movingSpeedRatio > 0.85 ? 'run' : 'walk';
    }
    animateBrobloxBoss(b.rig, b.animState, dt, this.elapsed);

    // Modular Reactive Boss AI Ability Rotation — fierce, punishing raid cadence!
    if (!lockedInAnim && b.chargeTimer <= 0) {
      b.attackTimer -= dt;
      if (b.attackTimer <= 0 && dist < 72) {
        const specs = b.def.blueprint.abilitySpecs;
        const chosen = specs[b.abilityIndex % specs.length];
        b.abilityIndex++;
        b.attackTimer = Math.max(0.95, chosen.cooldown / (speedMult * 1.26));

        const ap = b.def.blueprint.audioProfile;
        const origin = b.pos.clone().add(new THREE.Vector3(0, 2.3 * b.def.scale, 0));
        const dirToPlayer = this.playerPos.clone().add(new THREE.Vector3(0, 1.0, 0)).sub(origin).normalize();

        if (chosen.kind === 'melee_slam' && dist < chosen.range + 5.5) {
          b.animState.action = 'attack_melee';
          b.animState.actionDuration = 0.88;
          b.animState.actionTimer = 0.88;
          b.telegraphText = `${b.def.name}: ${chosen.name}!`;
          b.telegraphTimer = 1.25;
          this.audio.playBossCue(ap.basePitch, ap.timbre, 'attack');
          this.damagePlayer(Math.round(b.def.damage * chosen.damageMult * 1.18), `${b.def.name} (${chosen.name})`);
          this.screenShake = Math.max(this.screenShake, 0.28);
        } else if (chosen.kind === 'charge_dash' && dist < chosen.range + 22) {
          b.animState.action = 'attack_special';
          b.animState.actionDuration = 1.05;
          b.animState.actionTimer = 1.05;
          b.chargeTimer = 1.0;
          const spd = b.def.speed * 2.85 * speedMult;
          b.chargeVel.set((dx / dist) * spd, 0, (dz / dist) * spd);
          b.telegraphText = `INCOMING CHARGE: ${chosen.name}!`;
          b.telegraphTimer = 1.4;
          this.audio.playBossCue(ap.basePitch, ap.timbre, 'special');
        } else if (chosen.kind === 'aoe_shockwave') {
          b.animState.action = 'attack_special';
          b.animState.actionDuration = 1.15;
          b.animState.actionTimer = 1.15;
          b.arena.hazardActive = true;
          b.arena.hazardProgress = 0;
          b.arena.hazardMaxRadius = Math.max(26, chosen.range + 6);
          b.shockwaveHitDone = false;
          b.telegraphText = `SHOCKWAVE: ${chosen.name} — Jump or Evade!`;
          b.telegraphTimer = 1.7;
          this.audio.playBossCue(ap.basePitch, ap.timbre, 'special');
          this.screenShake = Math.max(this.screenShake, 0.26);
        } else if (chosen.kind === 'shield_block') {
          b.animState.action = 'block';
          b.animState.actionDuration = 2.4;
          b.animState.actionTimer = 2.4;
          b.telegraphText = `${b.def.name} raised ${chosen.name} (68% Damage Reduced)`;
          b.telegraphTimer = 2.1;
          this.audio.playBossCue(ap.basePitch, ap.timbre, 'attack');
        } else {
          // Heavy fanned projectile barrage or beam sweep
          b.animState.action = 'attack_ranged';
          b.animState.actionDuration = 0.8;
          b.animState.actionTimer = 0.8;
          b.telegraphText = `${b.def.name}: ${chosen.name}!`;
          b.telegraphTimer = 1.3;
          const shots = chosen.kind === 'beam_sweep' ? 3 + b.phase : Math.min(6, b.phase + 2);
          for (let s = 0; s < shots; s++) {
            const spread = (s - (shots - 1) / 2) * (chosen.kind === 'beam_sweep' ? 0.12 : 0.16);
            const dVec = dirToPlayer.clone().applyAxisAngle(_up, spread);
            this.spawnProjectile(
              origin,
              dVec,
              29 + b.phase * 5.2,
              Math.round(b.def.damage * chosen.damageMult),
              'enemy',
              b.def.name,
              chosen.name,
              true,
            );
          }
          this.audio.playBossCue(ap.basePitch, ap.timbre, 'attack');
        }
      }
    }
  }

  // ==================== PIRATE SHIP RAIDS ====================

  public triggerPirateRaid() {
    if (this.mode === 'tdm') return;
    this.clearPirateRaid();
    this.pirateShipMesh = buildPirateShipMesh(this.mats);
    const angle = Math.random() * Math.PI * 2;
    this.pirateShipPos.set(
      this.raftPos.x + Math.cos(angle) * 62,
      0,
      this.raftPos.z + Math.sin(angle) * 62,
    );
    this.pirateShipMesh.position.copy(this.pirateShipPos);
    this.scene.add(this.pirateShipMesh);
    this.pirateShipHp = 260;
    this.pirateShipActive = true;
    this.pirateAlert = 'PIRATE WARSHIP APPROACHING! Defend your raft!';
    this.audio.playPirateHorn();
    this.audio.setCombatIntensity(0.75);
    this.showToast('Lookout: Pirate ship spotted off the beam! Prepare to repel boarders!');
    this.pushHudNow();
  }

  private clearPirateRaid() {
    if (this.pirateShipMesh) {
      this.scene.remove(this.pirateShipMesh);
      this.pirateShipMesh = null;
    }
    for (const p of this.pirates) this.scene.remove(p.mesh);
    this.pirates = [];
    this.pirateShipActive = false;
    this.pirateAlert = null;
    if (!this.activeBoss && !this.activeMonumentBoss) this.audio.setCombatIntensity(0);
  }

  // ==================== OCEAN MONUMENT RARE BOSSES ====================

  private updateMonumentBosses(dt: number) {
    const bosses = this.worldStreamer.getLoadedMonumentBosses();
    let closestEngaged: MonumentBossActor | null = null;
    let closestDist = Infinity;

    for (const boss of bosses) {
      if (!boss.alive) continue;
      const distPlayer = boss.pos.distanceTo(this.playerPos);

      // Wake monument guardian when player docks at the pier or enters the grand hall
      if (!boss.engaged && distPlayer < 30) {
        boss.engaged = true;
        this.audio.playBossRoar();
        this.audio.setCombatIntensity(0.85);
        this.showToast(
          `${boss.name} awakens inside ${boss.arenaName}! Defeat it to claim ${boss.spec.dropWeaponName}!`,
        );
        this.pushHudNow();
      } else if (boss.engaged && distPlayer > 56) {
        // Player sailed away — disengage cleanly and regenerate slightly at home dais
        boss.engaged = false;
        boss.telegraphText = null;
        boss.pos.lerp(boss.homePos, Math.min(1, dt * 2.5));
        boss.mesh.position.copy(boss.pos);
        continue;
      }

      // Animate core, aura ring & limbs smoothly
      boss.animPhase += dt * (boss.engaged ? (boss.phase >= 2 ? 4.8 : 3.4) : 1.8);
      const aura = boss.mesh.getObjectByName('aura_ring');
      if (aura) aura.rotation.z = boss.animPhase * 0.7;
      const core = boss.mesh.getObjectByName('boss_core');
      if (core) core.rotation.y = boss.animPhase * 1.4;
      const armL = boss.mesh.getObjectByName('arm_l');
      const armR = boss.mesh.getObjectByName('arm_r');
      const head = boss.mesh.getObjectByName('head');

      if (boss.hitFlash > 0) {
        boss.hitFlash = Math.max(0, boss.hitFlash - dt);
        const s = boss.spec.scale * (1 + boss.hitFlash * 0.14);
        boss.mesh.scale.setScalar(s);
      } else {
        boss.mesh.scale.setScalar(boss.spec.scale);
      }

      // Status effects from unique journey weapons (Frostbite chill & Magma burn)
      if (boss.slowTimer > 0) boss.slowTimer = Math.max(0, boss.slowTimer - dt);
      if (boss.burnTimer > 0) {
        boss.burnTimer = Math.max(0, boss.burnTimer - dt);
        boss.burnTick -= dt;
        if (boss.burnTick <= 0) {
          boss.burnTick = 0.7;
          this.spawnBurst(boss.pos.clone().add(new THREE.Vector3(0, 2.2, 0)), 0xff6b00, 5);
          this.damageMonumentBoss(boss, 18, 'magma_burn');
          if (!boss.alive) continue;
        }
      }

      if (!boss.engaged) {
        // Regal idle breathing atop the central monument dais
        boss.mesh.position.set(boss.pos.x, boss.homePos.y + Math.sin(boss.animPhase) * 0.08, boss.pos.z);
        if (armR) armR.rotation.x = Math.sin(boss.animPhase * 0.8) * 0.12 - 0.15;
        if (armL) armL.rotation.x = -Math.sin(boss.animPhase * 0.8) * 0.1;
        continue;
      }

      if (distPlayer < closestDist) {
        closestDist = distPlayer;
        closestEngaged = boss;
      }

      // Turn to face player
      const dx = this.playerPos.x - boss.pos.x;
      const dz = this.playerPos.z - boss.pos.z;
      const targetYaw = Math.atan2(dx, dz);
      boss.yaw = targetYaw;
      boss.mesh.rotation.y = boss.yaw;

      // Move smoothly inside the vaulted chamber (clamped within 12.6m of arena center so boss never falls off!)
      const slowMult = boss.slowTimer > 0 ? 0.55 : 1.0;
      const phaseMult = boss.phase >= 2 ? 1.24 : 1.0;
      const horizDist = Math.hypot(dx, dz);
      if (horizDist > 3.6) {
        const moveSpd = boss.spec.moveSpeed * slowMult * phaseMult;
        const stepX = (dx / horizDist) * moveSpd * dt;
        const stepZ = (dz / horizDist) * moveSpd * dt;
        const candX = boss.pos.x + stepX;
        const candZ = boss.pos.z + stepZ;
        const fromHome = Math.hypot(candX - boss.homePos.x, candZ - boss.homePos.z);
        if (fromHome <= 12.6) {
          boss.pos.x = candX;
          boss.pos.z = candZ;
        } else {
          const pullAng = Math.atan2(candZ - boss.homePos.z, candX - boss.homePos.x);
          boss.pos.x = boss.homePos.x + Math.cos(pullAng) * 12.6;
          boss.pos.z = boss.homePos.z + Math.sin(pullAng) * 12.6;
        }
      }

      // Keep boss seated cleanly on the monument chamber floor / dais
      const arenaFloorY = this.worldStreamer.getStructureFloorHeightAt(boss.pos.x, boss.pos.y + 1.8, boss.pos.z);
      boss.pos.y = arenaFloorY > 1.5 ? arenaFloorY : boss.homePos.y;
      boss.mesh.position.set(
        boss.pos.x,
        boss.pos.y + (boss.kind === 'abyssal_cathedral' ? 0.25 + Math.sin(boss.animPhase * 1.6) * 0.22 : 0),
        boss.pos.z,
      );

      // Limb animations
      const swinging = boss.telegraphTimer > 0;
      if (armR) armR.rotation.x = swinging ? -1.45 - Math.sin(boss.animPhase * 6) * 0.25 : Math.sin(boss.animPhase) * 0.45 - 0.35;
      if (armL) armL.rotation.x = swinging ? -0.9 : -Math.sin(boss.animPhase) * 0.4;
      if (head) head.rotation.z = Math.sin(boss.animPhase * 0.6) * 0.06;

      // Combat attacks & telegraphs
      boss.attackCooldown = Math.max(0, boss.attackCooldown - dt * phaseMult);
      boss.specialCooldown = Math.max(0, boss.specialCooldown - dt * phaseMult);
      if (boss.telegraphTimer > 0) {
        boss.telegraphTimer = Math.max(0, boss.telegraphTimer - dt);
        if (boss.telegraphTimer <= 0) {
          // Execute telegraphed attack!
          boss.telegraphText = null;
          if (horizDist < 5.4 && Math.abs(this.playerPos.y - (boss.pos.y + 1.5)) < 4.0) {
            this.damagePlayer(boss.damage, boss.name);
            this.screenShake = Math.max(this.screenShake, 0.22);
            this.spawnBurst(this.playerPos.clone(), boss.spec.accentHex, 14);
          } else {
            // Elemental bolt volley aimed at player
            const shotCount = boss.phase >= 2 ? 3 : 2;
            const muzzlePos = boss.pos.clone().add(new THREE.Vector3(0, 2.6 * boss.spec.scale * 0.7, 0));
            const baseDir = this.playerPos.clone().sub(muzzlePos).normalize();
            for (let si = 0; si < shotCount; si++) {
              const spreadYaw = (si - (shotCount - 1) * 0.5) * 0.14;
              const c = Math.cos(spreadYaw);
              const s = Math.sin(spreadYaw);
              const dVec = new THREE.Vector3(
                baseDir.x * c - baseDir.z * s,
                baseDir.y + 0.04,
                baseDir.x * s + baseDir.z * c,
              ).normalize();
              this.spawnProjectile(
                muzzlePos,
                dVec,
                boss.phase >= 2 ? 34 : 28,
                Math.round(boss.damage * 0.78),
                'enemy',
                boss.name,
                boss.spec.attackNames[2],
                boss.kind === 'pirate_fortress' || boss.kind === 'obsidian_sanctum',
              );
            }
            this.spawnBurst(muzzlePos, boss.spec.glowHex, 10);
          }
          boss.attackCooldown = boss.phase >= 2 ? 1.85 : 2.55;
        }
      } else if (boss.attackCooldown <= 0 && distPlayer < 34) {
        boss.telegraphTimer = 0.65;
        const atkName = horizDist < 5.4 ? boss.spec.attackNames[0] : boss.spec.attackNames[2];
        boss.telegraphText = `Incoming: ${atkName}!`;
        this.spawnBurst(boss.pos.clone().add(new THREE.Vector3(0, 2.8, 0)), boss.spec.glowHex, 8);
      }
    }

    this.activeMonumentBoss = closestEngaged;
  }

  private damageMonumentBoss(boss: MonumentBossActor, rawDamage: number, weaponId: string) {
    if (!boss.alive) return;
    let dmg = rawDamage;
    // Weakness bonus (+35%)
    const isSpear = weaponId.includes('spear') || weaponId.includes('trident') || weaponId.includes('glaive') || weaponId.includes('halberd');
    const isBlade = weaponId.includes('cutlass') || weaponId.includes('cleaver') || weaponId.includes('blade') || weaponId.includes('scythe');
    const isFirearm = Boolean(ITEMS[weaponId]?.ammoType) || weaponId === 'sunfire_lance' || weaponId === 'frostbite_bow';
    if (
      (boss.spec.weakness === 'spear' && isSpear) ||
      (boss.spec.weakness === 'blade' && isBlade) ||
      (boss.spec.weakness === 'firearm' && isFirearm)
    ) {
      dmg = Math.round(dmg * 1.35);
    }

    boss.engaged = true;
    boss.hp = Math.max(0, boss.hp - dmg);
    boss.hitFlash = 0.22;
    this.audio.playHit();
    this.spawnBurst(boss.pos.clone().add(new THREE.Vector3(0, 2.2, 0)), boss.spec.glowHex, 10);

    // Apply Unique Journey Weapon Perks on hit!
    if (weaponId === 'tidebreaker_glaive') {
      this.hp = Math.min(100, this.hp + 4);
      this.thirst = Math.min(100, this.thirst + 6);
    } else if (weaponId === 'frostbite_bow') {
      boss.slowTimer = 3.5;
    } else if (weaponId === 'magma_cleaver') {
      boss.burnTimer = 4.2;
      boss.burnTick = 0.5;
    }

    // Trigger Phase 2 Enrage at 50% HP
    if (boss.hp > 0 && boss.phase === 1 && boss.hp <= boss.maxHp * 0.5) {
      boss.phase = 2;
      boss.telegraphText = `Phase 2: ${boss.spec.attackNames[1]}!`;
      this.audio.playBossRoar();
      this.screenShake = 0.28;
      this.spawnBurst(boss.pos.clone().add(new THREE.Vector3(0, 2.4, 0)), boss.spec.accentHex, 24);
      this.showToast(`${boss.name} enters Phase 2 — Enraged!`);
    }

    if (boss.hp <= 0) {
      const deathPos = boss.pos.clone().add(new THREE.Vector3(0, 2.2, 0));
      this.worldStreamer.markMonumentConquered(boss.monumentId);
      if (this.activeMonumentBoss?.monumentId === boss.monumentId) {
        this.activeMonumentBoss = null;
      }
      this.audio.playVictoryFanfare();
      this.audio.playBossRewardDrop();
      this.spawnBurst(deathPos, 0xffd166, 32);
      this.spawnBurst(deathPos, boss.spec.glowHex, 24);

      const coinReward = 160 + boss.tier * 55;
      const metalReward = 3 + boss.tier;
      this.coins += coinReward;
      this.grantUniqueRewardItem(boss.spec.dropWeaponId);
      this.addItem('metal', metalReward);
      this.addItem('boss_essence', 2);
      this.addItem('medkit', 1);
      this.advanceQuest('q_boss', 1);
      crazyGames.triggerHappytime();
      if (!this.activeBoss && !this.pirateShipActive) this.audio.setCombatIntensity(0);
      this.showToast(
        `MONUMENT CONQUERED! Vanquished ${boss.name} — Claimed UNIQUE ${boss.spec.dropWeaponName}, +${coinReward}g & ${metalReward} Metal!`,
      );
    }

    this.pushHudNow();
  }

  private spawnBoardingPirates() {
    const foundations = this.getFoundationBlocks();
    const count = 3;
    for (let i = 0; i < count; i++) {
      const mesh = buildHumanoidMesh({
        skinColor: '#d4a373',
        outfitColor: i === 0 ? '#780000' : '#2b2d42',
        hatColor: '#1a1820',
        isPirate: true,
        mats: this.mats,
      });
      // Spawn directly onto existing raft foundation tiles so pirates never appear floating in air
      const tile = foundations.length > 0 ? foundations[i % foundations.length] : { gx: 0, gz: 0 };
      const localPos = new THREE.Vector3(tile.gx * RAFT_TILE_SIZE, 0.24, tile.gz * RAFT_TILE_SIZE);
      this.raftGroup.localToWorld(localPos);
      mesh.position.copy(localPos);
      this.scene.add(mesh);
      this.pirates.push({
        id: `pir-${Date.now()}-${i}`,
        mesh,
        hp: i === 0 ? 85 : 55,
        maxHp: i === 0 ? 85 : 55,
        pos: localPos.clone(),
        knockVel: new THREE.Vector3(),
        localOffset: new THREE.Vector2((i - 1) * 2.0, 2.2),
        onRaft: true,
        attackCd: 1.5 + i * 0.4,
      });
    }
    this.audio.playPirateShout();
    this.pirateAlert = 'PIRATES BOARDED THE RAFT! Fight them off!';
  }

  private updatePirates(dt: number) {
    if (this.mode === 'tdm') return;
    if (!this.pirateShipActive && this.mode === 'survival') {
      this.pirateRaidTimer -= dt;
      if (this.pirateRaidTimer <= 0) {
        this.pirateRaidTimer = 180 + Math.random() * 90;
        this.triggerPirateRaid();
      }
      return;
    }

    if (this.pirateShipActive && this.pirateShipMesh) {
      const dx = this.raftPos.x - this.pirateShipPos.x;
      const dz = this.raftPos.z - this.pirateShipPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 19) {
        this.pirateShipPos.x += (dx / dist) * 5.2 * dt;
        this.pirateShipPos.z += (dz / dist) * 5.2 * dt;
        this.pirateShipMesh.rotation.y = Math.atan2(dx, dz);
      } else if (this.pirates.length === 0) {
        this.spawnBoardingPirates();
      }
      const wy = sampleWaveHeight(this.pirateShipPos.x, this.pirateShipPos.z, this.elapsed, this.stormFactor);
      this.pirateShipMesh.position.set(this.pirateShipPos.x, wy - 0.25, this.pirateShipPos.z);
      this.pirateShipMesh.rotation.z = Math.sin(this.elapsed * 1.45) * (0.05 + this.stormFactor * 0.06);
      this.pirateShipMesh.rotation.x = Math.cos(this.elapsed * 1.15) * (0.03 + this.stormFactor * 0.04);
    }

    for (let i = this.pirates.length - 1; i >= 0; i--) {
      const p = this.pirates[i];
      // Integrate knockback physics impulse
      p.pos.addScaledVector(p.knockVel, dt);
      p.knockVel.multiplyScalar(Math.max(0, 1 - 6.5 * dt));

      const dx = this.playerPos.x - p.pos.x;
      const dz = this.playerPos.z - p.pos.z;
      const dist = Math.hypot(dx, dz);
      const overRaft = this.isPointOverRaft(p.pos.x, p.pos.z);
      const terrainH = this.worldStreamer.getTerrainHeightAt(p.pos.x, p.pos.z);
      const moveSpeed = overRaft || terrainH > 0.2 ? 3.6 : 2.1;

      if (dist > 2.2) {
        p.pos.x += (dx / dist) * moveSpeed * dt;
        p.pos.z += (dz / dist) * moveSpeed * dt;
      }

      const wy = sampleWaveHeight(p.pos.x, p.pos.z, this.elapsed, this.stormFactor);
      // Ground pirates onto raft deck, island terrain, or realistically submerged swimming in water (NEVER floating in air!)
      if (overRaft) {
        p.pos.y = this.raftPos.y + 0.24;
      } else if (terrainH > wy - 0.15) {
        p.pos.y = terrainH - 0.04;
      } else {
        p.pos.y = wy - 0.85;
      }

      p.mesh.position.copy(p.pos);
      p.mesh.rotation.y = Math.atan2(dx, dz);

      const moving = dist > 2.3;
      const sw = moving ? Math.sin(this.elapsed * 10 + i * 1.7) * 0.56 : 0;
      const ll = p.mesh.getObjectByName('leg_l');
      const lr = p.mesh.getObjectByName('leg_r');
      const al = p.mesh.getObjectByName('arm_l');
      const ar = p.mesh.getObjectByName('arm_r');
      const torso = p.mesh.getObjectByName('torso');
      const head = p.mesh.getObjectByName('head');
      if (ll) ll.rotation.x = sw;
      if (lr) lr.rotation.x = -sw;
      if (al) al.rotation.x = -sw * 0.65 - 0.25;
      if (torso) {
        torso.rotation.x = moving ? 0.14 : 0.06;
        torso.rotation.y = -sw * 0.18;
      }
      if (head) head.rotation.y = Math.sin(this.elapsed * 3.1 + i) * 0.14;

      // Cutlass slash windup & swing animation when closing in
      const slashAnim = p.attackCd > 1.7 ? -2.1 + (2.2 - p.attackCd) * 4.4 : -0.75 + Math.sin(this.elapsed * 5 + i) * 0.22;
      if (ar) ar.rotation.x = dist < 4.2 ? slashAnim : -0.55 + sw * 0.5;

      p.attackCd -= dt;
      if (p.attackCd <= 0 && dist < 16) {
        p.attackCd = 2.2;
        if (dist < 3.2) {
          this.damagePlayer(9, 'Pirate Raider');
        } else {
          const origin = p.pos.clone().add(new THREE.Vector3(0, 1.4, 0));
          const dir = this.playerPos.clone().add(new THREE.Vector3(0, 1.2, 0)).sub(origin).normalize();
          this.spawnProjectile(origin, dir, 30, 8, 'enemy', 'Pirate Gunner', 'Flintlock');
        }
      }
    }
  }

  // ==================== TEAM DEATHMATCH 5V5 ====================

  private clearTDMArena() {
    while (this.tdmGroup.children.length > 0) {
      this.tdmGroup.remove(this.tdmGroup.children[0]);
    }
    this.tdmBots = [];
    this.tdmState = null;
  }

  private setupTDMArena() {
    this.clearTDMArena();
    this.clearRaftBlocks();
    this.worldStreamer.clearAll();
    this.sharkMesh.visible = false;

    // Build two opposing floating fortresses connected by timber bridges + central contest platform
    const addDeck = (x: number, y: number, z: number, w: number, h: number, d: number, mat: THREE.Material) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.receiveShadow = true;
      m.castShadow = true;
      this.tdmGroup.add(m);
    };

    const blueMat = new THREE.MeshStandardMaterial({ color: 0x1d6fa5, roughness: 0.65 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xa62c2b, roughness: 0.65 });

    // Blue Fortress (z = -24)
    addDeck(0, 0.2, -24, 18, 0.6, 12, this.mats.raftPlank);
    addDeck(-6, 1.4, -20, 4, 1.8, 0.6, blueMat);
    addDeck(6, 1.4, -20, 4, 1.8, 0.6, blueMat);

    // Red Fortress (z = +24)
    addDeck(0, 0.2, 24, 18, 0.6, 12, this.mats.raftPlank);
    addDeck(-6, 1.4, 20, 4, 1.8, 0.6, redMat);
    addDeck(6, 1.4, 20, 4, 1.8, 0.6, redMat);

    // Three bridges + central combat deck
    addDeck(0, 0.2, 0, 14, 0.6, 14, this.mats.raftPlank);
    addDeck(0, 0.2, -13, 4.5, 0.5, 13, this.mats.darkWood);
    addDeck(0, 0.2, 13, 4.5, 0.5, 13, this.mats.darkWood);
    addDeck(-11, 0.2, 0, 3.2, 0.5, 38, this.mats.darkWood);
    addDeck(11, 0.2, 0, 3.2, 0.5, 38, this.mats.darkWood);

    // Cover crates on central deck
    addDeck(-4, 1.1, -3, 2, 1.4, 2, this.mats.crateWood);
    addDeck(4, 1.1, 3, 2, 1.4, 2, this.mats.crateWood);
    addDeck(0, 1.2, 0, 2.4, 1.6, 2.4, this.mats.barrelWood);

    this.tdmState = {
      blueScore: 0,
      redScore: 0,
      scoreLimit: 25,
      timeRemaining: 300,
      playerTeam: 'blue',
      playerKills: 0,
      playerDeaths: 0,
      respawnTimer: 0,
      matchOver: false,
      winner: null,
      killFeed: [],
      loadout: 'corsair',
    };

    this.applyTDMLoadout('corsair');
    this.playerPos.set(0, 2.1, -24);
    this.playerYaw = Math.PI; // Facing +Z toward Red Fortress

    // Spawn 4 Blue allied bots + 5 Red enemy bots (True 5v5!)
    const blueNames = ['Vance', 'Kira', 'Bram', 'Sora'];
    const redNames = ['Blackbeard', 'Vex', 'Rico', 'Scarlett', 'Krag'];

    blueNames.forEach((name, i) => this.spawnTDMBot(`bot-b-${i}`, name, 'blue', (i - 1.5) * 3.5, -22));
    redNames.forEach((name, i) => this.spawnTDMBot(`bot-r-${i}`, name, 'red', (i - 2) * 3.2, 22));
    this.showToast('5v5 Team Deathmatch: Azure Fleet vs Crimson Corsairs — First to 25!');
  }

  public applyTDMLoadout(loadout: 'corsair' | 'sharpshooter' | 'breacher') {
    if (this.tdmState) this.tdmState.loadout = loadout;
    this.hotbar = new Array(9).fill(null);
    if (loadout === 'corsair') {
      this.hotbar[0] = { itemId: 'repeater_carbine', count: 1, ammo: 10 };
      this.hotbar[1] = { itemId: 'twin_pistols', count: 1, ammo: 12 };
      this.hotbar[2] = { itemId: 'cutlass', count: 1 };
      this.hotbar[3] = { itemId: 'medkit', count: 2 };
    } else if (loadout === 'sharpshooter') {
      this.hotbar[0] = { itemId: 'musket', count: 1, ammo: 6 };
      this.hotbar[1] = { itemId: 'flintlock', count: 1, ammo: 8 };
      this.hotbar[2] = { itemId: 'medkit', count: 1 };
    } else {
      this.hotbar[0] = { itemId: 'blunderbuss', count: 1, ammo: 5 };
      this.hotbar[1] = { itemId: 'twin_pistols', count: 1, ammo: 12 };
      this.hotbar[2] = { itemId: 'iron_spear', count: 1 };
      this.hotbar[3] = { itemId: 'medkit', count: 2 };
    }
    this.addItem('bullet', 64);
    this.hotbarIndex = 0;
    this.refreshViewmodel();
    this.pushHudNow();
  }

  public rematchTDM() {
    this.setupTDMArena();
    this.pushHudNow();
    this.cb.onRequestMidgameAd?.();
  }

  private spawnTDMBot(id: string, name: string, team: 'blue' | 'red', x: number, z: number) {
    const mesh = buildHumanoidMesh({
      skinColor: '#d9a782',
      outfitColor: team === 'blue' ? '#1e88e5' : '#d62828',
      hatColor: team === 'blue' ? '#0d3b66' : '#590d22',
      isPirate: team === 'red',
      mats: this.mats,
    });
    mesh.position.set(x, 0.5, z);
    this.tdmGroup.add(mesh);
    this.tdmBots.push({
      id,
      name,
      team,
      mesh,
      pos: new THREE.Vector3(x, 0.5, z),
      yaw: team === 'blue' ? 0 : Math.PI,
      hp: 100,
      maxHp: 100,
      fireCd: 1 + Math.random() * 1.4,
      respawnTimer: 0,
      strafeDir: Math.random() > 0.5 ? 1 : -1,
      strafeTimer: 2,
    });
  }

  private updateTDM(dt: number) {
    const st = this.tdmState;
    if (!st || st.matchOver) return;

    st.timeRemaining = Math.max(0, st.timeRemaining - dt);
    if (st.timeRemaining <= 0) {
      st.matchOver = true;
      st.winner = st.blueScore > st.redScore ? 'blue' : st.redScore > st.blueScore ? 'red' : 'draw';
      if (st.winner === st.playerTeam) {
        crazyGames.triggerHappytime();
      }
      this.exitPointerLock();
      this.pushHudNow();
      return;
    }

    if (st.respawnTimer > 0) {
      st.respawnTimer = Math.max(0, st.respawnTimer - dt);
      if (st.respawnTimer === 0) {
        this.hp = 100;
        this.playerPos.set((Math.random() - 0.5) * 8, 2.2, st.playerTeam === 'blue' ? -24 : 24);
        this.playerYaw = st.playerTeam === 'blue' ? Math.PI : 0;
      }
    }

    for (const bot of this.tdmBots) {
      if (bot.respawnTimer > 0) {
        bot.respawnTimer -= dt;
        bot.mesh.visible = false;
        if (bot.respawnTimer <= 0) {
          bot.hp = 100;
          bot.pos.set((Math.random() - 0.5) * 10, 0.5, bot.team === 'blue' ? -23 : 23);
          bot.mesh.visible = true;
        }
        continue;
      }

      // Find nearest living opponent (bot or player)
      let targetPos: THREE.Vector3 | null = null;
      let bestD = 999;
      if (bot.team !== st.playerTeam && st.respawnTimer <= 0) {
        const d = bot.pos.distanceTo(this.playerPos);
        if (d < bestD) {
          bestD = d;
          targetPos = this.playerPos;
        }
      }
      for (const other of this.tdmBots) {
        if (other.team === bot.team || other.respawnTimer > 0) continue;
        const d = bot.pos.distanceTo(other.pos);
        if (d < bestD) {
          bestD = d;
          targetPos = other.pos;
        }
      }

      bot.strafeTimer -= dt;
      if (bot.strafeTimer <= 0) {
        bot.strafeTimer = 1.6 + Math.random() * 1.8;
        bot.strafeDir *= -1;
      }

      if (targetPos) {
        const dx = targetPos.x - bot.pos.x;
        const dz = targetPos.z - bot.pos.z;
        const dist = Math.hypot(dx, dz) || 1;
        bot.yaw = Math.atan2(dx, dz);

        // Move toward center lanes and strafe ONLY across actual TDM platforms & bridges (never floating over water!)
        const moveX = (dist > 14 ? dx / dist : (-dz / dist) * bot.strafeDir) * 3.8 * dt;
        const moveZ = (dist > 14 ? dz / dist : (dx / dist) * bot.strafeDir * 0.4) * 3.8 * dt;
        const nx = THREE.MathUtils.clamp(bot.pos.x + moveX, -12.0, 12.0);
        const nz = THREE.MathUtils.clamp(bot.pos.z + moveZ, -27.5, 27.5);
        if (this.isOverTDMDeck(nx, nz)) {
          bot.pos.x = nx;
          bot.pos.z = nz;
        } else if (this.isOverTDMDeck(bot.pos.x, nz)) {
          bot.pos.z = nz;
          bot.strafeDir *= -1;
        } else if (this.isOverTDMDeck(nx, bot.pos.z)) {
          bot.pos.x = nx;
        } else {
          // Guide back toward center bridge lane
          bot.pos.x = THREE.MathUtils.damp(bot.pos.x, 0, 4, dt);
        }
        bot.pos.y = 0.5;

        bot.fireCd -= dt;
        if (bot.fireCd <= 0 && dist < 38) {
          bot.fireCd = 1.15 + Math.random() * 0.9;
          const origin = bot.pos.clone().add(new THREE.Vector3(0, 1.45, 0));
          const aim = targetPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.1, 1.1, (Math.random() - 0.5) * 1.1));
          const dir = aim.sub(origin).normalize();
          this.spawnProjectile(origin, dir, 48, 22, bot.team, bot.name, 'Flintlock');
        }
      }

      bot.mesh.position.copy(bot.pos);
      bot.mesh.rotation.y = bot.yaw;
      const swing = Math.sin(this.elapsed * 8 + bot.pos.x) * 0.45;
      const ll = bot.mesh.getObjectByName('leg_l');
      const lr = bot.mesh.getObjectByName('leg_r');
      if (ll) ll.rotation.x = swing;
      if (lr) lr.rotation.x = -swing;
    }
  }

  private recordTDMKill(killer: string, killerTeam: 'blue' | 'red', victim: string, victimTeam: 'blue' | 'red', weapon: string) {
    const st = this.tdmState;
    if (!st || st.matchOver) return;
    if (killerTeam === 'blue') st.blueScore++;
    else st.redScore++;
    st.killFeed.unshift({
      id: `kf-${Date.now()}-${Math.random()}`,
      killer,
      killerTeam,
      victim,
      victimTeam,
      weapon,
      ts: Date.now(),
    });
    if (st.killFeed.length > 5) st.killFeed.pop();
    if (st.blueScore >= st.scoreLimit || st.redScore >= st.scoreLimit) {
      st.matchOver = true;
      st.winner = st.blueScore >= st.scoreLimit ? 'blue' : 'red';
      if (st.winner === st.playerTeam) {
        crazyGames.triggerHappytime();
      }
      this.exitPointerLock();
    }
    this.pushHudNow();
  }

  // ==================== COMBAT, HOOK, FISHING, INTERACTION ====================

  public triggerPrimaryAction() {
    if (this.screen !== 'playing' || this.paused || this.modalOpen) return;
    if (this.mode === 'tdm' && this.tdmState && (this.tdmState.respawnTimer > 0 || this.tdmState.matchOver)) return;
    this.audio.unlock();

    const held = this.hotbar[this.hotbarIndex];
    if (!held) {
      // Allow bare-hand tree chopping on islands even with an empty slot
      if (this.actionCooldown <= 0 && this.mode !== 'tdm') {
        this.actionCooldown = 0.44;
        this.swingAnim = 1;
        this.audio.playSwing();
        this.tryChopAimedTree(20, 4.6);
      }
      return;
    }
    const def = ITEMS[held.itemId];
    if (!def) return;

    // 1. Grappling Hook
    if (def.id === 'hook' || def.id === 'hook_iron') {
      if (this.hookState === 'idle') {
        this.castGrapplingHook(def.range ?? 34);
      } else {
        this.hookState = 'reeling';
        this.audio.playRopePull();
      }
      return;
    }

    // 1b. Woodcutting Axe — fells island trees rapidly and works in melee
    if (def.id === 'axe') {
      if (this.actionCooldown > 0) return;
      this.actionCooldown = 0.34;
      this.swingAnim = 1;
      this.audio.playSwing();
      if (!this.tryChopAimedTree(def.damage ?? 42, def.range ?? 5.4)) {
        this.performMeleeStrike(28, 4.6, def.id, def.name);
      }
      return;
    }

    // 2. Build Hammer
    if (def.id === 'hammer' && this.mode !== 'tdm') {
      if (this.mpRoomInfo && !this.mpRoomInfo.allowBuild && !this.mpRoomInfo.isHost) {
        this.audio.playNpcWarning();
        this.showToast('Building is currently disabled by the room host.');
        return;
      }
      this.updateBuildGhost();
      if (this.ghostTarget?.valid) {
        const piece = BUILD_PIECE_MAP[this.selectedBuildPiece];
        const propDef = this.selectedBuildPiece === 'raft_prop' ? (RAFT_PROP_MAP[this.selectedPropId] || RAFT_PROPS[0]) : null;
        const elemDef = this.selectedBuildPiece === 'base_element' ? (BASE_ELEMENT_MAP[this.selectedBaseElementId] || BASE_ELEMENTS[0]) : null;
        const buildCost = propDef ? propDef.cost : elemDef ? elemDef.cost : piece.cost;
        const placeRot = this.ghostTarget.rot;
        const targetKey = this.makeBlockKey(
          this.ghostTarget.gx,
          this.ghostTarget.gy,
          this.ghostTarget.gz,
          this.selectedBuildPiece,
          placeRot,
        );
        if (this.blocks.has(targetKey)) {
          this.showToast('A piece already occupies this raft slot.');
          return;
        }
        if (this.consumeItems(buildCost)) {
          const placed = this.placeBlockDirect(
            this.ghostTarget.gx,
            this.ghostTarget.gy,
            this.ghostTarget.gz,
            this.selectedBuildPiece,
            placeRot,
            true,
            propDef?.id,
            elemDef?.id,
          );
          if (placed) {
            if (this.isEdgeWallPiece(this.selectedBuildPiece) || this.selectedBuildPiece === 'pillar') {
              this.manualBuildRotKey = null;
            }
            this.undoStack.push({ action: 'place', block: placed });
            this.redoStack = [];
            this.audio.playBuild();
            this.swingAnim = 1;
            this.advanceQuest('q_expand', 1);
            if (this.selectedBuildPiece === 'radar_computer') {
              this.showToast('Built Raft Radar Computer! Press F on it to locate all 500 Bosses & Islands.');
            } else if (this.selectedBuildPiece === 'radar_antenna') {
              const stats = this.getRadarStats();
              this.showToast(`Built Signal Antenna #${stats.antennas}! Radar Range: ${stats.rangeMeters >= 50000 ? 'Full Archipelago' : `${stats.rangeMeters}m`}`);
            } else if (elemDef) {
              this.showToast(`Built ${elemDef.name} on your Raft!`);
            }
            this.pushHudNow();
          }
        }
      } else if (this.islandGhostTarget?.valid) {
        // Multi-story Base Building on Player Custom Islands (zero overlap, zero mid-air float!)
        const { cost: buildCost, name: buildName } = this.getActiveBuildCostAndName();
        const placed = this.customIslands.placeBaseBlock(
          this.islandGhostTarget.islandId,
          this.selectedBuildPiece,
          this.islandGhostTarget.worldX,
          this.islandGhostTarget.worldY,
          this.islandGhostTarget.worldZ,
          this.islandGhostTarget.rot,
          this.selectedBuildPiece === 'raft_prop' ? this.selectedPropId : undefined,
          this.selectedBuildPiece === 'base_element' ? this.selectedBaseElementId : undefined,
          {
            gx: this.islandGhostTarget.gx,
            gy: this.islandGhostTarget.gy,
            gz: this.islandGhostTarget.gz,
            baseY: this.islandGhostTarget.baseY,
          },
        );
        if (placed) {
          this.consumeItems(buildCost);
          this.audio.playBuild();
          this.swingAnim = 1;
          this.advanceQuest('q_expand', 1);
          const updatedIsl = this.customIslands.getById(this.islandGhostTarget.islandId);
          if (updatedIsl) this.syncCustomIslandToRoom(updatedIsl);
          this.showToast(`Built ${buildName} on ${this.islandGhostTarget.islandName} (Story ${placed.gy + 1})!`);
          this.pushHudNow();
          return;
        }
        this.showToast(this.islandGhostTarget.reason || 'Cannot build here — slot blocked or unsupported.');
      } else {
        // Fallback: allow free-form placing any of the 500 Raft Props directly onto a Player Custom Island (zero overlap!)
        if (this.selectedBuildPiece === 'raft_prop' && !this.islandGhostTarget) {
          this.camera.getWorldDirection(_forward);
          const aimX = this.playerPos.x + _forward.x * 4.2;
          const aimZ = this.playerPos.z + _forward.z * 4.2;
          const customIsl = this.customIslands.findIslandAt(aimX, aimZ, 2);
          if (customIsl && this.customIslands.getTerrainHeightAt(aimX, aimZ) > 0.15) {
            const propDef = RAFT_PROP_MAP[this.selectedPropId] || RAFT_PROPS[0];
            const placedProp = this.customIslands.placePropOnIsland(
              customIsl.id,
              propDef.id,
              aimX,
              aimZ,
              this.buildRotation,
            );
            if (placedProp) {
              this.consumeItems(propDef.cost);
              this.audio.playBuild();
              this.swingAnim = 1;
              const updatedIsl = this.customIslands.getById(customIsl.id);
              if (updatedIsl) this.syncCustomIslandToRoom(updatedIsl);
              this.showToast(`Placed ${propDef.name} on ${customIsl.name}!`);
              this.pushHudNow();
              return;
            }
          }
        }
        // Also allow chopping an island tree directly if player clicks a tree while holding the hammer
        if (this.actionCooldown <= 0 && this.tryChopAimedTree(24, 4.8)) {
          this.actionCooldown = 0.4;
          this.swingAnim = 1;
          return;
        }
        this.showToast(
          this.ghostFailReason ||
            'Aim at a valid raft grid slot or your Custom Island (green highlight). Press B to pick pieces, R to rotate.',
        );
      }
      return;
    }

    // 3. Fishing Rod & Deep-Sea Pro Rod (Fish + Raft & Electronic Radar Components!)
    if (def.id === 'fishing_rod' || def.id === 'fishing_rod_pro') {
      if (this.actionCooldown > 0) return;
      const terrainH = Math.max(
        this.worldStreamer.getTerrainHeightAt(this.playerPos.x, this.playerPos.z),
        this.customIslands.getTerrainHeightAt(this.playerPos.x, this.playerPos.z),
      );
      const onRaft = this.isPointOverRaft(this.playerPos.x, this.playerPos.z);
      const inHouse =
        Math.max(
          this.worldStreamer.getStructureFloorHeightAt(this.playerPos.x, this.playerPos.y, this.playerPos.z),
          this.customIslands.getStructureFloorHeightAt(this.playerPos.x, this.playerPos.y, this.playerPos.z),
        ) > -8;
      if ((!onRaft && terrainH > 1.8) || inHouse) {
        this.audio.playNpcWarning();
        this.showToast('Move to your raft edge, dock, or shoreline to cast your Fishing Rod!');
        return;
      }
      const isPro = def.id === 'fishing_rod_pro';
      this.actionCooldown = isPro ? 1.45 : 1.85;
      this.swingAnim = 1;
      this.audio.playFishCatch();

      // Visible splash burst on the water surface ahead of player
      this.camera.getWorldDirection(_forward);
      const splashPos = new THREE.Vector3(
        this.playerPos.x + _forward.x * 5.2,
        0.18,
        this.playerPos.z + _forward.z * 5.2,
      );
      this.spawnBurst(splashPos, 0x90e0ef, 12);

      // 1) Fish catch (always reel in a fresh ocean fish!)
      const fishRoll = Math.random();
      let fishId = 'raw_fish';
      if (fishRoll < (isPro ? 0.14 : 0.06)) {
        fishId = 'golden_koi';
        this.coins += isPro ? 40 : 25;
      } else if (fishRoll < (isPro ? 0.34 : 0.17)) {
        fishId = 'glow_squid';
      } else if (fishRoll < (isPro ? 0.66 : 0.42)) {
        fishId = 'raw_tuna';
      }
      this.addItem(fishId, 1);

      // 2) Simultaneous Raft / Electronic Radar Component haul!
      const compChance = isPro ? 0.92 : 0.72;
      let compLabel = '';
      if (Math.random() < compChance) {
        const compPool: Array<{ id: string; count: number; weight: number }> = [
          { id: 'copper_wire', count: isPro ? 2 : 1, weight: 18 },
          { id: 'circuit_board', count: 1, weight: isPro ? 15 : 10 },
          { id: 'battery_cell', count: 1, weight: isPro ? 13 : 8 },
          { id: 'radar_dish', count: 1, weight: isPro ? 11 : 7 },
          { id: 'sonar_crystal', count: 1, weight: isPro ? 8 : 4 },
          { id: 'coral_sand', count: 2, weight: 14 },
          { id: 'scrap', count: 2, weight: 14 },
          { id: 'plastic', count: 2, weight: 12 },
          { id: 'wood', count: 2, weight: 10 },
          { id: 'rope', count: 1, weight: 9 },
          { id: 'metal', count: 1, weight: isPro ? 11 : 6 },
          { id: 'repair_kit', count: 1, weight: isPro ? 6 : 3 },
        ];
        const totalW = compPool.reduce((s, e) => s + e.weight, 0);
        let r = Math.random() * totalW;
        let picked = compPool[0];
        for (const entry of compPool) {
          r -= entry.weight;
          if (r <= 0) {
            picked = entry;
            break;
          }
        }
        this.addItem(picked.id, picked.count);
        compLabel = ` + ${picked.count}x ${ITEMS[picked.id]?.name ?? picked.id}`;
      }

      const coinNote = fishId === 'golden_koi' ? ` (+${isPro ? 40 : 25}g!)` : '';
      this.showToast(`Fished ${ITEMS[fishId].name}${coinNote}${compLabel}!`);
      this.pushHudNow();
      return;
    }

    // 3b. Raft Repair Kit (patch shark-bitten & damaged raft tiles)
    if (def.id === 'repair_kit') {
      this.useRepairKit(this.hotbar, this.hotbarIndex);
      return;
    }

    // 4. Consumables
    if (def.category === 'consumable') {
      this.useConsumableAt('hotbar', this.hotbarIndex);
      return;
    }

    // 5. Weapons (Melee & Firearms)
    if (def.category === 'weapon') {
      if (this.actionCooldown > 0) return;
      this.swingAnim = 1;

      if (def.ammoType || def.id === 'frostbite_bow' || def.id === 'sunfire_lance') {
        const infiniteRelicAmmo = def.id === 'frostbite_bow' || def.id === 'sunfire_lance';
        // Upgraded high-impact firearm & relic ranged combat with ADS accuracy, muzzle flash, smoke & glowing tracers!
        if (!infiniteRelicAmmo && (held.ammo ?? 0) <= 0 && this.mode !== 'sandbox') {
          this.triggerReload();
          return;
        }
        const shotsConsumed = def.id === 'twin_pistols' ? Math.min(2, Math.max(1, held.ammo ?? 1)) : 1;
        if (!infiniteRelicAmmo && this.mode !== 'sandbox') held.ammo = Math.max(0, (held.ammo ?? 1) - shotsConsumed);

        this.actionCooldown =
          def.id === 'broadside_handcannon'
            ? 0.72
            : def.id === 'musket'
              ? 0.52
              : def.id === 'blunderbuss'
                ? 0.62
                : def.id === 'frostbite_bow'
                  ? 0.36
                  : def.id === 'sunfire_lance'
                    ? 0.34
                    : def.id === 'repeater_carbine'
                      ? 0.25
                      : def.id === 'twin_pistols'
                        ? 0.24
                        : 0.29;

        if (def.id === 'broadside_handcannon') {
          this.audio.playCannon();
        } else if (def.id === 'frostbite_bow' || def.id === 'sunfire_lance') {
          this.audio.playWeaponSpecial(def.id);
        } else {
          this.audio.playGunshot();
        }

        // Trigger crisp 3D muzzle flash & spring viewmodel kickback
        const adsMult = this.aimingDownSights ? 0.52 : 1.0;
        const recoilStrength =
          (def.id === 'broadside_handcannon'
            ? 0.09
            : def.id === 'blunderbuss'
              ? 0.072
              : def.id === 'musket'
                ? 0.044
                : def.id === 'repeater_carbine' || def.id === 'sunfire_lance'
                  ? 0.022
                  : 0.02) * adsMult;
        this.playerPitch = THREE.MathUtils.clamp(this.playerPitch + recoilStrength, -1.42, 1.42);
        this.screenShake = Math.max(
          this.screenShake,
          (def.id === 'broadside_handcannon' ? 0.26 : def.id === 'blunderbuss' ? 0.19 : 0.075) * adsMult,
        );
        this.gunRecoilZ = def.id === 'broadside_handcannon' ? 0.2 : def.id === 'blunderbuss' ? 0.16 : def.id === 'musket' ? 0.12 : 0.075;
        this.gunRecoilPitch = def.id === 'broadside_handcannon' ? 0.42 : def.id === 'blunderbuss' ? 0.34 : 0.18;

        // Position 3D muzzle flash directly at the active weapon's barrel tip
        const muzzleObj = this.viewmodelMesh?.getObjectByName('muzzle_point');
        if (muzzleObj) {
          this.muzzleFlashGroup.position.copy(muzzleObj.position);
        } else {
          this.muzzleFlashGroup.position.set(0, 0.04, -0.75);
        }
        this.muzzleFlashGroup.rotation.z = Math.random() * Math.PI;
        const flashScale = def.id === 'broadside_handcannon' ? 1.85 : def.id === 'blunderbuss' ? 1.55 : def.id === 'musket' ? 1.25 : 1.0;
        this.muzzleFlashGroup.scale.setScalar(flashScale);
        this.muzzleFlashGroup.visible = def.id !== 'frostbite_bow';
        this.muzzleFlashLight.intensity = def.id === 'broadside_handcannon' ? 8.5 : def.id === 'blunderbuss' ? 7.5 : 5.2;
        this.muzzleFlashTimer = 0.065;

        const origin = this.camera.position.clone();
        this.camera.getWorldDirection(_forward);

        // Gunpowder / frost / solar burst puff ahead of muzzle
        const smokePos = origin.clone().addScaledVector(_forward, 1.05);
        const muzzleHex =
          def.id === 'frostbite_bow'
            ? 0x90e0ef
            : def.id === 'sunfire_lance'
              ? 0xfff3b0
              : def.id === 'broadside_handcannon'
                ? 0xff9f1c
                : 0xd8e2e8;
        this.spawnBurst(smokePos, muzzleHex, def.id === 'broadside_handcannon' || def.id === 'blunderbuss' ? 8 : 4);

        // Physical recoil kickback impulse
        const kickBack = def.id === 'broadside_handcannon' ? 3.2 : def.id === 'blunderbuss' ? 2.6 : 0.55;
        this.playerVel.x -= _forward.x * kickBack;
        this.playerVel.z -= _forward.z * kickBack;

        const pellets = def.id === 'blunderbuss' ? 7 : def.id === 'twin_pistols' ? 2 : 1;
        const bulletSpeed =
          def.id === 'sunfire_lance'
            ? 148
            : def.id === 'musket'
              ? 135
              : def.id === 'frostbite_bow'
                ? 112
                : def.id === 'repeater_carbine'
                  ? 115
                  : def.id === 'broadside_handcannon'
                    ? 76
                    : def.id === 'blunderbuss'
                      ? 82
                      : 98;
        const spread =
          def.id === 'blunderbuss'
            ? 0.095 * adsMult
            : def.id === 'twin_pistols'
              ? 0.022 * adsMult
              : def.id === 'musket' || def.id === 'sunfire_lance' || def.id === 'frostbite_bow'
                ? 0.003 * adsMult
                : 0.012 * adsMult;
        const dmgPer =
          def.id === 'blunderbuss'
            ? Math.round((def.damage ?? 132) / 4.2)
            : def.id === 'twin_pistols'
              ? Math.round((def.damage ?? 92) * 0.56)
              : (def.damage ?? 68);
        const ownerTeam = this.mode === 'tdm' ? (this.tdmState?.playerTeam ?? 'blue') : 'player';
        const isExplosive = def.id === 'broadside_handcannon';

        for (let i = 0; i < pellets; i++) {
          const dir = _forward.clone();
          if (spread > 0.001) {
            dir.x += (Math.random() - 0.5) * spread;
            dir.y += (Math.random() - 0.5) * spread * 0.85;
            dir.z += (Math.random() - 0.5) * spread;
            dir.normalize();
          }
          const spawnPos = origin.clone().addScaledVector(dir, 0.85);
          if (def.id === 'twin_pistols') {
            _right.crossVectors(_forward, _up).normalize();
            spawnPos.addScaledVector(_right, i === 0 ? 0.16 : -0.16);
          }
          this.spawnProjectile(spawnPos, dir, bulletSpeed, dmgPer, ownerTeam, this.playerName, def.name, isExplosive, def.id);
        }
        this.pushHudNow();
      } else {
        // Melee spear / cutlass / trident / signature boss & unique monument weapons
        this.actionCooldown = def.id === 'abyssal_stormblade' ? 0.28 : 0.36;
        if (def.rarity === 'legendary' || def.rarity === 'epic') {
          this.audio.playWeaponSpecial(def.id);
        } else {
          this.audio.playSwing();
        }
        // Abyssal Stormblade unleashes a mid-range plasma crescent projectile on every swing!
        if (def.id === 'abyssal_stormblade') {
          const origin = this.camera.position.clone();
          this.camera.getWorldDirection(_forward);
          const ownerTeam = this.mode === 'tdm' ? (this.tdmState?.playerTeam ?? 'blue') : 'player';
          this.spawnProjectile(
            origin.addScaledVector(_forward, 0.9),
            _forward.clone(),
            74,
            Math.round((def.damage ?? 132) * 0.62),
            ownerTeam,
            this.playerName,
            def.name,
            false,
            def.id,
          );
          this.spawnBurst(this.camera.position.clone().addScaledVector(_forward, 1.3), 0x5eead4, 6);
        }
        this.performMeleeStrike(def.damage ?? 28, def.range ?? 5.0, def.id, def.name);
      }
    }
  }

  public triggerSecondaryAction() {
    if (this.screen !== 'playing' || this.paused || this.modalOpen) return;
    const held = this.hotbar[this.hotbarIndex];
    if (held?.itemId === 'hammer' && this.mode !== 'tdm') {
      // Refresh build raycast immediately so right-click ALWAYS deletes the exact block under the crosshair!
      this.updateBuildGhost();

      let existing: RaftBlock | undefined = this.aimedBlockKey ? this.blocks.get(this.aimedBlockKey) : undefined;
      // Fallback to hovered grid tile if raycast grazed past a thin piece
      if (!existing && this.ghostTarget) {
        const key = this.makeBlockKey(
          this.ghostTarget.gx,
          this.ghostTarget.gy,
          this.ghostTarget.gz,
          this.selectedBuildPiece,
          this.ghostTarget.rot,
        );
        existing =
          this.blocks.get(key) ||
          Array.from(this.blocks.values()).find(
            (b) =>
              b.gx === this.ghostTarget!.gx &&
              b.gy === this.ghostTarget!.gy &&
              b.gz === this.ghostTarget!.gz &&
              !this.isDeckType(b.type),
          ) ||
          (this.ghostTarget.gy === 0 ? this.getDeckAt(this.ghostTarget.gx, this.ghostTarget.gz) : undefined);
      }

      if (existing) {
        if (this.mpRoomInfo && !this.mpRoomInfo.allowBuild && !this.mpRoomInfo.isHost) {
          this.audio.playNpcWarning();
          this.showToast('Demolishing raft pieces is disabled by the room host.');
          return;
        }
        const removed = this.removeBlockByKey(existing.key, true, true);
        if (removed) {
          this.undoStack.push({ action: 'remove', block: removed });
          this.audio.playDemolish();
          this.showToast(
            this.mode === 'sandbox'
              ? `Removed ${BUILD_PIECE_MAP[removed.type].name}`
              : `Salvaged ${BUILD_PIECE_MAP[removed.type].name} (50% materials refunded)`,
          );
          this.pushHudNow();
        }
        return;
      }

      // Also allow right-clicking on a Custom Island to remove a placed Base Block or Prop
      this.camera.getWorldDirection(_forward);
      const aimX = this.playerPos.x + _forward.x * 4.4;
      const aimY = this.camera.position.y + _forward.y * 4.4;
      const aimZ = this.playerPos.z + _forward.z * 4.4;
      const custIsl = this.customIslands.findIslandAt(aimX, aimZ, 2);
      if (custIsl) {
        const res = this.customIslands.removeNearestBaseBlock(custIsl.id, aimX, aimY, aimZ, 3.8);
        if (res.removed) {
          this.audio.playDemolish();
          const updatedIsl = this.customIslands.getById(custIsl.id);
          if (updatedIsl) this.syncCustomIslandToRoom(updatedIsl);
          const bName =
            res.removed.type === 'base_element'
              ? BASE_ELEMENT_MAP[res.removed.elementId || 'elem_001']?.name || 'Base Element'
              : res.removed.type === 'raft_prop'
                ? RAFT_PROP_MAP[res.removed.propId || 'prop_001']?.name || 'Island Prop'
                : BUILD_PIECE_MAP[res.removed.type]?.name || 'Base Piece';
          this.showToast(`Removed ${bName} from ${custIsl.name} base.`);
          this.pushHudNow();
          return;
        }
        if (res.blockedReason) {
          this.showToast(res.blockedReason);
          return;
        }
        if (this.customIslands.removeNearestProp(custIsl.id, aimX, aimZ, 3.6)) {
          this.audio.playDemolish();
          const updatedIsl = this.customIslands.getById(custIsl.id);
          if (updatedIsl) this.syncCustomIslandToRoom(updatedIsl);
          this.showToast(`Removed prop from ${custIsl.name}.`);
          this.pushHudNow();
          return;
        }
      }

      this.showToast('Aim directly at a raft piece or island base element and right-click to remove it (press R to rotate).');
    } else if (held?.itemId === 'repair_kit') {
      this.useRepairKit(this.hotbar, this.hotbarIndex);
    } else if (held && ITEMS[held.itemId]?.category === 'consumable') {
      this.useConsumableAt('hotbar', this.hotbarIndex);
    }
  }

  public triggerReload() {
    if (this.screen !== 'playing' || this.paused || this.modalOpen) return;
    if (this.mode === 'tdm' && this.tdmState && (this.tdmState.respawnTimer > 0 || this.tdmState.matchOver)) return;
    const held = this.hotbar[this.hotbarIndex];
    if (!held) return;
    const def = ITEMS[held.itemId];
    if (!def?.ammoType || !def.magSize) {
      if (held.itemId === 'hammer') this.rotateBuildPiece();
      return;
    }
    const need = def.magSize - (held.ammo ?? 0);
    if (need <= 0) return;
    const avail = this.getItemCount(def.ammoType);
    if (avail <= 0) {
      this.showToast(`Out of ${ITEMS[def.ammoType].name}! Craft more in Inventory (Tab).`);
      return;
    }
    const load = Math.min(need, avail);
    this.consumeItems({ [def.ammoType]: load });
    held.ammo = (held.ammo ?? 0) + load;
    this.audio.playReload();
    this.showToast(`Reloaded ${def.name} (${held.ammo}/${def.magSize})`);
    this.pushHudNow();
  }

  public triggerInteract() {
    if (this.screen !== 'playing' || this.paused || this.modalOpen) return;
    this.audio.unlock();

    // If currently steering, release helm
    if (this.steering) {
      this.steering = false;
      this.emitVoyageSync(true);
      this.showToast('Released ship helm.');
      this.pushHudNow();
      return;
    }

    // 1. Check nearby raft stations
    _vec3A.copy(this.playerPos);
    this.raftGroup.worldToLocal(_vec3A);
    let bestStation: RaftBlock | null = null;
    let bestDist = 3.4;
    for (const b of this.blocks.values()) {
      const def = BUILD_PIECE_MAP[b.type];
      if (!def.isStation) continue;
      const d = Math.hypot(
        b.gx * RAFT_TILE_SIZE - _vec3A.x,
        b.gy * RAFT_STORY_HEIGHT + 0.8 - _vec3A.y,
        b.gz * RAFT_TILE_SIZE - _vec3A.z,
      );
      if (d < bestDist) {
        bestDist = d;
        bestStation = b;
      }
    }

    if (bestStation) {
      if (bestStation.type === 'campfire') {
        if (this.consumeItems({ raw_meat: 1 })) {
          this.addItem('cooked_meat', 1);
          this.audio.playCraft();
          this.showToast('Roasted 1 Island Meat (+50 Hunger, +18 HP)!');
        } else if (this.consumeItems({ raw_tuna: 1 })) {
          this.addItem('cooked_tuna', 1);
          this.audio.playCraft();
          this.showToast('Seared 1 Bluefin Tuna Steak!');
        } else if (this.consumeItems({ raw_fish: 1 })) {
          this.addItem('cooked_fish', 1);
          this.audio.playCraft();
          this.showToast('Grilled 1 Reef Fish!');
        } else {
          this.showToast('Hunt island wildlife for Raw Meat or fish for Reef Fish / Bluefin Tuna to cook here.');
        }
      } else if (bestStation.type === 'smelter') {
        if (this.consumeItems({ scrap: 2 })) {
          this.addItem('metal', 1);
          this.audio.playCraft();
          this.spawnBurst(this.playerPos.clone().add(new THREE.Vector3(0, 0.3, 0)), 0xff8c2b, 12);
          this.showToast('Smelted 2 Metal Scrap into 1 Refined Metal Ingot!');
        } else if (this.consumeItems({ raw_meat: 1 })) {
          this.addItem('cooked_meat', 1);
          this.audio.playCraft();
          this.showToast('Seared 1 Island Meat on the Foundry Forge!');
        } else {
          this.showToast('Bring 2 Scrap Metal to smelt into 1 Metal Ingot (or Raw Meat to roast).');
        }
      } else if (bestStation.type === 'purifier' || bestStation.type === 'rain_catcher') {
        const charge = bestStation.meta?.waterCharge ?? 1;
        const label = bestStation.type === 'rain_catcher' ? 'Rainwater Collector' : 'Water Purifier';
        if (this.mode !== 'sandbox' && charge < 1) {
          this.audio.playUiClick();
          this.showToast(`${label} filling (${Math.floor(charge * 100)}%) — wait a moment.`);
        } else {
          if (this.mode !== 'sandbox') {
            bestStation.meta = { ...(bestStation.meta || {}), waterCharge: 0 };
          }
          this.addItem('cup_water', 1);
          this.audio.playEatDrink();
          this.showToast(`Collected 1 Purified Water from ${label}!`);
        }
      } else if (bestStation.type === 'hammock') {
        const nowMs = performance.now();
        const readyAt = bestStation.meta?.cooldownUntil ?? 0;
        if (this.mode !== 'sandbox' && nowMs < readyAt) {
          const secs = Math.ceil((readyAt - nowMs) / 1000);
          this.audio.playUiClick();
          this.showToast(`Already rested — Hammock ready again in ${secs}s.`);
        } else {
          bestStation.meta = { ...(bestStation.meta || {}), cooldownUntil: nowMs + 25000 };
          this.hp = Math.min(this.maxHp, this.hp + 45);
          this.stamina = 100;
          this.audio.playEatDrink();
          this.spawnBurst(this.playerPos.clone(), 0x80ed99, 14);
          this.showToast('Rested in Sailor Hammock! Restored +45 HP & full Stamina.');
        }
      } else if (bestStation.type === 'ballista') {
        const nowMs = performance.now();
        const readyAt = bestStation.meta?.cooldownUntil ?? 0;
        if (this.mode !== 'sandbox' && nowMs < readyAt) {
          const secs = ((readyAt - nowMs) / 1000).toFixed(1);
          this.showToast(`Ballista winching (${secs}s)...`);
          this.pushHudNow();
          return;
        }
        if (this.mode !== 'sandbox' && !this.consumeItems({ arrow: 1 })) {
          this.audio.playNpcWarning();
          this.showToast('Need 1 Arrow to fire the Deck Ballista Turret! Craft arrows in Inventory (Tab).');
          this.pushHudNow();
          return;
        }
        bestStation.meta = { ...(bestStation.meta || {}), cooldownUntil: nowMs + 1350 };
        this.audio.playSwing();
        this.screenShake = 0.16;
        this.camera.getWorldDirection(_forward);
        for (let s = -1; s <= 1; s++) {
          const dVec = _forward.clone().applyAxisAngle(_up, s * 0.055);
          this.spawnProjectile(
            this.camera.position.clone().addScaledVector(dVec, 1.1),
            dVec,
            68,
            72,
            'player',
            this.playerName,
            'Deck Ballista',
            false,
          );
        }
        this.showToast('Fired 3-Bolt Deck Ballista Volley!');
      } else if (bestStation.type === 'flagpole') {
        const idx = RAFT_THEMES.findIndex((t) => t.id === this.raftTheme);
        const next = RAFT_THEMES[(idx + 1) % RAFT_THEMES.length];
        this.setRaftTheme(next.id, true);
      } else if (bestStation.type === 'crop_plot') {
        const growth = bestStation.meta?.cropGrowth ?? 1;
        if (this.mode !== 'sandbox' && growth < 1) {
          this.audio.playUiClick();
          this.showToast(`Palm Crop growing (${Math.floor(growth * 100)}%) — wait for coconuts to ripen.`);
        } else {
          if (this.mode !== 'sandbox') {
            bestStation.meta = { ...(bestStation.meta || {}), cropGrowth: 0 };
          }
          this.addItem('coconut', 2);
          this.audio.playPickup();
          this.showToast('Harvested 2 Fresh Coconuts!');
        }
      } else if (bestStation.type === 'sail') {
        if (!this.sailOpen && this.anchorDropped) {
          this.anchorDropped = false;
          this.audio.playAnchor();
        }
        this.sailOpen = !this.sailOpen;
        this.audio.playSailToggle();
        this.emitVoyageSync(true);
        this.showToast(this.sailOpen ? 'Sail unfurled! Catching the trade wind.' : 'Sail furled. Raft slowing down.');
      } else if (bestStation.type === 'engine' || bestStation.type === 'turbo_engine') {
        if (!this.engineRunning && this.anchorDropped) {
          this.anchorDropped = false;
          this.audio.playAnchor();
        }
        this.engineRunning = !this.engineRunning;
        this.audio.playEngineHelm();
        this.emitVoyageSync(true);
        this.showToast(
          this.engineRunning
            ? `${BUILD_PIECE_MAP[bestStation.type].name} engaged! Full steam ahead.`
            : `${BUILD_PIECE_MAP[bestStation.type].name} shut down.`,
        );
      } else if (bestStation.type === 'anchor') {
        this.anchorDropped = !this.anchorDropped;
        if (this.anchorDropped) {
          this.sailOpen = false;
          this.engineRunning = false;
          this.raftSpeed *= 0.2;
        }
        this.audio.playAnchor();
        this.emitVoyageSync(true);
        this.showToast(this.anchorDropped ? 'Iron Anchor dropped! Raft locked steady against currents.' : 'Iron Anchor raised! Ready to sail.');
      } else if (bestStation.type === 'trophy_pedestal') {
        const nowMs = performance.now();
        const readyAt = bestStation.meta?.cooldownUntil ?? 0;
        if (this.mode !== 'sandbox' && nowMs < readyAt) {
          const secs = Math.ceil((readyAt - nowMs) / 1000);
          this.audio.playUiClick();
          this.showToast(`Boss Trophy Altar recharging (${secs}s remaining).`);
        } else {
          bestStation.meta = { ...(bestStation.meta || {}), cooldownUntil: nowMs + 30000 };
          const bonus = Math.min(35, 20 + this.defeatedBossIds.size * 2);
          this.hp = Math.min(100, this.hp + bonus);
          this.stamina = Math.min(100, this.stamina + 35);
          this.audio.playLevelUp();
          this.spawnBurst(this.playerPos.clone(), 0xffd166, 18);
          this.showToast(`Captain's Rally! Restored +${bonus} HP & +35 Stamina (${this.defeatedBossIds.size} Bosses slain).`);
        }
      } else if (bestStation.type === 'wheel') {
        if (this.anchorDropped) {
          this.anchorDropped = false;
          this.audio.playAnchor();
        }
        this.steering = true;
        this.sailOpen = true;
        this.engineRunning = true;
        this.audio.playEngineHelm();
        this.emitVoyageSync(true);
        this.showToast('At the helm! A/D steer · W/S sails & engines · Hold Shift for Full-Ahead Overdrive · F release.');
      } else if (bestStation.type === 'cannon') {
        const nowMs = performance.now();
        const readyAt = bestStation.meta?.cooldownUntil ?? 0;
        if (this.mode !== 'sandbox' && nowMs < readyAt) {
          const secs = ((readyAt - nowMs) / 1000).toFixed(1);
          this.showToast(`Cannon reloading (${secs}s)...`);
          this.pushHudNow();
          return;
        }
        if (this.mode !== 'sandbox' && !this.consumeItems({ bullet: 1 })) {
          this.audio.playNpcWarning();
          this.showToast('Need 1 Lead Shot to fire the Deck Harpoon Cannon! Craft ammo in Inventory (Tab).');
          this.pushHudNow();
          return;
        }
        bestStation.meta = { ...(bestStation.meta || {}), cooldownUntil: nowMs + 2200 };
        this.audio.playCannon();
        this.screenShake = 0.3;
        this.playerPitch = THREE.MathUtils.clamp(this.playerPitch + 0.09, -1.42, 1.42);
        this.raftPitchVel -= 0.45;
        this.camera.getWorldDirection(_forward);
        this.playerVel.x -= _forward.x * 3.8;
        this.playerVel.z -= _forward.z * 3.8;
        this.spawnProjectile(
          this.camera.position.clone().addScaledVector(_forward, 1.2),
          _forward.clone(),
          56,
          115,
          'player',
          this.playerName,
          'Harpoon Cannon',
          true,
        );
        this.showToast('Fired Deck Harpoon Cannon!');
      } else if (bestStation.type === 'crafting_table') {
        this.audio.playUiClick();
        this.cb.onOpenPanel('inventory');
      } else if (bestStation.type === 'radar_computer') {
        this.audio.playUiClick();
        this.cb.onOpenPanel('radar');
      } else if (bestStation.type === 'radar_antenna') {
        const stats = this.getRadarStats();
        this.audio.playUiClick();
        this.showToast(
          stats.computers > 0
            ? `Signal Antenna Online (${stats.antennas} active · Range: ${stats.rangeMeters >= 50000 ? 'Full Archipelago' : `${stats.rangeMeters}m`}). Use your Raft Radar Computer!`
            : `Signal Antenna Online (${stats.antennas} active). Build a Raft Radar Computer to scan for Bosses & Islands!`,
        );
      } else if (bestStation.type === 'chest' || bestStation.type === 'cargo_crate') {
        this.audio.playChestOpen();
        this.cb.onOpenPanel('inventory');
      }
      this.pushHudNow();
      return;
    }

    // 1b. Check interactive stations built inside a Player Custom Island Base!
    const islStation = this.customIslands.findNearbyBaseStation(this.playerPos.x, this.playerPos.y, this.playerPos.z);
    if (islStation) {
      const b = islStation.block;
      if (b.type === 'campfire') {
        if (this.consumeItems({ raw_meat: 1 })) {
          this.addItem('cooked_meat', 1);
          this.audio.playCraft();
          this.showToast(`Roasted 1 Island Meat at ${islStation.island.name} base!`);
        } else if (this.consumeItems({ raw_tuna: 1 })) {
          this.addItem('cooked_tuna', 1);
          this.audio.playCraft();
          this.showToast(`Seared 1 Bluefin Tuna at ${islStation.island.name} base!`);
        } else if (this.consumeItems({ raw_fish: 1 })) {
          this.addItem('cooked_fish', 1);
          this.audio.playCraft();
          this.showToast(`Grilled 1 Reef Fish at ${islStation.island.name} base!`);
        } else {
          this.showToast('Bring Raw Meat or Fish to cook at your Island Base Campfire.');
        }
      } else if (b.type === 'hammock') {
        this.hp = Math.min(this.maxHp, this.hp + 60);
        this.stamina = 100;
        this.audio.playEatDrink();
        this.showToast(`Rested at ${islStation.island.name} base (+60 HP & Full Stamina)!`);
      } else if (b.type === 'purifier') {
        this.addItem('cup_water', 1);
        this.audio.playEatDrink();
        this.showToast(`Collected 1 Purified Water at ${islStation.island.name} base!`);
      } else if (b.type === 'crafting_table') {
        this.audio.playUiClick();
        this.cb.onOpenPanel('inventory');
      } else if (b.type === 'chest' || b.type === 'cargo_crate') {
        this.audio.playChestOpen();
        this.cb.onOpenPanel('inventory');
      } else if (b.type === 'radar_computer') {
        this.audio.playUiClick();
        this.cb.onOpenPanel('radar');
      } else if (b.type === 'radar_antenna') {
        const stats = this.getRadarStats();
        this.audio.playUiClick();
        this.showToast(
          `Island Base Signal Antenna Online (${stats.antennas} total · Range: ${stats.rangeMeters >= 15000 ? 'Full Archipelago' : `${stats.rangeMeters}m`}).`,
        );
      }
      this.pushHudNow();
      return;
    }

    // 2. Check nearby island interior chests, stranded survivors, or underwater treasure chests
    const worldInter = this.worldStreamer.findNearbyInteractable(this.playerPos.x, this.playerPos.y, this.playerPos.z);
    if (worldInter?.type === 'structure_chest') {
      const chest = worldInter.chest;
      const origin = worldInter.island ?? worldInter.monument;
      if (origin && this.worldStreamer.markStructureChestLooted(chest)) {
        const chestWorldPos = new THREE.Vector3(
          origin.x + chest.lx,
          chest.ly + 0.35,
          origin.z + chest.lz,
        );
        this.spawnBurst(chestWorldPos, worldInter.monument ? 0xc084fc : chest.tier === 'temple' ? 0x48cae4 : 0xffd166, 18);
        this.audio.playChestOpen();
        if (worldInter.monument) {
          this.audio.playRareDiscovery();
          this.coins += 180;
          this.addItem('metal', 4);
          this.addItem('bullet', 12);
          this.addItem('boss_essence', 2);
          this.addItem('medkit', 1);
          this.showToast(`Looted ${chest.label}! +180 Coins, 4 Metal, 12 Lead Shot, 2 Boss Cores & Medkit!`);
        } else if (chest.tier === 'temple') {
          this.audio.playRareDiscovery();
          this.coins += 220;
          this.addItem('metal', 4);
          this.addItem('boss_essence', 2);
          this.addItem('medkit', 1);
          this.showToast(`Looted ${chest.label}! +220 Coins, 4 Metal, 2 Boss Cores & Medkit!`);
        } else if (chest.tier === 'tavern') {
          this.coins += 120;
          this.addItem('metal', 3);
          this.addItem('cooked_fish', 4);
          this.addItem('cup_water', 2);
          this.addItem('medkit', 1);
          this.showToast(`Looted ${chest.label}! +120 Coins, 3 Metal, Rations & Medkit!`);
        } else if (chest.tier === 'watchtower') {
          this.coins += 75;
          this.addItem('scrap', 4);
          this.addItem('bullet', 10);
          this.addItem('medkit', 1);
          this.showToast(`Looted ${chest.label}! +75 Coins, 4 Scrap, 10 Lead Shot & Medkit!`);
        } else {
          this.coins += 45;
          this.addItem('wood', 6);
          this.addItem('rope', 3);
          this.addItem('cooked_fish', 2);
          this.showToast(`Looted ${chest.label}! +45 Coins, 6 Planks, 3 Rope & 2 Grilled Fish!`);
        }
        this.pushHudNow();
        return;
      }
    }
    if (worldInter?.type === 'survivor') {
      if (this.crewActors.length >= 10) {
        this.showToast('Crew roster is full (10/10).');
        return;
      }
      const hireCost = 65;
      if (this.coins < hireCost) {
        this.audio.playNpcWarning();
        this.showToast(`Need ${hireCost} Coins to hire ${worldInter.island.survivor?.name ?? 'this sailor'} onto your crew.`);
        return;
      }
      const crew = this.worldStreamer.markSurvivorRecruited(worldInter.island);
      if (crew) {
        this.coins -= hireCost;
        this.addCrewActor(crew);
        this.advanceQuest('q_crew', 1);
        this.audio.playCrewReaction();
        this.showToast(`Hired ${crew.name} (${CREW_JOB_LABELS[crew.job].label}) for ${hireCost} Coins!`);
      }
      this.pushHudNow();
      return;
    }
    if (worldInter?.type === 'treasure') {
      if (this.worldStreamer.markTreasureLooted(worldInter.island)) {
        this.coins += 85;
        this.addItem('metal', 2);
        this.addItem('scrap', 4);
        this.addItem('medkit', 1);
        this.audio.playChestOpen();
        this.audio.playRareDiscovery();
        this.showToast('Opened Sunken Treasure Chest! +85 Coins, 2 Metal, 4 Scrap & Medkit!');
        this.pushHudNow();
        return;
      }
    }

    // 3. Collect nearby floating debris directly by hand
    for (let i = this.debrisList.length - 1; i >= 0; i--) {
      const d = this.debrisList[i];
      if (Math.hypot(d.x - this.playerPos.x, d.z - this.playerPos.z) < 4.2) {
        this.collectDebris(d);
        return;
      }
    }

    // 4. Pick up fallen physical coconuts or give nearby deck cargo a physical shove
    const nearProp = this.physicsWorld.findNearbyKickable(this.playerPos, 3.2);
    if (nearProp) {
      if (nearProp.kind === 'coconut') {
        this.physicsWorld.removeBody(nearProp);
        this.addItem('coconut', 1);
        this.audio.playPickup();
        this.showToast('Picked up Fresh Coconut (+1)');
        this.pushHudNow();
        return;
      }
      this.kickNearbyPhysicsProp();
    }
  }

  public kickNearbyPhysicsProp() {
    if (this.screen !== 'playing' || this.paused || this.modalOpen) return;
    this.camera.getWorldDirection(_forward);
    const hit = this.physicsWorld.applyDirectionalImpulse(this.camera.position, _forward, 4.2, 0.9, 13.5);
    if (hit) {
      this.audio.playTreeChop();
      this.spawnBurst(hit.pos, 0xe6b86a, 5);
      this.swingAnim = Math.max(this.swingAnim, 0.55);
      if (hit.onRaft) {
        this.raftRollVel += (Math.random() - 0.5) * 0.16;
      }
    } else if (this.mode === 'sandbox') {
      // In Sandbox, pressing G with nothing right in front launches a buoyant oak barrel to play with ocean physics!
      const spawnPos = this.camera.position.clone().addScaledVector(_forward, 1.35);
      const launchVel = _forward.clone().multiplyScalar(11.5);
      launchVel.y += 3.2;
      const spin = new THREE.Vector3((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 7);
      this.physicsWorld.spawnProp(Math.random() < 0.5 ? 'barrel' : 'crate', spawnPos, launchVel, spin, 45);
      this.audio.playHookThrow();
      this.swingAnim = 0.7;
    }
  }

  private castGrapplingHook(maxRange: number) {
    this.hookState = 'flying';
    this.hookTargetDebris = null;
    this.camera.getWorldDirection(_forward);
    this.hookPos.copy(this.camera.position).addScaledVector(_forward, 0.8);
    const speed = Math.min(34, maxRange * 0.85);
    this.hookVel.copy(_forward).multiplyScalar(speed);
    this.hookVel.y += 4.2;
    this.hookHeadMesh.visible = true;
    this.hookRopeLine.visible = true;
    this.swingAnim = 1;
    this.audio.playHookThrow();
  }

  private updateGrapplingHook(dt: number) {
    if (this.hookState === 'idle') return;

    const handOrigin = this.camera.position.clone().add(new THREE.Vector3(0, -0.25, 0));
    if (this.hookState === 'flying') {
      this.hookVel.y -= 14.5 * dt;
      this.hookPos.addScaledVector(this.hookVel, dt);

      // Check snag on floating debris
      for (const d of this.debrisList) {
        const wy = sampleWaveHeight(d.x, d.z, this.elapsed, this.stormFactor);
        if (Math.hypot(this.hookPos.x - d.x, this.hookPos.z - d.z) < 2.2 && Math.abs(this.hookPos.y - wy) < 2.2) {
          this.hookTargetDebris = d;
          d.hooked = true;
          this.hookState = 'reeling';
          this.audio.playSplash();
          this.spawnBurst(this.hookPos, 0xc8f0ff, 8);
          break;
        }
      }

      const wy = sampleWaveHeight(this.hookPos.x, this.hookPos.z, this.elapsed, this.stormFactor);
      if (this.hookPos.y <= wy || this.hookPos.distanceTo(this.playerPos) > 48) {
        this.hookPos.y = wy;
        this.hookState = 'reeling';
        this.audio.playSplash();
        this.spawnBurst(this.hookPos, 0xe0f7ff, 7);
      }
    } else if (this.hookState === 'reeling') {
      const baseSpeed = this.hotbar[this.hotbarIndex]?.itemId === 'hook_iron' ? 25 : 17;
      const massFactor = this.hookTargetDebris ? this.hookTargetDebris.mass : 0.85;
      const pullSpeed = baseSpeed / massFactor;
      const toPlayer = handOrigin.clone().sub(this.hookPos);
      const dist = toPlayer.length();
      if (dist < 2.1) {
        if (this.hookTargetDebris) {
          this.collectDebris(this.hookTargetDebris);
          this.hookTargetDebris = null;
        }
        this.hookState = 'idle';
        this.hookHeadMesh.visible = false;
        this.hookRopeLine.visible = false;
        return;
      }
      toPlayer.normalize();
      this.hookPos.addScaledVector(toPlayer, pullSpeed * dt);
      if (this.hookTargetDebris) {
        this.hookTargetDebris.x = this.hookPos.x;
        this.hookTargetDebris.z = this.hookPos.z;
        this.hookWakeTimer -= dt;
        if (this.hookWakeTimer <= 0) {
          this.hookWakeTimer = 0.13;
          this.spawnBurst(this.hookPos, 0xe0f7ff, 3);
        }
      } else {
        // Snag debris swept along the return line!
        for (const d of this.debrisList) {
          if (Math.hypot(this.hookPos.x - d.x, this.hookPos.z - d.z) < 1.85) {
            this.hookTargetDebris = d;
            d.hooked = true;
            break;
          }
        }
      }
    }

    this.hookHeadMesh.position.copy(this.hookPos);
    // 14-segment catenary sag physics (sags under gravity while flying, pulls taut under tension when reeling heavy cargo)
    const span = handOrigin.distanceTo(this.hookPos);
    const tension = this.hookState === 'reeling' ? (this.hookTargetDebris ? 0.14 : 0.32) : 0.72;
    const maxSag = Math.min(2.6, span * 0.12 * tension);
    const pts = this.hookRopeGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i <= HOOK_ROPE_SEGS; i++) {
      const u = i / HOOK_ROPE_SEGS;
      const rx = THREE.MathUtils.lerp(handOrigin.x, this.hookPos.x, u);
      const rz = THREE.MathUtils.lerp(handOrigin.z, this.hookPos.z, u);
      const sway = Math.sin(u * Math.PI) * Math.sin(this.elapsed * 9 + u * 5) * 0.08 * tension;
      const ry = THREE.MathUtils.lerp(handOrigin.y, this.hookPos.y, u) - Math.sin(u * Math.PI) * maxSag;
      pts.setXYZ(i, rx + sway, ry, rz);
    }
    pts.needsUpdate = true;
  }

  private performMeleeStrike(damage: number, range: number, weaponId: string, weaponName: string) {
    this.camera.getWorldDirection(_forward);
    const origin = this.camera.position;

    // Check Shark (generous vertical reach so players on deck can stab a shark biting the hull below!)
    if (this.sharkMesh.visible) {
      const sDist = this.sharkPos.distanceTo(origin);
      const sHoriz = Math.hypot(this.sharkPos.x - origin.x, this.sharkPos.z - origin.z);
      if (sDist < range + 2.8 || (this.sharkLatched && sHoriz < range + 2.4 && Math.abs(this.sharkPos.y - origin.y) < 3.6)) {
        this.sharkPos.addScaledVector(_forward, 1.4);
        this.damageShark(damage);
        if (weaponId === 'tidebreaker_glaive') {
          this.hp = Math.min(100, this.hp + 4);
          this.thirst = Math.min(100, this.thirst + 6);
        }
        return;
      }
    }

    // Check Pirates with physical knockback impulse
    for (let i = this.pirates.length - 1; i >= 0; i--) {
      const p = this.pirates[i];
      if (p.pos.distanceTo(origin) < range + 1.4) {
        p.hp -= damage;
        p.knockVel.set(_forward.x * 7.5, 0, _forward.z * 7.5);
        this.audio.playHit();
        this.hitstopTimer = 0.03;
        this.spawnBurst(p.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), weaponId === 'magma_cleaver' ? 0xff6b00 : 0xe63946, 8);
        if (weaponId === 'tidebreaker_glaive') {
          this.hp = Math.min(100, this.hp + 4);
          this.thirst = Math.min(100, this.thirst + 6);
        }
        if (p.hp <= 0) this.killPirate(i);
        return;
      }
    }

    // Check Rare Ocean Monument Bosses!
    if (this.mode !== 'tdm') {
      for (const mBoss of this.worldStreamer.getLoadedMonumentBosses()) {
        if (!mBoss.alive) continue;
        const bossCenter = mBoss.pos.clone().add(new THREE.Vector3(0, 1.8 * mBoss.spec.scale * 0.7, 0));
        if (bossCenter.distanceTo(origin) < range + 2.4 * mBoss.spec.scale) {
          this.hitstopTimer = 0.035;
          this.damageMonumentBoss(mBoss, damage, weaponId);
          return;
        }
      }
    }

    // Check Ocean Boss
    if (this.activeBoss && this.activeBoss.pos.distanceTo(origin) < range + 4.5 * this.activeBoss.def.scale) {
      this.damageBoss(damage, weaponId);
      if (weaponId === 'tidebreaker_glaive') {
        this.hp = Math.min(100, this.hp + 4);
        this.thirst = Math.min(100, this.thirst + 6);
      }
      return;
    }

    // Check remote players in PvP-enabled multiplayer rooms
    if (this.mpClient.isConnected() && this.mpRoomInfo?.allowPvp) {
      for (const av of this.remoteAvatars.values()) {
        const targetCenter = av.mesh.position.clone().add(new THREE.Vector3(0, 1.15, 0));
        const dist = targetCenter.distanceTo(origin);
        if (dist < range + 1.55) {
          const dir = targetCenter.sub(origin).normalize();
          if (dir.dot(_forward) > 0.35 || dist < 1.8) {
            this.mpClient.sendPlayerHit(av.data.id, damage, weaponName);
            this.audio.playHit();
            this.hitstopTimer = 0.03;
            this.spawnBurst(av.mesh.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xff595e, 10);
            this.showToast(`Hit ${av.data.name} for ${damage} dmg!`);
            return;
          }
        }
      }
    }

    // Check TDM bots
    if (this.mode === 'tdm' && this.tdmState) {
      for (const bot of this.tdmBots) {
        if (bot.team === this.tdmState.playerTeam || bot.respawnTimer > 0) continue;
        if (bot.pos.distanceTo(origin) < range + 1.5) {
          bot.hp -= damage;
          this.audio.playHit();
          this.spawnBurst(bot.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xff6b6b, 8);
          if (bot.hp <= 0) {
            bot.respawnTimer = 4.0;
            this.tdmState.playerKills++;
            this.recordTDMKill(this.playerName, this.tdmState.playerTeam, bot.name, bot.team, weaponName);
          }
          return;
        }
      }
    }

    // Check island wildlife (boars, crabs, turtles, parrots, goats)
    if (this.mode !== 'tdm') {
      _vec3A.copy(origin).addScaledVector(_forward, Math.min(range, 3.2));
      const animalHit = this.worldStreamer.damageAnimalNearPoint(_vec3A, 2.35, damage);
      if (animalHit) {
        this.audio.playHit();
        this.spawnBurst(animalHit.pos, animalHit.killed ? 0xffb703 : 0xe63946, animalHit.killed ? 12 : 7);
        if (animalHit.killed) {
          // Magmaforged Cleaver auto-cooks hunted meat & fish right in the field!
          const dropId =
            weaponId === 'magma_cleaver'
              ? animalHit.dropItem === 'raw_meat'
                ? 'cooked_meat'
                : animalHit.dropItem === 'raw_fish'
                  ? 'cooked_fish'
                  : animalHit.dropItem
              : animalHit.dropItem;
          this.addItem(dropId, animalHit.dropCount);
          this.coins += animalHit.coinBonus;
          this.showToast(
            `${weaponId === 'magma_cleaver' ? 'Flame-Seared' : 'Hunted'} ${animalHit.name}! +${animalHit.dropCount} ${ITEMS[dropId]?.name ?? dropId} & +${animalHit.coinBonus}g`,
          );
          this.pushHudNow();
        }
        return;
      }

      // Check choppable island trees if no enemy or animal was hit (Tidebreaker Glaive chops fast!)
      const treeDmg = weaponId === 'tidebreaker_glaive' ? Math.max(55, damage) : Math.max(24, Math.round(damage * 0.85));
      const chopped = this.tryChopAimedTree(treeDmg, range + 0.5);
      if (!chopped) {
        // Strike nearby physical props (barrels, crates, coconuts, planks) with real impulse!
        const struck = this.physicsWorld.applyDirectionalImpulse(origin, _forward, range + 0.4, 0.75, Math.min(24, 9 + damage * 0.25));
        if (struck) {
          this.audio.playTreeChop();
          this.spawnBurst(struck.pos, 0xc9965c, 6);
        }
      }
    }
  }

  private tryChopAimedTree(damage: number, range: number): boolean {
    if (this.mode === 'tdm') return false;
    this.camera.getWorldDirection(_forward);
    const res = this.worldStreamer.chopTreeAt(this.camera.position, _forward, range, damage);
    if (!res) return false;

    // Realistic woodcutting exertion
    if (this.mode !== 'sandbox') {
      this.stamina = Math.max(0, this.stamina - 6);
    }

    // Wood chips + tropical leaf burst at exact strike point
    this.spawnBurst(res.hitPos, 0xb67d43, res.felled ? 16 : 8);
    this.spawnBurst(res.hitPos.clone().add(new THREE.Vector3(0, 1.2, 0)), 0x4ea836, res.felled ? 14 : 5);
    this.screenShake = Math.max(this.screenShake, res.felled ? 0.14 : 0.045);

    if (res.felled) {
      this.audio.playTreeChop();
      this.audio.playTreeFall();
      this.physicsWorld.spawnWoodDebrisBurst(res.hitPos, 4, 4.6, 14);
      this.physicsWorld.spawnFallingCoconuts(res.hitPos, Math.max(1, res.coconutYield));
      this.addItem('wood', res.woodYield);
      this.addItem('leaf', res.leafYield);
      if (res.coconutYield > 0) this.addItem('coconut', res.coconutYield);
      this.showToast(
        `Felled Palm Tree! +${res.woodYield} Planks, +${res.leafYield} Fronds${res.coconutYield > 0 ? `, +${res.coconutYield} Coconut${res.coconutYield > 1 ? 's' : ''}` : ''}`,
      );
      this.pushHudNow();
    } else {
      this.audio.playTreeChop();
    }
    return true;
  }

  private damageShark(dmg: number, fromRemote = false) {
    this.sharkHp -= dmg;
    if (!fromRemote && this.mpClient.isConnected() && this.mode === 'multiplayer') {
      this.mpClient.sendPveDamage({
        targetKind: 'shark',
        targetId: 'reef_shark',
        damage: dmg,
        weaponId: this.hotbar[this.hotbarIndex]?.itemId || 'spear',
      });
    }
    this.audio.playHit();
    if (!fromRemote) this.hitstopTimer = 0.035;
    this.spawnBurst(this.sharkPos.clone().add(new THREE.Vector3(0, 0.4, 0)), 0xff6b6b, 10);
    if (this.sharkHp <= 0) {
      this.sharkHp = 95;
      this.sharkState = 'flee';
      this.sharkLatched = false;
      this.sharkTargetBlockKey = null;
      this.sharkTimer = 28;
      this.addItem('raw_fish', 3);
      this.coins += 25;
      this.showToast('Defeated Reef Shark! +3 Raw Fish & +25 Coins');
    } else if (this.sharkState === 'bite') {
      const wasLatched = this.sharkLatched;
      this.sharkState = 'flee';
      this.sharkLatched = false;
      this.sharkTargetBlockKey = null;
      this.sharkTimer = 14;
      if (wasLatched) {
        this.showToast('Drove the shark off your raft!');
      }
    }
    this.pushHudNow();
  }

  private killPirate(index: number) {
    const p = this.pirates[index];
    this.scene.remove(p.mesh);
    this.pirates.splice(index, 1);
    this.coins += 30;
    this.addItem('scrap', 2);
    this.addItem('bullet', 4);
    if (this.pirates.length === 0 && this.pirateShipActive) {
      this.coins += 90;
      this.addItem('metal', 2);
      this.showToast('Pirate Raid repelled! Warship retreating! +90 Coins & 2 Metal');
      this.clearPirateRaid();
    }
    this.pushHudNow();
  }

  private damagePlayer(dmg: number, source: string) {
    if (this.mode === 'sandbox') return;
    if (this.mode === 'tdm' && this.tdmState && (this.tdmState.respawnTimer > 0 || this.tdmState.matchOver)) return;
    this.hp = Math.max(0, this.hp - dmg);
    this.audio.playDamage();
    this.screenShake = Math.max(this.screenShake, 0.2);

    if (this.hp <= 0) {
      this.audio.playPlayerDeath();
      if (this.mode === 'tdm' && this.tdmState) {
        this.tdmState.playerDeaths++;
        this.tdmState.respawnTimer = 4.0;
        const enemyTeam = this.tdmState.playerTeam === 'blue' ? 'red' : 'blue';
        this.recordTDMKill(source, enemyTeam, this.playerName, this.tdmState.playerTeam, 'Flintlock');
      } else {
        // Respawn on raft with partial vitals and a 10% rescue gold penalty (capped at 50g)
        const lostCoins = Math.min(50, Math.floor(this.coins * 0.1));
        this.coins = Math.max(0, this.coins - lostCoins);
        this.hp = Math.min(this.maxHp, 65);
        this.hunger = Math.max(35, this.hunger);
        this.thirst = Math.max(35, this.thirst);
        this.playerPos.set(this.raftPos.x + 1.2, 2.5, this.raftPos.z + 1.2);
        this.playerVel.set(0, 0, 0);
        this.showToast(
          lostCoins > 0
            ? `Knocked out by ${source}! Revived on raft (65 HP, -${lostCoins}g rescue loss).`
            : `Knocked out by ${source}! Revived on your raft with 65 HP.`,
        );
        this.cb.onRequestMidgameAd?.();
      }
    }
    this.pushHudNow();
  }

  // ==================== FLOATING DEBRIS & SHARK ====================

  private clearDebris() {
    for (const d of this.debrisList) this.scene.remove(d.mesh);
    this.debrisList = [];
  }

  private spawnDebris(initialSpread = false) {
    const kinds: FloatingDebris['kind'][] = ['wood', 'wood', 'plastic', 'plastic', 'leaf', 'leaf', 'barrel', 'crate', 'scrap'];
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    const mesh = buildFloatingDebrisMesh(kind, this.mats);
    const angle = Math.random() * Math.PI * 2;
    const dist = initialSpread ? 7 + Math.random() * 34 : 36 + Math.random() * 14;
    const x = this.raftPos.x + (initialSpread ? Math.cos(angle) * dist : -26 + Math.random() * 52);
    const z = this.raftPos.z + (initialSpread ? Math.sin(angle) * dist : -dist);
    const wy = sampleWaveHeight(x, z, this.elapsed, this.stormFactor);
    mesh.position.set(x, wy, z);
    this.scene.add(mesh);
    const mass = kind === 'barrel' || kind === 'crate' ? 1.75 : kind === 'wood' || kind === 'scrap' ? 1.05 : 0.7;
    this.debrisList.push({
      id: this.nextDebrisId++,
      kind,
      mesh,
      x,
      z,
      bobY: wy,
      bobVel: 0,
      mass,
      rotSpeed: (Math.random() - 0.5) * 0.6,
      hooked: false,
    });
  }

  private collectDebris(d: FloatingDebris) {
    const idx = this.debrisList.indexOf(d);
    if (idx >= 0) {
      this.scene.remove(d.mesh);
      this.debrisList.splice(idx, 1);
    }
    this.audio.playPickup();
    this.advanceQuest('q_salvage', 1);

    if (d.kind === 'barrel' || d.kind === 'crate') {
      this.addItem('wood', 2 + Math.floor(Math.random() * 2));
      this.addItem('plastic', 2);
      this.addItem('scrap', 1 + Math.floor(Math.random() * 2));
      this.addItem('leaf', 2);
      if (Math.random() < 0.35) this.addItem('coconut', 1);
      this.coins += 5;
      this.showToast(`Salvaged ${d.kind === 'barrel' ? 'Supply Barrel' : 'Cargo Crate'}! (+Wood, Plastic, Scrap, Coins)`);
    } else {
      const qty = d.kind === 'scrap' ? 1 : 2;
      this.addItem(d.kind, qty);
      this.showToast(`+${qty} ${ITEMS[d.kind].name}`);
    }
    this.pushHudNow();
  }

  private updateDebris(dt: number) {
    if (this.mode === 'tdm') return;
    while (this.debrisList.length < 24) this.spawnDebris(false);

    for (let i = this.debrisList.length - 1; i >= 0; i--) {
      const d = this.debrisList[i];
      if (!d.hooked) {
        // Ocean current drift + Salvage Collection Net auto-capture + gentle hull deflection
        d.z += (1.35 + this.stormFactor * 1.1) * dt;
        d.x += Math.sin(this.elapsed * 0.3 + d.id) * 0.25 * dt;

        _vec3B.set(d.x, this.raftPos.y, d.z);
        this.raftGroup.worldToLocal(_vec3B);
        const ngx = Math.round(_vec3B.x / RAFT_TILE_SIZE);
        const ngz = Math.round(_vec3B.z / RAFT_TILE_SIZE);
        if (this.blocks.has(`${ngx},0,${ngz},collection_net`)) {
          this.collectDebris(d);
          continue;
        }

        if (this.isPointOverRaft(d.x, d.z)) {
          const pushX = d.x - this.raftPos.x;
          const pushZ = d.z - this.raftPos.z;
          const plen = Math.hypot(pushX, pushZ) || 1;
          d.x += (pushX / plen) * 2.4 * dt;
          d.z += (pushZ / plen) * 2.4 * dt;
        }
      }
      // Spring-damped buoyancy bobbing per debris item mass
      const wy = sampleWaveHeight(d.x, d.z, this.elapsed, this.stormFactor);
      const springK = 24 / d.mass;
      const damp = 4.6;
      d.bobVel += ((wy - d.bobY) * springK - d.bobVel * damp) * dt;
      d.bobY += d.bobVel * dt;

      const slope = sampleWaveSlope(d.x, d.z, this.elapsed, this.stormFactor);
      d.mesh.position.set(d.x, d.bobY + 0.02, d.z);
      d.mesh.rotation.y += d.rotSpeed * dt;
      d.mesh.rotation.x = THREE.MathUtils.damp(d.mesh.rotation.x, slope.pitch * 0.5, 5, dt);
      d.mesh.rotation.z = THREE.MathUtils.damp(d.mesh.rotation.z, slope.roll * 0.5 + Math.sin(this.elapsed * 1.6 + d.id) * 0.08, 5, dt);

      if (!d.hooked && Math.hypot(d.x - this.raftPos.x, d.z - this.raftPos.z) > 62) {
        this.scene.remove(d.mesh);
        this.debrisList.splice(i, 1);
      }
    }
  }

  private pickOuterRaftBiteTile(): RaftBlock | null {
    const deckTiles: RaftBlock[] = [];
    const occupied = new Set<string>();
    for (const b of this.blocks.values()) {
      if (this.isDeckType(b.type) || b.type === 'collection_net') {
        deckTiles.push(b);
        occupied.add(`${b.gx},${b.gz}`);
      }
    }
    if (deckTiles.length <= 2) return null;
    // Prefer outer perimeter tiles (fewer than 4 cardinal neighbors)
    const outer = deckTiles.filter((b) => {
      let neighbors = 0;
      if (occupied.has(`${b.gx + 1},${b.gz}`)) neighbors++;
      if (occupied.has(`${b.gx - 1},${b.gz}`)) neighbors++;
      if (occupied.has(`${b.gx},${b.gz + 1}`)) neighbors++;
      if (occupied.has(`${b.gx},${b.gz - 1}`)) neighbors++;
      return neighbors < 4;
    });
    const pool = outer.length > 0 ? outer : deckTiles;
    // Prefer tiles without walls/stations stacked on top so biting can cleanly rip planks off
    const clearPool = pool.filter((tile) => {
      for (const b of this.blocks.values()) {
        if (b.key !== tile.key && b.gx === tile.gx && b.gz === tile.gz) return false;
      }
      return true;
    });
    const candidates = clearPool.length > 0 ? clearPool : pool;
    return candidates[Math.floor(Math.random() * candidates.length)] || null;
  }

  private getBlockWorldCenter(b: RaftBlock, out: THREE.Vector3): THREE.Vector3 {
    out.set(b.gx * RAFT_TILE_SIZE, b.gy * RAFT_STORY_HEIGHT, b.gz * RAFT_TILE_SIZE);
    this.raftGroup.localToWorld(out);
    return out;
  }

  private updateShark(dt: number) {
    if (this.mode === 'tdm') {
      this.sharkMesh.visible = false;
      return;
    }
    this.sharkMesh.visible = true;
    this.sharkTimer -= dt;
    if (this.sharkPlayerBiteCd > 0) this.sharkPlayerBiteCd -= dt;

    const canBiteMode = this.screen === 'playing' && (this.mode === 'survival' || this.mode === 'multiplayer');
    const playerInOcean =
      canBiteMode &&
      (this.underwater || this.wasInWater) &&
      !this.isPointOverRaft(this.playerPos.x, this.playerPos.z) &&
      this.worldStreamer.getTerrainHeightAt(this.playerPos.x, this.playerPos.z) < -0.35;

    let jawOpen = 0.06;

    if (this.sharkState === 'circle') {
      this.sharkLatched = false;
      this.sharkTargetBlockKey = null;
      this.sharkAngle += 0.44 * dt;
      const rad = 11.5;
      const tx = this.raftPos.x + Math.cos(this.sharkAngle) * rad;
      const tz = this.raftPos.z + Math.sin(this.sharkAngle) * rad;
      this.sharkPos.x = THREE.MathUtils.damp(this.sharkPos.x, tx, 3, dt);
      this.sharkPos.z = THREE.MathUtils.damp(this.sharkPos.z, tz, 3, dt);
      this.sharkMesh.rotation.y = Math.atan2(-Math.sin(this.sharkAngle), Math.cos(this.sharkAngle));

      // Immediately hunt a player swimming in open ocean, or launch periodic raft-edge attacks!
      if (playerInOcean && this.sharkPlayerBiteCd <= 0) {
        this.sharkState = 'bite';
        this.sharkTimer = 7.5;
        this.sharkTargetBlockKey = null;
        this.showToast('Shark spotted you in the water! Swim back to the raft or fight back!');
      } else if (canBiteMode && this.sharkTimer <= 0) {
        const targetTile = this.pickOuterRaftBiteTile();
        this.sharkTargetBlockKey = targetTile?.key ?? null;
        this.sharkState = 'bite';
        this.sharkTimer = 7.5;
        this.sharkLatched = false;
        this.sharkChompTick = 0;
      }
    } else if (this.sharkState === 'bite') {
      if (playerInOcean) {
        // Actively chase and bite swimming player!
        this.sharkLatched = false;
        const dx = this.playerPos.x - this.sharkPos.x;
        const dz = this.playerPos.z - this.sharkPos.z;
        const dist = Math.hypot(dx, dz) || 1;
        this.sharkMesh.rotation.y = Math.atan2(dx, dz);
        jawOpen = dist < 5.2 ? 0.58 + Math.sin(this.elapsed * 16) * 0.14 : 0.22;

        if (dist > 1.85) {
          this.sharkPos.x += (dx / dist) * 6.8 * dt;
          this.sharkPos.z += (dz / dist) * 6.8 * dt;
        } else if (this.sharkPlayerBiteCd <= 0) {
          this.audio.playSharkBite();
          this.damagePlayer(16, 'Reef Shark Bite');
          this.spawnBurst(this.playerPos.clone().add(new THREE.Vector3(0, -0.4, 0)), 0xe63946, 12);
          this.spawnBurst(this.sharkPos.clone().add(new THREE.Vector3(0, 0.35, 0)), 0xe6f6ff, 10);
          // Knock swimmer slightly away from the bite
          this.playerVel.x += (dx / dist) * 4.5;
          this.playerVel.z += (dz / dist) * 4.5;
          this.sharkPlayerBiteCd = 5.5;
          this.sharkState = 'flee';
          this.sharkTimer = 6.5;
        }
      } else {
        // Swim up to targeted outer raft tile and chew it for 5.5s before ripping it off!
        let targetBlock = this.sharkTargetBlockKey ? this.blocks.get(this.sharkTargetBlockKey) : undefined;
        if (!targetBlock) {
          targetBlock = this.pickOuterRaftBiteTile() ?? undefined;
          this.sharkTargetBlockKey = targetBlock?.key ?? null;
        }

        let targetX = this.raftPos.x + 1.4;
        let targetZ = this.raftPos.z + 1.4;
        if (targetBlock) {
          this.getBlockWorldCenter(targetBlock, _vec3A);
          targetX = _vec3A.x;
          targetZ = _vec3A.z;
        }

        const dx = targetX - this.sharkPos.x;
        const dz = targetZ - this.sharkPos.z;
        const dist = Math.hypot(dx, dz) || 1;
        this.sharkMesh.rotation.y = Math.atan2(dx, dz);

        if (!this.sharkLatched) {
          jawOpen = dist < 4.5 ? 0.55 : 0.18;
          if (dist > 2.35) {
            this.sharkPos.x += (dx / dist) * 6.0 * dt;
            this.sharkPos.z += (dz / dist) * 6.0 * dt;
          } else {
            // Iron-armored foundations repel shark bites!
            if (targetBlock && (targetBlock.type === 'iron_foundation' || targetBlock.type === 'triangle_iron')) {
              this.audio.playSharkBite();
              this.spawnBurst(new THREE.Vector3(targetX, this.raftPos.y + 0.15, targetZ), 0xffd166, 12);
              this.showToast('Shark bit your Iron-armored hull and broke off!');
              this.sharkState = 'flee';
              this.sharkTimer = 18;
            } else {
              // Latch onto wooden edge tile and begin chewing!
              this.sharkLatched = true;
              this.sharkTimer = 5.5;
              this.sharkChompTick = 0.05;
              this.audio.playSharkBite();
              this.audio.playNpcWarning();
              this.showToast('Shark biting your raft! Stab it off (Slot 3), then patch damage with your Repair Kit (Slot 9)!');
            }
          }
        } else {
          // Stay locked to the moving raft tile edge while thrashing and chomping!
          const standOff = 2.1;
          this.sharkPos.x = targetX - (dx / dist) * standOff;
          this.sharkPos.z = targetZ - (dz / dist) * standOff;
          jawOpen = 0.25 + Math.abs(Math.sin(this.elapsed * 14)) * 0.45;
          this.sharkMesh.rotation.z = Math.sin(this.elapsed * 18) * 0.24;

          this.sharkChompTick -= dt;
          if (this.sharkChompTick <= 0) {
            this.sharkChompTick = 0.9;
            this.audio.playSharkBite();
            this.raftRollVel += (Math.random() - 0.5) * 0.65;
            if (targetBlock) {
              targetBlock.hp = Math.max(0, targetBlock.hp - 18);
              this.updateBlockDamageVisual(targetBlock);
              if (this.mode === 'multiplayer' && this.mpClient.isConnected() && targetBlock.hp > 0) {
                this.mpClient.sendBlockHpUpdates([{ key: targetBlock.key, hp: Math.round(targetBlock.hp) }]);
              }
              if (targetBlock.hp <= 0) {
                this.sharkTimer = 0;
              }
            }
            this.spawnBurst(new THREE.Vector3(targetX, this.raftPos.y + 0.2, targetZ), 0xc9965c, 8);
            this.spawnBurst(new THREE.Vector3(targetX, this.raftPos.y + 0.05, targetZ), 0xe6f8ff, 6);
          }

          if (this.sharkTimer <= 0) {
            // Shark finishes chewing and tears the wooden plank off the raft!
            this.audio.playSharkBite();
            if (targetBlock && this.blocks.size > 4) {
              const removed = this.removeBlockByKey(targetBlock.key, true, false);
              if (removed) {
                const breakPos = new THREE.Vector3(targetX, this.raftPos.y + 0.25, targetZ);
                this.spawnBurst(breakPos, 0xa8743e, 18);
                this.physicsWorld.spawnWoodDebrisBurst(breakPos, 4, 5.4, 16);
                this.raftHeaveVel -= 0.7;
                this.showToast('The shark tore a wooden plank off your raft! Patch bites with a Repair Kit or armor edges with Iron.');
              }
            }
            this.sharkLatched = false;
            this.sharkTargetBlockKey = null;
            this.sharkState = 'flee';
            this.sharkTimer = 20;
          }
        }
      }
    } else {
      // Flee outward then resume circling
      this.sharkLatched = false;
      this.sharkTargetBlockKey = null;
      const dx = this.sharkPos.x - this.raftPos.x;
      const dz = this.sharkPos.z - this.raftPos.z;
      const dist = Math.hypot(dx, dz) || 1;
      if (dist < 24) {
        this.sharkPos.x += (dx / dist) * 7.8 * dt;
        this.sharkPos.z += (dz / dist) * 7.8 * dt;
        this.sharkMesh.rotation.y = Math.atan2(dx, dz);
      }
      if (this.sharkTimer <= 0) {
        this.sharkState = 'circle';
        this.sharkTimer = 22;
      }
    }

    if (!this.sharkLatched) {
      this.sharkMesh.rotation.z = THREE.MathUtils.damp(this.sharkMesh.rotation.z, 0, 8, dt);
    }

    const wy = sampleWaveHeight(this.sharkPos.x, this.sharkPos.z, this.elapsed, this.stormFactor);
    this.sharkPos.y = wy - (this.sharkLatched ? 0.14 : 0.32);
    this.sharkMesh.position.copy(this.sharkPos);
    const tail = this.sharkMesh.getObjectByName('shark_tail');
    if (tail) tail.rotation.y = Math.sin(this.elapsed * (this.sharkLatched ? 18 : 9)) * (this.sharkLatched ? 0.65 : 0.42);
    const jaw = this.sharkMesh.getObjectByName('shark_jaw');
    if (jaw) jaw.rotation.x = THREE.MathUtils.damp(jaw.rotation.x, jawOpen, 14, dt);
  }

  // ==================== PROJECTILES & PARTICLES ====================

  private clearProjectiles() {
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    this.projectiles = [];
  }

  private spawnProjectile(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    speed: number,
    damage: number,
    owner: Projectile['owner'],
    ownerName: string,
    weaponName: string,
    explosive = false,
    weaponId?: string,
  ) {
    const mat =
      owner === 'enemy'
        ? this.projMatEnemy
        : owner === 'red'
          ? this.projMatRed
          : owner === 'blue' || weaponId === 'frostbite_bow' || weaponId === 'abyssal_stormblade'
            ? this.projMatBlue
            : this.projMatPlayer;
    const mesh = new THREE.Mesh(explosive ? this.cannonballGeo : this.tracerGeo, mat);
    mesh.position.copy(origin);
    if (!explosive) {
      _vec3A.copy(origin).add(dir);
      mesh.lookAt(_vec3A);
    }
    this.scene.add(mesh);
    this.projectiles.push({
      mesh,
      pos: origin.clone(),
      vel: dir.clone().multiplyScalar(speed),
      damage,
      owner,
      ownerName,
      weaponName,
      weaponId,
      life: 2.6,
      explosive,
    });
  }

  private spawnBurst(pos: THREE.Vector3, colorHex: number, count: number) {
    let mat = this.burstMatCache.get(colorHex);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color: colorHex });
      this.burstMatCache.set(colorHex, mat);
    }
    const maxParticles = 85;
    const toSpawn = Math.min(count, Math.max(1, maxParticles - this.particles.length));
    for (let i = 0; i < toSpawn; i++) {
      const m = new THREE.Mesh(this.particleGeo, mat);
      m.position.copy(pos);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3((Math.random() - 0.5) * 7, 2 + Math.random() * 5, (Math.random() - 0.5) * 7),
        life: 0.5 + Math.random() * 0.3,
        maxLife: 0.8,
        gravity: 13,
      });
    }
  }

  private updateProjectilesAndParticles(dt: number) {
    const windForceX = Math.cos(this.windAngle) * (this.windSpeedKnots / 24);
    const windForceZ = Math.sin(this.windAngle) * (this.windSpeedKnots / 24);
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      // Realistic ballistic gravity, quadratic air drag & crosswind deflection
      pr.vel.y -= (pr.explosive ? 11.2 : 2.6) * dt;
      pr.vel.x += windForceX * (pr.explosive ? 1.6 : 0.75) * dt;
      pr.vel.z += windForceZ * (pr.explosive ? 1.6 : 0.75) * dt;
      const drag = Math.exp(-(pr.explosive ? 0.14 : 0.08) * dt);
      pr.vel.x *= drag;
      pr.vel.z *= drag;
      pr.pos.addScaledVector(pr.vel, dt);
      pr.mesh.position.copy(pr.pos);
      if (!pr.explosive) {
        _vec3A.copy(pr.pos).add(pr.vel);
        pr.mesh.lookAt(_vec3A);
      }

      let hit = false;
      let directHitShark = false;
      let directHitBoss = false;
      let directHitMonumentId: string | null = null;
      let directHitPirateIdx = -1;

      if (pr.owner === 'enemy' || (this.mode === 'tdm' && this.tdmState && pr.owner !== this.tdmState.playerTeam)) {
        if (pr.pos.distanceTo(this.playerPos) < 1.35) {
          this.damagePlayer(pr.damage, pr.ownerName);
          hit = true;
        }
      }

      if (!hit && (pr.owner === 'player' || pr.owner === 'blue' || pr.owner === 'red')) {
        // Transfer projectile impulse to physical rigid-body props (barrels, crates, coconuts!)
        if (!pr.explosive) {
          for (const body of this.physicsWorld.bodies) {
            if (pr.pos.distanceToSquared(body.pos) < (body.radius + 0.35) * (body.radius + 0.35)) {
              const dir = pr.vel.clone().normalize();
              const imp = Math.min(18, 6 + pr.damage * 0.16) / Math.max(0.45, body.mass);
              body.vel.addScaledVector(dir, imp);
              body.vel.y += 2.2;
              body.angVel.set((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9);
              this.audio.playTreeChop();
              this.spawnBurst(pr.pos, 0xd4a359, 6);
              hit = true;
              break;
            }
          }
        }
        // Hit Shark
        if (!hit && this.sharkMesh.visible && pr.pos.distanceTo(this.sharkPos) < 2.1) {
          this.damageShark(pr.damage);
          directHitShark = true;
          hit = true;
        }
        // Hit Ocean Boss
        if (!hit && this.activeBoss && pr.pos.distanceTo(this.activeBoss.pos.clone().add(new THREE.Vector3(0, 2, 0))) < 3.6 * this.activeBoss.def.scale) {
          this.damageBoss(pr.damage, pr.weaponId || this.hotbar[this.hotbarIndex]?.itemId || 'flintlock');
          directHitBoss = true;
          hit = true;
        }
        // Hit Rare Ocean Monument Bosses!
        if (!hit && this.mode !== 'tdm') {
          for (const mBoss of this.worldStreamer.getLoadedMonumentBosses()) {
            if (!mBoss.alive) continue;
            const bossCenter = mBoss.pos.clone().add(new THREE.Vector3(0, 1.8 * mBoss.spec.scale * 0.7, 0));
            if (pr.pos.distanceTo(bossCenter) < 1.8 * mBoss.spec.scale) {
              this.damageMonumentBoss(mBoss, pr.damage, pr.weaponId || this.hotbar[this.hotbarIndex]?.itemId || 'flintlock');
              directHitMonumentId = mBoss.monumentId;
              hit = true;
              break;
            }
          }
        }
        // Hit Pirates with knockback impulse
        if (!hit) {
          for (let pi = this.pirates.length - 1; pi >= 0; pi--) {
            if (pr.pos.distanceTo(this.pirates[pi].pos.clone().add(new THREE.Vector3(0, 1.1, 0))) < 1.35) {
              this.pirates[pi].hp -= pr.damage;
              const kDir = pr.vel.clone().setY(0).normalize();
              this.pirates[pi].knockVel.addScaledVector(kDir, pr.explosive ? 9.5 : 4.5);
              this.audio.playHit();
              this.spawnBurst(pr.pos, pr.explosive ? 0xff7b00 : 0xe63946, pr.explosive ? 14 : 8);
              if (this.pirates[pi].hp <= 0) {
                this.killPirate(pi);
              } else {
                directHitPirateIdx = pi;
              }
              hit = true;
              break;
            }
          }
        }
        // Hit remote players in PvP-enabled multiplayer rooms
        if (!hit && pr.owner === 'player' && this.mpClient.isConnected() && this.mpRoomInfo?.allowPvp) {
          for (const av of this.remoteAvatars.values()) {
            const targetCenter = av.mesh.position.clone().add(new THREE.Vector3(0, 1.15, 0));
            if (pr.pos.distanceTo(targetCenter) < 1.35) {
              this.mpClient.sendPlayerHit(av.data.id, pr.damage, pr.weaponName);
              this.audio.playHit();
              this.spawnBurst(pr.pos, 0xff595e, 10);
              this.showToast(`Hit ${av.data.name} (-${Math.round(pr.damage)} HP)`);
              hit = true;
              break;
            }
          }
        }
        // Surface detonation & shallow-angle ocean skipping for cannonballs & explosive shells
        if (!hit && pr.explosive) {
          const waveSurface = sampleWaveHeight(pr.pos.x, pr.pos.z, this.elapsed, this.stormFactor);
          const solidSurface = this.getSupportSurfaceHeight(pr.pos.x, pr.pos.y + 1.4, pr.pos.z);
          const surfaceY = Math.max(waveSurface, solidSurface);
          if (pr.pos.y <= surfaceY + 0.18) {
            const horizSpd = Math.hypot(pr.vel.x, pr.vel.z);
            const hitWater = solidSurface < waveSurface - 0.12;
            if (hitWater && !pr.skipped && pr.vel.y < 0 && Math.abs(pr.vel.y) < 12 && horizSpd > 18) {
              // Authentic naval cannonball water skip!
              pr.skipped = true;
              pr.pos.y = waveSurface + 0.25;
              pr.vel.y = Math.abs(pr.vel.y) * 0.58 + 3.2;
              pr.vel.x *= 0.78;
              pr.vel.z *= 0.78;
              this.audio.playSplash();
              this.spawnBurst(pr.pos, 0xdbf5ff, 12);
            } else {
              hit = true;
            }
          }
        }
        // Explosive splash blast for Broadside Handcannon & Deck Cannons across ALL nearby enemies & rigid bodies!
        if (hit && pr.explosive) {
          this.spawnBurst(pr.pos, 0xff9f1c, 16);
          this.physicsWorld.applyExplosionImpulse(pr.pos, 10.5, 24);
          for (let sh = 0; sh < 3; sh++) {
            const sAng = Math.random() * Math.PI * 2;
            this.physicsWorld.spawnProp(
              'shrapnel',
              pr.pos.clone().add(new THREE.Vector3(0, 0.35, 0)),
              new THREE.Vector3(Math.cos(sAng) * (5 + Math.random() * 6), 4 + Math.random() * 5, Math.sin(sAng) * (5 + Math.random() * 6)),
              new THREE.Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14),
              6.5,
            );
          }
          // Radial shockwave push on nearby pirates & raft hull
          const splashRadius = 5.5;
          const splashDmg = Math.round(pr.damage * 0.48);
          const wId = pr.weaponId || 'broadside_handcannon';
          for (let pi = this.pirates.length - 1; pi >= 0; pi--) {
            if (pi === directHitPirateIdx) continue;
            const pDist = this.pirates[pi].pos.distanceTo(pr.pos);
            if (pDist < splashRadius) {
              this.pirates[pi].hp -= splashDmg;
              const away = this.pirates[pi].pos.clone().sub(pr.pos).setY(0).normalize();
              this.pirates[pi].knockVel.addScaledVector(away, 10.5 * (1 - pDist / splashRadius));
              if (this.pirates[pi].hp <= 0) this.killPirate(pi);
            }
          }
          if (!directHitShark && this.sharkMesh.visible && this.sharkPos.distanceTo(pr.pos) < splashRadius) {
            this.damageShark(splashDmg);
          }
          if (!directHitBoss && this.activeBoss && !this.activeBoss.dying) {
            const bCenter = this.activeBoss.pos.clone().add(new THREE.Vector3(0, 2, 0));
            if (bCenter.distanceTo(pr.pos) < splashRadius + 2.2 * this.activeBoss.def.scale) {
              this.damageBoss(splashDmg, wId);
            }
          }
          if (this.mode !== 'tdm') {
            for (const mBoss of this.worldStreamer.getLoadedMonumentBosses()) {
              if (!mBoss.alive || mBoss.monumentId === directHitMonumentId) continue;
              const bossCenter = mBoss.pos.clone().add(new THREE.Vector3(0, 1.5, 0));
              if (bossCenter.distanceTo(pr.pos) < splashRadius + mBoss.spec.scale) {
                this.damageMonumentBoss(mBoss, splashDmg, wId);
              }
            }
          }
          if (pr.owner === 'player' && this.mpClient.isConnected() && this.mpRoomInfo?.allowPvp) {
            for (const av of this.remoteAvatars.values()) {
              if (av.mesh.position.distanceTo(pr.pos) < splashRadius) {
                this.mpClient.sendPlayerHit(av.data.id, splashDmg, `${pr.weaponName} Blast`);
              }
            }
          }
          if (this.mode === 'tdm' && this.tdmState) {
            for (const bot of this.tdmBots) {
              if (bot.respawnTimer > 0 || bot.team === pr.owner) continue;
              if (bot.pos.distanceTo(pr.pos) < splashRadius) {
                bot.hp -= splashDmg;
                if (bot.hp <= 0) {
                  bot.respawnTimer = 4.0;
                  if (pr.ownerName === this.playerName) this.tdmState.playerKills++;
                  this.recordTDMKill(
                    pr.ownerName,
                    pr.owner === 'blue' ? 'blue' : 'red',
                    bot.name,
                    bot.team,
                    pr.weaponName,
                  );
                }
              }
            }
          }
        }
        // Hit Pirate Ship
        if (!hit && this.pirateShipActive && pr.pos.distanceTo(this.pirateShipPos.clone().add(new THREE.Vector3(0, 2, 0))) < 6.5) {
          this.pirateShipHp -= pr.damage;
          this.spawnBurst(pr.pos, 0xff9f1c, 12);
          this.audio.playHit();
          if (this.pirateShipHp <= 0) {
            this.coins += 120;
            this.addItem('wood', 10);
            this.addItem('metal', 3);
            this.showToast('Sank the Pirate Warship! +120 Coins, 10 Wood, 3 Metal!');
            this.clearPirateRaid();
          }
          hit = true;
        }
        // Hit Island Wildlife
        if (!hit && this.mode !== 'tdm' && pr.owner === 'player') {
          const animalHit = this.worldStreamer.damageAnimalNearPoint(pr.pos, 1.45, pr.damage);
          if (animalHit) {
            this.audio.playHit();
            this.spawnBurst(animalHit.pos, animalHit.killed ? 0xffb703 : 0xe63946, animalHit.killed ? 12 : 6);
            if (animalHit.killed) {
              this.addItem(animalHit.dropItem, animalHit.dropCount);
              this.coins += animalHit.coinBonus;
              this.showToast(
                `Hunted ${animalHit.name}! +${animalHit.dropCount} ${ITEMS[animalHit.dropItem]?.name ?? animalHit.dropItem} & +${animalHit.coinBonus}g`,
              );
              this.pushHudNow();
            }
            hit = true;
          }
        }
        // Hit TDM bots
        if (!hit && this.mode === 'tdm' && this.tdmState) {
          for (const bot of this.tdmBots) {
            if (bot.respawnTimer > 0 || bot.team === pr.owner) continue;
            if (pr.pos.distanceTo(bot.pos.clone().add(new THREE.Vector3(0, 1.1, 0))) < 1.25) {
              bot.hp -= pr.damage;
              this.spawnBurst(pr.pos, 0xff6b6b, 7);
              if (pr.owner === this.tdmState.playerTeam && pr.ownerName === this.playerName) {
                this.audio.playHit();
              }
              if (bot.hp <= 0) {
                bot.respawnTimer = 4.0;
                if (pr.ownerName === this.playerName) this.tdmState.playerKills++;
                this.recordTDMKill(
                  pr.ownerName,
                  pr.owner === 'blue' ? 'blue' : 'red',
                  bot.name,
                  bot.team,
                  pr.weaponName,
                );
              }
              hit = true;
              break;
            }
          }
        }
      }

      const wy = sampleWaveHeight(pr.pos.x, pr.pos.z, this.elapsed, this.stormFactor);
      if (hit || pr.life <= 0 || pr.pos.y < wy - 0.5) {
        if (!hit && pr.pos.y <= wy) this.spawnBurst(pr.pos, 0xcaf0f8, 5);
        this.scene.remove(pr.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.vel.y -= pt.gravity * dt;
      pt.mesh.position.addScaledVector(pt.vel, dt);
      pt.mesh.scale.setScalar(Math.max(0.01, pt.life / pt.maxLife));
      if (pt.life <= 0) {
        this.scene.remove(pt.mesh);
        this.particles.splice(i, 1);
      }
    }
  }

  // ==================== PLAYER PHYSICS, BUOYANCY & MOVEMENT ====================

  private updatePlayerAndRaft(dt: number) {
    // 1. 4-Corner Spring-Damped Raft Buoyancy & Sailing Physics
    if (this.mode !== 'tdm') {
      let sailCount = 0;
      let engineCount = 0;
      let turboEngineCount = 0;
      for (const b of this.blocks.values()) {
        if (b.type === 'sail') sailCount++;
        else if (b.type === 'engine') engineCount++;
        else if (b.type === 'turbo_engine') turboEngineCount++;
      }
      const hasSail = sailCount > 0;
      const hasEngine = engineCount > 0 || turboEngineCount > 0;
      const engineerBonus = this.crewActors.filter((c) => c.data.job === 'engineer').length * 3.0;
      const windSailMult =
        this.weather === 'windy'
          ? 1.55
          : this.weather === 'storm'
            ? 1.45
            : this.weather === 'rain'
              ? 1.18
              : this.weather === 'snow'
                ? 1.12
                : this.weather === 'fog'
                  ? 0.78
                  : this.weather === 'heatwave'
                    ? 0.95
                    : 1.0;
      const sailThrust =
        !this.anchorDropped && hasSail && this.sailOpen
          ? (8.5 + Math.min(2, sailCount - 1) * 3.5) * windSailMult
          : 0;
      const engineThrust =
        !this.anchorDropped && hasEngine && this.engineRunning
          ? Math.min(72, engineCount * 14.0 + turboEngineCount * 28.0)
          : 0;
      const overdriveMult =
        this.steering &&
        !this.anchorDropped &&
        this.keys.has(this.settings.keybinds.sprint) &&
        sailThrust + engineThrust > 0
          ? 1.85
          : 1.0;
      const autopilotCruise = this.homeAutopilot && !this.anchorDropped && !this.steering ? 11.5 : 0;
      const targetSpeed =
        sailThrust + engineThrust + autopilotCruise > 0
          ? Math.min(125, Math.max(autopilotCruise, (sailThrust + engineThrust + engineerBonus) * overdriveMult))
          : 0;

      // Regenerate passive station timers & animate deck pennants
      const rainMult =
        this.weather === 'storm'
          ? 3.2
          : this.weather === 'rain'
            ? 2.4
            : this.weather === 'snow'
              ? 1.5
              : this.weather === 'fog'
                ? 1.2
                : this.weather === 'heatwave'
                  ? 0.65
                  : 1.0;
      const cropMult =
        this.weather === 'storm'
          ? 2.0
          : this.weather === 'rain'
            ? 1.8
            : this.weather === 'heatwave'
              ? 1.25
              : this.weather === 'snow'
                ? 0.75
                : 1.0;
      for (const b of this.blocks.values()) {
        if (b.type === 'purifier') {
          const cur = b.meta?.waterCharge ?? 1;
          if (cur < 1) {
            b.meta = { ...(b.meta || {}), waterCharge: Math.min(1, cur + dt / 22) };
          }
        } else if (b.type === 'rain_catcher') {
          const cur = b.meta?.waterCharge ?? 1;
          if (cur < 1) {
            b.meta = { ...(b.meta || {}), waterCharge: Math.min(1, cur + (dt * rainMult) / 18) };
          }
        } else if (b.type === 'crop_plot') {
          const cur = b.meta?.cropGrowth ?? 1;
          if (cur < 1) {
            b.meta = { ...(b.meta || {}), cropGrowth: Math.min(1, cur + (dt * cropMult) / 28) };
          }
        } else if (b.type === 'flagpole') {
          const mesh = this.blockMeshes.get(b.key);
          const flag = mesh?.getObjectByName('animated_flag');
          if (flag) {
            flag.rotation.y = Math.sin(this.elapsed * (4.2 + this.stormFactor * 4.5) + b.gx) * (0.22 + this.stormFactor * 0.25);
          }
        }
      }

      // Compute dynamic hull footprint & mass for authentic buoyancy inertia and island collisions
      let minLx = Infinity;
      let maxLx = -Infinity;
      let minLz = Infinity;
      let maxLz = -Infinity;
      let hullMass = 0;
      for (const b of this.blocks.values()) {
        const lx = b.gx * RAFT_TILE_SIZE;
        const lz = b.gz * RAFT_TILE_SIZE;
        if (lx < minLx) minLx = lx;
        if (lx > maxLx) maxLx = lx;
        if (lz < minLz) minLz = lz;
        if (lz > maxLz) maxLz = lz;
        hullMass +=
          b.type === 'iron_foundation' || b.type === 'triangle_iron' || b.type === 'armor_wall' || b.type === 'turbo_engine'
            ? 2.2
            : b.type === 'engine' || b.type === 'cannon' || b.type === 'ballista'
              ? 1.7
              : 1.0;
      }
      if (!Number.isFinite(minLx)) {
        minLx = -1.4;
        maxLx = 1.4;
        minLz = -1.4;
        maxLz = 1.4;
      }
      const centerLx = (minLx + maxLx) * 0.5;
      const centerLz = (minLz + maxLz) * 0.5;
      const halfSpanX = Math.max(1.8, (maxLx - minLx) * 0.5 + 1.1);
      const halfSpanZ = Math.max(1.8, (maxLz - minLz) * 0.5 + 1.1);
      const massInertia = THREE.MathUtils.clamp(0.72 + Math.sqrt(Math.max(4, hullMass)) * 0.14, 0.85, 2.35);

      const prevRaftX = this.raftPos.x;
      const prevRaftZ = this.raftPos.z;
      const prevRaftYaw = this.raftYaw;

      if (this.steering) {
        if (this.homeAutopilot) this.homeAutopilot = false;
        const turnInput = (this.keys.has(this.settings.keybinds.left) ? 1 : 0) - (this.keys.has(this.settings.keybinds.right) ? 1 : 0);
        const targetYawVel = (turnInput * 0.96) / Math.min(1.55, massInertia);
        this.raftYawVel = THREE.MathUtils.damp(this.raftYawVel, targetYawVel, 5.2, dt);
        // Realistic sailing heel: raft tilts outward when carving turns under speed
        if (turnInput !== 0 && this.raftSpeed > 0.6) {
          this.raftRollVel += (turnInput * 0.52 * Math.min(1.25, this.raftSpeed / 4.5) * dt) / massInertia;
        }
        if (this.keys.has(this.settings.keybinds.forward)) {
          this.anchorDropped = false;
          if (hasSail) this.sailOpen = true;
          if (hasEngine) this.engineRunning = true;
        }
        if (this.keys.has(this.settings.keybinds.backward)) {
          this.sailOpen = false;
          this.engineRunning = false;
        }
      } else if (this.homeAutopilot && !this.anchorDropped) {
        const home = this.customIslands.getHomeIsland();
        if (!home) {
          this.homeAutopilot = false;
        } else {
          const dockX = home.x;
          const dockZ = home.z + home.radius + 11;
          const dx = dockX - this.raftPos.x;
          const dz = dockZ - this.raftPos.z;
          const dockDist = Math.hypot(dx, dz);
          const centerDist = Math.hypot(home.x - this.raftPos.x, home.z - this.raftPos.z);
          if (dockDist <= 9.5 || centerDist <= home.radius + 12.5) {
            this.homeAutopilot = false;
            this.sailOpen = false;
            this.engineRunning = false;
            this.raftSpeed *= 0.15;
            this.raftYawVel = 0;
            this.audio.playAnchor();
            this.showToast(`Arrived Home at ${home.name}'s cove dock! Step ashore to build your base.`);
            this.pushHudNow();
          } else {
            const desiredYaw = Math.atan2(dx, -dz);
            const yawErr = Math.atan2(Math.sin(desiredYaw - this.raftYaw), Math.cos(desiredYaw - this.raftYaw));
            const autoTurn = THREE.MathUtils.clamp(yawErr * 1.6, -0.95, 0.95);
            this.raftYawVel = THREE.MathUtils.damp(this.raftYawVel, autoTurn, 4.8, dt);
          }
        }
      } else {
        this.raftYawVel = THREE.MathUtils.damp(this.raftYawVel, 0, 4.4, dt);
      }
      this.raftYaw += this.raftYawVel * dt;

      const accelDamp = this.anchorDropped ? 5.8 : 1.75 / Math.min(1.45, massInertia * 0.85);
      this.raftSpeed = THREE.MathUtils.damp(this.raftSpeed, targetSpeed, accelDamp, dt);
      this.raftPos.x += Math.sin(this.raftYaw) * this.raftSpeed * dt;
      this.raftPos.z -= Math.cos(this.raftYaw) * this.raftSpeed * dt;

      // Subtle wind leeway drift when unanchored in windy/stormy seas
      if (!this.anchorDropped && this.windSpeedKnots > 10) {
        const leeway = ((this.windSpeedKnots - 10) * 0.032) / massInertia;
        this.raftPos.x += Math.cos(this.windAngle) * leeway * dt;
        this.raftPos.z += Math.sin(this.windAngle) * leeway * dt;
      }

      // Raft-vs-Island shoreline grounding & elastic hull bounce collision
      this.raftGroundBounceCd = Math.max(0, this.raftGroundBounceCd - dt);
      const cosPre = Math.cos(this.raftYaw);
      const sinPre = Math.sin(this.raftYaw);
      const hullChecks: Array<[number, number]> = [
        [centerLx - halfSpanX, centerLz - halfSpanZ],
        [centerLx + halfSpanX, centerLz - halfSpanZ],
        [centerLx - halfSpanX, centerLz + halfSpanZ],
        [centerLx + halfSpanX, centerLz + halfSpanZ],
        [centerLx, centerLz - halfSpanZ],
        [centerLx, centerLz + halfSpanZ],
      ];
      let pushOutX = 0;
      let pushOutZ = 0;
      let hitShoreCount = 0;
      for (const [lx, lz] of hullChecks) {
        const wx = this.raftPos.x + lx * cosPre + lz * sinPre;
        const wz = this.raftPos.z - lx * sinPre + lz * cosPre;
        const th = Math.max(
          this.worldStreamer.getTerrainHeightAt(wx, wz),
          this.customIslands.getTerrainHeightAt(wx, wz),
        );
        if (th > 0.36) {
          const rx = this.raftPos.x - wx;
          const rz = this.raftPos.z - wz;
          const rLen = Math.hypot(rx, rz) || 1;
          pushOutX += (rx / rLen) * Math.min(1.6, th - 0.25);
          pushOutZ += (rz / rLen) * Math.min(1.6, th - 0.25);
          hitShoreCount++;
        }
      }
      if (hitShoreCount > 0) {
        const pLen = Math.hypot(pushOutX, pushOutZ) || 1;
        const nx = pushOutX / pLen;
        const nz = pushOutZ / pLen;
        const bump = Math.min(0.95, 0.22 + this.raftSpeed * dt * 1.35);
        this.raftPos.x += nx * bump;
        this.raftPos.z += nz * bump;
        if (this.raftSpeed > 1.8 && this.raftGroundBounceCd <= 0) {
          this.raftGroundBounceCd = 0.75;
          this.raftPitchVel += (Math.random() - 0.5) * 0.55 + Math.min(0.6, this.raftSpeed * 0.04);
          this.raftRollVel += (Math.random() - 0.5) * 0.55;
          this.screenShake = Math.max(this.screenShake, Math.min(0.14, this.raftSpeed * 0.012));
          this.audio.playHeavyLand();
          this.spawnBurst(new THREE.Vector3(this.raftPos.x - nx * halfSpanX, this.raftPos.y + 0.25, this.raftPos.z - nz * halfSpanZ), 0xdbf5ff, 10);
        }
        this.raftSpeed *= 0.62;
      }

      // Multiplayer raft sailing & environment synchronization
      if (this.mpClient.isConnected() && this.mode === 'multiplayer') {
        if (!this.steering && this.remoteVoyageTarget) {
          const dx = this.remoteVoyageTarget.raftX - this.raftPos.x;
          const dz = this.remoteVoyageTarget.raftZ - this.raftPos.z;
          const distSq = dx * dx + dz * dz;
          if (distSq > 480) {
            this.raftPos.x = this.remoteVoyageTarget.raftX;
            this.raftPos.z = this.remoteVoyageTarget.raftZ;
            this.raftYaw = this.remoteVoyageTarget.raftYaw;
          } else if (distSq > 0.002) {
            const blend = Math.min(1, dt * 4.5);
            this.raftPos.x += dx * blend;
            this.raftPos.z += dz * blend;
            let yawDiff = this.remoteVoyageTarget.raftYaw - this.raftYaw;
            while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
            while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
            this.raftYaw += yawDiff * Math.min(1, dt * 6);
          }
        }
        this.mpVoyageSyncTimer -= dt;
        const shouldBroadcastVoyage =
          this.steering || (this.mpRoomInfo?.isHost && (this.raftSpeed > 0.25 || this.mpVoyageSyncTimer <= -2.0));
        if (shouldBroadcastVoyage && this.mpVoyageSyncTimer <= 0) {
          this.mpVoyageSyncTimer = this.steering ? 0.55 : 2.2;
          this.emitVoyageSync(false);
        }
        // Host periodically broadcasts shared shark & active boss state so all 10 captains fight the same PvE threats
        if (this.mpRoomInfo?.isHost && (this.activeBoss || this.sharkHp < 90 || this.sharkState === 'bite')) {
          this.mpClient.sendPveSync({
            sharkHp: Math.round(this.sharkHp),
            sharkX: this.sharkPos.x,
            sharkZ: this.sharkPos.z,
            sharkState: this.sharkState,
            ...(this.activeBoss
              ? {
                  bossId: String(this.activeBoss.def.id),
                  bossHp: Math.round(this.activeBoss.hp),
                  bossMaxHp: Math.round(this.activeBoss.maxHp),
                  bossPhase: this.activeBoss.phase,
                  bossX: this.activeBoss.pos.x,
                  bossZ: this.activeBoss.pos.z,
                }
              : {}),
            updatedAt: Date.now(),
          });
        }
      }

      // Sample ocean waves at 8 real hull perimeter points for mass-scaled spring-damped heave, pitch & roll
      const cosY = Math.cos(this.raftYaw);
      const sinY = Math.sin(this.raftYaw);
      const sampleHull = (lx: number, lz: number) =>
        sampleWaveHeight(
          this.raftPos.x + lx * cosY + lz * sinY,
          this.raftPos.z - lx * sinY + lz * cosY,
          this.elapsed,
          this.stormFactor,
        );
      const hFL = sampleHull(centerLx - halfSpanX, centerLz - halfSpanZ);
      const hFR = sampleHull(centerLx + halfSpanX, centerLz - halfSpanZ);
      const hBL = sampleHull(centerLx - halfSpanX, centerLz + halfSpanZ);
      const hBR = sampleHull(centerLx + halfSpanX, centerLz + halfSpanZ);
      const hF = sampleHull(centerLx, centerLz - halfSpanZ);
      const hB = sampleHull(centerLx, centerLz + halfSpanZ);
      const hL = sampleHull(centerLx - halfSpanX, centerLz);
      const hR = sampleHull(centerLx + halfSpanX, centerLz);

      const targetHeave = (hFL + hFR + hBL + hBR + hF + hB + hL + hR) * 0.125;
      let targetPitch = Math.atan2(((hBL + hBR + hB) - (hFL + hFR + hF)) / 3, halfSpanZ * 2) * 0.62;
      let targetRoll = Math.atan2(((hFL + hBL + hL) - (hFR + hBR + hR)) / 3, halfSpanX * 2) * 0.62;

      // Live player weight distribution: standing near an edge gently heels the raft toward your weight!
      const playerOnRaft = this.isPointOverRaft(this.playerPos.x, this.playerPos.z) && !this.underwater && this.onGround;
      if (playerOnRaft) {
        _vec3B.copy(this.playerPos);
        this.raftGroup.worldToLocal(_vec3B);
        const leverX = (_vec3B.x - centerLx) / Math.max(2.0, halfSpanX);
        const leverZ = (_vec3B.z - centerLz) / Math.max(2.0, halfSpanZ);
        const weightTorque = 0.048 / massInertia;
        targetRoll += THREE.MathUtils.clamp(-leverX * weightTorque, -0.06, 0.06);
        targetPitch += THREE.MathUtils.clamp(leverZ * weightTorque, -0.06, 0.06);
      }

      const heaveK = 22 / Math.sqrt(massInertia);
      const rotK = 15.5 / massInertia;
      const dampHeave = 5.4 / Math.pow(massInertia, 0.25);
      const dampRot = 4.6 / Math.pow(massInertia, 0.25);

      this.raftHeaveVel += ((targetHeave - this.raftHeaveY) * heaveK - this.raftHeaveVel * dampHeave) * dt;
      this.raftHeaveY += this.raftHeaveVel * dt;
      this.raftPitchVel += ((targetPitch - this.raftPitch) * rotK - this.raftPitchVel * dampRot) * dt;
      this.raftPitch += this.raftPitchVel * dt;
      this.raftRollVel += ((targetRoll - this.raftRoll) * rotK - this.raftRollVel * dampRot) * dt;
      this.raftRoll += this.raftRollVel * dt;

      this.raftDeltaPos.set(this.raftPos.x - prevRaftX, this.raftHeaveY - this.raftPos.y, this.raftPos.z - prevRaftZ);
      this.raftDeltaYaw = this.raftYaw - prevRaftYaw;

      this.raftPos.y = this.raftHeaveY;
      this.raftGroup.position.copy(this.raftPos);
      this.raftGroup.rotation.set(this.raftPitch, this.raftYaw, this.raftRoll);
      this.raftGroup.updateMatrixWorld(true);

      // Wake spray foam trail behind stern when sailing or running engines
      if (this.raftSpeed > 1.4) {
        this.wakeSpawnTimer -= dt;
        if (this.wakeSpawnTimer <= 0) {
          this.wakeSpawnTimer = 0.14;
          const stern = new THREE.Vector3(
            this.raftPos.x - Math.sin(this.raftYaw) * halfSpanZ + (Math.random() - 0.5) * halfSpanX,
            this.raftPos.y + 0.08,
            this.raftPos.z + Math.cos(this.raftYaw) * halfSpanZ + (Math.random() - 0.5) * halfSpanX,
          );
          this.spawnBurst(stern, 0xe8f9ff, 3);
        }
      }

      // Full rigid-body translational + rotational carry for player standing on the moving/turning raft
      if (this.isPointOverRaft(this.playerPos.x, this.playerPos.z) && !this.underwater) {
        if (Math.abs(this.raftDeltaYaw) > 0.00001) {
          const rx = this.playerPos.x - prevRaftX;
          const rz = this.playerPos.z - prevRaftZ;
          const cD = Math.cos(this.raftDeltaYaw);
          const sD = Math.sin(this.raftDeltaYaw);
          this.playerPos.x = prevRaftX + (rx * cD + rz * sD) + this.raftDeltaPos.x;
          this.playerPos.z = prevRaftZ + (-rx * sD + rz * cD) + this.raftDeltaPos.z;
          if (this.steering) {
            this.playerYaw += this.raftDeltaYaw;
          }
        } else {
          this.playerPos.x += this.raftDeltaPos.x;
          this.playerPos.z += this.raftDeltaPos.z;
        }
      }

      // Animate flames, billowing sails, spinning marine engines & swaying raft crop planters
      const enginesActive = hasEngine && this.engineRunning && !this.anchorDropped;
      this.engineSmokeTimer -= dt;
      const emitEngineSteam = enginesActive && this.engineSmokeTimer <= 0;
      if (emitEngineSteam) this.engineSmokeTimer = 0.3;

      for (const [bKey, m] of this.blockMeshes.entries()) {
        const block = this.blocks.get(bKey);
        const flame = m.getObjectByName('animated_flame');
        if (flame) {
          flame.scale.set(
            0.9 + Math.sin(this.elapsed * 14) * 0.14,
            0.85 + Math.cos(this.elapsed * 19) * 0.22,
            0.9 + Math.sin(this.elapsed * 14) * 0.14,
          );
        }
        const sail = m.getObjectByName('sail_cloth');
        if (sail) {
          sail.scale.z = this.sailOpen ? 1.15 + Math.sin(this.elapsed * 3.5) * 0.12 : 0.22;
        }
        const wheel = m.getObjectByName('engine_wheel');
        if (wheel && enginesActive) {
          if (block?.type === 'turbo_engine') {
            wheel.rotation.z += dt * 7.5;
          } else {
            wheel.rotation.x += dt * 5.2;
          }
        }
        if (emitEngineSteam && (block?.type === 'engine' || block?.type === 'turbo_engine')) {
          const stack = m.getObjectByName('engine_stack');
          if (stack) {
            const worldTip = new THREE.Vector3(0, 0.92, 0);
            stack.localToWorld(worldTip);
            this.spawnBurst(worldTip, 0xe6eff5, 2);
          }
        }
        const crop = m.getObjectByName('crop_crown');
        if (crop) {
          const gust = 1 + this.stormFactor * 1.4;
          crop.rotation.z = Math.sin(this.elapsed * 1.7 + m.position.x) * 0.07 * gust;
          crop.rotation.x = Math.cos(this.elapsed * 1.3 + m.position.z) * 0.05 * gust;
        }
      }
    }

    if (this.screen !== 'playing' || this.paused || this.modalOpen || this.externalAdPause) return;
    if (this.mode === 'tdm' && this.tdmState && (this.tdmState.respawnTimer > 0 || this.tdmState.matchOver)) return;

    // 2. Gather input (desktop keyboard + mobile joystick)
    let moveF = 0;
    let moveR = 0;
    if (!this.steering) {
      if (this.keys.has(this.settings.keybinds.forward) || this.settings.autoRun) moveF += 1;
      if (this.keys.has(this.settings.keybinds.backward)) moveF -= 1;
      if (this.keys.has(this.settings.keybinds.right)) moveR += 1;
      if (this.keys.has(this.settings.keybinds.left)) moveR -= 1;
      moveF += this.mobileMove.y;
      moveR += this.mobileMove.x;
    }
    const len = Math.hypot(moveF, moveR);
    if (len > 1) {
      moveF /= len;
      moveR /= len;
    }

    const exhausted = this.mode === 'survival' && (this.hunger < 15 || this.thirst < 15 || this.stamina < 8);
    const sprinting = !exhausted && (this.keys.has(this.settings.keybinds.sprint) || this.mobileSprint) && this.stamina > 8 && moveF > 0.2;
    const crouching = this.keys.has(this.settings.keybinds.crouch);

    // Lean Q/E
    const targetLean = (this.keys.has('KeyQ') ? 0.075 : 0) - (this.keys.has('KeyE') ? 0.075 : 0);
    this.leanAngle = THREE.MathUtils.damp(this.leanAngle, targetLean, 10, dt);

    _forward.set(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw));
    _right.set(Math.cos(this.playerYaw), 0, -Math.sin(this.playerYaw));

    // Crouch-slide impulse when tapping Crouch while sprinting on ground
    if (this.slideTimer > 0) {
      this.slideTimer = Math.max(0, this.slideTimer - dt);
      const slideSpd = 10.6 * (0.45 + 0.55 * (this.slideTimer / 0.45));
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, this.slideDir.x * slideSpd, 10, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, this.slideDir.z * slideSpd, 10, dt);
    } else {
      const fatigueScale = exhausted ? 0.8 : 1.0;
      const heldWeaponSpeedBoost = this.hotbar[this.hotbarIndex]?.itemId === 'abyssal_stormblade' ? 1.2 : 1.0;
      const speed = (this.flying
        ? (sprinting ? 22 : 12)
        : this.underwater
          ? (sprinting ? 6.0 : 4.1)
          : crouching
            ? 3.1
            : sprinting
              ? 8.3
              : 5.4) * fatigueScale * heldWeaponSpeedBoost;

      _vec3A.set(0, 0, 0).addScaledVector(_forward, moveF * speed).addScaledVector(_right, moveR * speed);
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, _vec3A.x, this.onGround ? 12 : 5.5, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, _vec3A.z, this.onGround ? 12 : 5.5, dt);
    }

    // Coyote time & jump buffer timers for ultra-responsive platforming physics
    if (this.onGround) this.coyoteTimer = 0.12;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);

    // Compute exact support surface height (Raft tiles / TDM arena / Procedural Islands / Enterable Houses)
    const waveAtPlayer = sampleWaveHeight(this.playerPos.x, this.playerPos.z, this.elapsed, this.stormFactor);
    const supportY = this.getSupportSurfaceHeight(this.playerPos.x, this.playerPos.y, this.playerPos.z);

    if (this.flying && this.mode === 'sandbox') {
      let flyY = 0;
      if (this.keys.has(this.settings.keybinds.jump)) flyY += 10;
      if (crouching) flyY -= 10;
      this.playerVel.y = THREE.MathUtils.damp(this.playerVel.y, flyY, 10, dt);
      this.playerPos.addScaledVector(this.playerVel, dt);
      this.onGround = false;
      this.underwater = false;
      this.wasInWater = false;
      this.peakAirFallSpeed = 0;
    } else {
      const wasOnGround = this.onGround;
      const inWater = supportY < waveAtPlayer - 0.15 && this.playerPos.y < waveAtPlayer + 0.55;
      // Plunge splash impulse when jumping/diving from air into ocean waves (water cushions fall safely!)
      if (inWater && !this.wasInWater && this.playerVel.y < -4.2) {
        this.audio.playSplash();
        this.spawnBurst(new THREE.Vector3(this.playerPos.x, waveAtPlayer + 0.15, this.playerPos.z), 0xdbf5ff, 14);
        this.playerVel.y *= 0.36;
        this.peakAirFallSpeed = 0;
      }
      this.wasInWater = inWater;
      this.underwater = this.playerPos.y < waveAtPlayer - 0.35;
      this.audio.setUnderwater(this.underwater);

      if (inWater) {
        // Swimming & diving buoyancy with hydrodynamic drag + realistic ocean wave current drift
        const buoyTarget = waveAtPlayer + 0.32;
        if (this.keys.has(this.settings.keybinds.jump)) {
          this.playerVel.y = THREE.MathUtils.damp(this.playerVel.y, 4.8, 7, dt);
        } else if (crouching) {
          this.playerVel.y = THREE.MathUtils.damp(this.playerVel.y, -4.4, 7, dt);
        } else {
          const pull = (buoyTarget - this.playerPos.y) * 4.5;
          this.playerVel.y = THREE.MathUtils.damp(this.playerVel.y, THREE.MathUtils.clamp(pull, -3.5, 4.5), 5, dt);
        }
        // Subtle real-life ocean swell current drift (stronger during storms)
        const currentStr = 0.25 + this.stormFactor * 1.15;
        this.playerPos.x += Math.cos(this.elapsed * 0.4) * currentStr * dt;
        this.playerPos.z += Math.sin(this.elapsed * 0.32) * currentStr * dt;

        // Surface swimming stroke splash ripples
        if (!this.underwater && Math.hypot(moveF, moveR) > 0.25) {
          this.swimSplashTimer -= dt;
          if (this.swimSplashTimer <= 0) {
            this.swimSplashTimer = sprinting ? 0.38 : 0.58;
            this.audio.playFootstep('water');
            this.spawnBurst(new THREE.Vector3(this.playerPos.x, waveAtPlayer + 0.08, this.playerPos.z), 0xdbf5ff, 3);
          }
        }
        this.onGround = false;
        this.peakAirFallSpeed = 0;
      } else {
        this.playerVel.y -= 21.5 * dt;
        if (!this.onGround && this.playerVel.y < -this.peakAirFallSpeed) {
          this.peakAirFallSpeed = -this.playerVel.y;
        }
      }

      this.playerPos.addScaledVector(this.playerVel, dt);

      // Solid horizontal collision push-out against raft walls/stations & island structures/obstacles
      if (this.mode !== 'tdm') {
        this.resolveRaftCollisions(this.playerPos);
        this.worldStreamer.resolveObstacleCollisions(this.playerPos, 0.48);
        this.customIslands.resolveActorCollision(this.playerPos, 0.48);
      }

      // Ground / Raft Floor / House Floor collision (re-sampled at post-move position for zero 1-frame lag!)
      const postSupportY = this.getSupportSurfaceHeight(this.playerPos.x, this.playerPos.y, this.playerPos.z);
      const eyeH = crouching || this.slideTimer > 0 ? 1.12 : 1.68;
      const minFootY = postSupportY;
      if (this.playerPos.y - eyeH <= minFootY && postSupportY > -8) {
        this.playerPos.y = minFootY + eyeH;
        if (this.playerVel.y < 0) this.playerVel.y = 0;
        this.onGround = true;

        // Realistic landing impact knee-dip + raft hull ripple + cliff/tower fall damage
        if (!wasOnGround && this.peakAirFallSpeed > 5.0) {
          const impact = this.peakAirFallSpeed;
          this.landDip = Math.min(0.28, impact * 0.017);
          const landedOnRaft = this.isPointOverRaft(this.playerPos.x, this.playerPos.z);
          if (landedOnRaft) {
            this.raftHeaveVel -= Math.min(2.2, impact * 0.14);
            _vec3B.copy(this.playerPos);
            this.raftGroup.worldToLocal(_vec3B);
            this.raftRollVel += THREE.MathUtils.clamp(-_vec3B.x * impact * 0.015, -0.35, 0.35);
            this.raftPitchVel += THREE.MathUtils.clamp(_vec3B.z * impact * 0.015, -0.35, 0.35);
          }
          if (impact > 13.5) {
            this.audio.playHeavyLand();
            this.screenShake = Math.max(this.screenShake, Math.min(0.26, (impact - 12) * 0.03));
            if (this.mode !== 'sandbox' && this.mode !== 'tdm') {
              const fallDmg = Math.round((impact - 12.5) * 6.5);
              if (fallDmg > 0) {
                this.damagePlayer(fallDmg, 'Hard Fall');
                this.showToast(`Hard landing! -${fallDmg} HP`);
              }
            }
          } else {
            const onWood =
              landedOnRaft ||
              this.worldStreamer.getStructureFloorHeightAt(this.playerPos.x, this.playerPos.y, this.playerPos.z) > -8;
            this.audio.playFootstep(onWood ? 'wood' : 'sand');
          }
        }
        this.peakAirFallSpeed = 0;
      } else {
        this.onGround = false;
      }

      // Execute buffered jump on landing or within coyote grace window (equal-and-opposite push on raft deck!)
      if (this.jumpBufferTimer > 0 && (this.onGround || this.coyoteTimer > 0)) {
        if (this.isPointOverRaft(this.playerPos.x, this.playerPos.z)) {
          this.raftHeaveVel -= 0.42;
        }
        this.playerVel.y = 8.4;
        this.onGround = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        if (this.mode !== 'sandbox') {
          this.stamina = Math.max(0, this.stamina - 9);
        }
      }

      // Clamp seafloor
      if (this.playerPos.y < -14) {
        this.playerPos.y = -14;
        this.playerVel.y = Math.max(0, this.playerVel.y);
      }

      // TDM arena bounds
      if (this.mode === 'tdm') {
        this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, -13, 13);
        this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z, -29, 29);
      }
    }

    // Stamina, Oxygen, Hunger, Thirst (with realistic exertion & rain hydration relief)
    const swimmingFast = this.wasInWater && sprinting;
    if ((sprinting || swimmingFast) && this.mode !== 'sandbox') {
      this.stamina = Math.max(0, this.stamina - (swimmingFast ? 20 : 16) * dt);
    } else {
      const standingStill = Math.hypot(moveF, moveR) < 0.1;
      const regenRate = exhausted ? 14 : standingStill ? 28 : 19;
      this.stamina = Math.min(100, this.stamina + regenRate * dt);
    }

    if (this.underwater && this.mode !== 'sandbox') {
      this.oxygen = Math.max(0, this.oxygen - 9 * dt);
    } else {
      this.oxygen = Math.min(100, this.oxygen + 28 * dt);
    }

    if (this.mode === 'survival') {
      const exertionMult = sprinting ? 1.45 : this.wasInWater ? 1.25 : 1.0;
      const sheltered = this.isPlayerSheltered();
      const nearFire = this.isPlayerNearCampfire();
      const thirstWeatherMult =
        this.weather === 'storm'
          ? 0.35
          : this.weather === 'rain'
            ? 0.45
            : this.weather === 'heatwave'
              ? sheltered || this.wasInWater
                ? 1.0
                : 1.55
              : 1.0;
      const hungerWeatherMult =
        this.weather === 'snow' && !sheltered && !nearFire ? 1.28 : 1.0;
      this.hunger = Math.max(0, this.hunger - 0.32 * exertionMult * hungerWeatherMult * dt);
      this.thirst = Math.max(0, this.thirst - 0.45 * exertionMult * thirstWeatherMult * dt);
    }

    // Pulsed hazard ticks so drowning, starvation, and dehydration are genuinely lethal without buzzing damage audio
    const isDrowning = this.underwater && this.mode !== 'sandbox' && this.oxygen <= 0;
    const isStarving = this.mode === 'survival' && (this.hunger <= 0 || this.thirst <= 0);
    if (isDrowning || isStarving) {
      this.survivalHazardTimer -= dt;
      if (this.survivalHazardTimer <= 0) {
        if (isDrowning) {
          this.survivalHazardTimer = 1.1;
          this.damagePlayer(8, 'Drowning');
        } else {
          this.survivalHazardTimer = 2.0;
          const cause = this.thirst <= 0 ? 'Dehydration' : 'Starvation';
          this.damagePlayer(4, cause);
        }
      }
    } else {
      this.survivalHazardTimer = Math.min(this.survivalHazardTimer, 0.35);
    }

    // Surface-accurate footsteps synchronized to walking/sprinting cadence
    const movingHoriz = Math.hypot(this.playerVel.x, this.playerVel.z);
    if (this.onGround && movingHoriz > 1.2 && this.slideTimer <= 0) {
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = sprinting ? 0.31 : crouching ? 0.62 : 0.46;
        const wading = this.playerPos.y - 1.65 < waveAtPlayer + 0.18;
        const onWood =
          this.isPointOverRaft(this.playerPos.x, this.playerPos.z) ||
          this.worldStreamer.getStructureFloorHeightAt(this.playerPos.x, this.playerPos.y, this.playerPos.z) > -8;
        this.audio.playFootstep(wading ? 'water' : onWood ? 'wood' : 'sand', sprinting);
      }
    } else {
      this.stepTimer = Math.min(this.stepTimer, 0.12);
    }

    // Camera position + subtle walk bob + organic idle breathing + knee landing dip + impact shake
    if (this.onGround && movingHoriz > 0.8 && this.settings.cameraBob && this.slideTimer <= 0) {
      this.bobPhase += dt * (sprinting ? 12.5 : 8.5);
    }
    this.landDip = THREE.MathUtils.damp(this.landDip, 0, 12, dt);
    const breathAmp = exhausted ? 0.022 : 0.011;
    const breathSpeed = exhausted ? 3.2 : 1.75;
    const breathY = this.settings.cameraBob ? Math.sin(this.elapsed * breathSpeed) * breathAmp : 0;
    const bobY = this.settings.cameraBob && this.onGround && this.slideTimer <= 0 ? Math.sin(this.bobPhase) * 0.055 * Math.min(1, movingHoriz / 5) : 0;
    const shakeX = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;
    const shakeY = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;
    this.screenShake = Math.max(0, this.screenShake - dt * 1.4);

    this.camera.position.set(this.playerPos.x + shakeX, this.playerPos.y + bobY + breathY - this.landDip + shakeY, this.playerPos.z);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.set(this.playerPitch, this.playerYaw, this.leanAngle);

    // Animate held viewmodel with realistic damped turn inertia & breathing weight
    const dYaw = THREE.MathUtils.clamp(this.playerYaw - this.prevCamYaw, -0.15, 0.15);
    const dPitch = THREE.MathUtils.clamp(this.playerPitch - this.prevCamPitch, -0.15, 0.15);
    this.prevCamYaw = this.playerYaw;
    this.prevCamPitch = this.playerPitch;
    this.swayLagX = THREE.MathUtils.damp(this.swayLagX, dYaw * 0.65, 11, dt);
    this.swayLagY = THREE.MathUtils.damp(this.swayLagY, dPitch * 0.55, 11, dt);

    const heldId = this.hotbar[this.hotbarIndex]?.itemId || '';
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
      const t = this.muzzleFlashTimer / 0.065;
      this.muzzleFlashLight.intensity = t * 5.8;
      if (this.muzzleFlashTimer <= 0) {
        this.muzzleFlashGroup.visible = false;
        this.muzzleFlashLight.intensity = 0;
      }
    } else if (heldId === 'sunfire_lance') {
      // Sunfire Beacon Lance doubles as a warm golden handheld lantern in dark storms & monument halls!
      this.muzzleFlashLight.intensity = 2.6;
    } else if (this.muzzleFlashLight.intensity > 0) {
      this.muzzleFlashLight.intensity = 0;
    }

    const holdingGun = Boolean(
      heldId && (ITEMS[heldId]?.ammoType === 'bullet' || ITEMS[heldId]?.ammoType === 'arrow' || heldId === 'sunfire_lance' || heldId === 'frostbite_bow'),
    );
    const wantAds = holdingGun && this.aimingDownSights;
    this.adsBlend = THREE.MathUtils.damp(this.adsBlend, wantAds ? 1 : 0, 14, dt);
    const targetFov = wantAds ? (heldId === 'musket' || heldId === 'sunfire_lance' ? 46 : heldId === 'repeater_carbine' || heldId === 'frostbite_bow' ? 52 : 58) : 72;
    if (Math.abs(this.camera.fov - targetFov) > 0.08) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 14, dt);
      this.camera.updateProjectionMatrix();
    }

    this.gunRecoilZ = THREE.MathUtils.damp(this.gunRecoilZ, 0, 18, dt);
    this.gunRecoilPitch = THREE.MathUtils.damp(this.gunRecoilPitch, 0, 16, dt);

    if (this.swingAnim > 0) this.swingAnim = Math.max(0, this.swingAnim - dt * 4.5);
    const swingCurve = holdingGun ? 0 : Math.sin(this.swingAnim * Math.PI);
    const baseX = THREE.MathUtils.lerp(0.42, heldId === 'twin_pistols' ? 0.16 : 0.0, this.adsBlend);
    const baseY = THREE.MathUtils.lerp(-0.36, -0.18, this.adsBlend);
    const baseZ = THREE.MathUtils.lerp(-0.62, -0.5, this.adsBlend);
    const swayScale = 1 - this.adsBlend * 0.72;

    this.viewmodelAnchor.position.set(
      baseX - swingCurve * 0.14 - this.swayLagX * 0.25 * swayScale,
      baseY + (bobY * 0.5 + breathY * 0.8) * swayScale - this.landDip * 0.3 - swingCurve * 0.12 - this.swayLagY * 0.2 * swayScale,
      baseZ - swingCurve * 0.22 + this.gunRecoilZ,
    );
    this.viewmodelAnchor.rotation.set(
      -swingCurve * 0.65 + this.gunRecoilPitch - this.swayLagY * 0.35 * swayScale,
      swingCurve * 0.2 - this.swayLagX * 0.45 * swayScale,
      0,
    );

    // Sync to multiplayer server if online
    if (this.mpClient.isConnected()) {
      this.mpClient.sendPlayerState({
        x: this.playerPos.x,
        y: this.playerPos.y - 1.65,
        z: this.playerPos.z,
        yaw: this.playerYaw,
        pitch: this.playerPitch,
        anim: movingHoriz > 0.6 ? 'walk' : 'idle',
        heldItem: this.hotbar[this.hotbarIndex]?.itemId || 'hook',
        hp: this.hp,
      });
    }
  }

  private resolveRaftCollisions(worldPos: THREE.Vector3) {
    _vec3B.copy(worldPos);
    this.raftGroup.worldToLocal(_vec3B);
    const footY = _vec3B.y - 1.55;
    const pRad = 0.34;
    let moved = false;

    for (const b of this.blocks.values()) {
      const baseY = b.gy * RAFT_STORY_HEIGHT;
      if (footY > baseY + RAFT_STORY_HEIGHT - 0.18 || footY + 1.6 < baseY + 0.15) continue;

      const bx = b.gx * RAFT_TILE_SIZE;
      const bz = b.gz * RAFT_TILE_SIZE;
      const dx = _vec3B.x - bx;
      const dz = _vec3B.z - bz;
      if (Math.abs(dx) > RAFT_TILE_SIZE || Math.abs(dz) > RAFT_TILE_SIZE) continue;

      if (
        b.type === 'wall' ||
        b.type === 'armor_wall' ||
        b.type === 'half_wall' ||
        b.type === 'window_wall' ||
        b.type === 'door_wall' ||
        b.type === 'archway' ||
        b.type === 'railing'
      ) {
        // Allow cleanly jumping/stepping over low deck railings & waist-high parapets
        if ((b.type === 'railing' || b.type === 'half_wall') && footY > baseY + 0.96) continue;

        // Exact Three.js Y-rotation inverse: mesh.rotation.y = theta maps (x,z) -> (x*c + z*s, -x*s + z*c)
        const normRot = this.normalizeBlockRot(b.type, b.rot);
        const isDiag = normRot >= 4;
        const theta = this.getBlockAngleRad(b.type, normRot);
        const c = Math.cos(theta);
        const s = Math.sin(theta);
        const rx = dx * c - dz * s;
        const rz = dx * s + dz * c;

        // Cardinal wall slab lies along local z = -S/2 + 0.12; diagonal wall lies along local z = -0.10 spanning S*sqrt(2)
        const wallZ = isDiag ? -0.1 : -RAFT_TILE_SIZE * 0.5 + 0.12;
        const slabHalfThick = b.type === 'armor_wall' ? 0.13 : 0.095;
        const slabHalfWidth = (isDiag ? RAFT_TILE_SIZE * Math.SQRT2 : RAFT_TILE_SIZE) * 0.5 - 0.02;
        const penX = slabHalfWidth + pRad - Math.abs(rx);
        const penZ = slabHalfThick + pRad - Math.abs(rz - wallZ);

        if (penX > 0 && penZ > 0) {
          // Leave doorway & archway centers wide open and effortlessly walkable (scales cleanly on diagonal walls too)!
          const openScale = isDiag ? Math.SQRT2 : 1;
          if (b.type === 'door_wall' && Math.abs(rx) < 0.62 * openScale) continue;
          if (b.type === 'archway' && Math.abs(rx) < 0.92 * openScale) continue;

          // Resolve along the MINIMUM penetration axis so walking past wall ends slides smoothly without snagging
          let outRx = rx;
          let outRz = rz;
          if (penZ <= penX) {
            outRz = rz >= wallZ ? wallZ + slabHalfThick + pRad : wallZ - (slabHalfThick + pRad);
          } else {
            outRx = rx >= 0 ? slabHalfWidth + pRad : -(slabHalfWidth + pRad);
          }

          // Transform corrected local offset back into raft space using forward Three.js Y-rotation
          _vec3B.x = bx + (outRx * c + outRz * s);
          _vec3B.z = bz + (-outRx * s + outRz * c);
          moved = true;
        }
      } else if (b.type === 'pillar') {
        // Slim corner support column — leaves >95% of tile open to walk!
        const theta = b.rot * (Math.PI / 2);
        const c = Math.cos(theta);
        const s = Math.sin(theta);
        const pxLocal = -RAFT_TILE_SIZE * 0.5 + 0.18;
        const pzLocal = -RAFT_TILE_SIZE * 0.5 + 0.18;
        const postX = bx + (pxLocal * c + pzLocal * s);
        const postZ = bz + (-pxLocal * s + pzLocal * c);
        const pdx = _vec3B.x - postX;
        const pdz = _vec3B.z - postZ;
        const minD = 0.15 + pRad;
        const dSq = pdx * pdx + pdz * pdz;
        if (dSq < minD * minD && dSq > 0.0001) {
          const d = Math.sqrt(dSq);
          const push = minD - d;
          _vec3B.x += (pdx / d) * push;
          _vec3B.z += (pdz / d) * push;
          moved = true;
        }
      } else if (
        b.type === 'campfire' ||
        b.type === 'smelter' ||
        b.type === 'purifier' ||
        b.type === 'rain_catcher' ||
        b.type === 'chest' ||
        b.type === 'cargo_crate' ||
        b.type === 'crafting_table' ||
        b.type === 'cannon' ||
        b.type === 'ballista' ||
        b.type === 'wheel' ||
        b.type === 'anchor' ||
        b.type === 'engine' ||
        b.type === 'turbo_engine' ||
        b.type === 'trophy_pedestal' ||
        b.type === 'crop_plot'
      ) {
        const colRad =
          b.type === 'turbo_engine'
            ? 0.82
            : b.type === 'engine' || b.type === 'crop_plot'
              ? 0.74
              : 0.56;
        const minD = colRad + pRad;
        const distSq = dx * dx + dz * dz;
        if (distSq < minD * minD && distSq > 0.0001) {
          const d = Math.sqrt(distSq);
          const push = minD - d;
          _vec3B.x += (dx / d) * push;
          _vec3B.z += (dz / d) * push;
          moved = true;
        }
      }
    }

    if (moved) {
      this.raftGroup.localToWorld(_vec3B);
      worldPos.x = _vec3B.x;
      worldPos.z = _vec3B.z;
    }
  }

  private isOverTDMDeck(wx: number, wz: number): boolean {
    const onBlue = Math.abs(wx) <= 8.6 && wz >= -29.4 && wz <= -18.4;
    const onRed = Math.abs(wx) <= 8.6 && wz >= 18.4 && wz <= 29.4;
    const onMid = Math.abs(wx) <= 6.6 && Math.abs(wz) <= 6.6;
    const onCenterBridge = Math.abs(wx) <= 1.95 && Math.abs(wz) <= 19.6;
    const onSideBridge = Math.abs(Math.abs(wx) - 11) <= 1.35 && Math.abs(wz) <= 19.0;
    return onBlue || onRed || onMid || onCenterBridge || onSideBridge;
  }

  private isLocalPointOnBlockFootprint(block: RaftBlock, lx: number, lz: number): boolean {
    if (block.type !== 'triangle_floor' && block.type !== 'triangle_iron' && block.type !== 'triangle_roof') {
      return true;
    }
    const dx = lx - block.gx * RAFT_TILE_SIZE;
    const dz = lz - block.gz * RAFT_TILE_SIZE;
    const theta = block.rot * (Math.PI / 2);
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    const rx = dx * c - dz * s;
    const rz = dx * s + dz * c;
    return rx + rz <= 0.24;
  }

  private isPointOverRaft(wx: number, wz: number): boolean {
    _vec3B.set(wx, this.raftPos.y, wz);
    this.raftGroup.worldToLocal(_vec3B);
    const gx = Math.round(_vec3B.x / RAFT_TILE_SIZE);
    const gz = Math.round(_vec3B.z / RAFT_TILE_SIZE);
    const deck = this.getDeckAt(gx, gz);
    return Boolean(deck && this.isLocalPointOnBlockFootprint(deck, _vec3B.x, _vec3B.z));
  }

  private getSupportSurfaceHeight(wx: number, wy: number, wz: number): number {
    if (this.mode === 'tdm') {
      // TDM platforms & bridges sit at Y = 0.5
      if (this.isOverTDMDeck(wx, wz)) return 0.5;
      return -10;
    }

    let bestY = Math.max(
      this.worldStreamer.getTerrainHeightAt(wx, wz),
      this.worldStreamer.getStructureFloorHeightAt(wx, wy, wz),
      this.customIslands.getTerrainHeightAt(wx, wz),
      this.customIslands.getStructureFloorHeightAt(wx, wy, wz),
    );

    // Check raft foundations (wood, iron, triangle, net), boarding ramps, stairs, sloped roofs, and upper story roofs
    _vec3B.set(wx, wy, wz);
    this.raftGroup.worldToLocal(_vec3B);
    const gx = Math.round(_vec3B.x / RAFT_TILE_SIZE);
    const gz = Math.round(_vec3B.z / RAFT_TILE_SIZE);
    const footLocalY = _vec3B.y - 1.55;

    for (let gy = 0; gy <= 4; gy++) {
      if (gy === 0) {
        const deck = this.getDeckAt(gx, gz);
        if (deck && this.isLocalPointOnBlockFootprint(deck, _vec3B.x, _vec3B.z)) {
          const deckWorldY = this.raftPos.y + 0.26;
          if (deckWorldY > bestY) bestY = deckWorldY;
        }
      }
      const upperFloor = this.getUpperFloorAt(gx, gy, gz);
      if (upperFloor && this.isLocalPointOnBlockFootprint(upperFloor, _vec3B.x, _vec3B.z)) {
        if (upperFloor.type === 'sloped_roof') {
          const dx = _vec3B.x - gx * RAFT_TILE_SIZE;
          const dz = _vec3B.z - gz * RAFT_TILE_SIZE;
          const theta = upperFloor.rot * (Math.PI / 2);
          const localZ = dx * Math.sin(theta) + dz * Math.cos(theta);
          const frac = THREE.MathUtils.clamp(0.5 - localZ / RAFT_TILE_SIZE, 0, 1);
          const slopeWorldY = this.raftPos.y + gy * RAFT_STORY_HEIGHT + 0.22 + frac * RAFT_STORY_HEIGHT * 0.62;
          if (footLocalY >= gy * RAFT_STORY_HEIGHT - 0.55 && slopeWorldY > bestY) {
            bestY = slopeWorldY;
          }
        } else {
          const roofWorldY = this.raftPos.y + gy * RAFT_STORY_HEIGHT + 0.22;
          if (footLocalY >= gy * RAFT_STORY_HEIGHT - 0.55 && roofWorldY > bestY) {
            bestY = roofWorldY;
          }
        }
      }
      const ramp = this.blocks.get(`${gx},${gy},${gz},boarding_ramp`);
      if (ramp) {
        const dx = _vec3B.x - gx * RAFT_TILE_SIZE;
        const dz = _vec3B.z - gz * RAFT_TILE_SIZE;
        const theta = ramp.rot * (Math.PI / 2);
        const localZ = dx * Math.sin(theta) + dz * Math.cos(theta);
        const rampFrac = THREE.MathUtils.clamp((localZ + RAFT_TILE_SIZE * 0.6) / (RAFT_TILE_SIZE * 1.2), 0, 1);
        const rampWorldY = this.raftPos.y + gy * RAFT_STORY_HEIGHT + (rampFrac * 0.42 - 0.14);
        if (rampWorldY > bestY) bestY = rampWorldY;
      }
      const stair = this.blocks.get(`${gx},${gy},${gz},stairs`);
      if (stair) {
        // Rotate player tile offset into stair's local frame so rotated stairs work in all 4 directions!
        const dx = _vec3B.x - gx * RAFT_TILE_SIZE;
        const dz = _vec3B.z - gz * RAFT_TILE_SIZE;
        const theta = stair.rot * (Math.PI / 2);
        const localZ = dx * Math.sin(theta) + dz * Math.cos(theta);
        const localFrac = THREE.MathUtils.clamp(0.5 - localZ / RAFT_TILE_SIZE, 0, 1);
        const stairWorldY = this.raftPos.y + gy * RAFT_STORY_HEIGHT + localFrac * RAFT_STORY_HEIGHT + 0.25;
        if (stairWorldY > bestY) bestY = stairWorldY;
      }
      if (this.blocks.has(`${gx},${gy},${gz},watchtower`)) {
        const towerTopY = this.raftPos.y + gy * RAFT_STORY_HEIGHT + RAFT_STORY_HEIGHT * 1.45 + 0.22;
        if (footLocalY >= gy * RAFT_STORY_HEIGHT + 0.8 && towerTopY > bestY) {
          bestY = towerTopY;
        }
      }
    }

    return bestY;
  }

  private updateInteractPrompt() {
    if (this.screen !== 'playing' || this.mode === 'tdm') {
      this.interactPrompt = null;
      return;
    }
    if (this.steering) {
      this.interactPrompt = 'Steering Raft — [A/D] Turn · [W/S] Sails & Engines · [F] Release Helm';
      return;
    }

    // When holding Build Hammer, show crystal-clear aimed block name so RMB delete is 100% predictable
    const heldId = this.hotbar[this.hotbarIndex]?.itemId;
    if (heldId === 'hammer' && this.aimedBlockKey) {
      const aimed = this.blocks.get(this.aimedBlockKey);
      if (aimed) {
        this.interactPrompt = `Aimed: ${BUILD_PIECE_MAP[aimed.type].name} · [RMB] Delete · [LMB] Place · [R] Rotate`;
        return;
      }
    }

    // When holding Raft Repair Kit, highlight damaged tile HP and one-click patching prompt
    if (heldId === 'repair_kit') {
      const aimed = this.aimedBlockKey ? this.blocks.get(this.aimedBlockKey) : undefined;
      if (aimed && aimed.hp < aimed.maxHp - 0.5) {
        this.interactPrompt = `Damaged ${BUILD_PIECE_MAP[aimed.type].name} (${Math.ceil(aimed.hp)}/${aimed.maxHp} HP) · [Click] Patch with Repair Kit`;
        return;
      }
      const damaged = this.getDamagedRaftBlocks();
      if (damaged.length > 0) {
        let lowest = damaged[0];
        for (const b of damaged) if (b.hp < lowest.hp) lowest = b;
        this.interactPrompt = `Damaged Raft (${damaged.length} tile${damaged.length > 1 ? 's' : ''}, ${Math.ceil(lowest.hp)}/${lowest.maxHp} HP) · [Click] Patch with Repair Kit`;
        return;
      }
      this.interactPrompt = 'Raft Repair Kit — All raft tiles are at 100% HP';
      return;
    }

    _vec3A.copy(this.playerPos);
    this.raftGroup.worldToLocal(_vec3A);
    const nowMs = performance.now();
    for (const b of this.blocks.values()) {
      const def = BUILD_PIECE_MAP[b.type];
      if (!def.isStation) continue;
      const d = Math.hypot(
        b.gx * RAFT_TILE_SIZE - _vec3A.x,
        b.gy * RAFT_STORY_HEIGHT + 0.8 - _vec3A.y,
        b.gz * RAFT_TILE_SIZE - _vec3A.z,
      );
      if (d < 3.4) {
        const waterPct = Math.floor((b.meta?.waterCharge ?? 1) * 100);
        const cropPct = Math.floor((b.meta?.cropGrowth ?? 1) * 100);
        const cdRem = Math.max(0, Math.ceil(((b.meta?.cooldownUntil ?? 0) - nowMs) / 1000));
        const verbs: Partial<Record<BuildPieceType, string>> = {
          campfire: '[F] Cook Raw Meat or Reef Fish',
          smelter: '[F] Smelt 2 Scrap → 1 Metal Ingot (or Roast Meat)',
          purifier:
            this.mode === 'sandbox' || waterPct >= 100
              ? '[F] Collect Purified Water'
              : `Water Purifier Distilling (${waterPct}%)`,
          rain_catcher:
            this.mode === 'sandbox' || waterPct >= 100
              ? '[F] Collect Rainwater'
              : `Rain Collector Filling (${waterPct}%)`,
          crop_plot:
            this.mode === 'sandbox' || cropPct >= 100
              ? '[F] Harvest Fresh Coconuts'
              : `Palm Crop Growing (${cropPct}%)`,
          hammock:
            this.mode === 'sandbox' || cdRem <= 0
              ? '[F] Rest in Hammock (+45 HP & Full Stamina)'
              : `Hammock Ready in ${cdRem}s`,
          sail: this.sailOpen ? '[F] Furl Wind Sail' : '[F] Unfurl Wind Sail',
          engine: this.engineRunning ? '[F] Shut Down Steam Engine' : '[F] Start Steam Engine (+5.5 kn)',
          turbo_engine: this.engineRunning
            ? '[F] Shut Down Twin-Boiler Engine'
            : '[F] Start Twin-Boiler Engine (+9.5 kn)',
          anchor: this.anchorDropped ? '[F] Raise Iron Anchor' : '[F] Drop Iron Anchor',
          wheel: '[F] Take the Ship Helm',
          cannon:
            this.mode === 'sandbox' || cdRem <= 0
              ? '[F] Fire Deck Harpoon Cannon (1 Lead Shot)'
              : `Cannon Reloading (${cdRem}s)`,
          ballista:
            this.mode === 'sandbox' || cdRem <= 0
              ? '[F] Fire 3-Bolt Deck Ballista (1 Arrow)'
              : `Ballista Winching (${cdRem}s)`,
          trophy_pedestal:
            this.mode === 'sandbox' || cdRem <= 0
              ? '[F] Boss Trophy Altar — Captain Rally (+HP & Stamina)'
              : `Boss Trophy Altar Recharging (${cdRem}s)`,
          flagpole: `[F] Cycle Raft Paint Theme (${RAFT_THEME_MAP[this.raftTheme].name})`,
          crafting_table: '[F] Open Crafting Bench',
          radar_computer: '[F] Open Raft Radar Computer (Scan Bosses & Islands)',
          radar_antenna: '[F] Check Signal Antenna Array Status',
          chest: '[F] Open Storage Chest',
          cargo_crate: '[F] Open Cargo Crate Stack',
        };
        this.interactPrompt = verbs[b.type] || `[F] Use ${def.name}`;
        return;
      }
    }

    const islStation = this.customIslands.findNearbyBaseStation(this.playerPos.x, this.playerPos.y, this.playerPos.z);
    if (islStation) {
      const labels: Partial<Record<BuildPieceType, string>> = {
        campfire: `[F] Cook at ${islStation.island.name} Base Campfire`,
        hammock: `[F] Rest in ${islStation.island.name} Base Hammock (+60 HP)`,
        purifier: `[F] Collect Purified Water (${islStation.island.name} Base)`,
        crafting_table: `[F] Open ${islStation.island.name} Base Crafting Bench`,
        chest: `[F] Open ${islStation.island.name} Base Storage Chest`,
        cargo_crate: `[F] Open ${islStation.island.name} Base Cargo Crate`,
        radar_computer: `[F] Open ${islStation.island.name} Base Radar Computer`,
        radar_antenna: `[F] Check ${islStation.island.name} Base Signal Antenna`,
      };
      this.interactPrompt = labels[islStation.block.type] || `[F] Use ${BUILD_PIECE_MAP[islStation.block.type].name}`;
      return;
    }

    const worldInter = this.worldStreamer.findNearbyInteractable(this.playerPos.x, this.playerPos.y, this.playerPos.z);
    if (worldInter?.type === 'structure_chest') {
      this.interactPrompt = `[F] Open ${worldInter.chest.label}`;
      return;
    }
    if (worldInter?.type === 'survivor') {
      this.interactPrompt = `[F] Hire ${worldInter.island.survivor?.name ?? 'Sailor'} (65g)`;
      return;
    }
    if (worldInter?.type === 'treasure') {
      this.interactPrompt = '[F] Open Sunken Reef Treasure Chest';
      return;
    }

    // Check if aiming at a choppable island tree
    this.camera.getWorldDirection(_forward);
    const aimedTree = this.worldStreamer.findAimedTree(this.camera.position, _forward, 5.5);
    if (aimedTree) {
      const pct = Math.max(1, Math.ceil((aimedTree.tree.hp / aimedTree.tree.maxHp) * 100));
      this.interactPrompt = `[Click] Chop Palm Tree (${pct}%)`;
      return;
    }

    for (const d of this.debrisList) {
      if (Math.hypot(d.x - this.playerPos.x, d.z - this.playerPos.z) < 4.0) {
        this.interactPrompt = '[F] Pick up floating salvage';
        return;
      }
    }

    // Standing right next to a shark-bitten tile while holding another tool
    for (const b of this.blocks.values()) {
      if (b.hp >= b.maxHp - 0.5) continue;
      const d = Math.hypot(
        b.gx * RAFT_TILE_SIZE - _vec3A.x,
        b.gy * RAFT_STORY_HEIGHT + 0.5 - _vec3A.y,
        b.gz * RAFT_TILE_SIZE - _vec3A.z,
      );
      if (d < 3.4) {
        this.interactPrompt = `Damaged ${BUILD_PIECE_MAP[b.type].name} (${Math.ceil(b.hp)}/${b.maxHp} HP) — Use Raft Repair Kit to patch`;
        return;
      }
    }

    // Standing right next to an interactive rigid-body prop (barrel, crate, fallen coconut)
    const nearProp = this.physicsWorld.findNearbyKickable(this.playerPos, 3.0);
    if (nearProp) {
      this.interactPrompt =
        nearProp.kind === 'coconut'
          ? '[F] Pick up Fresh Coconut · [G] Kick'
          : `[G] Kick ${nearProp.kind === 'barrel' ? 'Oak Barrel' : 'Cargo Crate'} (or walk into it to push)`;
      return;
    }

    this.interactPrompt = null;
  }

  // ==================== MULTIPLAYER HANDLERS ====================

  private syncCustomIslandToRoom(island: CustomIslandData) {
    if (!this.mpClient.isConnected() || this.mode !== 'multiplayer') return;
    this.mpClient.sendIslandUpsert(island);
  }

  private handleMpIslandUpserted(island: CustomIslandData) {
    this.customIslands.upsertRemoteIsland(island);
    this.pushHudNow();
  }

  private handleMpIslandRemoved(islandId: string) {
    const removed = this.customIslands.removeIsland(islandId);
    if (removed) {
      if (this.trackedRadarTarget?.id === islandId) {
        this.trackedRadarTarget = null;
      }
      this.pushHudNow();
    }
  }

  private handleMpPveSync(pve: {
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
  }) {
    if (this.mpRoomInfo?.isHost) return;
    // Sync shared reef shark HP & position smoothly
    this.sharkHp = Math.max(1, Math.min(200, pve.sharkHp));
    this.sharkPos.x = THREE.MathUtils.lerp(this.sharkPos.x, pve.sharkX, 0.35);
    this.sharkPos.z = THREE.MathUtils.lerp(this.sharkPos.z, pve.sharkZ, 0.35);
    if (this.activeBoss && pve.bossId === String(this.activeBoss.def.id) && typeof pve.bossHp === 'number') {
      this.activeBoss.hp = Math.max(0, Math.min(this.activeBoss.maxHp, pve.bossHp));
      if (typeof pve.bossPhase === 'number' && pve.bossPhase > this.activeBoss.phase) {
        this.activeBoss.phase = pve.bossPhase;
      }
      if (typeof pve.bossX === 'number' && typeof pve.bossZ === 'number') {
        this.activeBoss.pos.x = THREE.MathUtils.lerp(this.activeBoss.pos.x, pve.bossX, 0.35);
        this.activeBoss.pos.z = THREE.MathUtils.lerp(this.activeBoss.pos.z, pve.bossZ, 0.35);
      }
      if (this.activeBoss.hp <= 0 && !this.activeBoss.dying) {
        this.activeBoss.dying = true;
        this.activeBoss.deathTimer = 1.65;
      }
      this.pushHudNow();
    }
  }

  private handleMpPveDamage(ev: {
    attackerId: string;
    attackerName: string;
    targetKind: 'boss' | 'shark';
    targetId: string;
    damage: number;
    weaponId: string;
  }) {
    if (ev.targetKind === 'shark') {
      this.damageShark(ev.damage, true);
    } else if (ev.targetKind === 'boss' && this.activeBoss && String(this.activeBoss.def.id) === ev.targetId) {
      this.damageBoss(ev.damage, ev.weaponId, true);
    }
  }

  private emitVoyageSync(force = false) {
    if (!this.mpClient.isConnected() || this.mode !== 'multiplayer') return;
    // Allow either the room host OR any captain actively steering the helm / toggling sails/anchor/engine!
    const canSend = Boolean(this.mpRoomInfo?.isHost) || this.steering || force;
    if (!canSend) return;
    this.mpClient.sendVoyageUpdate(
      {
        raftX: this.raftPos.x,
        raftZ: this.raftPos.z,
        raftYaw: this.raftYaw,
        raftSpeed: this.raftSpeed,
        sailOpen: this.sailOpen,
        anchorDropped: this.anchorDropped,
        engineRunning: this.engineRunning,
        weather: this.weather,
        timeOfDay: this.timeOfDay,
        day: this.day,
        steering: this.steering,
        helmsmanId: this.steering ? this.mpSelfId || undefined : undefined,
      },
      force,
    );
  }

  private handleMpBlockHpUpdated(updates: Array<{ key: string; hp: number }>) {
    const tmpCenter = new THREE.Vector3();
    for (const u of updates) {
      const b = this.blocks.get(u.key);
      if (!b) continue;
      const prevHp = b.hp;
      b.hp = Math.max(1, Math.min(b.maxHp, u.hp));
      this.updateBlockDamageVisual(b);
      if (Math.abs(b.hp - prevHp) >= 4) {
        this.getBlockWorldCenter(b, tmpCenter);
        tmpCenter.y += 0.3;
        this.spawnBurst(tmpCenter.clone(), b.hp > prevHp ? 0x38d9a9 : 0xc9965c, 6);
      }
    }
  }

  private handleMpVoyageUpdated(voyage: SyncedVoyageState) {
    // Never fight the local helmsman while they hold the wheel
    const iAmHelmsman = this.steering || (voyage.helmsmanId && voyage.helmsmanId === this.mpSelfId);
    if (!iAmHelmsman) {
      this.remoteVoyageTarget = voyage;
      this.sailOpen = voyage.sailOpen;
      this.anchorDropped = voyage.anchorDropped;
      this.engineRunning = voyage.engineRunning;
      this.raftSpeed = voyage.raftSpeed;
    }
    if (voyage.weather && voyage.weather !== this.weather) {
      this.weather = voyage.weather;
    }
    if (typeof voyage.day === 'number' && voyage.day > this.day) {
      this.day = voyage.day;
    }
    if (typeof voyage.timeOfDay === 'number' && Math.abs(voyage.timeOfDay - this.timeOfDay) > 0.03) {
      this.timeOfDay = voyage.timeOfDay;
    }
  }

  private handleMpPlayerDamaged(ev: { attackerId: string; attackerName: string; damage: number; weapon: string }) {
    if (!this.mpRoomInfo?.allowPvp) return;
    this.damagePlayer(ev.damage, `${ev.attackerName} (${ev.weapon})`);
    this.showToast(`Hit by ${ev.attackerName} (${ev.weapon}) -${Math.round(ev.damage)} HP`);
  }

  private createRemoteNameTag(name: string, accentColor: string): { sprite: THREE.Sprite; tex: THREE.CanvasTexture } {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 56;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // Clean translucent plate with subtle border
      ctx.fillStyle = 'rgba(7, 22, 36, 0.78)';
      ctx.beginPath();
      ctx.roundRect(12, 8, 232, 40, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(212, 163, 89, 0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Team/captain color marker dot
      ctx.fillStyle = accentColor || '#48cae4';
      ctx.beginPath();
      ctx.arc(30, 28, 6, 0, Math.PI * 2);
      ctx.fill();

      // Captain name
      ctx.fillStyle = '#f5efe2';
      ctx.font = '700 22px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const label = (name || 'Captain').slice(0, 14);
      ctx.fillText(label, 44, 29, 190);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(0, 2.28, 0);
    sprite.scale.set(1.65, 0.36, 1);
    sprite.renderOrder = 20;
    return { sprite, tex };
  }

  private mapHeldItemToCrewTool(itemId: string): CrewJob {
    if (itemId === 'hook') return 'collector';
    if (itemId === 'fishing_rod') return 'fisher';
    if (itemId === 'build_hammer' || itemId === 'axe' || itemId === 'stone_axe' || itemId === 'iron_axe') return 'builder';
    if (itemId.includes('spear') || itemId.includes('sword') || itemId.includes('trident') || itemId.includes('flintlock') || itemId.includes('rifle') || itemId.includes('pistol') || itemId.includes('bow')) {
      return 'guard';
    }
    return 'collector';
  }

  private attachRemoteHeldProp(mesh: THREE.Group, itemId: string): THREE.Group | null {
    const rightArm = mesh.getObjectByName('arm_r');
    if (!rightArm) return null;
    const tool = buildCrewToolMesh(this.mapHeldItemToCrewTool(itemId), this.mats);
    tool.position.set(0, -0.58, 0.14);
    tool.rotation.set(Math.PI * 0.42, 0, 0);
    tool.scale.setScalar(0.82);
    rightArm.add(tool);
    return tool;
  }

  private disposeRemoteAvatar(av: RemoteAvatar) {
    this.scene.remove(av.mesh);
    av.nameTex.dispose();
    if (av.nameSprite.material) {
      av.nameSprite.material.dispose();
    }
    this.disposeObjectTree(av.mesh);
  }

  private clearRemoteAvatars() {
    for (const a of this.remoteAvatars.values()) {
      this.disposeRemoteAvatar(a);
    }
    this.remoteAvatars.clear();
    this.remoteVoyageTarget = null;
  }

  private handleMpInit(payload: RoomInitPayload) {
    this.mpSelfId = payload.selfId;
    this.seed = payload.room.seed;
    this.worldStreamer.setSeed(this.seed);
    this.clearRaftBlocks();
    for (const b of payload.blocks) {
      this.placeBlockDirect(b.gx, b.gy, b.gz, b.type, b.rot, false, b.propId, b.elementId);
      const placed = this.blocks.get(b.key);
      if (placed && typeof b.hp === 'number' && b.hp < placed.maxHp) {
        placed.hp = Math.max(1, Math.min(placed.maxHp, b.hp));
        this.updateBlockDamageVisual(placed);
      }
    }
    // Load all shared player-founded custom islands & bases in this multiplayer room
    if (Array.isArray(payload.customIslands)) {
      this.customIslands.loadAll(payload.customIslands);
    }
    if (payload.pveState) {
      this.handleMpPveSync(payload.pveState);
    }
    // Snap raft voyage state (position, heading, sails, weather, day/time) so late joiners board the sailed raft
    if (payload.voyage) {
      this.remoteVoyageTarget = payload.voyage;
      this.raftPos.x = payload.voyage.raftX;
      this.raftPos.z = payload.voyage.raftZ;
      this.raftYaw = payload.voyage.raftYaw;
      this.raftSpeed = payload.voyage.raftSpeed;
      this.sailOpen = payload.voyage.sailOpen;
      this.anchorDropped = payload.voyage.anchorDropped;
      this.engineRunning = payload.voyage.engineRunning;
      this.weather = payload.voyage.weather;
      this.timeOfDay = payload.voyage.timeOfDay;
      this.day = payload.voyage.day;
      this.raftGroup.position.copy(this.raftPos);
      this.raftGroup.rotation.set(this.raftPitch, this.raftYaw, this.raftRoll);
      this.raftGroup.updateMatrixWorld(true);
    }

    // Place local player at the server-assigned spread spawn slot so 15+ captains never stack on one spot
    const selfPlayer = payload.players.find((p) => p.id === payload.selfId);
    if (selfPlayer) {
      this.playerPos.set(selfPlayer.x, Math.max(2.2, selfPlayer.y + 1.65), selfPlayer.z);
      this.playerVel.set(0, 0, 0);
      this.worldStreamer.update(this.playerPos.x, this.playerPos.z, this.settings.renderDistance);
    }

    this.clearRemoteAvatars();
    if (payload.voyage) this.remoteVoyageTarget = payload.voyage;
    for (const p of payload.players) {
      if (p.id !== this.mpSelfId) this.addRemoteAvatar(p);
    }
    this.mpRoomInfo = {
      id: payload.room.id,
      name: payload.room.name,
      code: payload.room.code,
      isPrivate: payload.room.isPrivate,
      playerCount: payload.players.length,
      maxPlayers: payload.room.maxPlayers,
      isHost: payload.room.hostId === payload.selfId,
      locked: payload.room.locked,
      allowBuild: payload.room.allowBuild,
      allowPvp: payload.room.allowPvp,
      connected: true,
    };
    for (const msg of payload.chat) this.cb.onChatMessage(msg);
    this.showToast(`Boarded ${payload.room.name}${payload.room.code ? ` (Code: ${payload.room.code})` : ''}`);
    this.pushHudNow();
  }

  private addRemoteAvatar(p: RemotePlayerData) {
    if (this.remoteAvatars.has(p.id)) return;
    const mesh = buildHumanoidMesh({
      skinColor: '#dfb18d',
      outfitColor: p.color || '#2a6f97',
      hatColor: '#1d3557',
      mats: this.mats,
    });
    const { sprite, tex } = this.createRemoteNameTag(p.name, p.color || '#48cae4');
    mesh.add(sprite);
    const heldItemId = p.heldItem || 'hook';
    const heldProp = this.attachRemoteHeldProp(mesh, heldItemId);
    mesh.position.set(p.x, p.y, p.z);
    this.scene.add(mesh);
    this.remoteAvatars.set(p.id, {
      data: p,
      mesh,
      targetPos: new THREE.Vector3(p.x, p.y, p.z),
      targetYaw: p.yaw,
      walkPhase: Math.random() * Math.PI * 2,
      nameSprite: sprite,
      nameTex: tex,
      heldProp,
      heldItemId,
    });
  }

  private handleMpPlayerJoined(player: RemotePlayerData, count: number) {
    if (player.id !== this.mpSelfId) {
      this.addRemoteAvatar(player);
      this.audio.playPlayerJoin();
      this.showToast(`${player.name} boarded the ocean`);
    }
    if (this.mpRoomInfo) this.mpRoomInfo = { ...this.mpRoomInfo, playerCount: count };
    this.pushHudNow();
  }

  private handleMpPlayerMoved(player: RemotePlayerData) {
    const av = this.remoteAvatars.get(player.id);
    if (!av) {
      if (player.id !== this.mpSelfId) this.addRemoteAvatar(player);
      return;
    }
    av.data = player;
    av.targetPos.set(player.x, player.y, player.z);
    av.targetYaw = player.yaw;
  }

  private handleMpPlayerLeft(playerId: string, count: number) {
    const av = this.remoteAvatars.get(playerId);
    if (av) {
      this.disposeRemoteAvatar(av);
      this.remoteAvatars.delete(playerId);
    }
    if (this.mpRoomInfo) this.mpRoomInfo = { ...this.mpRoomInfo, playerCount: count };
    this.pushHudNow();
  }

  public sendChatMessage(text: string, channel: 'global' | 'team' = 'global') {
    if (this.chatDisabled) return;
    if (this.mpClient.isConnected()) {
      this.mpClient.sendChat(text, channel);
    } else {
      // Local echo in single-player/offline mode
      this.cb.onChatMessage({
        id: `local-${Date.now()}`,
        senderId: 'self',
        senderName: this.playerName,
        channel,
        text,
        ts: Date.now(),
      });
    }
  }

  public setExternalMute(muted: boolean) {
    this.audio.setExternalMute(muted);
  }

  public setChatDisabled(disabled: boolean) {
    this.chatDisabled = disabled;
  }

  public setAdPause(active: boolean) {
    this.externalAdPause = active;
    if (active) {
      this.keys.clear();
      this.draggingLook = false;
      this.aimingDownSights = false;
      this.exitPointerLock();
    }
  }

  public grantRewardedSupplyDrop() {
    this.coins += 150;
    this.hp = this.maxHp;
    this.hunger = 100;
    this.thirst = 100;
    this.stamina = 100;
    this.addItem('medkit', 2);
    this.audio.playRareDiscovery();
    this.showToast('Supply Drop Claimed! +150 Gold, Full Vitals & +2 Medkits!');
    this.pushHudNow();
  }

  public updateHostRoomConfig(cfg: { locked?: boolean; allowBuild?: boolean; allowPvp?: boolean }) {
    this.mpClient.sendRoomConfig(cfg);
  }

  // ==================== SANDBOX & SETTINGS CONTROLS ====================

  private rollNextWeather(current: WeatherType): WeatherType {
    const baseTable: Array<{ w: WeatherType; weight: number }> = [
      { w: 'clear', weight: 28 },
      { w: 'windy', weight: 16 },
      { w: 'rain', weight: 16 },
      { w: 'storm', weight: 12 },
      { w: 'fog', weight: 11 },
      { w: 'snow', weight: 9 },
      { w: 'heatwave', weight: 8 },
    ];
    const table = baseTable.filter((entry) => entry.w !== current);
    const total = table.reduce((s, e) => s + e.weight, 0);
    let r = Math.random() * total;
    for (const e of table) {
      r -= e.weight;
      if (r <= 0) return e.w;
    }
    return 'clear';
  }

  private getTargetWindKnots(w: WeatherType): number {
    switch (w) {
      case 'storm':
        return 30;
      case 'windy':
        return 24;
      case 'snow':
        return 17;
      case 'rain':
        return 14;
      case 'heatwave':
        return 6;
      case 'fog':
        return 5;
      default:
        return 9;
    }
  }

  private announceWeatherFront(w: WeatherType) {
    const messages: Record<WeatherType, string> = {
      clear: 'Skies clearing — warm sunlit trade winds return.',
      windy: 'Strong trade gales picking up! Unfurled sails gain +55% speed.',
      fog: 'Dense sea fog rolling across the ocean — keep watch on the compass.',
      rain: 'Ocean rain shower arriving — Rain Catchers 2.4× & Crops 1.8×!',
      storm: 'Thunderstorm rolling in! Towering swells, lightning & +45% sail boost.',
      snow: 'Polar snow squall! Stay under a roof or near a campfire for warmth.',
      heatwave: 'Blazing tropical heatwave! Seek shade under a roof or cool off in the sea.',
    };
    this.showToast(messages[w]);
  }

  private isPlayerSheltered(): boolean {
    if (this.mode === 'tdm' || this.underwater) return false;
    _vec3B.copy(this.playerPos);
    this.raftGroup.worldToLocal(_vec3B);
    const pGx = Math.round(_vec3B.x / RAFT_TILE_SIZE);
    const pGz = Math.round(_vec3B.z / RAFT_TILE_SIZE);
    const pFeetY = _vec3B.y - 1.55;
    for (const b of this.blocks.values()) {
      if (!this.isUpperFloorType(b.type)) continue;
      if (Math.abs(b.gx - pGx) <= 0 && Math.abs(b.gz - pGz) <= 0) {
        const roofY = b.gy * RAFT_STORY_HEIGHT;
        if (roofY >= pFeetY + 1.1) return true;
      }
    }
    return false;
  }

  private isPlayerNearCampfire(): boolean {
    if (this.mode === 'tdm' || this.underwater) return false;
    _vec3B.copy(this.playerPos);
    this.raftGroup.worldToLocal(_vec3B);
    for (const b of this.blocks.values()) {
      if (b.type !== 'campfire' && b.type !== 'smelter') continue;
      const bx = b.gx * RAFT_TILE_SIZE;
      const by = b.gy * RAFT_STORY_HEIGHT;
      const bz = b.gz * RAFT_TILE_SIZE;
      const dist = Math.hypot(_vec3B.x - bx, _vec3B.y - 1.2 - by, _vec3B.z - bz);
      if (dist <= 6.2) return true;
    }
    return false;
  }

  private getWeatherTemperatureC(nearCampfire: boolean): number {
    const sunAngle = (this.timeOfDay - 0.25) * Math.PI * 2;
    const diurnal = Math.sin(sunAngle) * 4.5;
    const baseMap: Record<WeatherType, number> = {
      clear: 25,
      windy: 21,
      fog: 15,
      rain: 18,
      storm: 14,
      snow: -2,
      heatwave: 38,
    };
    return Math.round(baseMap[this.weather] + diurnal + (nearCampfire ? 7 : 0));
  }

  private getWeatherEffectsSummary(sheltered: boolean, nearCampfire: boolean): string {
    switch (this.weather) {
      case 'windy':
        return 'Sails +55% speed · Heavy ocean breeze';
      case 'fog':
        return 'Low visibility · Rain Catchers 1.2×';
      case 'rain':
        return 'Rain Catchers 2.4× · Crops 1.8× · Thirst -55%';
      case 'storm':
        return 'Sails +45% · Rain Catchers 3.2× · Lightning';
      case 'snow':
        return sheltered || nearCampfire
          ? 'Snowfall · Protected by shelter/warmth'
          : 'Polar chill · Hunger +28% (seek roof/campfire)';
      case 'heatwave':
        return sheltered || this.wasInWater
          ? 'Heatwave · Shaded & cool'
          : 'Blazing sun · Thirst +55% (seek roof shade)';
      default:
        return 'Calm seas · Balanced vitals & clear horizon';
    }
  }

  public setWeather(w: WeatherType) {
    this.weather = w;
    this.nextWeather = this.rollNextWeather(w);
    this.weatherTimer = 110;
    this.targetWindAngle = (this.targetWindAngle + 0.55 + Math.random() * 0.9) % (Math.PI * 2);
    this.audio.setWeather(w);
    if (w === 'storm') this.audio.playThunder();
    this.announceWeatherFront(w);
    this.emitVoyageSync(true);
    this.pushHudNow();
  }

  public async loadCustomSounds(): Promise<Record<string, string>> {
    return this.audio.loadCustomSoundsFromStorage();
  }

  public getCustomSoundNames(): Record<string, string> {
    return this.audio.getCustomSoundNames();
  }

  public async uploadCustomSound(key: SoundSlotKey, file: File): Promise<{ ok: boolean; error?: string }> {
    return this.audio.setCustomSound(key, file);
  }

  public async uploadCustomSoundBatch(files: FileList | File[]) {
    return this.audio.setCustomSoundBatch(files);
  }

  public async removeCustomSound(key: SoundSlotKey): Promise<void> {
    await this.audio.removeCustomSound(key);
  }

  public async clearCustomSounds(): Promise<void> {
    await this.audio.clearCustomSounds();
  }

  public previewSound(key: SoundSlotKey): void {
    this.audio.previewSound(key);
  }

  public setTimeOfDay(t: number) {
    this.timeOfDay = ((t % 1) + 1) % 1;
    this.pushHudNow();
  }

  public toggleFlight() {
    if (this.mode !== 'sandbox') return;
    this.flying = !this.flying;
    this.showToast(this.flying ? 'Creative Flight enabled (Space up / C down)' : 'Creative Flight disabled');
    this.pushHudNow();
  }

  public spawnSandboxIsland() {
    if (this.mode !== 'sandbox') return;
    const isl = this.worldStreamer.spawnSandboxIslandNear(this.playerPos.x, this.playerPos.z);
    this.showToast(`Spawned ${isl.name} (${isl.biome}) off your bow!`);
    this.pushHudNow();
  }

  public applySettings(next: GameSettings) {
    this.settings = next;
    this.audio.applySettings(next);
    if (!this.isSoftwareGl) {
      const isTouchGpu = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
      this.renderer.shadowMap.enabled = next.graphicsPreset !== 'low';
      const pr =
        next.graphicsPreset === 'low'
          ? 1
          : next.graphicsPreset === 'medium'
            ? Math.min(window.devicePixelRatio, 1.15)
            : Math.min(window.devicePixelRatio, isTouchGpu ? 1.25 : 1.5);
      this.renderer.setPixelRatio(pr);
    }
    this.pushHudNow();
  }

  public setPaused(p: boolean) {
    this.paused = p;
    this.audio.playUiClick();
    if (p) {
      this.keys.clear();
      this.exitPointerLock();
    }
    this.pushHudNow();
  }

  public setModalOpen(open: boolean) {
    this.modalOpen = open;
    this.audio.playUiClick();
    if (open) {
      this.keys.clear();
      this.exitPointerLock();
    }
  }

  public requestPointerLock() {
    if (this.screen !== 'playing' || this.paused || this.modalOpen || this.externalAdPause) return;
    this.audio.unlock();
    if (this.pointerLocked || this.pointerLockPending || document.pointerLockElement === this.renderer.domElement) {
      return;
    }
    // Chromium rejects pointer lock acquisition for ~1.25s right after exiting lock; fall back cleanly to drag-look
    if (performance.now() - this.lastPointerLockExitAt < 1350) {
      return;
    }
    try {
      const maybePromise = this.renderer.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (maybePromise && typeof maybePromise.then === 'function') {
        this.pointerLockPending = true;
        maybePromise
          .catch(() => {
            // Browser cooldown or user-gesture restriction — safely ignored while drag-look remains active
          })
          .finally(() => {
            this.pointerLockPending = false;
          });
      }
    } catch {
      this.pointerLockPending = false;
    }
  }

  public exitPointerLock() {
    try {
      if (document.pointerLockElement) {
        this.lastPointerLockExitAt = performance.now();
        document.exitPointerLock();
      }
    } catch {
      // Ignore
    }
  }

  public togglePointerLock() {
    if (this.screen !== 'playing' || this.paused || this.modalOpen) return;
    if (this.pointerLocked || document.pointerLockElement === this.renderer.domElement) {
      this.exitPointerLock();
      this.showToast('Cursor unlocked — press Ctrl or click ocean to lock');
    } else {
      this.lastPointerLockExitAt = 0;
      this.requestPointerLock();
    }
  }

  // ==================== MOBILE CONTROLS API ====================

  public setMobileMove(x: number, y: number) {
    this.mobileMove.x = THREE.MathUtils.clamp(x, -1, 1);
    this.mobileMove.y = THREE.MathUtils.clamp(y, -1, 1);
  }

  public setMobileSprint(active: boolean) {
    this.mobileSprint = active;
  }

  public addTouchLook(dx: number, dy: number) {
    if (this.screen !== 'playing' || this.paused || this.modalOpen) return;
    const sens = 0.0042 * this.settings.mouseSensitivity;
    this.playerYaw -= dx * sens;
    const inv = this.settings.invertY ? -1 : 1;
    this.playerPitch = THREE.MathUtils.clamp(this.playerPitch - dy * sens * inv, -1.42, 1.42);
  }

  public triggerJump() {
    if (this.screen !== 'playing' || this.paused || this.modalOpen) return;
    if (this.mode === 'sandbox') {
      const now = performance.now();
      if (now - this.lastSpaceTap < 290) {
        this.flying = !this.flying;
        this.pushHudNow();
      }
      this.lastSpaceTap = now;
    }
    if (this.onGround || this.coyoteTimer > 0) {
      this.playerVel.y = 8.4;
      this.onGround = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.audio.playJump();
    } else if (this.underwater) {
      this.playerVel.y = 5.2;
      this.audio.playSplash();
    } else {
      // Buffer jump slightly before landing
      this.jumpBufferTimer = 0.12;
    }
  }

  // ==================== QUESTS & VIEWMODEL ====================

  private advanceQuest(questId: string, delta: number) {
    const q = this.quests.find((item) => item.id === questId);
    if (!q || q.completed) return;
    q.progress = Math.min(q.target, q.progress + delta);
    if (q.progress >= q.target) {
      q.completed = true;
      this.coins += 65;
      this.audio.playQuestComplete();
      this.showToast(`Quest Complete: ${q.title}! (${q.rewardText})`);
      if (questId === 'q_salvage') this.addItem('rope', 4);
      if (questId === 'q_expand') this.addItem('scrap', 3);
      if (questId === 'q_sustain') this.addItem('fishing_rod', 1);
      if (questId === 'q_island') this.addItem('metal', 2);
      if (questId === 'q_crew') this.addItem('medkit', 2);
      if (questId === 'q_boss') this.addItem('boss_essence', 2);
    }
  }

  private refreshViewmodel() {
    const heldId = this.hotbar[this.hotbarIndex]?.itemId || '';
    if (heldId === this.currentViewmodelId) return;
    this.currentViewmodelId = heldId;
    if (this.viewmodelMesh) {
      this.viewmodelAnchor.remove(this.viewmodelMesh);
      this.viewmodelMesh = null;
    }
    if (heldId) {
      this.viewmodelMesh = buildViewmodelMesh(heldId, this.mats);
      this.viewmodelAnchor.add(this.viewmodelMesh);
    }
  }

  public showToast(msg: string) {
    this.statusToast = msg;
    this.toastTimer = 4.2;
    this.pushHudNow();
  }

  // ==================== MAIN SIMULATION LOOP ====================

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.fpsAccum += rawDt;
    this.fpsFrames++;
    if (this.fpsAccum >= 0.5) {
      this.currentFps = Math.round(this.fpsFrames / Math.max(0.01, this.fpsAccum));
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
    } else {
      this.elapsed += dt;
      this.stepSimulation(dt);
    }

    this.renderer.render(this.scene, this.camera);

    if (now - this.lastHudPush > 160) {
      this.lastHudPush = now;
      this.pushHudNow();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private stepSimulation(dt: number) {
    if (this.actionCooldown > 0) this.actionCooldown -= dt;
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.statusToast = null;
    }

    // Dynamic day/night cycle (1 full day = ~6 minutes) & weather fronts (Survival + Multiplayer Host)
    if (this.screen === 'playing' && !this.paused && !this.externalAdPause && this.mode !== 'tdm') {
      this.timeOfDay += dt / 360;
      if (this.timeOfDay >= 1) {
        this.timeOfDay -= 1;
        this.day++;
      }

      // Smoothly damp wind speed & direction toward active front
      const targetWind = this.getTargetWindKnots(this.weather) + Math.sin(this.elapsed * 0.35) * 2.5;
      this.windSpeedKnots = THREE.MathUtils.damp(this.windSpeedKnots, Math.max(2, targetWind), 1.2, dt);
      let wDiff = this.targetWindAngle - this.windAngle;
      while (wDiff > Math.PI) wDiff -= Math.PI * 2;
      while (wDiff < -Math.PI) wDiff += Math.PI * 2;
      this.windAngle += wDiff * Math.min(1, dt * 0.55);

      const autoAdvanceWeather =
        this.mode === 'survival' || (this.mode === 'multiplayer' && (!this.mpRoomInfo || this.mpRoomInfo.isHost));
      if (autoAdvanceWeather) {
        this.weatherTimer -= dt;
        if (this.weatherTimer <= 0) {
          this.weather = this.nextWeather;
          this.nextWeather = this.rollNextWeather(this.weather);
          this.weatherTimer = 75 + Math.random() * 55;
          this.targetWindAngle = (this.targetWindAngle + 0.6 + Math.random() * 1.4) % (Math.PI * 2);
          if (this.weather === 'storm') {
            this.audio.playThunder();
          }
          this.announceWeatherFront(this.weather);
          if (this.mode === 'multiplayer') {
            this.emitVoyageSync(true);
          }
        }
      }
    }

    if (this.screen === 'menu') {
      // Live animated Title Screen camera panning around the sunlit wooden raft
      const camAngle = this.elapsed * 0.14;
      const rad = 16.5;
      const waveY = sampleWaveHeight(0, 0, this.elapsed, 0);
      this.raftPos.set(0, waveY, 0);
      const slope = sampleWaveSlope(0, 0, this.elapsed, 0);
      this.raftGroup.position.copy(this.raftPos);
      this.raftGroup.rotation.set(slope.pitch * 0.5, 0, slope.roll * 0.5);
      this.camera.position.set(Math.cos(camAngle) * rad, 6.2 + Math.sin(this.elapsed * 0.4) * 0.45, Math.sin(camAngle) * rad);
      this.camera.lookAt(1.2, 1.8, 0.8);
      this.viewmodelAnchor.visible = false;
      this.stormFactor = this.oceanEnv.update(this.elapsed, dt, 0.44, 'clear', this.camera.position, false, this.scene);
      this.worldStreamer.updateVegetationSway(this.elapsed, this.stormFactor);
      this.updateDebris(dt);
      this.updateShark(dt);
      this.audio.updateAmbienceState({
        screen: 'menu',
        mode: this.mode,
        weather: 'clear',
        underwater: false,
        onIsland: false,
        raftSpeed: 0,
        hasPirateRaid: false,
        hasActiveBoss: false,
        bossIsLegendary: false,
        inCombat: false,
      });
      return;
    }

    this.viewmodelAnchor.visible = true;

    this.updatePlayerAndRaft(dt);
    const activeBossRank = this.activeBoss?.def.rank;
    const bossIsLegendary =
      Boolean(this.activeBoss?.def.blueprint.featured) ||
      activeBossRank === 'Legendary' ||
      activeBossRank === 'Mythic' ||
      activeBossRank === 'Ancient' ||
      activeBossRank === 'Divine' ||
      activeBossRank === 'Ultimate';
    const onIslandLand =
      this.mode !== 'tdm' &&
      !this.isPointOverRaft(this.playerPos.x, this.playerPos.z) &&
      (this.worldStreamer.getTerrainHeightAt(this.playerPos.x, this.playerPos.z) > 0.25 ||
        this.customIslands.getTerrainHeightAt(this.playerPos.x, this.playerPos.z) > 0.25);
    this.audio.setWeather(this.mode === 'tdm' ? 'clear' : this.weather);
    this.audio.updateAmbienceState({
      screen: this.screen,
      mode: this.mode,
      weather: this.mode === 'tdm' ? 'clear' : this.weather,
      underwater: this.underwater,
      onIsland: onIslandLand,
      raftSpeed: this.raftSpeed,
      hasPirateRaid: this.pirateShipActive || this.pirates.length > 0,
      hasActiveBoss: Boolean((this.activeBoss && !this.activeBoss.dying) || this.activeMonumentBoss),
      bossIsLegendary: bossIsLegendary || Boolean(this.activeMonumentBoss && this.activeMonumentBoss.tier >= 3),
      inCombat: this.sharkState === 'bite' || this.pirates.length > 0 || Boolean(this.activeMonumentBoss),
    });
    this.stormFactor = this.oceanEnv.update(
      this.elapsed,
      dt,
      this.mode === 'tdm' ? 0.46 : this.timeOfDay,
      this.mode === 'tdm' ? 'clear' : this.weather,
      this.camera.position,
      this.underwater,
      this.scene,
      () => this.audio.playThunder(),
      this.windAngle,
      this.windSpeedKnots,
    );

    if (!this.paused && !this.externalAdPause) {
      if (this.mode !== 'tdm') {
        this.worldStreamer.update(this.playerPos.x, this.playerPos.z, this.settings.renderDistance);
        this.worldStreamer.updateVegetationSway(this.elapsed, this.stormFactor, this.playerPos.x, this.playerPos.z);
        this.worldStreamer.updateIslandAnimals(dt, this.elapsed, this.playerPos.x, this.playerPos.z);
        this.worldStreamer.updateFallingTrees(dt);
        // Track island discovery quest
        const discCount = this.worldStreamer.getDiscoveredIds().length;
        const islQuest = this.quests.find((q) => q.id === 'q_island');
        if (islQuest && !islQuest.completed && discCount > islQuest.progress) {
          this.advanceQuest('q_island', discCount - islQuest.progress);
        }
        // Animate spinning radar antenna dishes on deck
        for (const [key, block] of this.blocks) {
          if (block.type === 'radar_antenna') {
            const mesh = this.blockMeshes.get(key);
            if (mesh) {
              for (const child of mesh.children) {
                if (child.userData.radarDish) {
                  child.rotation.y += dt * 1.45;
                }
              }
            }
          }
        }
        this.updateDebris(dt);
        this.updateGrapplingHook(dt);
        this.updateBuildGhost();
        this.updateShark(dt);
        this.updateBoss(dt);
        this.updateMonumentBosses(dt);
        this.updatePirates(dt);
        this.updateCrewAI(dt);
        this.customIslands.animateRadarDishes(dt);
        this.updateHomeRouteVisuals();
        this.updateInteractPrompt();
      } else {
        this.updateTDM(dt);
      }

      this.updateProjectilesAndParticles(dt);

      // Step 3D Rigid-Body & Hydrodynamics Physics Engine
      this.physicsAudioCd = Math.max(0, this.physicsAudioCd - dt);
      const windPushScale = Math.max(0, (this.windSpeedKnots - 6) * 0.22);
      this.physicsWorld.update(dt, {
        getSupportHeight: (x, y, z) => this.getSupportSurfaceHeight(x, y, z),
        isOverRaft: (x, z) => this.isPointOverRaft(x, z),
        raftPos: this.raftPos,
        raftDeltaPos: this.raftDeltaPos,
        raftDeltaYaw: this.raftDeltaYaw,
        raftPitch: this.raftPitch,
        raftRoll: this.raftRoll,
        raftVelX: Math.sin(this.raftYaw) * this.raftSpeed,
        raftVelZ: -Math.cos(this.raftYaw) * this.raftSpeed,
        playerPos: this.playerPos,
        playerVel: this.playerVel,
        windX: Math.cos(this.windAngle) * windPushScale,
        windZ: Math.sin(this.windAngle) * windPushScale,
        elapsed: this.elapsed,
        stormFactor: this.stormFactor,
        onSplash: (pos, strength) => {
          this.spawnBurst(pos, 0xdbf5ff, Math.max(4, Math.round(strength * 10)));
          if (this.physicsAudioCd <= 0 && strength > 0.25) {
            this.physicsAudioCd = 0.14;
            this.audio.playSplash();
          }
        },
        onImpact: (pos, strength, onWood) => {
          if (strength > 0.35 && this.physicsAudioCd <= 0) {
            this.physicsAudioCd = 0.14;
            if (onWood) this.audio.playFootstep('wood');
            else this.audio.playFootstep('sand');
          }
          if (strength > 0.45) {
            this.spawnBurst(pos, onWood ? 0xd4a359 : 0xe9d8a6, 4);
          }
        },
      });

      // Smooth remote multiplayer avatar interpolation, walk cycle, and held tool updates
      for (const av of this.remoteAvatars.values()) {
        const moveDist = Math.hypot(av.targetPos.x - av.mesh.position.x, av.targetPos.z - av.mesh.position.z);
        av.mesh.position.lerp(av.targetPos, Math.min(1, dt * 10));
        let yawDiff = av.targetYaw - av.mesh.rotation.y;
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
        av.mesh.rotation.y += yawDiff * Math.min(1, dt * 10);

        const isWalking = av.data.anim === 'walk' || moveDist > 0.08;
        const legL = av.mesh.getObjectByName('leg_l');
        const legR = av.mesh.getObjectByName('leg_r');
        const armL = av.mesh.getObjectByName('arm_l');
        const armR = av.mesh.getObjectByName('arm_r');
        if (isWalking) {
          av.walkPhase += dt * (7.5 + Math.min(4, moveDist * 2.5));
          const stride = Math.sin(av.walkPhase) * 0.58;
          if (legL) legL.rotation.x = stride;
          if (legR) legR.rotation.x = -stride;
          if (armL) armL.rotation.x = -stride * 0.72;
          if (armR) armR.rotation.x = stride * 0.45 - 0.35;
        } else {
          const dampK = Math.min(1, dt * 10);
          if (legL) legL.rotation.x *= 1 - dampK;
          if (legR) legR.rotation.x *= 1 - dampK;
          if (armL) armL.rotation.x *= 1 - dampK;
          if (armR) armR.rotation.x = THREE.MathUtils.lerp(armR.rotation.x, -0.22, dampK);
        }

        // Swap held tool prop cleanly if remote captain switches hotbar slot
        const nextHeld = av.data.heldItem || 'hook';
        if (nextHeld !== av.heldItemId) {
          if (av.heldProp) {
            av.heldProp.parent?.remove(av.heldProp);
            this.disposeObjectTree(av.heldProp);
            av.heldProp = null;
          }
          av.heldItemId = nextHeld;
          av.heldProp = this.attachRemoteHeldProp(av.mesh, nextHeld);
        }
      }
    }
  }

  public pushHudNow() {
    let activeBossHud: ActiveBossHud | null = null;
    if (this.activeBoss) {
      activeBossHud = {
        bossId: this.activeBoss.def.id,
        name: this.activeBoss.def.name,
        title: this.activeBoss.def.title,
        rank: this.activeBoss.def.rank,
        categoryLabel: this.activeBoss.def.categoryLabel,
        arenaName: this.activeBoss.def.blueprint.arenaName,
        telegraphText: this.activeBoss.telegraphText,
        level: this.activeBoss.def.level,
        hp: Math.ceil(this.activeBoss.hp),
        maxHp: this.activeBoss.maxHp,
        phase: this.activeBoss.phase,
        phases: this.activeBoss.def.phases,
        weakness: this.activeBoss.def.weakness,
        distance: Math.round(this.activeBoss.pos.distanceTo(this.playerPos)),
      };
    } else if (this.activeMonumentBoss && this.activeMonumentBoss.alive) {
      const mb = this.activeMonumentBoss;
      activeBossHud = {
        bossId: 9000 + mb.tier,
        name: mb.name,
        title: mb.title,
        rank: mb.tier >= 5 ? 'Mythic' : mb.tier >= 3 ? 'Epic' : 'Rare',
        categoryLabel: 'Ocean Monument Guardian',
        arenaName: mb.arenaName,
        telegraphText: mb.telegraphText,
        level: mb.level,
        hp: Math.ceil(mb.hp),
        maxHp: mb.maxHp,
        phase: mb.phase,
        phases: 2,
        weakness: mb.spec.weakness,
        distance: Math.round(mb.pos.distanceTo(this.playerPos)),
      };
    }

    const pois = this.worldStreamer.getDiscoveredPOIs();
    // Include discovered boss coordinates on the map
    for (const id of this.discoveredBossIds) {
      if (this.defeatedBossIds.has(id)) continue;
      const b = getBossById(id);
      if (b) {
        pois.push({
          id: `boss-${b.id}`,
          name: `${b.name} (Lv.${b.level})`,
          type: 'boss',
          biome: b.biome,
          x: b.worldX,
          z: b.worldZ,
          radius: 12,
          bossId: b.id,
          discovered: true,
        });
      }
    }
    // Also plot the currently tracked expedition waypoint if it hasn't been discovered yet
    if (
      this.trackedBossId &&
      !this.discoveredBossIds.has(this.trackedBossId) &&
      !this.defeatedBossIds.has(this.trackedBossId)
    ) {
      const tb = getBossById(this.trackedBossId);
      if (tb) {
        pois.push({
          id: `boss-track-${tb.id}`,
          name: `Uncharted Boss Signal (Lv.${tb.level})`,
          type: 'boss',
          biome: tb.biome,
          x: tb.worldX,
          z: tb.worldZ,
          radius: 14,
          bossId: tb.id,
          discovered: false,
        });
      }
    }

    // Plot player-built custom islands on the World Map too
    const customIslandList = this.customIslands.getAll();
    for (const ci of customIslandList) {
      pois.push({
        id: ci.id,
        name: ci.isHome ? `★ ${ci.name}` : ci.name,
        type: 'island',
        biome: ci.biome,
        x: ci.x,
        z: ci.z,
        radius: ci.radius,
        discovered: true,
      });
    }

    const headingDeg = (((-THREE.MathUtils.radToDeg(this.playerYaw)) % 360) + 360) % 360;
    const sheltered = this.isPlayerSheltered();
    const nearCampfire = this.isPlayerNearCampfire();
    const windDirDeg = (((THREE.MathUtils.radToDeg(this.windAngle)) % 360) + 360) % 360;
    const radarStats = this.getRadarStats();

    let liveTrackedTarget: RadarTrackedTarget | null = null;
    if (this.trackedRadarTarget) {
      const dx = this.trackedRadarTarget.x - this.playerPos.x;
      const dz = this.trackedRadarTarget.z - this.playerPos.z;
      const dist = Math.round(Math.hypot(dx, dz));
      // Bearing: 0° = North (-Z), 90° = East (+X), 180° = South (+Z), 270° = West (-X)
      const bearingRad = Math.atan2(dx, -dz);
      const bearingDeg = Math.round((((THREE.MathUtils.radToDeg(bearingRad)) % 360) + 360) % 360);
      liveTrackedTarget = {
        ...this.trackedRadarTarget,
        distanceM: dist,
        bearingDeg,
      };
    }

    this.cb.onHudUpdate({
      mode: this.mode,
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      hunger: Math.round(this.hunger),
      thirst: Math.round(this.thirst),
      stamina: Math.round(this.stamina),
      oxygen: Math.round(this.oxygen),
      underwater: this.underwater,
      coins: this.coins,
      day: this.day,
      timeOfDay: this.timeOfDay,
      weather: this.weather,
      weatherInfo: {
        nextWeather: this.nextWeather,
        nextWeatherInSec: Math.max(0, Math.round(this.weatherTimer)),
        windSpeedKnots: Math.round(this.windSpeedKnots),
        windDirDeg: Math.round(windDirDeg),
        temperatureC: this.getWeatherTemperatureC(nearCampfire),
        sheltered,
        nearCampfire,
        lightningFlash: Number(this.oceanEnv.getLightningFlash().toFixed(2)),
        effectsSummary: this.getWeatherEffectsSummary(sheltered, nearCampfire),
      },
      headingDeg: Math.round(headingDeg),
      playerX: Math.round(this.playerPos.x),
      playerY: Math.round(this.playerPos.y),
      playerZ: Math.round(this.playerPos.z),
      raftX: Math.round(this.raftPos.x),
      raftZ: Math.round(this.raftPos.z),
      raftSpeed: Number(this.raftSpeed.toFixed(1)),
      sailOpen: this.sailOpen,
      steering: this.steering,
      flying: this.flying,
      pointerLocked: this.pointerLocked,
      hotbarIndex: this.hotbarIndex,
      hotbar: this.hotbar.map((s) => (s ? { ...s } : null)),
      inventory: this.inventory.map((s) => (s ? { ...s } : null)),
      selectedBuildPiece: this.selectedBuildPiece,
      selectedPropId: this.selectedPropId,
      selectedBaseElementId: this.selectedBaseElementId,
      buildMode: this.hotbar[this.hotbarIndex]?.itemId === 'hammer',
      buildRotation: this.buildRotation,
      raftTheme: this.raftTheme,
      radarComputerCount: radarStats.computers,
      radarAntennaCount: radarStats.antennas,
      radarRangeMeters: radarStats.rangeMeters,
      trackedTarget: liveTrackedTarget,
      homeRouteActive: this.homeRouteActive,
      homeAutopilot: this.homeAutopilot,
      homeIslandId: this.customIslands.getHomeIsland()?.id ?? null,
      customIslands: customIslandList.map((ci) => ({
        ...ci,
        structures: [...ci.structures],
        props: ci.props.map((p) => ({ ...p })),
        baseBlocks: (ci.baseBlocks || []).map((bb) => ({ ...bb })),
      })),
      interactPrompt: this.interactPrompt,
      statusToast: this.statusToast,
      activeBoss: activeBossHud,
      pirateAlert: this.pirateAlert,
      defeatedBossIds: Array.from(this.defeatedBossIds),
      discoveredBossIds: Array.from(this.discoveredBossIds),
      crew: this.crewActors.map((c) => ({ ...c.data })),
      pois,
      nearestMonuments: this.worldStreamer.getNearestMonuments(this.playerPos.x, this.playerPos.z, 4),
      quests: this.quests.map((q) => ({ ...q })),
      raftTileCount: this.blocks.size,
      loadedChunks: this.worldStreamer.getLoadedChunkCount(),
      fps: this.currentFps,
      tdm: this.tdmState ? { ...this.tdmState, killFeed: [...this.tdmState.killFeed] } : null,
      multiplayerRoom: this.mpRoomInfo ? { ...this.mpRoomInfo } : null,
    });
  }

  // ==================== DOM EVENT LISTENERS ====================

  private onResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onKeyDown = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    const isTyping =
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement ||
      Boolean(target?.isContentEditable);
    if (isTyping) return;

    // CrazyGames requirement: prevent page scrolling via Space / Arrow keys
    if (
      e.code === 'Space' ||
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    if (this.externalAdPause) return;
    if (this.screen !== 'playing') return;

    if (e.code === 'Escape') {
      e.preventDefault();
      if (this.modalOpen) {
        this.cb.onOpenPanel(null);
      } else {
        this.cb.onPauseToggle();
      }
      return;
    }
    if (e.code === this.settings.keybinds.inventory) {
      e.preventDefault();
      this.cb.onOpenPanel('inventory');
      return;
    }
    if (e.code === this.settings.keybinds.map) {
      e.preventDefault();
      this.cb.onOpenPanel('map');
      return;
    }
    if (e.code === this.settings.keybinds.build) {
      e.preventDefault();
      this.cb.onOpenPanel('build');
      return;
    }

    if (this.paused || this.modalOpen) return;

    // PC Quick Cursor Unlock / Lock toggle on Ctrl key (does not open Pause Menu)
    if ((e.code === 'ControlLeft' || e.code === 'ControlRight') && !e.repeat) {
      e.preventDefault();
      this.togglePointerLock();
      return;
    }

    if (e.code === this.settings.keybinds.jump && !e.repeat) {
      e.preventDefault();
      this.triggerJump();
    }
    if (e.code === this.settings.keybinds.crouch && !e.repeat && this.onGround && !this.underwater) {
      const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
      if (horizSpeed > 6.2 && this.stamina >= 12) {
        this.slideTimer = 0.45;
        this.slideDir.set(this.playerVel.x, 0, this.playerVel.z).normalize();
        if (this.mode !== 'sandbox') this.stamina = Math.max(0, this.stamina - 12);
      }
    }
    if (e.code === this.settings.keybinds.interact && !e.repeat) {
      this.triggerInteract();
    }
    if (e.code === this.settings.keybinds.reload && !e.repeat) {
      this.triggerReload();
    }
    if (e.code === 'KeyG' && !e.repeat) {
      this.kickNearbyPhysicsProp();
    }
    if (e.code === 'KeyH' && !e.repeat) {
      this.setRouteToHomeIsland();
    }
    if (e.code.startsWith('Digit')) {
      const idx = Number(e.code.replace('Digit', '')) - 1;
      if (idx >= 0 && idx <= 8) this.selectHotbarSlot(idx);
    }
    this.keys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onWindowBlur = () => {
    this.keys.clear();
    this.draggingLook = false;
    this.aimingDownSights = false;
  };

  private onPointerLockChange = () => {
    const nextLocked = document.pointerLockElement === this.renderer.domElement;
    if (this.pointerLocked && !nextLocked) {
      this.lastPointerLockExitAt = performance.now();
    }
    this.pointerLocked = nextLocked;
    this.pointerLockPending = false;
    this.pushHudNow();
  };

  private onPointerLockError = () => {
    this.pointerLockPending = false;
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.screen !== 'playing' || this.paused || this.modalOpen || this.externalAdPause) return;
    const adsSensMult = this.aimingDownSights ? 0.62 : 1.0;
    if (this.pointerLocked) {
      const sens = 0.0022 * this.settings.mouseSensitivity * adsSensMult;
      this.playerYaw -= e.movementX * sens;
      const inv = this.settings.invertY ? -1 : 1;
      this.playerPitch = THREE.MathUtils.clamp(this.playerPitch - e.movementY * sens * inv, -1.42, 1.42);
    } else if (this.draggingLook) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.addTouchLook(dx * adsSensMult, dy * adsSensMult);
    }
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.screen !== 'playing' || this.paused || this.modalOpen || this.externalAdPause) return;
    this.audio.unlock();
    if (e.button === 0) {
      if (!this.pointerLocked) {
        this.requestPointerLock();
        this.draggingLook = true;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      }
      this.triggerPrimaryAction();
    } else if (e.button === 2) {
      e.preventDefault();
      const heldId = this.hotbar[this.hotbarIndex]?.itemId || '';
      if (
        heldId &&
        (ITEMS[heldId]?.ammoType === 'bullet' ||
          ITEMS[heldId]?.ammoType === 'arrow' ||
          heldId === 'sunfire_lance' ||
          heldId === 'frostbite_bow')
      ) {
        this.aimingDownSights = true;
      } else {
        this.triggerSecondaryAction();
      }
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    this.draggingLook = false;
    if (e.button === 2) {
      this.aimingDownSights = false;
    }
  };

  private onContextMenu = (e: MouseEvent) => {
    const target = e.target as HTMLElement | null;
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return;
    e.preventDefault();
  };

  private onWheel = (e: WheelEvent) => {
    if (this.screen !== 'playing' || this.paused || this.modalOpen || this.externalAdPause) return;
    const dir = e.deltaY > 0 ? 1 : -1;
    this.selectHotbarSlot((this.hotbarIndex + dir + 9) % 9);
  };

  private onVisibilityChange = () => {
    if (crazyGames.isAdPlaying()) return;
    if (document.hidden && this.screen === 'playing' && !this.paused && !this.mpClient.isConnected()) {
      this.cb.onPauseToggle();
    }
  };

  private bindEvents() {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('contextmenu', this.onContextMenu);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('pointerlockerror', this.onPointerLockError);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    const dom = this.renderer.domElement;
    dom.addEventListener('mousemove', this.onMouseMove);
    dom.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    dom.addEventListener('wheel', this.onWheel, { passive: true });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.mpClient.disconnect();

    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('contextmenu', this.onContextMenu);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('pointerlockerror', this.onPointerLockError);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    const dom = this.renderer.domElement;
    dom.removeEventListener('mousemove', this.onMouseMove);
    dom.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    dom.removeEventListener('wheel', this.onWheel);

    this.clearBoss();
    disposeAllBossMaterials();
    this.clearCrew();
    this.physicsWorld.dispose();
    this.customIslands.dispose();
    this.worldStreamer.dispose();
    this.oceanEnv.dispose();
    this.mats.dispose();
    this.audio.dispose();
    this.particleGeo.dispose();
    this.tracerGeo.dispose();
    this.cannonballGeo.dispose();
    this.projMatPlayer.dispose();
    this.projMatEnemy.dispose();
    this.projMatBlue.dispose();
    this.projMatRed.dispose();
    for (const m of this.burstMatCache.values()) m.dispose();
    this.burstMatCache.clear();
    this.clearHomeRouteVisuals();
    this.homeRouteBuoyBeaconMat.dispose();
    this.homeRouteBuoyRingMat.dispose();
    if (this.islandGhostMesh) {
      this.scene.remove(this.islandGhostMesh);
      this.disposeObjectTree(this.islandGhostMesh);
      this.islandGhostMesh = null;
    }
    this.hookRopeGeo.dispose();
    this.ghostMat.dispose();
    this.renderer.dispose();
    if (dom.parentElement) dom.parentElement.removeChild(dom);
  }
}
