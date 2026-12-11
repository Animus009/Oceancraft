import type { BossBlueprint, BossCategoryId, BossRank } from './bossSystem/types';

export type GameMode = 'survival' | 'sandbox' | 'tdm' | 'multiplayer';
export type ScreenState = 'menu' | 'loading' | 'playing';
export type WeatherType = 'clear' | 'windy' | 'fog' | 'rain' | 'storm' | 'snow' | 'heatwave';

export interface WeatherHudInfo {
  nextWeather: WeatherType;
  nextWeatherInSec: number;
  windSpeedKnots: number;
  windDirDeg: number;
  temperatureC: number;
  sheltered: boolean;
  nearCampfire: boolean;
  lightningFlash: number;
  effectsSummary: string;
}
export type GraphicsPreset = 'low' | 'medium' | 'high' | 'ultra';

export type ItemCategory = 'tool' | 'weapon' | 'resource' | 'consumable' | 'station' | 'boss_loot';

export interface ItemDef {
  id: string;
  name: string;
  category: ItemCategory;
  description: string;
  maxStack: number;
  damage?: number;
  range?: number;
  ammoType?: string;
  magSize?: number;
  hungerRestore?: number;
  thirstRestore?: number;
  healthRestore?: number;
  iconKey: string;
  rarity?: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
}

export interface InventorySlot {
  itemId: string;
  count: number;
  durability?: number;
  ammo?: number;
}

export type RaftThemeId = 'teak' | 'navy' | 'crimson' | 'bamboo' | 'obsidian' | 'emerald';

export interface RaftThemeDef {
  id: RaftThemeId;
  name: string;
  description: string;
  plankColors: [string, string, string];
  grainHex: string;
  seamHex: string;
  trimHex: string;
  sailHex: string;
  sailStripeHex: string;
  swatchHex: string;
}

export type IslandAnimalKind = 'boar' | 'crab' | 'turtle' | 'parrot' | 'goat';

export type BuildPieceType =
  | 'foundation'
  | 'iron_foundation'
  | 'triangle_floor'
  | 'triangle_iron'
  | 'collection_net'
  | 'wall'
  | 'armor_wall'
  | 'half_wall'
  | 'window_wall'
  | 'door_wall'
  | 'archway'
  | 'pillar'
  | 'stairs'
  | 'boarding_ramp'
  | 'roof'
  | 'triangle_roof'
  | 'sloped_roof'
  | 'railing'
  | 'watchtower'
  | 'engine'
  | 'turbo_engine'
  | 'campfire'
  | 'smelter'
  | 'purifier'
  | 'rain_catcher'
  | 'chest'
  | 'cargo_crate'
  | 'crop_plot'
  | 'sail'
  | 'wheel'
  | 'anchor'
  | 'cannon'
  | 'ballista'
  | 'lantern'
  | 'hammock'
  | 'flagpole'
  | 'trophy_pedestal'
  | 'crafting_table'
  | 'radar_computer'
  | 'radar_antenna'
  | 'raft_prop'
  | 'base_element';

export interface BuildPieceDef {
  type: BuildPieceType;
  name: string;
  category: 'Structure' | 'Defense' | 'Survival' | 'Decor';
  description: string;
  cost: Record<string, number>;
  isStation?: boolean;
  isFloor?: boolean;
  heightOffset?: number;
}

export interface RaftBlock {
  key: string;
  gx: number;
  gy: number;
  gz: number;
  type: BuildPieceType;
  rot: number; // 0..3 * 90deg
  hp: number;
  maxHp: number;
  meta?: {
    cookingItem?: string;
    cookProgress?: number;
    waterCharge?: number;
    cropGrowth?: number;
    cooldownUntil?: number;
    propId?: string;
    elementId?: string;
  };
}

export type CustomIslandStructureType =
  | 'dock'
  | 'house'
  | 'tavern'
  | 'watchtower'
  | 'temple'
  | 'palms'
  | 'campfire_plaza';

export interface CustomIslandPropPlacement {
  id: string;
  propId: string;
  lx: number;
  ly: number;
  lz: number;
  rot: number;
}

export interface IslandBaseBlock {
  id: string;
  gx: number;
  gy: number;
  gz: number;
  baseY: number;
  type: BuildPieceType;
  rot: number;
  propId?: string;
  elementId?: string;
}

export interface CustomIslandData {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
  peakHeight: number;
  biome: IslandBiome;
  seed: number;
  structures: CustomIslandStructureType[];
  props: CustomIslandPropPlacement[];
  baseBlocks?: IslandBaseBlock[];
  isHome?: boolean;
}

export interface RadarTrackedTarget {
  id: string;
  name: string;
  kind: 'boss' | 'island' | 'monument' | 'custom_island';
  x: number;
  z: number;
  distanceM: number;
  bearingDeg: number;
  bossId?: number;
  subtitle?: string;
}

export interface CraftingRecipe {
  id: string;
  outputId: string;
  outputCount: number;
  name: string;
  category: 'Tools' | 'Weapons' | 'Survival' | 'Upgrades' | 'Ammo';
  cost: Record<string, number>;
  description: string;
  requiresBench?: boolean;
}

export type CrewJob =
  | 'fisher'
  | 'builder'
  | 'collector'
  | 'cook'
  | 'guard'
  | 'hunter'
  | 'farmer'
  | 'engineer'
  | 'medic'
  | 'navigator';

export type CrewCommand = 'work' | 'follow' | 'stay' | 'defend';

export interface CrewMember {
  id: string;
  name: string;
  title: string;
  job: CrewJob;
  command: CrewCommand;
  hp: number;
  maxHp: number;
  morale: number;
  skinColor: string;
  outfitColor: string;
  hatColor: string;
  hairColor: string;
  backstory: string;
  specialty: CrewJob;
  localX: number;
  localZ: number;
  workTimer: number;
  lastAction: string;
}

export type BossArchetype =
  | 'megalodon'
  | 'kraken'
  | 'leviathan'
  | 'crab_colossus'
  | 'cursed_captain'
  | 'sea_serpent'
  | 'ancient_automaton'
  | 'coral_golem'
  | 'abyssal_ray'
  | 'reef_hydra'
  | 'storm_wyrm'
  | 'tidal_titan';

export interface BossDefinition {
  id: number; // 1..500
  name: string;
  title: string;
  archetype: BossArchetype;
  category: BossCategoryId;
  categoryLabel: string;
  rank: BossRank;
  tier: number; // 1..10
  level: number; // 1..500
  maxHp: number;
  damage: number;
  defense: number;
  speed: number;
  attackRange: number;
  biome: IslandBiome;
  weakness: 'spear' | 'firearm' | 'blade' | 'harpoon' | 'explosive';
  abilities: string[];
  phases: number;
  primaryColor: string;
  accentColor: string;
  scale: number;
  rewardWeaponName: string;
  rewardMaterial: string;
  rewardCoins: number;
  worldX: number;
  worldZ: number;
  blueprint: BossBlueprint;
}

export type IslandBiome =
  | 'tropical'
  | 'forest'
  | 'rocky'
  | 'volcanic'
  | 'desert'
  | 'frozen'
  | 'ancient'
  | 'pirate'
  | 'boss_atoll'
  | 'legendary';

export type OceanMonumentKind =
  | 'sunken_citadel'
  | 'pirate_fortress'
  | 'obsidian_sanctum'
  | 'glacier_vault'
  | 'sky_lighthouse'
  | 'abyssal_cathedral';

export interface DiscoveredPOI {
  id: string;
  name: string;
  type: 'island' | 'shipwreck' | 'boss' | 'pirate_camp' | 'survivor' | 'monument';
  biome: IslandBiome;
  x: number;
  z: number;
  radius: number;
  bossId?: number;
  monumentKind?: OceanMonumentKind;
  conquered?: boolean;
  discovered: boolean;
}

export interface QuestDef {
  id: string;
  title: string;
  description: string;
  category: 'Main' | 'Exploration' | 'Combat' | 'Crew';
  target: number;
  progress: number;
  completed: boolean;
  rewardText: string;
}

export interface GameSettings {
  graphicsPreset: GraphicsPreset;
  renderDistance: number; // 60..200 blocks
  mouseSensitivity: number;
  invertY: boolean;
  cameraBob: boolean;
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
  ambienceVolume: number;
  muted: boolean;
  mobileControlsMode: 'auto' | 'on' | 'off';
  joystickSize: number; // 80..150
  buttonSize: number; // 44..72
  buttonOpacity: number; // 0.35..1
  leftHandedMobile: boolean;
  autoRun: boolean;
  keybinds: {
    forward: string;
    backward: string;
    left: string;
    right: string;
    jump: string;
    sprint: string;
    crouch: string;
    interact: string;
    reload: string;
    inventory: string;
    map: string;
    build: string;
  };
}

export interface TDMKillFeedEntry {
  id: string;
  killer: string;
  killerTeam: 'blue' | 'red';
  victim: string;
  victimTeam: 'blue' | 'red';
  weapon: string;
  ts: number;
}

export interface TDMState {
  blueScore: number;
  redScore: number;
  scoreLimit: number;
  timeRemaining: number;
  playerTeam: 'blue' | 'red';
  playerKills: number;
  playerDeaths: number;
  respawnTimer: number;
  matchOver: boolean;
  winner: 'blue' | 'red' | 'draw' | null;
  killFeed: TDMKillFeedEntry[];
  loadout: 'corsair' | 'sharpshooter' | 'breacher';
}

export interface ActiveBossHud {
  bossId: number;
  name: string;
  title: string;
  rank: BossRank;
  categoryLabel: string;
  arenaName: string;
  telegraphText: string | null;
  level: number;
  hp: number;
  maxHp: number;
  phase: number;
  phases: number;
  weakness: string;
  distance: number;
}

export interface HudSnapshot {
  mode: GameMode;
  hp: number;
  maxHp: number;
  hunger: number;
  thirst: number;
  stamina: number;
  oxygen: number;
  underwater: boolean;
  coins: number;
  day: number;
  timeOfDay: number; // 0..1
  weather: WeatherType;
  weatherInfo: WeatherHudInfo;
  headingDeg: number;
  playerX: number;
  playerY: number;
  playerZ: number;
  raftX: number;
  raftZ: number;
  raftSpeed: number;
  sailOpen: boolean;
  steering: boolean;
  flying: boolean;
  pointerLocked: boolean;
  hotbarIndex: number;
  hotbar: (InventorySlot | null)[];
  inventory: (InventorySlot | null)[];
  selectedBuildPiece: BuildPieceType;
  selectedPropId: string;
  selectedBaseElementId: string;
  raftTheme: RaftThemeId;
  buildMode: boolean;
  buildRotation: number;
  radarComputerCount: number;
  radarAntennaCount: number;
  radarRangeMeters: number;
  trackedTarget: RadarTrackedTarget | null;
  homeRouteActive: boolean;
  homeAutopilot: boolean;
  homeIslandId: string | null;
  customIslands: CustomIslandData[];
  interactPrompt: string | null;
  statusToast: string | null;
  activeBoss: ActiveBossHud | null;
  pirateAlert: string | null;
  defeatedBossIds: number[];
  discoveredBossIds: number[];
  crew: CrewMember[];
  pois: DiscoveredPOI[];
  nearestMonuments?: Array<{
    id: string;
    name: string;
    kind: OceanMonumentKind;
    x: number;
    z: number;
    distanceM: number;
    bearing: string;
    conquered: boolean;
  }>;
  quests: QuestDef[];
  raftTileCount: number;
  loadedChunks: number;
  fps: number;
  tdm: TDMState | null;
  multiplayerRoom: {
    id: string;
    name: string;
    code?: string;
    isPrivate: boolean;
    playerCount: number;
    maxPlayers: number;
    isHost: boolean;
    locked: boolean;
    allowBuild: boolean;
    allowPvp: boolean;
    connected: boolean;
  } | null;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  channel: 'global' | 'team' | 'system';
  text: string;
  ts: number;
}

export interface LobbySummary {
  id: string;
  name: string;
  mode: string;
  players: number;
  maxPlayers: number;
  seed: number;
  allowPvp: boolean;
}

export interface SaveGameData {
  version: number;
  savedAt: number;
  mode: GameMode;
  seed: number;
  day: number;
  timeOfDay: number;
  weather: WeatherType;
  playerName: string;
  playerPos: { x: number; y: number; z: number; yaw: number };
  raftPos: { x: number; z: number; yaw: number };
  stats: { hp: number; hunger: number; thirst: number; coins: number };
  hotbar: (InventorySlot | null)[];
  inventory: (InventorySlot | null)[];
  blocks: RaftBlock[];
  raftTheme?: RaftThemeId;
  crew: CrewMember[];
  defeatedBossIds: number[];
  discoveredBossIds: number[];
  discoveredPoiIds: string[];
  conqueredMonumentIds?: string[];
  customIslands?: CustomIslandData[];
  quests: QuestDef[];
}
