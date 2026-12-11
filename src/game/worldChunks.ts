import * as THREE from 'three';
import {
  buildIslandAnimalMesh,
  buildIslandChunkProps,
  buildHumanoidMesh,
  type IslandChestRecord,
  type IslandCollider,
  type IslandTreeRecord,
  type StructureBoxCollider,
  type StructureFloorPad,
} from './models';
import { generateCrewCandidate } from './data';
import { sampleSculptedTropicalIslandHeight } from './customIslands';
import { BOSS_REGISTRY } from './bosses';
import {
  MONUMENT_KINDS,
  MONUMENT_SPECS,
  buildMonumentBossMesh,
  buildOceanMonumentMesh,
  generateMonumentName,
  type MonumentBossActor,
  type MonumentDescriptor,
} from './monuments';
import type { ProceduralMaterialBank } from './textures';
import type { CrewMember, DiscoveredPOI, IslandAnimalKind, IslandBiome } from './types';

export const CHUNK_SIZE = 104;
export const MONUMENT_SPACING_M = 15500; // 15.5 km nominal spacing (15.1–15.9 km strictly between neighbors)
const MONUMENT_HEX_ROW_Z = MONUMENT_SPACING_M * (Math.sqrt(3) / 2);
const MONUMENT_ORIGIN_X = -145;
const MONUMENT_ORIGIN_Z = -135;
const MONUMENT_JITTER_MAX = 200; // <= 200m radial jitter guarantees every neighbor pair is 15.1–15.9 km apart

export type IslandSizeTier = 'small' | 'big' | 'massive';

const BIOME_LIST: IslandBiome[] = [
  'tropical', 'forest', 'rocky', 'volcanic', 'desert',
  'frozen', 'ancient', 'pirate', 'boss_atoll', 'legendary',
];

const ISLAND_PREFIXES = [
  'Palm', 'Coral', 'Emerald', 'Suncrest', 'Driftwood', 'Cinder', 'Sapphire',
  'Pelican', 'Starboard', 'Barnacle', 'Gale', 'Nautilus', 'Sunken', 'Golden', 'Tempest',
];
const ISLAND_SUFFIXES = [
  'Atoll', 'Cay', 'Isle', 'Shoal', 'Haven', 'Reef', 'Key', 'Spire', 'Cove', 'Outpost',
];
const MASSIVE_SUFFIXES = [
  'Continent', 'Highlands', 'Bastion', 'Stronghold', 'Archipelago', 'Sanctuary', 'Dominion',
];

export interface IslandDescriptor {
  id: string;
  cx: number;
  cz: number;
  x: number;
  z: number;
  radius: number;
  peakHeight: number;
  sizeTier: IslandSizeTier;
  biome: IslandBiome;
  name: string;
  seed: number;
  hasSurvivor: boolean;
  survivorRecruited: boolean;
  survivor?: CrewMember;
  hasTreasure: boolean;
  treasureLooted: boolean;
  treasurePos: { x: number; y: number; z: number };
}

export interface IslandAnimalActor {
  id: string;
  kind: IslandAnimalKind;
  name: string;
  island: IslandDescriptor;
  mesh: THREE.Group;
  lx: number;
  lz: number;
  targetLx: number;
  targetLz: number;
  yaw: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  speed: number;
  pauseTimer: number;
  phase: number;
  scale: number;
  hitFlash: number;
}

export interface AnimalHitResult {
  hit: boolean;
  killed: boolean;
  kind: IslandAnimalKind;
  name: string;
  pos: THREE.Vector3;
  dropItem: 'raw_meat' | 'raw_fish' | 'leaf';
  dropCount: number;
  coinBonus: number;
}

interface LoadedChunk {
  key: string;
  cx: number;
  cz: number;
  group: THREE.Group;
  island: IslandDescriptor | null;
  monument: MonumentDescriptor | null;
  colliders: IslandCollider[];
  boxColliders: StructureBoxCollider[];
  floors: StructureFloorPad[];
  trees: IslandTreeRecord[];
  chests: IslandChestRecord[];
  animals: IslandAnimalActor[];
  swayNodes: THREE.Object3D[];
  survivorMesh?: THREE.Group;
  treasureMesh?: THREE.Group;
  monumentBoss?: MonumentBossActor;
  monumentBeacon?: THREE.Object3D;
}

export interface TreeChopResult {
  hit: boolean;
  felled: boolean;
  hitPos: THREE.Vector3;
  remainingHp: number;
  maxHp: number;
  woodYield: number;
  leafYield: number;
  coconutYield: number;
}

function hash2D(cx: number, cz: number, seed: number): number {
  let h = (cx * 374761393 + cz * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0);
}

export class WorldChunkStreamer {
  private scene: THREE.Scene;
  private mats: ProceduralMaterialBank;
  private seed: number;
  private chunks = new Map<string, LoadedChunk>();
  private persistentIslands = new Map<string, IslandDescriptor>();
  private persistentMonuments = new Map<string, MonumentDescriptor>();
  private hexNodeCache = new Map<string, MonumentDescriptor>();
  private discoveredIds = new Set<string>();
  private conqueredMonumentIds = new Set<string>();
  private recruitedChunks = new Set<string>();
  private lootedTreasures = new Set<string>();
  private choppedTreeIds = new Set<string>();
  private lootedChestIds = new Set<string>();
  private worldGroup = new THREE.Group();

  constructor(scene: THREE.Scene, mats: ProceduralMaterialBank, seed: number) {
    this.scene = scene;
    this.mats = mats;
    this.seed = seed;
    this.scene.add(this.worldGroup);
  }

  public setSeed(seed: number, discoveredIds: string[] = [], conqueredMonumentIds: string[] = []) {
    this.clearAll();
    this.seed = seed;
    this.discoveredIds = new Set(discoveredIds);
    this.conqueredMonumentIds = new Set(conqueredMonumentIds);
    this.choppedTreeIds.clear();
    this.lootedChestIds.clear();
  }

  public getConqueredMonumentIds(): string[] {
    return Array.from(this.conqueredMonumentIds);
  }

  /**
   * Deterministic hexagonal lattice monument node (q, r).
   * Adjacent nodes across the entire infinite ocean are strictly 15.1 km – 15.9 km apart!
   */
  public getMonumentAtHexNode(q: number, r: number): MonumentDescriptor {
    const hexKey = `${q},${r}`;
    const cached = this.hexNodeCache.get(hexKey);
    if (cached) return cached;

    const h = hash2D(q * 31 + 19, r * 47 - 31, this.seed ^ 0x4a7f2b);
    const radius = 34;
    let x: number;
    let z: number;
    let rotY: number;

    if (q === 0 && r === 0) {
      x = MONUMENT_ORIGIN_X;
      z = MONUMENT_ORIGIN_Z;
      // Face boarding pier (+Z) directly toward the starter raft at (0, 0)
      rotY = Math.atan2(-x, -z);
    } else {
      const baseX = MONUMENT_ORIGIN_X + q * MONUMENT_SPACING_M + r * (MONUMENT_SPACING_M * 0.5);
      const baseZ = MONUMENT_ORIGIN_Z + r * MONUMENT_HEX_ROW_Z;
      const jitterAng = ((h >>> 4) % 3600) * (Math.PI / 1800);
      const jitterRad = (h >>> 14) % (MONUMENT_JITTER_MAX + 1);
      x = baseX + Math.cos(jitterAng) * jitterRad;
      z = baseZ + Math.sin(jitterAng) * jitterRad;
      rotY = (((h >>> 11) % 360) * Math.PI) / 180;
    }

    const cx = Math.round(x / CHUNK_SIZE);
    const cz = Math.round(z / CHUNK_SIZE);

    // Distribute all 6 unique monument types evenly across neighboring hex nodes
    const kindIdx =
      q === 0 && r === 0
        ? 0
        : (((q * 2 + r * 3 + ((h >>> 8) % 2)) % MONUMENT_KINDS.length) + MONUMENT_KINDS.length) %
          MONUMENT_KINDS.length;
    const kind = MONUMENT_KINDS[kindIdx];
    const spec = MONUMENT_SPECS[kind];
    const distFromOrigin = Math.hypot(x, z);
    const tier = Math.max(1, Math.min(10, 1 + Math.floor(distFromOrigin / 15000)));
    const level = Math.max(8, Math.min(120, Math.round(8 + distFromOrigin / 1400)));
    const id = `mon-hex-${q}_${r}`;

    const desc: MonumentDescriptor = {
      id,
      cx,
      cz,
      x,
      z,
      rotY,
      radius,
      kind,
      name: generateMonumentName(kind, h),
      seed: h,
      tier,
      level,
      bossName: spec.bossName,
      bossTitle: spec.bossTitle,
      dropWeaponId: spec.dropWeaponId,
      dropWeaponName: spec.dropWeaponName,
      conquered: this.conqueredMonumentIds.has(id),
    };
    this.hexNodeCache.set(hexKey, desc);
    return desc;
  }

  private getNearestHexCandidates(wx: number, wz: number, ring = 1): MonumentDescriptor[] {
    const fr = (wz - MONUMENT_ORIGIN_Z) / MONUMENT_HEX_ROW_Z;
    const fq = (wx - MONUMENT_ORIGIN_X - fr * (MONUMENT_SPACING_M * 0.5)) / MONUMENT_SPACING_M;
    const baseQ = Math.round(fq);
    const baseR = Math.round(fr);
    const list: MonumentDescriptor[] = [];
    for (let dq = -ring; dq <= ring; dq++) {
      for (let dr = -ring; dr <= ring; dr++) {
        list.push(this.getMonumentAtHexNode(baseQ + dq, baseR + dr));
      }
    }
    return list;
  }

  public getNearestMonuments(
    px: number,
    pz: number,
    count = 4,
  ): Array<{
    id: string;
    name: string;
    kind: MonumentDescriptor['kind'];
    x: number;
    z: number;
    distanceM: number;
    bearing: string;
    conquered: boolean;
  }> {
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    return this.getNearestHexCandidates(px, pz, 2)
      .map((m) => {
        const dx = m.x - px;
        const dz = m.z - pz;
        const distanceM = Math.hypot(dx, dz);
        // -Z is North, +X is East
        const deg = (((Math.atan2(dx, -dz) * 180) / Math.PI) + 360) % 360;
        const bearing = dirs[Math.round(deg / 45) % 8];
        return {
          id: m.id,
          name: m.name,
          kind: m.kind,
          x: Math.round(m.x),
          z: Math.round(m.z),
          distanceM: Math.round(distanceM),
          bearing,
          conquered: this.conqueredMonumentIds.has(m.id) || m.conquered,
        };
      })
      .sort((a, b) => a.distanceM - b.distanceM)
      .slice(0, count);
  }

  public getMonumentDescriptor(cx: number, cz: number): MonumentDescriptor | null {
    const key = `${cx},${cz}`;
    if (this.persistentMonuments.has(key)) {
      return this.persistentMonuments.get(key)!;
    }
    if (cx === 0 && cz === 0) return null;

    const wx = cx * CHUNK_SIZE;
    const wz = cz * CHUNK_SIZE;
    const candidates = this.getNearestHexCandidates(wx, wz, 1);
    for (const mon of candidates) {
      if (mon.cx === cx && mon.cz === cz) {
        this.persistentMonuments.set(key, mon);
        return mon;
      }
    }
    return null;
  }

  public getLoadedChunkCount(): number {
    return this.chunks.size;
  }

  public getIslandDescriptor(cx: number, cz: number): IslandDescriptor | null {
    const key = `${cx},${cz}`;
    if (this.persistentIslands.has(key)) {
      return this.persistentIslands.get(key)!;
    }

    // Keep chunk (0,0) open sea for the starting raft
    if (cx === 0 && cz === 0) return null;

    // Never spawn an island overlapping or crowding any 15-16 km Ocean Monument!
    const chunkWx = cx * CHUNK_SIZE;
    const chunkWz = cz * CHUNK_SIZE;
    const nearMons = this.getNearestHexCandidates(chunkWx, chunkWz, 1);
    for (const mon of nearMons) {
      if (Math.hypot(mon.x - chunkWx, mon.z - chunkWz) < 128) {
        return null;
      }
    }

    const h = hash2D(cx, cz, this.seed);
    const isStarterMassive = cx === 1 && cz === -1;
    const isStarterBig = cx === -1 && cz === 1;
    const isGuaranteedStarter = isStarterMassive || isStarterBig;

    // Roughly 34% of chunks contain an island (small, big, or massive)
    if (!isGuaranteedStarter && (h % 100) > 33) {
      return null;
    }

    let sizeTier: IslandSizeTier;
    let radius: number;
    let peakHeight: number;
    let x: number;
    let z: number;

    if (isStarterMassive) {
      // Massive Tropical Island right within sight of the starter raft!
      sizeTier = 'massive';
      radius = 48;
      peakHeight = 18.5;
      x = 76;
      z = -74;
    } else if (isStarterBig) {
      // Big Forest & Ancient Island across the opposite channel
      sizeTier = 'big';
      radius = 34;
      peakHeight = 13.5;
      x = -72;
      z = 74;
    } else {
      const sizeRoll = (h >>> 4) % 100;
      if (sizeRoll < 28) {
        sizeTier = 'massive';
        radius = 44 + (h % 11); // 44..54m radius (~100m diameter!)
        peakHeight = 16.0 + ((h >>> 8) % 7);
      } else if (sizeRoll < 66) {
        sizeTier = 'big';
        radius = 28 + (h % 11); // 28..38m radius
        peakHeight = 10.5 + ((h >>> 8) % 6);
      } else {
        sizeTier = 'small';
        radius = 15 + (h % 8); // 15..22m radius
        peakHeight = 6.0 + ((h >>> 8) % 5);
      }
      const maxOffset = Math.max(4, (CHUNK_SIZE * 0.5) - radius - 4);
      const offsetX = (((h % 21) - 10) / 10) * maxOffset;
      const offsetZ = ((((h >>> 5) % 21) - 10) / 10) * maxOffset;
      x = cx * CHUNK_SIZE + offsetX;
      z = cz * CHUNK_SIZE + offsetZ;

      // Never generate an island inside or adjacent to any deep-ocean Boss Expedition sanctuary
      const islandClearance = radius * 1.35 + 82;
      const clearanceSq = islandClearance * islandClearance;
      for (let i = 0; i < BOSS_REGISTRY.length; i++) {
        const b = BOSS_REGISTRY[i];
        const bdx = b.worldX - x;
        const bdz = b.worldZ - z;
        if (bdx * bdx + bdz * bdz < clearanceSq) {
          return null;
        }
      }
    }

    const biome: IslandBiome = isStarterMassive
      ? 'tropical'
      : isStarterBig
        ? 'forest'
        : BIOME_LIST[(h >>> 12) % BIOME_LIST.length];

    const prefix = ISLAND_PREFIXES[(h >>> 3) % ISLAND_PREFIXES.length];
    const suffix =
      sizeTier === 'massive'
        ? MASSIVE_SUFFIXES[(h >>> 7) % MASSIVE_SUFFIXES.length]
        : ISLAND_SUFFIXES[(h >>> 7) % ISLAND_SUFFIXES.length];
    const name = sizeTier === 'massive' ? `Grand ${prefix} ${suffix}` : `${prefix} ${suffix}`;

    const hasSurvivor = isGuaranteedStarter || sizeTier === 'massive' || (h % 4 === 0);
    const survivor = hasSurvivor ? generateCrewCandidate(h, key) : undefined;
    const treasureAngle = ((h >>> 10) % 360) * (Math.PI / 180);
    const treasureDist = radius * 0.96;

    const desc: IslandDescriptor = {
      id: `isl-${key}`,
      cx,
      cz,
      x,
      z,
      radius,
      peakHeight,
      sizeTier,
      biome,
      name,
      seed: h,
      hasSurvivor,
      survivorRecruited: this.recruitedChunks.has(key),
      survivor,
      hasTreasure: true,
      treasureLooted: this.lootedTreasures.has(key),
      treasurePos: {
        x: x + Math.cos(treasureAngle) * treasureDist,
        y: -1.4,
        z: z + Math.sin(treasureAngle) * treasureDist,
      },
    };
    // Place island treasure chest cleanly ABOVE exact ground/seabed footprint (never buried underground!)
    this.placeTreasureAboveTerrain(desc, treasureAngle);

    this.persistentIslands.set(key, desc);
    return desc;
  }

  private placeTreasureAboveTerrain(desc: IslandDescriptor, startAngle: number) {
    const sampleFootprint = (lx: number, lz: number) => {
      const r = 0.65;
      const h0 = this.sampleIslandLocalHeight(desc, lx, lz);
      const h1 = this.sampleIslandLocalHeight(desc, lx + r, lz);
      const h2 = this.sampleIslandLocalHeight(desc, lx - r, lz);
      const h3 = this.sampleIslandLocalHeight(desc, lx, lz + r);
      const h4 = this.sampleIslandLocalHeight(desc, lx, lz - r);
      return {
        maxH: Math.max(h0, h1, h2, h3, h4),
        minH: Math.min(h0, h1, h2, h3, h4),
      };
    };

    // 1. Prefer a visible sandy beach cove right above waterline (0.2m..1.5m) with gentle slope
    for (let aStep = 0; aStep < 12; aStep++) {
      const ang = startAngle + aStep * ((Math.PI * 2) / 12);
      for (let frac = 0.74; frac <= 1.04; frac += 0.04) {
        const lx = Math.cos(ang) * desc.radius * frac;
        const lz = Math.sin(ang) * desc.radius * frac;
        const { maxH, minH } = sampleFootprint(lx, lz);
        if (minH >= 0.16 && maxH <= 1.55 && maxH - minH < 0.55) {
          desc.treasurePos.x = desc.x + lx;
          desc.treasurePos.y = maxH + 0.04;
          desc.treasurePos.z = desc.z + lz;
          return;
        }
      }
    }

    // 2. Fallback: shallow crystal reef seabed (-1.5m..-0.25m), ALWAYS seated strictly above maxH
    for (let frac = 0.85; frac <= 1.2; frac += 0.05) {
      const lx = Math.cos(startAngle) * desc.radius * frac;
      const lz = Math.sin(startAngle) * desc.radius * frac;
      const { maxH, minH } = sampleFootprint(lx, lz);
      if (maxH <= -0.25 && minH >= -1.8) {
        desc.treasurePos.x = desc.x + lx;
        desc.treasurePos.y = maxH + 0.05;
        desc.treasurePos.z = desc.z + lz;
        return;
      }
    }

    // 3. Guaranteed safe fallback: strictly above exact sampled terrain at shoreline
    const lx = Math.cos(startAngle) * desc.radius * 0.86;
    const lz = Math.sin(startAngle) * desc.radius * 0.86;
    const { maxH } = sampleFootprint(lx, lz);
    desc.treasurePos.x = desc.x + lx;
    desc.treasurePos.y = Math.max(0.15, maxH + 0.05);
    desc.treasurePos.z = desc.z + lz;
  }

  public sampleIslandLocalHeight(desc: IslandDescriptor, lx: number, lz: number): number {
    const peakScale =
      desc.sizeTier === 'massive' ? 0.56 : desc.sizeTier === 'big' ? 0.62 : 0.72;
    return sampleSculptedTropicalIslandHeight(
      lx,
      lz,
      desc.radius,
      desc.peakHeight * peakScale,
      desc.seed,
    );
  }

  public getTerrainHeightAt(wx: number, wz: number): number {
    const cx = Math.round(wx / CHUNK_SIZE);
    const cz = Math.round(wz / CHUNK_SIZE);
    let maxH = -12;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const chunk = this.chunks.get(`${cx + dx},${cz + dz}`);
        if (!chunk?.island) continue;
        const lx = wx - chunk.island.x;
        const lz = wz - chunk.island.z;
        if (lx * lx + lz * lz < (chunk.island.radius * 1.32) ** 2) {
          const h = this.sampleIslandLocalHeight(chunk.island, lx, lz);
          if (h > maxH) maxH = h;
        }
      }
    }
    return maxH;
  }

  /**
   * Returns the highest walkable interior floor, porch, staircase ramp, watchtower deck,
   * temple terrace, or wooden dock surface reachable from the player's current foot height.
   */
  public getStructureFloorHeightAt(wx: number, wy: number, wz: number): number {
    const footY = wy - 1.62;
    let bestY = -12;
    for (const chunk of this.chunks.values()) {
      const origin = chunk.island ?? chunk.monument;
      if (!origin || chunk.floors.length === 0) continue;
      const dxOrig = wx - origin.x;
      const dzOrig = wz - origin.z;
      const maxR = origin.radius * 1.45 + 16;
      if (dxOrig * dxOrig + dzOrig * dzOrig > maxR * maxR) continue;

      for (const pad of chunk.floors) {
        const relX = dxOrig - pad.lx;
        const relZ = dzOrig - pad.lz;
        const c = Math.cos(pad.rotY);
        const s = Math.sin(pad.rotY);
        // Inverse Y-rotation into pad-local space
        const localX = relX * c - relZ * s;
        const localZ = relX * s + relZ * c;

        if (Math.abs(localX) <= pad.halfW + 0.18 && Math.abs(localZ) <= pad.halfD + 0.18) {
          let surfaceY = pad.floorY;
          if (pad.rampEndY !== undefined && pad.halfD > 0.05) {
            // t = 0 at localZ = +halfD (bottom of steps), t = 1 at localZ = -halfD (top landing)
            const t = THREE.MathUtils.clamp((pad.halfD - localZ) / (pad.halfD * 2), 0, 1);
            surfaceY = THREE.MathUtils.lerp(pad.floorY, pad.rampEndY, t);
          }
          // Only snap onto surfaces we can step up onto (never pull player through a ceiling from below!)
          if (surfaceY <= footY + 1.15 && surfaceY > bestY) {
            bestY = surfaceY;
          }
        }
      }
    }
    return bestY;
  }

  public update(playerX: number, playerZ: number, renderDistance: number) {
    // Ensure render radius always covers massive islands well ahead
    const radiusBlocks = Math.max(120, Math.min(280, renderDistance + 48));
    const chunkRad = Math.ceil(radiusBlocks / CHUNK_SIZE);
    const pcx = Math.round(playerX / CHUNK_SIZE);
    const pcz = Math.round(playerZ / CHUNK_SIZE);

    const needed = new Set<string>();
    for (let dx = -chunkRad; dx <= chunkRad; dx++) {
      for (let dz = -chunkRad; dz <= chunkRad; dz++) {
        const cx = pcx + dx;
        const cz = pcz + dz;
        const dist = Math.hypot(cx * CHUNK_SIZE - playerX, cz * CHUNK_SIZE - playerZ);
        if (dist <= radiusBlocks + CHUNK_SIZE * 0.85) {
          const key = `${cx},${cz}`;
          needed.add(key);
          if (!this.chunks.has(key)) {
            this.loadChunk(cx, cz);
          }
        }
      }
    }

    // Unload chunks beyond hysteresis buffer (preserving persistent state)
    for (const [key, chunk] of this.chunks.entries()) {
      if (!needed.has(key)) {
        const dist = Math.hypot(chunk.cx * CHUNK_SIZE - playerX, chunk.cz * CHUNK_SIZE - playerZ);
        if (dist > radiusBlocks + CHUNK_SIZE * 1.4) {
          this.unloadChunk(key);
        }
      }
    }

    // Mark nearby islands and colossal Ocean Monuments discovered
    for (const chunk of this.chunks.values()) {
      if (chunk.island && !this.discoveredIds.has(chunk.island.id)) {
        const d = Math.hypot(chunk.island.x - playerX, chunk.island.z - playerZ);
        if (d < chunk.island.radius + 45) {
          this.discoveredIds.add(chunk.island.id);
        }
      }
      if (chunk.monument && !this.discoveredIds.has(chunk.monument.id)) {
        const d = Math.hypot(chunk.monument.x - playerX, chunk.monument.z - playerZ);
        if (d < chunk.monument.radius + 75) {
          this.discoveredIds.add(chunk.monument.id);
        }
      }
    }
  }

  private findGroundedSurvivorSpot(island: IslandDescriptor): { x: number; y: number; z: number } {
    let bestLx = island.radius * 0.62;
    let bestLz = island.radius * 0.28;
    let bestH = this.sampleIslandLocalHeight(island, bestLx, bestLz);

    for (let step = 0; step < 20; step++) {
      const a = (step / 20) * Math.PI * 2 + 0.55;
      for (const frac of [0.76, 0.64, 0.52, 0.4]) {
        const lx = Math.cos(a) * island.radius * frac;
        const lz = Math.sin(a) * island.radius * frac;
        const hC = this.sampleIslandLocalHeight(island, lx, lz);
        const hMin = Math.min(
          hC,
          this.sampleIslandLocalHeight(island, lx + 0.4, lz),
          this.sampleIslandLocalHeight(island, lx - 0.4, lz),
          this.sampleIslandLocalHeight(island, lx, lz + 0.4),
          this.sampleIslandLocalHeight(island, lx, lz - 0.4),
        );
        if (hMin >= 0.45 && hMin <= 3.0) {
          return { x: island.x + lx, y: hMin - 0.04, z: island.z + lz };
        }
        if (hMin > bestH) {
          bestH = hMin;
          bestLx = lx;
          bestLz = lz;
        }
      }
    }
    return { x: island.x + bestLx, y: bestH - 0.04, z: island.z + bestLz };
  }

  private loadChunk(cx: number, cz: number) {
    const key = `${cx},${cz}`;
    const island = this.getIslandDescriptor(cx, cz);
    const monument = island ? null : this.getMonumentDescriptor(cx, cz);
    const group = new THREE.Group();
    let colliders: IslandCollider[] = [];
    let boxColliders: StructureBoxCollider[] = [];
    let floors: StructureFloorPad[] = [];
    let trees: IslandTreeRecord[] = [];
    let chests: IslandChestRecord[] = [];
    let swayNodes: THREE.Object3D[] = [];
    const animals: IslandAnimalActor[] = [];
    let survivorMesh: THREE.Group | undefined;
    let treasureMesh: THREE.Group | undefined;
    let monumentBoss: MonumentBossActor | undefined;
    let monumentBeacon: THREE.Object3D | undefined;

    if (island) {
      const built = buildIslandChunkProps(
        island.id,
        island.biome,
        island.radius,
        island.sizeTier,
        island.seed,
        this.mats,
        (lx, lz) => this.sampleIslandLocalHeight(island, lx, lz),
        this.choppedTreeIds,
        this.lootedChestIds,
      );
      built.group.position.set(island.x, 0, island.z);
      group.add(built.group);
      colliders = built.colliders;
      boxColliders = built.boxColliders;
      floors = built.floors;
      trees = built.trees;
      chests = built.chests;
      swayNodes = built.swayNodes;

      // Spawn living grounded island wildlife (boars, goats, crabs, sea turtles, tropical parrots)
      const animalCount = island.sizeTier === 'massive' ? 12 : island.sizeTier === 'big' ? 7 : 4;
      const animalPool: IslandAnimalKind[] =
        island.biome === 'desert' || island.biome === 'volcanic'
          ? ['crab', 'goat', 'turtle', 'boar']
          : ['boar', 'crab', 'turtle', 'parrot', 'goat'];
      const animalNames: Record<IslandAnimalKind, string> = {
        boar: 'Wild Island Boar',
        crab: 'Crimson Beach Crab',
        turtle: 'Coastal Sea Turtle',
        parrot: 'Tropical Macaw Parrot',
        goat: 'Highland Island Goat',
      };

      let aSeed = (island.seed ^ 0x5f3759df) | 1;
      const aRand = () => {
        aSeed = (aSeed * 16807) % 2147483647;
        return (aSeed - 1) / 2147483646;
      };

      for (let ai = 0; ai < animalCount; ai++) {
        const kind = animalPool[ai % animalPool.length];
        const isBeach = kind === 'crab' || kind === 'turtle';
        let spawnLx = 0;
        let spawnLz = 0;
        let spawnY = -10;
        for (let tries = 0; tries < 22; tries++) {
          const ang = aRand() * Math.PI * 2;
          const distFrac = isBeach ? 0.56 + aRand() * 0.28 : 0.14 + aRand() * 0.55;
          const lx = Math.cos(ang) * island.radius * distFrac;
          const lz = Math.sin(ang) * island.radius * distFrac;
          const h = this.sampleIslandLocalHeight(island, lx, lz);
          if (isBeach ? h >= 0.28 && h <= 2.4 : h >= 1.25 && h <= island.peakHeight - 0.8) {
            spawnLx = lx;
            spawnLz = lz;
            spawnY = h;
            break;
          }
        }
        if (spawnY < 0.2) continue;

        const sc = kind === 'crab' ? 0.85 + aRand() * 0.35 : kind === 'parrot' ? 0.9 + aRand() * 0.3 : 0.88 + aRand() * 0.28;
        const mesh = buildIslandAnimalMesh(kind, sc, this.mats);
        mesh.position.set(island.x + spawnLx, spawnY - 0.03, island.z + spawnLz);
        const yaw = aRand() * Math.PI * 2;
        mesh.rotation.y = yaw;
        group.add(mesh);

        const maxHp = kind === 'boar' ? 55 : kind === 'goat' ? 45 : kind === 'turtle' ? 50 : 25;
        animals.push({
          id: `${island.id}-ani-${ai}`,
          kind,
          name: animalNames[kind],
          island,
          mesh,
          lx: spawnLx,
          lz: spawnLz,
          targetLx: spawnLx,
          targetLz: spawnLz,
          yaw,
          hp: maxHp,
          maxHp,
          alive: true,
          speed: kind === 'turtle' ? 1.05 : kind === 'crab' ? 2.15 : kind === 'parrot' ? 2.6 : kind === 'goat' ? 3.2 : 2.8,
          pauseTimer: 0.4 + aRand() * 2.4,
          phase: aRand() * Math.PI * 2,
          scale: sc,
          hitFlash: 0,
        });
      }

      // Spawn stranded survivor NPC firmly grounded on dry beach sand if not yet recruited
      if (island.hasSurvivor && !island.survivorRecruited && island.survivor) {
        const spot = this.findGroundedSurvivorSpot(island);
        survivorMesh = buildHumanoidMesh({
          skinColor: island.survivor.skinColor,
          outfitColor: island.survivor.outfitColor,
          hatColor: island.survivor.hatColor,
          hairColor: island.survivor.hairColor,
          mats: this.mats,
        });
        survivorMesh.position.set(spot.x, spot.y, spot.z);
        survivorMesh.rotation.y = Math.atan2(spot.x - island.x, spot.z - island.z);

        // Deeply grounded timber signal torch post planted beside the survivor
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.0, 6), this.mats.darkWood);
        post.position.set(0.72, 0.72, 0.15);
        post.castShadow = true;
        const torchFire = new THREE.Mesh(
          new THREE.ConeGeometry(0.22, 0.52, 6),
          new THREE.MeshBasicMaterial({ color: 0xffa62b }),
        );
        torchFire.position.set(0.72, 2.32, 0.15);
        survivorMesh.add(post, torchFire);
        group.add(survivorMesh);
      }

      // Island shoreline/reef treasure chest seated flush on a grounded stone plinth above terrain
      if (island.hasTreasure && !island.treasureLooted) {
        treasureMesh = new THREE.Group();
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.72, 0.94), this.mats.rock);
        plinth.position.y = -0.34;
        plinth.receiveShadow = true;
        const box = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.66, 0.7), this.mats.crateWood);
        box.position.y = 0.34;
        box.castShadow = true;
        box.receiveShadow = true;
        const trim = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.16, 0.74), this.mats.brass);
        trim.position.y = 0.66;
        const clasp = new THREE.Mesh(
          new THREE.BoxGeometry(0.2, 0.2, 0.09),
          new THREE.MeshBasicMaterial({ color: 0xffd166 }),
        );
        clasp.position.set(0, 0.5, 0.38);
        const glint = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.14, 0),
          new THREE.MeshBasicMaterial({ color: 0xffe066 }),
        );
        glint.position.set(0, 1.05, 0);
        treasureMesh.add(plinth, box, trim, clasp, glint);
        treasureMesh.position.set(island.treasurePos.x, island.treasurePos.y, island.treasurePos.z);
        group.add(treasureMesh);
      }
    } else if (monument) {
      const builtMon = buildOceanMonumentMesh(monument, this.mats, this.lootedChestIds);
      builtMon.group.position.set(monument.x, 0, monument.z);
      group.add(builtMon.group);
      boxColliders = builtMon.boxColliders;
      floors = builtMon.floors;
      chests = builtMon.chests;
      swayNodes = builtMon.swayNodes;
      monumentBeacon = builtMon.beaconNode;

      // Spawn the Rare Monument Guardian Boss inside the grand vaulted hall if not yet conquered!
      if (!monument.conquered && !this.conqueredMonumentIds.has(monument.id)) {
        const spec = MONUMENT_SPECS[monument.kind];
        const bossMesh = buildMonumentBossMesh(monument.kind, this.mats);
        const homePos = new THREE.Vector3(
          monument.x + builtMon.bossSpawnLocal.x,
          builtMon.bossSpawnLocal.y,
          monument.z + builtMon.bossSpawnLocal.z,
        );
        bossMesh.position.copy(homePos);
        bossMesh.rotation.y = monument.rotY;
        group.add(bossMesh);

        const maxHp = Math.round(spec.baseHp * (1 + (monument.tier - 1) * 0.28));
        const damage = Math.round(spec.baseDamage * (1 + (monument.tier - 1) * 0.14));
        monumentBoss = {
          monumentId: monument.id,
          kind: monument.kind,
          spec,
          name: monument.bossName,
          title: monument.bossTitle,
          arenaName: monument.name,
          level: monument.level,
          tier: monument.tier,
          mesh: bossMesh,
          homePos: homePos.clone(),
          pos: homePos.clone(),
          yaw: monument.rotY,
          hp: maxHp,
          maxHp,
          damage,
          phase: 1,
          engaged: false,
          alive: true,
          attackCooldown: 1.4,
          specialCooldown: 4.5,
          telegraphTimer: 0,
          telegraphText: null,
          hitFlash: 0,
          animPhase: (monument.seed % 100) * 0.1,
          slowTimer: 0,
          burnTimer: 0,
          burnTick: 0,
        };
      }
    }

    this.worldGroup.add(group);
    this.chunks.set(key, {
      key,
      cx,
      cz,
      group,
      island,
      monument,
      colliders,
      boxColliders,
      floors,
      trees,
      chests,
      animals,
      swayNodes,
      survivorMesh,
      treasureMesh,
      monumentBoss,
      monumentBeacon,
    });
  }

  private unloadChunk(key: string) {
    const chunk = this.chunks.get(key);
    if (!chunk) return;
    this.worldGroup.remove(chunk.group);
    chunk.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        // Never dispose shared ProceduralMaterialBank materials
      }
    });
    this.chunks.delete(key);
  }

  public updateVegetationSway(elapsed: number, stormFactor: number, playerX?: number, playerZ?: number) {
    const gust = 1 + stormFactor * 1.45;
    for (const chunk of this.chunks.values()) {
      if (playerX !== undefined && playerZ !== undefined && chunk.island) {
        const dx = chunk.island.x - playerX;
        const dz = chunk.island.z - playerZ;
        if (dx * dx + dz * dz > 140 * 140) continue;
      }
      for (const node of chunk.swayNodes) {
        const ud = node.userData;
        const speed = (ud.swaySpeed ?? 1.5) * (1 + stormFactor * 0.45);
        const amp = (ud.swayAmp ?? 0.06) * gust;
        const phase = ud.phase ?? 0;
        node.rotation.z = Math.sin(elapsed * speed + phase) * amp;
        node.rotation.x = Math.cos(elapsed * speed * 0.78 + phase) * amp * 0.65;
      }
      if (chunk.survivorMesh) {
        const t = elapsed * 4.8 + chunk.cx * 1.7;
        const ar = chunk.survivorMesh.getObjectByName('arm_r');
        const al = chunk.survivorMesh.getObjectByName('arm_l');
        const head = chunk.survivorMesh.getObjectByName('head');
        const torso = chunk.survivorMesh.getObjectByName('torso');
        if (ar) {
          ar.rotation.z = 2.65 + Math.sin(t * 1.35) * 0.42;
          ar.rotation.x = -0.25 + Math.cos(t) * 0.15;
        }
        if (al) {
          al.rotation.z = -0.32 - Math.abs(Math.sin(t * 0.65)) * 0.45;
          al.rotation.x = -0.2 + Math.sin(t * 0.9) * 0.2;
        }
        if (head) {
          head.rotation.y = Math.sin(elapsed * 1.6 + chunk.cz) * 0.35;
          head.rotation.x = Math.sin(elapsed * 2.4) * 0.08;
        }
        if (torso) {
          torso.position.y = 0.84 + Math.abs(Math.sin(t * 0.65)) * 0.06;
        }
      }
      if (chunk.monumentBeacon) {
        chunk.monumentBeacon.rotation.y = elapsed * (chunk.monument?.kind === 'sky_lighthouse' ? 0.55 : 0.85);
      }
    }
  }

  /**
   * Updates all living 3D island animals — strictly grounded to island terrain height every frame!
   */
  public updateIslandAnimals(dt: number, elapsed: number, playerX: number, playerZ: number) {
    for (const chunk of this.chunks.values()) {
      if (!chunk.island || chunk.animals.length === 0) continue;
      const isl = chunk.island;
      const cdx = isl.x - playerX;
      const cdz = isl.z - playerZ;
      if (cdx * cdx + cdz * cdz > 135 * 135) continue;

      for (const a of chunk.animals) {
        if (!a.alive) continue;
        const wx = isl.x + a.lx;
        const wz = isl.z + a.lz;
        const distPlayer = Math.hypot(wx - playerX, wz - playerZ);

        // Flee when player approaches closely
        if (distPlayer < 7.5 && a.kind !== 'turtle') {
          const awayX = (wx - playerX) / Math.max(0.1, distPlayer);
          const awayZ = (wz - playerZ) / Math.max(0.1, distPlayer);
          const tryLx = a.lx + awayX * 6.5;
          const tryLz = a.lz + awayZ * 6.5;
          const tryH = this.sampleIslandLocalHeight(isl, tryLx, tryLz);
          if (tryH > 0.35 && Math.hypot(tryLx, tryLz) < isl.radius * 0.88) {
            a.targetLx = tryLx;
            a.targetLz = tryLz;
            a.pauseTimer = 0;
          }
        }

        const dx = a.targetLx - a.lx;
        const dz = a.targetLz - a.lz;
        const dTarget = Math.hypot(dx, dz);

        let moving = false;
        if (dTarget > 0.35) {
          const fleeBoost = distPlayer < 8 && a.kind !== 'turtle' ? 1.55 : 1.0;
          const step = Math.min(dTarget, a.speed * fleeBoost * dt);
          const nextLx = a.lx + (dx / dTarget) * step;
          const nextLz = a.lz + (dz / dTarget) * step;
          const nextH = this.sampleIslandLocalHeight(isl, nextLx, nextLz);
          const minH = a.kind === 'crab' || a.kind === 'turtle' ? 0.22 : 1.0;
          const maxH = a.kind === 'crab' || a.kind === 'turtle' ? 2.6 : isl.peakHeight - 0.4;
          if (nextH >= minH && nextH <= maxH && Math.hypot(nextLx, nextLz) < isl.radius * 0.9) {
            a.lx = nextLx;
            a.lz = nextLz;
            const desiredYaw = Math.atan2(dx, dz) + (a.kind === 'crab' ? Math.PI / 2 : 0);
            const deltaY = Math.atan2(Math.sin(desiredYaw - a.yaw), Math.cos(desiredYaw - a.yaw));
            a.yaw += deltaY * Math.min(1, dt * 7);
            moving = true;
          } else {
            a.targetLx = a.lx;
            a.targetLz = a.lz;
            a.pauseTimer = 0.6;
          }
        } else {
          a.pauseTimer -= dt;
          if (a.pauseTimer <= 0) {
            // Pick a new dry grounded wander destination on this island
            const isBeach = a.kind === 'crab' || a.kind === 'turtle';
            for (let t = 0; t < 10; t++) {
              const ang = Math.random() * Math.PI * 2;
              const dist = 3.5 + Math.random() * 8.5;
              const candLx = a.lx + Math.cos(ang) * dist;
              const candLz = a.lz + Math.sin(ang) * dist;
              const ch = this.sampleIslandLocalHeight(isl, candLx, candLz);
              if (
                Math.hypot(candLx, candLz) < isl.radius * 0.86 &&
                (isBeach ? ch >= 0.26 && ch <= 2.4 : ch >= 1.1 && ch <= isl.peakHeight - 0.6)
              ) {
                a.targetLx = candLx;
                a.targetLz = candLz;
                break;
              }
            }
            a.pauseTimer = 1.4 + Math.random() * 2.8;
          }
        }

        // Pin strictly to island terrain surface every frame (zero floating!)
        const groundY = this.sampleIslandLocalHeight(isl, a.lx, a.lz);
        const hopOffset = a.kind === 'parrot' && moving ? Math.abs(Math.sin(elapsed * 12 + a.phase)) * 0.24 : 0;
        a.mesh.position.set(isl.x + a.lx, groundY - 0.03 + hopOffset, isl.z + a.lz);
        a.mesh.rotation.y = a.yaw;

        // Articulated per-species animations
        const t = elapsed * (moving ? 9.5 : 2.6) + a.phase;
        const fl = a.mesh.getObjectByName('leg_fl');
        const fr = a.mesh.getObjectByName('leg_fr');
        const bl = a.mesh.getObjectByName('leg_bl');
        const br = a.mesh.getObjectByName('leg_br');
        const head = a.mesh.getObjectByName('head');
        const wl = a.mesh.getObjectByName('wing_l');
        const wr = a.mesh.getObjectByName('wing_r');
        const cl = a.mesh.getObjectByName('claw_l');
        const cr = a.mesh.getObjectByName('claw_r');

        if (a.kind === 'boar' || a.kind === 'goat') {
          const stride = moving ? Math.sin(t) * 0.58 : 0;
          if (fl) fl.rotation.x = stride;
          if (br) br.rotation.x = stride;
          if (fr) fr.rotation.x = -stride;
          if (bl) bl.rotation.x = -stride;
          if (head) {
            // Graze down gently when paused, look ahead when trotting
            head.rotation.x = moving ? Math.sin(t * 0.5) * 0.08 : 0.32 + Math.sin(elapsed * 2.2 + a.phase) * 0.1;
          }
        } else if (a.kind === 'turtle') {
          const stroke = moving ? Math.sin(t * 0.5) * 0.35 : Math.sin(elapsed * 1.4 + a.phase) * 0.06;
          if (fl) fl.rotation.y = stroke;
          if (fr) fr.rotation.y = -stroke;
          if (bl) bl.rotation.y = -stroke * 0.7;
          if (br) br.rotation.y = stroke * 0.7;
          if (head) head.rotation.y = Math.sin(elapsed * 1.1 + a.phase) * 0.22;
        } else if (a.kind === 'crab') {
          if (cl) cl.rotation.x = -0.25 + Math.sin(elapsed * 5.2 + a.phase) * 0.28;
          if (cr) cr.rotation.x = -0.25 + Math.cos(elapsed * 5.2 + a.phase) * 0.28;
          if (fl) fl.rotation.z = moving ? Math.sin(elapsed * 16 + a.phase) * 0.14 : 0;
          if (fr) fr.rotation.z = moving ? -Math.sin(elapsed * 16 + a.phase) * 0.14 : 0;
        } else if (a.kind === 'parrot') {
          const flap = moving ? Math.sin(elapsed * 18 + a.phase) * 0.9 : Math.sin(elapsed * 2.6 + a.phase) * 0.08;
          if (wl) wl.rotation.z = 0.2 + Math.abs(flap);
          if (wr) wr.rotation.z = -0.2 - Math.abs(flap);
          if (head) head.rotation.y = Math.sin(elapsed * 3.1 + a.phase) * 0.42;
        }
      }
    }
  }

  public damageAnimalNearPoint(worldPos: THREE.Vector3, radius: number, damage: number): AnimalHitResult | null {
    let best: IslandAnimalActor | null = null;
    let bestDist = radius;
    for (const chunk of this.chunks.values()) {
      for (const a of chunk.animals) {
        if (!a.alive) continue;
        const d = a.mesh.position.distanceTo(worldPos);
        if (d < bestDist) {
          bestDist = d;
          best = a;
        }
      }
    }
    if (!best) return null;

    best.hp = Math.max(0, best.hp - damage);
    const killed = best.hp <= 0;
    const hitPos = best.mesh.position.clone().add(new THREE.Vector3(0, 0.55, 0));
    if (killed) {
      best.alive = false;
      best.mesh.visible = false;
    } else {
      // Startle wounded animal to flee
      best.pauseTimer = 0;
      best.targetLx = best.lx + (Math.random() - 0.5) * 14;
      best.targetLz = best.lz + (Math.random() - 0.5) * 14;
    }

    const dropItem: 'raw_meat' | 'raw_fish' | 'leaf' =
      best.kind === 'boar' || best.kind === 'goat'
        ? 'raw_meat'
        : best.kind === 'crab' || best.kind === 'turtle'
          ? 'raw_fish'
          : 'leaf';
    const dropCount = best.kind === 'boar' ? 2 : 1;
    const coinBonus = best.kind === 'boar' ? 18 : best.kind === 'goat' ? 15 : 10;

    return {
      hit: true,
      killed,
      kind: best.kind,
      name: best.name,
      pos: hitPos,
      dropItem,
      dropCount,
      coinBonus,
    };
  }

  /**
   * Animates chopped tree impact wobble and gravity-accelerated trunk toppling physics.
   */
  public updateFallingTrees(dt: number) {
    for (const chunk of this.chunks.values()) {
      for (const tree of chunk.trees) {
        if (tree.shakeTimer > 0 && !tree.falling && !tree.chopped) {
          tree.shakeTimer = Math.max(0, tree.shakeTimer - dt);
          const intensity = (tree.shakeTimer / 0.28) * 0.12;
          tree.upperGroup.rotation.z = Math.sin(tree.shakeTimer * 52) * intensity;
          tree.upperGroup.rotation.x = Math.cos(tree.shakeTimer * 44) * intensity * 0.7;
          if (tree.shakeTimer === 0) {
            tree.upperGroup.rotation.set(0, 0, 0);
          }
        }

        if (tree.falling) {
          tree.fallProgress += dt * 0.92;
          if (tree.fallProgress < 1.0) {
            // Accelerating fall curve (ease-in gravity)
            const t = tree.fallProgress;
            const angle = Math.min(1.52, t * t * 1.68);
            tree.upperGroup.rotation.set(tree.fallAxisX * angle, 0, tree.fallAxisZ * angle);
          } else if (tree.fallProgress < 1.35) {
            // Ground impact bounce + settle
            const bounceT = (tree.fallProgress - 1.0) / 0.35;
            const bounce = Math.sin(bounceT * Math.PI) * 0.09 * (1 - bounceT);
            const angle = 1.52 - bounce;
            tree.upperGroup.rotation.set(tree.fallAxisX * angle, 0, tree.fallAxisZ * angle);
          } else if (tree.fallProgress < 2.2) {
            // Gently sink fallen trunk away into timber harvest while stump remains
            const sink = (tree.fallProgress - 1.35) / 0.85;
            tree.upperGroup.position.y = 0.52 * tree.scale - sink * 1.2;
            tree.upperGroup.scale.setScalar(Math.max(0.01, 1 - sink * 0.95));
          } else {
            tree.falling = false;
            tree.upperGroup.visible = false;
          }
        }
      }
    }
  }

  /**
   * Finds the closest living island palm tree intersected by the player's aim ray within range.
   */
  public findAimedTree(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    range: number,
  ): { island: IslandDescriptor; tree: IslandTreeRecord; hitPos: THREE.Vector3; dist: number } | null {
    let best: { island: IslandDescriptor; tree: IslandTreeRecord; hitPos: THREE.Vector3; dist: number } | null = null;
    let bestDist = range + 0.6;

    for (const chunk of this.chunks.values()) {
      const isl = chunk.island;
      if (!isl || chunk.trees.length === 0) continue;
      const distIsl = Math.hypot(origin.x - isl.x, origin.z - isl.z);
      if (distIsl > isl.radius * 1.4 + range) continue;

      for (const tree of chunk.trees) {
        if (tree.chopped || tree.falling) continue;
        const tx = isl.x + tree.lx;
        const tz = isl.z + tree.lz;
        const minY = tree.baseY - 0.3;
        const maxY = tree.baseY + 7.2 * tree.scale;

        // Horizontal distance to tree center
        const toX = tx - origin.x;
        const toZ = tz - origin.z;
        const horizDist = Math.hypot(toX, toZ);
        if (horizDist > bestDist + 1.0) continue;

        // Project trunk center onto aim ray
        const toY = (minY + 1.8 * tree.scale) - origin.y;
        const proj = toX * dir.x + toY * dir.y + toZ * dir.z;
        if (proj < 0.2 || proj > bestDist) continue;

        const px = origin.x + dir.x * proj;
        const py = origin.y + dir.y * proj;
        const pz = origin.z + dir.z * proj;

        const radialErr = Math.hypot(px - tx, pz - tz);
        const hitRadius = Math.max(0.95, 0.85 * tree.scale);
        if (radialErr <= hitRadius && py >= minY - 0.5 && py <= maxY) {
          bestDist = proj;
          best = {
            island: isl,
            tree,
            hitPos: new THREE.Vector3(tx, THREE.MathUtils.clamp(py, tree.baseY + 0.5, tree.baseY + 3.0), tz),
            dist: proj,
          };
        }
      }
    }
    return best;
  }

  /**
   * Strikes an aimed island palm tree; triggers wood-chip wobble and fells it with falling physics at 0 HP.
   */
  public chopTreeAt(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    range: number,
    damage: number,
  ): TreeChopResult | null {
    const aimed = this.findAimedTree(origin, dir, range);
    if (!aimed) return null;

    const { tree, hitPos } = aimed;
    tree.hp = Math.max(0, tree.hp - damage);
    tree.shakeTimer = 0.28;

    let felled = false;
    let woodYield = 0;
    let leafYield = 0;
    let coconutYield = 0;

    if (tree.hp <= 0) {
      felled = true;
      tree.chopped = true;
      tree.falling = true;
      tree.fallProgress = 0;
      tree.collider.active = false;
      this.choppedTreeIds.add(tree.id);

      // Compute local fall rotation axis so trunk topples cleanly away from the player's axe strike
      const worldFallX = dir.x;
      const worldFallZ = dir.z;
      const len = Math.hypot(worldFallX, worldFallZ) || 1;
      const nx = worldFallX / len;
      const nz = worldFallZ / len;
      const ry = tree.group.rotation.y;
      const c = Math.cos(-ry);
      const s = Math.sin(-ry);
      const localDirX = nx * c + nz * s;
      const localDirZ = -nx * s + nz * c;
      // Rotating around X tilts +Y toward +Z; rotating around -Z tilts +Y toward +X
      tree.fallAxisX = localDirZ;
      tree.fallAxisZ = -localDirX;

      woodYield = Math.round(5 + tree.scale * 3);
      leafYield = Math.round(3 + tree.scale * 2);
      coconutYield = tree.scale > 1.1 ? 2 : 1;
    }

    return {
      hit: true,
      felled,
      hitPos,
      remainingHp: tree.hp,
      maxHp: tree.maxHp,
      woodYield,
      leafYield,
      coconutYield,
    };
  }

  public resolveObstacleCollisions(pos: THREE.Vector3, playerRadius = 0.48) {
    const footY = pos.y - 1.62;
    const headY = pos.y + 0.15;

    for (const chunk of this.chunks.values()) {
      const origin = chunk.island ?? chunk.monument;
      if (!origin) continue;
      const distToOrig = Math.hypot(pos.x - origin.x, pos.z - origin.z);
      if (distToOrig > origin.radius * 1.45 + 16) continue;

      // 1. Circular colliders (living palm trunks & boulders)
      for (const col of chunk.colliders) {
        if (col.active === false) continue;
        const cx = origin.x + col.lx;
        const cz = origin.z + col.lz;
        const dx = pos.x - cx;
        const dz = pos.z - cz;
        const minD = col.radius + playerRadius;
        const dSq = dx * dx + dz * dz;
        if (dSq < minD * minD && dSq > 0.0001) {
          const d = Math.sqrt(dSq);
          const push = minD - d;
          pos.x += (dx / d) * push;
          pos.z += (dz / d) * push;
        }
      }

      // 2. Oriented Box Colliders for Enterable Structures & Colossal Ocean Monuments
      for (const box of chunk.boxColliders) {
        if (headY <= box.minY || footY >= box.maxY) continue;
        const cx = origin.x + box.lx;
        const cz = origin.z + box.lz;
        const relX = pos.x - cx;
        const relZ = pos.z - cz;
        const c = Math.cos(box.rotY);
        const s = Math.sin(box.rotY);

        // Rotate into box local space
        const localX = relX * c - relZ * s;
        const localZ = relX * s + relZ * c;

        const clampedX = THREE.MathUtils.clamp(localX, -box.halfW, box.halfW);
        const clampedZ = THREE.MathUtils.clamp(localZ, -box.halfD, box.halfD);
        const diffX = localX - clampedX;
        const diffZ = localZ - clampedZ;
        const distSq = diffX * diffX + diffZ * diffZ;

        if (distSq < playerRadius * playerRadius) {
          let pushLocalX = 0;
          let pushLocalZ = 0;
          if (distSq > 0.00001) {
            const d = Math.sqrt(distSq);
            const push = playerRadius - d;
            pushLocalX = (diffX / d) * push;
            pushLocalZ = (diffZ / d) * push;
          } else {
            // Player center is inside box — push out nearest face
            const penX = box.halfW - Math.abs(localX) + playerRadius;
            const penZ = box.halfD - Math.abs(localZ) + playerRadius;
            if (penX < penZ) {
              pushLocalX = localX >= 0 ? penX : -penX;
            } else {
              pushLocalZ = localZ >= 0 ? penZ : -penZ;
            }
          }
          // Transform push back to world space
          pos.x += pushLocalX * c + pushLocalZ * s;
          pos.z += -pushLocalX * s + pushLocalZ * c;
        }
      }
    }
  }

  public getLoadedMonumentBosses(): MonumentBossActor[] {
    const out: MonumentBossActor[] = [];
    for (const chunk of this.chunks.values()) {
      if (chunk.monumentBoss && chunk.monumentBoss.alive) {
        out.push(chunk.monumentBoss);
      }
    }
    return out;
  }

  public markMonumentConquered(monumentId: string) {
    this.conqueredMonumentIds.add(monumentId);
    for (const mon of this.persistentMonuments.values()) {
      if (mon.id === monumentId) mon.conquered = true;
    }
    for (const mon of this.hexNodeCache.values()) {
      if (mon.id === monumentId) mon.conquered = true;
    }
    for (const chunk of this.chunks.values()) {
      if (chunk.monument?.id === monumentId) {
        chunk.monument.conquered = true;
        if (chunk.monumentBoss) {
          chunk.monumentBoss.alive = false;
          chunk.group.remove(chunk.monumentBoss.mesh);
          chunk.monumentBoss = undefined;
        }
      }
    }
  }

  public findNearbyInteractable(px: number, py: number, pz: number):
    | { type: 'survivor'; island: IslandDescriptor; dist: number }
    | { type: 'treasure'; island: IslandDescriptor; dist: number }
    | { type: 'structure_chest'; island: IslandDescriptor | null; monument: MonumentDescriptor | null; chest: IslandChestRecord; dist: number }
    | null {
    const pVec = new THREE.Vector3(px, py, pz);
    let best:
      | { type: 'survivor'; island: IslandDescriptor; dist: number }
      | { type: 'treasure'; island: IslandDescriptor; dist: number }
      | { type: 'structure_chest'; island: IslandDescriptor | null; monument: MonumentDescriptor | null; chest: IslandChestRecord; dist: number }
      | null = null;

    for (const chunk of this.chunks.values()) {
      const origin = chunk.island ?? chunk.monument;
      if (!origin) continue;

      // 1. Enterable house / tavern / watchtower / temple & Ocean Monument vault chests
      for (const chest of chunk.chests) {
        if (chest.looted) continue;
        const d = Math.hypot(origin.x + chest.lx - px, chest.ly - (py - 0.5), origin.z + chest.lz - pz);
        if (d < 3.8 && (!best || d < best.dist)) {
          best = { type: 'structure_chest', island: chunk.island, monument: chunk.monument, chest, dist: d };
        }
      }

      if (chunk.island && chunk.survivorMesh && !chunk.island.survivorRecruited) {
        const d = chunk.survivorMesh.position.distanceTo(pVec);
        if (d < 5.5 && (!best || d < best.dist)) {
          best = { type: 'survivor', island: chunk.island, dist: d };
        }
      }
      if (chunk.island && chunk.treasureMesh && !chunk.island.treasureLooted) {
        const d = chunk.treasureMesh.position.distanceTo(pVec);
        if (d < 4.5 && (!best || d < best.dist)) {
          best = { type: 'treasure', island: chunk.island, dist: d };
        }
      }
    }
    return best;
  }

  public markStructureChestLooted(chest: IslandChestRecord): boolean {
    if (chest.looted) return false;
    chest.looted = true;
    this.lootedChestIds.add(chest.id);
    chest.lidPivot.rotation.x = -1.25;
    return true;
  }

  public markSurvivorRecruited(island: IslandDescriptor): CrewMember | null {
    const key = `${island.cx},${island.cz}`;
    island.survivorRecruited = true;
    this.recruitedChunks.add(key);
    const chunk = this.chunks.get(key);
    if (chunk?.survivorMesh) {
      chunk.group.remove(chunk.survivorMesh);
      chunk.survivorMesh = undefined;
    }
    return island.survivor ?? null;
  }

  public markTreasureLooted(island: IslandDescriptor): boolean {
    const key = `${island.cx},${island.cz}`;
    if (island.treasureLooted) return false;
    island.treasureLooted = true;
    this.lootedTreasures.add(key);
    const chunk = this.chunks.get(key);
    if (chunk?.treasureMesh) {
      chunk.group.remove(chunk.treasureMesh);
      chunk.treasureMesh = undefined;
    }
    return true;
  }

  public getDiscoveredPOIs(): DiscoveredPOI[] {
    const list: DiscoveredPOI[] = [];
    for (const isl of this.persistentIslands.values()) {
      list.push({
        id: isl.id,
        name: isl.name,
        type: isl.hasSurvivor && !isl.survivorRecruited ? 'survivor' : isl.biome === 'pirate' ? 'pirate_camp' : 'island',
        biome: isl.biome,
        x: isl.x,
        z: isl.z,
        radius: isl.radius,
        discovered: this.discoveredIds.has(isl.id),
      });
    }
    for (const mon of this.persistentMonuments.values()) {
      list.push({
        id: mon.id,
        name: mon.name,
        type: 'monument',
        biome: MONUMENT_SPECS[mon.kind].biome,
        x: mon.x,
        z: mon.z,
        radius: mon.radius,
        monumentKind: mon.kind,
        conquered: mon.conquered,
        discovered: this.discoveredIds.has(mon.id),
      });
    }
    return list;
  }

  public getDiscoveredIds(): string[] {
    return Array.from(this.discoveredIds);
  }

  /**
   * Ensures a world (x, z) coordinate sits in open ocean well clear of every nearby island shoreline & ocean monument.
   */
  public findOpenWaterPosition(wx: number, wz: number, clearance = 38): { x: number; z: number } {
    let x = wx;
    let z = wz;
    for (let pass = 0; pass < 5; pass++) {
      let pushed = false;
      const ccx = Math.round(x / CHUNK_SIZE);
      const ccz = Math.round(z / CHUNK_SIZE);
      for (let ox = -2; ox <= 2; ox++) {
        for (let oz = -2; oz <= 2; oz++) {
          const isl = this.getIslandDescriptor(ccx + ox, ccz + oz);
          const mon = isl ? null : this.getMonumentDescriptor(ccx + ox, ccz + oz);
          const body = isl ?? mon;
          if (!body) continue;
          const minDist = body.radius * 1.35 + clearance;
          const dx = x - body.x;
          const dz = z - body.z;
          const dist = Math.hypot(dx, dz);
          if (dist < minDist) {
            const ang = dist > 0.01 ? Math.atan2(dz, dx) : pass * 1.3 + 0.5;
            x = body.x + Math.cos(ang) * (minDist + 4);
            z = body.z + Math.sin(ang) * (minDist + 4);
            pushed = true;
          }
        }
      }
      if (!pushed) break;
    }
    return { x, z };
  }

  /**
   * Keeps bosses and their 3D arenas from clipping into any island terrain during chases or charges.
   */
  public resolveBossIslandCollision(pos: THREE.Vector3, clearance = 12): boolean {
    let collided = false;
    const ccx = Math.round(pos.x / CHUNK_SIZE);
    const ccz = Math.round(pos.z / CHUNK_SIZE);
    for (let ox = -1; ox <= 1; ox++) {
      for (let oz = -1; oz <= 1; oz++) {
        const chunk = this.chunks.get(`${ccx + ox},${ccz + oz}`);
        const isl = chunk?.island ?? this.getIslandDescriptor(ccx + ox, ccz + oz);
        if (!isl) continue;
        const minDist = isl.radius * 1.32 + clearance;
        const dx = pos.x - isl.x;
        const dz = pos.z - isl.z;
        const dist = Math.hypot(dx, dz);
        if (dist < minDist) {
          const nx = dist > 0.01 ? dx / dist : 1;
          const nz = dist > 0.01 ? dz / dist : 0;
          pos.x = isl.x + nx * minDist;
          pos.z = isl.z + nz * minDist;
          collided = true;
        }
      }
    }
    return collided;
  }

  public spawnSandboxIslandNear(px: number, pz: number): IslandDescriptor {
    const cx = Math.round((px + 64) / CHUNK_SIZE);
    const cz = Math.round((pz - 64) / CHUNK_SIZE);
    const key = `${cx},${cz}`;
    if (this.chunks.has(key)) this.unloadChunk(key);
    const h = hash2D(cx + 13, cz + 7, this.seed + (Date.now() % 997));
    const desc: IslandDescriptor = {
      id: `isl-sb-${key}-${Date.now() % 999}`,
      cx,
      cz,
      x: px + 62,
      z: pz - 62,
      radius: 46,
      peakHeight: 18.0,
      sizeTier: 'massive',
      biome: BIOME_LIST[h % BIOME_LIST.length],
      name: `Grand ${ISLAND_PREFIXES[h % ISLAND_PREFIXES.length]} ${MASSIVE_SUFFIXES[h % MASSIVE_SUFFIXES.length]}`,
      seed: h,
      hasSurvivor: true,
      survivorRecruited: false,
      survivor: generateCrewCandidate(h, key),
      hasTreasure: true,
      treasureLooted: false,
      treasurePos: { x: px + 62 + 40, y: 0.5, z: pz - 62 },
    };
    this.placeTreasureAboveTerrain(desc, Math.PI * 0.85);

    this.persistentIslands.set(key, desc);
    this.discoveredIds.add(desc.id);
    this.loadChunk(cx, cz);
    return desc;
  }

  public clearAll() {
    for (const key of Array.from(this.chunks.keys())) {
      this.unloadChunk(key);
    }
    this.persistentIslands.clear();
    this.persistentMonuments.clear();
    this.hexNodeCache.clear();
  }

  public dispose() {
    this.clearAll();
    this.scene.remove(this.worldGroup);
  }
}
