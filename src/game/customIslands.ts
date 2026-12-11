import * as THREE from 'three';
import { BASE_ELEMENT_MAP, buildBaseElementMesh } from './baseElements';
import {
  RAFT_STORY_HEIGHT,
  RAFT_TILE_SIZE,
  buildBroadleafJungleTreeMesh,
  buildCoastalReedCluster,
  buildCustomIslandLandmark,
  buildFernMesh,
  buildHangingVineCluster,
  buildPalmTreeMesh,
  buildRaftBlockMesh,
  buildTropicalBananaPlantMesh,
  buildTropicalBushMesh,
  buildWildflowerInstancedMesh,
  type StructureBoxCollider,
  type StructureFloorPad,
} from './models';
import { buildRaftPropMesh } from './raftProps';
import type { ProceduralMaterialBank } from './textures';
import type {
  BuildPieceType,
  CustomIslandData,
  CustomIslandPropPlacement,
  CustomIslandStructureType,
  IslandBaseBlock,
  IslandBiome,
} from './types';

interface CustomIslandObstacle {
  lx: number;
  lz: number;
  r: number;
  label: string;
}

interface CustomIslandRuntime {
  data: CustomIslandData;
  group: THREE.Group;
  floors: StructureFloorPad[];
  boxes: StructureBoxCollider[];
  baseBlockMeshes: Map<string, THREE.Group>;
  obstacles: CustomIslandObstacle[];
}

type BaseBlockSlotKind = 'floor' | 'roof' | 'edge' | 'interior';

function classifyBaseBlockSlot(type: BuildPieceType, elementId?: string): {
  kind: BaseBlockSlotKind;
  providesFloor: boolean;
  providesVerticalSupport: boolean;
  isRoof: boolean;
} {
  const elemDef = type === 'base_element' ? BASE_ELEMENT_MAP[elementId || 'elem_001'] : null;
  if (
    type === 'foundation' ||
    type === 'iron_foundation' ||
    type === 'triangle_floor' ||
    type === 'triangle_iron' ||
    elemDef?.category === 'Foundations' ||
    elemDef?.archetype === 'bridge_walkway'
  ) {
    return { kind: 'floor', providesFloor: true, providesVerticalSupport: false, isRoof: false };
  }
  if (
    type === 'roof' ||
    type === 'triangle_roof' ||
    type === 'sloped_roof' ||
    elemDef?.category === 'Roofs'
  ) {
    return { kind: 'roof', providesFloor: true, providesVerticalSupport: false, isRoof: true };
  }
  if (
    type === 'wall' ||
    type === 'window_wall' ||
    type === 'door_wall' ||
    type === 'railing' ||
    elemDef?.category === 'Walls' ||
    elemDef?.category === 'Windows' ||
    elemDef?.category === 'Doors' ||
    elemDef?.archetype === 'barricade' ||
    elemDef?.archetype === 'embrasure'
  ) {
    const isShort = type === 'railing' || elemDef?.archetype === 'barricade';
    return { kind: 'edge', providesFloor: false, providesVerticalSupport: !isShort, isRoof: false };
  }
  const isVerticalSupport =
    type === 'pillar' ||
    type === 'stairs' ||
    elemDef?.category === 'Pillars' ||
    elemDef?.archetype === 'stair_flight' ||
    elemDef?.archetype === 'watch_tower';
  return {
    kind: 'interior',
    providesFloor: elemDef?.archetype === 'watch_tower',
    providesVerticalSupport: isVerticalSupport,
    isRoof: false,
  };
}

function getEdgeNeighborDelta(rot: number): { dx: number; dz: number; oppRot: number } {
  const r = ((Math.round(rot) % 4) + 4) % 4;
  // Local -Z edge rotated by rot * PI/2 around Y:
  // rot 0 -> -Z (0, -1), rot 1 -> -X (-1, 0), rot 2 -> +Z (0, +1), rot 3 -> +X (+1, 0)
  if (r === 0) return { dx: 0, dz: -1, oppRot: 2 };
  if (r === 1) return { dx: -1, dz: 0, oppRot: 3 };
  if (r === 2) return { dx: 0, dz: 1, oppRot: 0 };
  return { dx: 1, dz: 0, oppRot: 1 };
}

export interface BaseSnapResult {
  gx: number;
  gy: number;
  gz: number;
  baseY: number;
  worldX: number;
  worldY: number;
  worldZ: number;
  valid: boolean;
  reason?: string;
}

export const CUSTOM_ISLAND_FOUND_COST: Record<string, number> = {
  stone: 6,
  wood: 6,
  coral_sand: 4,
  leaf: 4,
};

export const CUSTOM_ISLAND_STRUCTURE_COSTS: Record<
  CustomIslandStructureType,
  { name: string; description: string; cost: Record<string, number> }
> = {
  dock: {
    name: 'Timber Boat Dock',
    description: 'Walkable coastal pier extending into the water so you can moor your raft cleanly.',
    cost: { wood: 8, rope: 3 },
  },
  house: {
    name: 'Coastal Beach Villa',
    description: 'Enterable shingle-roofed island cottage with stone foundation and cozy interior.',
    cost: { wood: 10, stone: 6, leaf: 4 },
  },
  tavern: {
    name: 'Two-Story Harbor Tavern',
    description: 'Grand timber-and-masonry island tavern with upper floor lookout balcony.',
    cost: { wood: 14, stone: 8, metal: 2 },
  },
  watchtower: {
    name: 'Island Lighthouse Tower',
    description: 'Elevated lookout watchtower with glowing copper beacon bowl visible across the sea.',
    cost: { wood: 10, stone: 6, copper_wire: 2 },
  },
  temple: {
    name: 'Ancient Stone Sanctuary',
    description: 'Monumental ashlar stone temple with colonnade pillars and glowing shrine.',
    cost: { stone: 16, metal: 3, sonar_crystal: 1 },
  },
  palms: {
    name: 'Lush Palm Grove (+6 Trees)',
    description: 'Adds swaying coastal palms, tropical ferns, and blooming bushes across your shore.',
    cost: { leaf: 6, wood: 2, coral_sand: 2 },
  },
  campfire_plaza: {
    name: 'Campfire Gathering Plaza',
    description: 'Stone patio courtyard with glowing campfire hearth, timber benches, and lantern post.',
    cost: { stone: 6, wood: 5 },
  },
};

export const CUSTOM_ISLAND_EXPAND_COST: Record<string, number> = {
  coral_sand: 6,
  stone: 6,
  wood: 4,
};

// Cached painterly materials for rocky crags, coastal boulders, and dense jungle canopy clusters
const boulderMatCache = new Map<string, THREE.MeshStandardMaterial>();
function getCliffRockMat(hex: string): THREE.MeshStandardMaterial {
  let m = boulderMatCache.get(hex);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color: new THREE.Color(hex),
      roughness: 0.9,
      metalness: 0.04,
      flatShading: true,
    });
    boulderMatCache.set(hex, m);
  }
  return m;
}

const canopyMatCache = new Map<string, THREE.MeshStandardMaterial>();
function getCanopyMat(hex: string): THREE.MeshStandardMaterial {
  let m = canopyMatCache.get(hex);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color: new THREE.Color(hex),
      roughness: 0.84,
      metalness: 0.02,
      flatShading: true,
    });
    canopyMatCache.set(hex, m);
  }
  return m;
}

function buildAngularBoulder(
  radius: number,
  rockMat: THREE.Material,
  mossMat: THREE.Material | null,
  seed: number,
): THREE.Group {
  const g = new THREE.Group();
  const geo = new THREE.DodecahedronGeometry(radius, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n = 0.82 + 0.34 * Math.abs(Math.sin(vx * 3.1 + vy * 2.4 + vz * 2.7 + seed));
    pos.setXYZ(i, vx * n, vy * (vy > 0 ? n * 0.84 : 0.65), vz * n);
  }
  geo.computeVertexNormals();
  const rock = new THREE.Mesh(geo, rockMat);
  rock.castShadow = true;
  rock.receiveShadow = true;
  g.add(rock);

  if (mossMat) {
    const cap = new THREE.Mesh(new THREE.DodecahedronGeometry(radius * 0.66, 0), mossMat);
    cap.scale.set(1.05, 0.36, 0.95);
    cap.position.y = radius * 0.44;
    cap.receiveShadow = true;
    g.add(cap);
  }
  return g;
}

function buildJungleCanopyCluster(scale: number, darkHex: string, brightHex: string): THREE.Group {
  const g = new THREE.Group();
  const darkMat = getCanopyMat(darkHex);
  const brightMat = getCanopyMat(brightHex);
  const lobes: Array<[number, number, number, number, boolean]> = [
    [0, 0.55, 0, 1.05, false],
    [0.72, 0.4, 0.28, 0.78, true],
    [-0.68, 0.45, 0.16, 0.82, false],
    [0.12, 0.96, -0.18, 0.72, true],
    [-0.18, 0.38, -0.62, 0.75, false],
  ];
  for (const [ox, oy, oz, r, bright] of lobes) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r * scale, 1), bright ? brightMat : darkMat);
    m.position.set(ox * scale, oy * scale, oz * scale);
    m.scale.set(1.15, 0.76, 1.08);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  }
  return g;
}

/**
 * Shared winding sunlit dirt trail centerline across the sandy cove into the green island valley.
 */
export function getIslandTrailCenterU(v: number): number {
  return -0.16 * Math.sin((v - 0.14) * 3.1) - 0.04 * Math.cos(v * 4.2);
}

/**
 * Shared sculptural twin-peak rocky mountain + crescent sandy cove heightfield
 * modeled directly after dramatic tropical adventure island silhouettes.
 */
export function sampleSculptedTropicalIslandHeight(
  lx: number,
  lz: number,
  radius: number,
  peakHeight: number,
  seed: number,
): number {
  const R = Math.max(10, radius);
  const u = lx / R;
  const v = lz / R;
  const r = Math.hypot(u, v);
  if (r >= 1.32) return -12;

  const seedF = (seed % 97) * 0.09;
  const ang = Math.atan2(v, u);
  // Organic scalloped rocky coastline + concave sandy bay in front (+Z / v > 0)
  const coveIndent = Math.exp(-Math.pow(u / 0.46, 2)) * Math.max(0, v - 0.25) * 0.26;
  const coastJitter =
    Math.sin(ang * 3 + seedF) * 0.065 +
    Math.cos(ang * 5 - seedF * 1.3) * 0.045;
  const effR = r + coveIndent - coastJitter;
  const falloff = Math.max(0, 1 - effR * effR * 0.92);
  if (falloff <= 0) return -4.5;

  // Sharp faceted ridge noise (creates crisp rocky mountain facets instead of smooth domes)
  const ridgeA = 1 - Math.abs(Math.sin(u * 4.4 + v * 2.9 + seedF));
  const ridgeB = 1 - Math.abs(Math.cos(u * 3.6 - v * 4.8 - seedF * 1.1));
  const cragFactor = 0.68 + 0.46 * (ridgeA * 0.6 + ridgeB * 0.4);

  // 1. Tall primary craggy mountain peak offset back-left (matches reference silhouette!)
  const d1 = Math.hypot((u + 0.2) * 1.12, (v + 0.24) * 1.18);
  const peak1 = Math.pow(Math.max(0, 1 - d1 / 0.62), 1.55) * peakHeight * 2.05 * cragFactor;

  // 2. Secondary rugged rocky ridge / peak on the right flank
  const d2 = Math.hypot((u - 0.4) * 1.15, (v + 0.04) * 1.25);
  const peak2 = Math.pow(Math.max(0, 1 - d2 / 0.56), 1.45) * peakHeight * 1.26 * (0.74 + 0.38 * ridgeB);

  // 3. Steep coastal cliff headlands wrapping left & right flanks around the sandy cove
  const bluffLeft = Math.exp(-(Math.pow((u + 0.64) / 0.28, 2) + Math.pow((v - 0.08) / 0.34, 2))) * peakHeight * 0.62;
  const bluffRight = Math.exp(-(Math.pow((u - 0.68) / 0.28, 2) + Math.pow((v - 0.14) / 0.34, 2))) * peakHeight * 0.54;

  // 4. Mid-island buildable valley meadow + gentle terraced base clearing behind the sandy cove
  const baseShelf = Math.pow(falloff, 1.05) * (2.6 + peakHeight * 0.26);

  // 5. Carve welcoming sandy crescent cove & gentle winding path valley on the +Z approach
  const coveMask = Math.exp(-(Math.pow(u / 0.48, 2) + Math.pow((v - 0.54) / 0.36, 2)));
  const meadowFlatten = Math.exp(-(Math.pow((u - 0.02) / 0.36, 2) + Math.pow((v - 0.24) / 0.28, 2)));

  let rawH = baseShelf + (peak1 + peak2 + bluffLeft + bluffRight) * Math.pow(falloff, 0.55);
  // Gently flatten the central meadow so players can place multi-story bases cleanly right behind the cove
  rawH = THREE.MathUtils.lerp(rawH, Math.min(rawH, 2.35), meadowFlatten * 0.62);
  // Slope the front sandy cove smoothly into the shallow surf
  rawH = THREE.MathUtils.lerp(rawH, Math.max(0.22, (0.94 - v) * 2.1), coveMask * 0.72);

  // Softly depress the winding footpath slightly for crisp trail readability
  const trailDist = Math.abs(u - getIslandTrailCenterU(v));
  if (v > -0.1 && v < 0.8 && trailDist < 0.11 && rawH > 0.45 && rawH < 5.5) {
    const tFade = 1 - trailDist / 0.11;
    rawH -= tFade * 0.22;
  }

  return rawH - 1.55 * Math.min(1, effR * 1.16);
}

export class CustomIslandManager {
  private scene: THREE.Scene;
  private mats: ProceduralMaterialBank;
  private rootGroup = new THREE.Group();
  private islands = new Map<string, CustomIslandRuntime>();

  constructor(scene: THREE.Scene, mats: ProceduralMaterialBank) {
    this.scene = scene;
    this.mats = mats;
    this.rootGroup.name = 'custom_player_islands';
    this.scene.add(this.rootGroup);
  }

  public sampleLocalHeight(data: CustomIslandData, lx: number, lz: number): number {
    return sampleSculptedTropicalIslandHeight(lx, lz, data.radius, data.peakHeight, data.seed);
  }

  public getTerrainHeightAt(wx: number, wz: number): number {
    let maxH = -12;
    for (const rt of this.islands.values()) {
      const lx = wx - rt.data.x;
      const lz = wz - rt.data.z;
      const maxR = rt.data.radius * 1.35;
      if (lx * lx + lz * lz < maxR * maxR) {
        const h = this.sampleLocalHeight(rt.data, lx, lz);
        if (h > maxH) maxH = h;
      }
    }
    return maxH;
  }

  public getStructureFloorHeightAt(wx: number, wy: number, wz: number): number {
    const footY = wy - 1.62;
    let bestY = -12;
    for (const rt of this.islands.values()) {
      const dxOrig = wx - rt.data.x;
      const dzOrig = wz - rt.data.z;
      const maxR = rt.data.radius * 1.55 + 16;
      if (dxOrig * dxOrig + dzOrig * dzOrig > maxR * maxR) continue;
      for (const pad of rt.floors) {
        const relX = dxOrig - pad.lx;
        const relZ = dzOrig - pad.lz;
        const c = Math.cos(pad.rotY);
        const s = Math.sin(pad.rotY);
        const localX = relX * c - relZ * s;
        const localZ = relX * s + relZ * c;
        if (Math.abs(localX) <= pad.halfW + 0.2 && Math.abs(localZ) <= pad.halfD + 0.2) {
          let surfaceY = pad.floorY;
          if (pad.rampEndY !== undefined && pad.halfD > 0.05) {
            const t = THREE.MathUtils.clamp((pad.halfD - localZ) / (pad.halfD * 2), 0, 1);
            surfaceY = THREE.MathUtils.lerp(pad.floorY, pad.rampEndY, t);
          }
          if (surfaceY <= footY + 1.35 && surfaceY > bestY) {
            bestY = surfaceY;
          }
        }
      }
    }
    return bestY;
  }

  public resolveActorCollision(pos: THREE.Vector3, actorRadius = 0.42) {
    const footY = pos.y - 1.62;
    const headY = pos.y + 0.12;
    for (const rt of this.islands.values()) {
      const dxOrig = pos.x - rt.data.x;
      const dzOrig = pos.z - rt.data.z;
      const maxR = rt.data.radius * 1.5 + 14;
      if (dxOrig * dxOrig + dzOrig * dzOrig > maxR * maxR) continue;
      for (const b of rt.boxes) {
        if (headY < b.minY || footY > b.maxY - 0.14) continue;
        const relX = dxOrig - b.lx;
        const relZ = dzOrig - b.lz;
        const c = Math.cos(b.rotY);
        const s = Math.sin(b.rotY);
        const localX = relX * c - relZ * s;
        const localZ = relX * s + relZ * c;
        const clampedX = Math.max(-b.halfW, Math.min(b.halfW, localX));
        const clampedZ = Math.max(-b.halfD, Math.min(b.halfD, localZ));
        const ddx = localX - clampedX;
        const ddz = localZ - clampedZ;
        const distSq = ddx * ddx + ddz * ddz;
        if (distSq < actorRadius * actorRadius) {
          let pushLX = 0;
          let pushLZ = 0;
          if (distSq > 0.00001) {
            const dist = Math.sqrt(distSq);
            const push = actorRadius - dist;
            pushLX = (ddx / dist) * push;
            pushLZ = (ddz / dist) * push;
          } else {
            const penX = b.halfW - Math.abs(localX);
            const penZ = b.halfD - Math.abs(localZ);
            if (penX < penZ) pushLX = (localX >= 0 ? 1 : -1) * (penX + actorRadius);
            else pushLZ = (localZ >= 0 ? 1 : -1) * (penZ + actorRadius);
          }
          pos.x += pushLX * c + pushLZ * s;
          pos.z += -pushLX * s + pushLZ * c;
        }
      }
    }
  }

  public findIslandAt(wx: number, wz: number, margin = 4): CustomIslandData | null {
    for (const rt of this.islands.values()) {
      const d = Math.hypot(wx - rt.data.x, wz - rt.data.z);
      if (d <= rt.data.radius * 1.18 + margin) {
        return rt.data;
      }
    }
    return null;
  }

  public getHomeIsland(): CustomIslandData | null {
    const all = this.getAll();
    return all.find((i) => i.isHome) ?? all[0] ?? null;
  }

  public getAll(): CustomIslandData[] {
    return Array.from(this.islands.values()).map((r) => r.data);
  }

  public getById(id: string): CustomIslandData | null {
    return this.islands.get(id)?.data ?? null;
  }

  public getRadarCounts(): { computers: number; antennas: number } {
    let computers = 0;
    let antennas = 0;
    for (const rt of this.islands.values()) {
      for (const b of rt.data.baseBlocks ?? []) {
        if (b.type === 'radar_computer') computers++;
        else if (b.type === 'radar_antenna') antennas++;
      }
    }
    return { computers, antennas };
  }

  public animateRadarDishes(dt: number) {
    for (const rt of this.islands.values()) {
      for (const mesh of rt.baseBlockMeshes.values()) {
        for (const child of mesh.children) {
          if (child.userData?.radarDish) {
            child.rotation.y += dt * 1.45;
          }
        }
      }
    }
  }

  public findNearbyBaseStation(
    wx: number,
    wy: number,
    wz: number,
  ): { island: CustomIslandData; block: IslandBaseBlock; dist: number } | null {
    let best: { island: CustomIslandData; block: IslandBaseBlock; dist: number } | null = null;
    for (const rt of this.islands.values()) {
      const blocks = rt.data.baseBlocks ?? [];
      if (blocks.length === 0) continue;
      for (const b of blocks) {
        if (
          b.type !== 'campfire' &&
          b.type !== 'hammock' &&
          b.type !== 'crafting_table' &&
          b.type !== 'chest' &&
          b.type !== 'cargo_crate' &&
          b.type !== 'purifier' &&
          b.type !== 'radar_computer' &&
          b.type !== 'radar_antenna'
        ) {
          continue;
        }
        const bx = rt.data.x + b.gx * RAFT_TILE_SIZE;
        const by = b.baseY + b.gy * RAFT_STORY_HEIGHT + 0.8;
        const bz = rt.data.z + b.gz * RAFT_TILE_SIZE;
        const d = Math.hypot(bx - wx, (by - wy) * 0.8, bz - wz);
        if (d < 3.4 && (!best || d < best.dist)) {
          best = { island: rt.data, block: b, dist: d };
        }
      }
    }
    return best;
  }

  private sampleTileFootprintTerrain(
    data: CustomIslandData,
    snappedLx: number,
    snappedLz: number,
  ): { centerY: number; minY: number; maxY: number; slope: number } {
    const halfT = RAFT_TILE_SIZE * 0.48;
    const c = this.sampleLocalHeight(data, snappedLx, snappedLz);
    const s1 = this.sampleLocalHeight(data, snappedLx - halfT, snappedLz - halfT);
    const s2 = this.sampleLocalHeight(data, snappedLx + halfT, snappedLz - halfT);
    const s3 = this.sampleLocalHeight(data, snappedLx - halfT, snappedLz + halfT);
    const s4 = this.sampleLocalHeight(data, snappedLx + halfT, snappedLz + halfT);
    const minY = Math.min(c, s1, s2, s3, s4);
    const maxY = Math.max(c, s1, s2, s3, s4);
    return { centerY: c, minY, maxY, slope: maxY - minY };
  }

  private hasVerticalSupportBelow(blocks: IslandBaseBlock[], gx: number, gy: number, gz: number): boolean {
    if (gy <= 0) return true;
    return blocks.some((b) => {
      if (b.gx !== gx || b.gz !== gz || b.gy !== gy - 1) return false;
      return classifyBaseBlockSlot(b.type, b.elementId).providesVerticalSupport;
    });
  }

  private hasWalkableDeckAt(blocks: IslandBaseBlock[], gx: number, gy: number, gz: number): boolean {
    return blocks.some((b) => {
      if (b.gx !== gx || b.gz !== gz || b.gy !== gy) return false;
      const cls = classifyBaseBlockSlot(b.type, b.elementId);
      return cls.kind === 'floor' || cls.kind === 'roof';
    });
  }

  private isBlockSupportedInSet(blocks: IslandBaseBlock[], b: IslandBaseBlock): boolean {
    if (b.gy === 0) {
      const cls = classifyBaseBlockSlot(b.type, b.elementId);
      if (cls.isRoof) {
        return false;
      }
      return true;
    }
    const cls = classifyBaseBlockSlot(b.type, b.elementId);
    if (cls.kind === 'floor' || cls.kind === 'roof') {
      if (this.hasVerticalSupportBelow(blocks, b.gx, b.gy, b.gz)) return true;
      // Allow realistic 1-tile cantilevered eaves/balcony from an adjacent supported floor/roof on the same story
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const adj = blocks.find(
          (o) =>
            o.gx === b.gx + dx &&
            o.gz === b.gz + dz &&
            o.gy === b.gy &&
            (classifyBaseBlockSlot(o.type, o.elementId).kind === 'floor' ||
              classifyBaseBlockSlot(o.type, o.elementId).kind === 'roof'),
        );
        if (adj && this.hasVerticalSupportBelow(blocks, adj.gx, adj.gy, adj.gz)) return true;
      }
      return false;
    }
    if (cls.kind === 'edge') {
      if (this.hasWalkableDeckAt(blocks, b.gx, b.gy, b.gz)) return true;
      // Can also stack directly on a vertical wall/door/window below at the same orientation
      const belowSameEdge = blocks.some(
        (o) =>
          o.gx === b.gx &&
          o.gz === b.gz &&
          o.gy === b.gy - 1 &&
          o.rot === b.rot &&
          classifyBaseBlockSlot(o.type, o.elementId).kind === 'edge' &&
          classifyBaseBlockSlot(o.type, o.elementId).providesVerticalSupport,
      );
      return belowSameEdge;
    }
    // Interior pieces (furniture, stairs, stations, pillars, towers, props) at gy > 0 MUST rest on a floor or roof
    return this.hasWalkableDeckAt(blocks, b.gx, b.gy, b.gz);
  }

  public computeBaseSnap(
    islandId: string,
    worldX: number,
    worldY: number,
    worldZ: number,
    type: BuildPieceType,
    elementId?: string,
    rot = 0,
  ): BaseSnapResult | null {
    const rt = this.islands.get(islandId);
    if (!rt) return null;
    const lx = worldX - rt.data.x;
    const lz = worldZ - rt.data.z;
    if (Math.hypot(lx, lz) > rt.data.radius * 1.06) return null;

    const gx = Math.round(lx / RAFT_TILE_SIZE);
    const gz = Math.round(lz / RAFT_TILE_SIZE);
    const snappedLx = gx * RAFT_TILE_SIZE;
    const snappedLz = gz * RAFT_TILE_SIZE;
    const normRot = ((Math.round(rot) % 4) + 4) % 4;
    const terrain = this.sampleTileFootprintTerrain(rt.data, snappedLx, snappedLz);
    if (terrain.centerY < -0.55) return null;

    const blocks = rt.data.baseBlocks ?? [];
    const existingAtCol = blocks.filter((b) => b.gx === gx && b.gz === gz);

    // Compute grounded baseY so terrain NEVER pokes through a floor and multi-tile rooms stay flush
    let baseY = Math.max(0.28, terrain.maxY + 0.08);
    if (existingAtCol.length > 0) {
      baseY = existingAtCol[0].baseY;
    } else {
      const adj = blocks.find(
        (b) =>
          Math.abs(b.gx - gx) + Math.abs(b.gz - gz) === 1 &&
          b.baseY >= terrain.maxY - 0.14 &&
          b.baseY <= terrain.minY + 3.8,
      );
      if (adj) baseY = adj.baseY;
    }

    const cls = classifyBaseBlockSlot(type, elementId);
    const relAimY = worldY - baseY;
    let gy = Math.max(0, Math.min(4, Math.floor((relAimY + 0.55) / RAFT_STORY_HEIGHT)));

    // Auto-lift roofs from story 0 onto the top of story-0 walls/pillars/adjacent roof so roofs snap naturally
    if (cls.isRoof && gy === 0) {
      gy = 1;
    }

    const buildRes = (valid: boolean, reason?: string): BaseSnapResult => ({
      gx,
      gy,
      gz,
      baseY: Number(baseY.toFixed(2)),
      worldX: rt.data.x + snappedLx,
      worldY: Number((baseY + gy * RAFT_STORY_HEIGHT).toFixed(2)),
      worldZ: rt.data.z + snappedLz,
      valid,
      reason,
    });

    // 1. Terrain safety checks (no building on sheer vertical cliffs or underwater drop-offs)
    if (terrain.minY < -0.65 && existingAtCol.length === 0) {
      return buildRes(false, 'Too deep underwater — build closer to shore or on land.');
    }
    if (terrain.slope > 3.6 && existingAtCol.length === 0) {
      return buildRes(false, 'Terrain is too steep here — build on flatter ground.');
    }

    // 2. Landmark, boulder & beacon obstacle overlap prevention (zero clipping into houses/rocks/flag!)
    for (const obs of rt.obstacles) {
      const dist = Math.hypot(snappedLx - obs.lx, snappedLz - obs.lz);
      if (dist < obs.r + RAFT_TILE_SIZE * 0.42) {
        return buildRes(false, `Blocked by ${obs.label} — nothing may overlap.`);
      }
    }

    // 3. Free-form prop overlap check on story 0
    if (gy === 0 && (rt.data.props?.length ?? 0) > 0) {
      const clashingProp = rt.data.props.find((p) => Math.hypot(p.lx - snappedLx, p.lz - snappedLz) < 1.35);
      if (clashingProp) {
        return buildRes(false, 'Remove the prop on this tile first so pieces do not overlap.');
      }
    }

    // 4. Strict Same-Cell & Shared-Edge Zero-Overlap checks
    const sameCell = blocks.filter((b) => b.gx === gx && b.gy === gy && b.gz === gz);
    for (const b of sameCell) {
      const otherCls = classifyBaseBlockSlot(b.type, b.elementId);
      // Floors and roofs occupy the same horizontal slab plane at gy — never allow both!
      if ((cls.kind === 'floor' || cls.kind === 'roof') && (otherCls.kind === 'floor' || otherCls.kind === 'roof')) {
        return buildRes(false, 'A floor or roof already occupies this slot — no overlap allowed.');
      }
      // Interior pieces (furniture, stairs, pillars, stations, towers, props) — strictly 1 per cell!
      if (cls.kind === 'interior' && otherCls.kind === 'interior') {
        return buildRes(false, 'This tile already has an interior piece — remove it first.');
      }
      // Walls / doors / windows / railings on the exact same edge rotation
      if (cls.kind === 'edge' && otherCls.kind === 'edge' && b.rot === normRot) {
        return buildRes(false, 'A wall, door, or railing already occupies this edge — press R to rotate.');
      }
      // Watch towers span full cell interior + elevated top deck, so block overlapping roof/interior
      const bElem = b.type === 'base_element' ? BASE_ELEMENT_MAP[b.elementId || 'elem_001'] : null;
      const tElem = type === 'base_element' ? BASE_ELEMENT_MAP[elementId || 'elem_001'] : null;
      if (
        (bElem?.archetype === 'watch_tower' && cls.kind !== 'floor') ||
        (tElem?.archetype === 'watch_tower' && otherCls.kind !== 'floor')
      ) {
        return buildRes(false, 'Watchtower needs an unobstructed tile.');
      }
    }

    // Shared-seam neighbor wall check: never allow opposing walls from adjacent tiles to overlap on the same seam!
    if (cls.kind === 'edge') {
      const { dx, dz, oppRot } = getEdgeNeighborDelta(normRot);
      const opposingEdge = blocks.find(
        (b) =>
          b.gx === gx + dx &&
          b.gy === gy &&
          b.gz === gz + dz &&
          b.rot === oppRot &&
          classifyBaseBlockSlot(b.type, b.elementId).kind === 'edge',
      );
      if (opposingEdge) {
        return buildRes(false, 'Adjacent tile already has a wall along this shared edge.');
      }
    }

    // 5. Strict Structural Support check — NOTHING may float in mid-air!
    const candidate: IslandBaseBlock = {
      id: '__candidate__',
      gx,
      gy,
      gz,
      baseY: Number(baseY.toFixed(2)),
      type,
      rot: normRot,
      elementId: type === 'base_element' ? elementId || 'elem_001' : undefined,
    };
    if (!this.isBlockSupportedInSet(blocks, candidate)) {
      if (cls.isRoof) {
        return buildRes(false, 'Roofs require a wall, pillar, or adjacent supported roof underneath!');
      }
      if (cls.kind === 'edge') {
        return buildRes(false, 'Upper walls require a floor or lower wall underneath — cannot build in air!');
      }
      if (cls.kind === 'floor') {
        return buildRes(false, 'Upper floors require walls, pillars, or stairs below — cannot float in air!');
      }
      return buildRes(false, 'Upper-story furniture & stations require a floor underneath!');
    }

    return buildRes(true);
  }

  public placeBaseBlock(
    islandId: string,
    type: BuildPieceType,
    worldX: number,
    worldY: number,
    worldZ: number,
    rot: number,
    propId?: string,
    elementId?: string,
    precomputedSnap?: { gx: number; gy: number; gz: number; baseY: number },
  ): IslandBaseBlock | null {
    const rt = this.islands.get(islandId);
    if (!rt) return null;
    const normRot = ((Math.round(rot) % 4) + 4) % 4;

    // Re-validate cleanly against exact target coordinates so zero overlaps or floating blocks ever slip through
    const checkX = precomputedSnap ? rt.data.x + precomputedSnap.gx * RAFT_TILE_SIZE : worldX;
    const checkY = precomputedSnap ? precomputedSnap.baseY + precomputedSnap.gy * RAFT_STORY_HEIGHT + 0.1 : worldY;
    const checkZ = precomputedSnap ? rt.data.z + precomputedSnap.gz * RAFT_TILE_SIZE : worldZ;
    const snap = this.computeBaseSnap(islandId, checkX, checkY, checkZ, type, elementId, normRot);
    if (!snap || !snap.valid) return null;

    if (!rt.data.baseBlocks) rt.data.baseBlocks = [];
    const entry: IslandBaseBlock = {
      id: `ibb-${Date.now().toString(36)}-${Math.floor(Math.random() * 9999)}`,
      gx: snap.gx,
      gy: snap.gy,
      gz: snap.gz,
      baseY: snap.baseY,
      type,
      rot: normRot,
      propId: type === 'raft_prop' ? propId || 'prop_001' : undefined,
      elementId: type === 'base_element' ? elementId || 'elem_001' : undefined,
    };
    rt.data.baseBlocks.push(entry);
    // Clear any loose procedural bushes/ferns/reeds/trees overlapping this tile immediately so zero foliage pokes through!
    this.clearOverlappingFoliageAt(rt, entry.gx * RAFT_TILE_SIZE, entry.gz * RAFT_TILE_SIZE);
    this.mountBaseBlock(rt, entry);
    return entry;
  }

  private clearOverlappingFoliageAt(rt: CustomIslandRuntime, lx: number, lz: number) {
    const pad = RAFT_TILE_SIZE * 0.88;
    for (const child of rt.group.children) {
      if (child.userData?.clearableFoliage) {
        const fx = Number(child.userData.foliageLx ?? child.position.x);
        const fz = Number(child.userData.foliageLz ?? child.position.z);
        if (Math.hypot(fx - lx, fz - lz) < pad) {
          child.visible = false;
        }
      }
    }
  }

  public removeNearestBaseBlock(
    islandId: string,
    worldX: number,
    worldY: number,
    worldZ: number,
    maxDist = 3.4,
  ): { removed: IslandBaseBlock | null; blockedReason?: string } {
    const rt = this.islands.get(islandId);
    if (!rt || !rt.data.baseBlocks || rt.data.baseBlocks.length === 0) return { removed: null };
    let bestIdx = -1;
    let bestDist = maxDist;
    rt.data.baseBlocks.forEach((b, idx) => {
      const cls = classifyBaseBlockSlot(b.type, b.elementId);
      const rotY = b.rot * (Math.PI / 2);
      const edgeOff = cls.kind === 'edge' ? RAFT_TILE_SIZE * 0.45 : 0;
      const bx = rt.data.x + b.gx * RAFT_TILE_SIZE - Math.sin(rotY) * edgeOff;
      const bz = rt.data.z + b.gz * RAFT_TILE_SIZE - Math.cos(rotY) * edgeOff;
      const yOff = cls.kind === 'floor' || cls.kind === 'roof' ? 0.18 : cls.kind === 'edge' ? 1.35 : 0.85;
      const by = b.baseY + b.gy * RAFT_STORY_HEIGHT + yOff;
      const d = Math.hypot(bx - worldX, (by - worldY) * 0.85, bz - worldZ);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = idx;
      }
    });
    if (bestIdx < 0) return { removed: null };

    // Prevent demolishing a load-bearing support if removing it would leave upper blocks floating in mid-air!
    const remaining = rt.data.baseBlocks.filter((_, idx) => idx !== bestIdx);
    const wouldFloat = remaining.some((b) => b.gy > 0 && !this.isBlockSupportedInSet(remaining, b));
    if (wouldFloat) {
      return {
        removed: null,
        blockedReason: 'Remove upper-story pieces resting on this support first so nothing floats in air!',
      };
    }

    const [removed] = rt.data.baseBlocks.splice(bestIdx, 1);
    this.rebuildIslandMesh(rt.data);
    return { removed };
  }

  public foundIsland(opts: {
    name: string;
    x: number;
    z: number;
    biome: IslandBiome;
    radius?: number;
    peakHeight?: number;
  }): CustomIslandData {
    const id = `cisl-${Date.now().toString(36)}-${Math.floor(Math.random() * 999)}`;
    const isFirst = this.islands.size === 0;
    const data: CustomIslandData = {
      id,
      name: opts.name.trim() || `Haven Isle ${this.islands.size + 1}`,
      x: Math.round(opts.x * 10) / 10,
      z: Math.round(opts.z * 10) / 10,
      radius: opts.radius ?? 26,
      peakHeight: opts.peakHeight ?? 6.2,
      biome: opts.biome,
      seed: Math.floor(Math.random() * 99999) + 17,
      structures: ['dock', 'palms'],
      props: [],
      baseBlocks: [],
      isHome: isFirst,
    };
    this.rebuildIslandMesh(data);
    return data;
  }

  public updateIsland(
    id: string,
    patch: Partial<Pick<CustomIslandData, 'name' | 'biome' | 'radius' | 'peakHeight' | 'isHome'>>,
  ): CustomIslandData | null {
    const rt = this.islands.get(id);
    if (!rt) return null;
    if (patch.isHome) {
      for (const other of this.islands.values()) {
        other.data.isHome = other.data.id === id;
      }
    }
    const next: CustomIslandData = {
      ...rt.data,
      ...patch,
    };
    this.rebuildIslandMesh(next);
    return next;
  }

  public addStructure(id: string, structure: CustomIslandStructureType): CustomIslandData | null {
    const rt = this.islands.get(id);
    if (!rt) return null;
    if (structure !== 'palms' && rt.data.structures.includes(structure)) {
      return rt.data;
    }
    const next: CustomIslandData = {
      ...rt.data,
      structures: [...rt.data.structures, structure],
    };
    this.rebuildIslandMesh(next);
    return next;
  }

  public placePropOnIsland(
    islandId: string,
    propId: string,
    worldX: number,
    worldZ: number,
    rot: number,
  ): CustomIslandPropPlacement | null {
    const rt = this.islands.get(islandId);
    if (!rt) return null;
    const lx = worldX - rt.data.x;
    const lz = worldZ - rt.data.z;
    const ly = this.sampleLocalHeight(rt.data, lx, lz);
    if (ly < 0.15) return null;

    // Prevent free-form props from overlapping other props, base blocks, landmarks, or boulders
    if (rt.data.props.some((p) => Math.hypot(p.lx - lx, p.lz - lz) < 1.25)) return null;
    if ((rt.data.baseBlocks ?? []).some((b) => Math.hypot(b.gx * RAFT_TILE_SIZE - lx, b.gz * RAFT_TILE_SIZE - lz) < 1.65)) {
      return null;
    }
    if (rt.obstacles.some((o) => Math.hypot(o.lx - lx, o.lz - lz) < o.r + 0.75)) return null;

    const entry: CustomIslandPropPlacement = {
      id: `cip-${Date.now().toString(36)}-${Math.floor(Math.random() * 999)}`,
      propId,
      lx: Number(lx.toFixed(2)),
      ly: Number(ly.toFixed(2)),
      lz: Number(lz.toFixed(2)),
      rot,
    };
    rt.data.props.push(entry);
    const mesh = buildRaftPropMesh(propId, this.mats);
    mesh.position.set(entry.lx, entry.ly - 0.04, entry.lz);
    mesh.rotation.y = rot * (Math.PI / 2);
    mesh.userData.customIslandId = islandId;
    mesh.userData.customPropId = entry.id;
    rt.group.add(mesh);
    return entry;
  }

  public removeNearestProp(islandId: string, worldX: number, worldZ: number, maxDist = 3.2): boolean {
    const rt = this.islands.get(islandId);
    if (!rt || rt.data.props.length === 0) return false;
    const lx = worldX - rt.data.x;
    const lz = worldZ - rt.data.z;
    let bestIdx = -1;
    let bestDist = maxDist;
    rt.data.props.forEach((p, idx) => {
      const d = Math.hypot(p.lx - lx, p.lz - lz);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = idx;
      }
    });
    if (bestIdx < 0) return false;
    rt.data.props.splice(bestIdx, 1);
    this.rebuildIslandMesh(rt.data);
    return true;
  }

  public removeIsland(id: string): boolean {
    const rt = this.islands.get(id);
    if (!rt) return false;
    this.rootGroup.remove(rt.group);
    this.disposeTree(rt.group);
    this.islands.delete(id);
    return true;
  }

  public upsertRemoteIsland(item: CustomIslandData): CustomIslandData {
    const normalized: CustomIslandData = {
      ...item,
      structures: Array.isArray(item.structures) ? [...item.structures] : ['dock', 'palms'],
      props: Array.isArray(item.props) ? item.props.map((p) => ({ ...p })) : [],
      baseBlocks: Array.isArray(item.baseBlocks) ? item.baseBlocks.map((b) => ({ ...b })) : [],
    };
    this.rebuildIslandMesh(normalized);
    return normalized;
  }

  public loadAll(list: CustomIslandData[]) {
    this.clear();
    for (const item of list || []) {
      this.upsertRemoteIsland(item);
    }
  }

  public clear() {
    for (const rt of this.islands.values()) {
      this.rootGroup.remove(rt.group);
      this.disposeTree(rt.group);
    }
    this.islands.clear();
  }

  public dispose() {
    this.clear();
    this.scene.remove(this.rootGroup);
  }

  private getBiomePalette(biome: IslandBiome): {
    wetSand: THREE.Color;
    sand: THREE.Color;
    trail: THREE.Color;
    grass: THREE.Color;
    mossBright: THREE.Color;
    cliffLight: THREE.Color;
    cliffDark: THREE.Color;
    boulderHex: string;
    canopyDark: string;
    canopyBright: string;
  } {
    switch (biome) {
      case 'volcanic':
        return {
          wetSand: new THREE.Color('#2c2525'),
          sand: new THREE.Color('#4a413f'),
          trail: new THREE.Color('#665852'),
          grass: new THREE.Color('#4d5e3a'),
          mossBright: new THREE.Color('#6a7b49'),
          cliffLight: new THREE.Color('#4a4344'),
          cliffDark: new THREE.Color('#292224'),
          boulderHex: '#3e3739',
          canopyDark: '#364d2b',
          canopyBright: '#55733a',
        };
      case 'frozen':
        return {
          wetSand: new THREE.Color('#9fc5dc'),
          sand: new THREE.Color('#d2ebf8'),
          trail: new THREE.Color('#e8f6ff'),
          grass: new THREE.Color('#edf7fc'),
          mossBright: new THREE.Color('#ffffff'),
          cliffLight: new THREE.Color('#7f9bb0'),
          cliffDark: new THREE.Color('#536e82'),
          boulderHex: '#7c96aa',
          canopyDark: '#3f766c',
          canopyBright: '#8cc4c0',
        };
      case 'desert':
        return {
          wetSand: new THREE.Color('#d1b072'),
          sand: new THREE.Color('#efd497'),
          trail: new THREE.Color('#e2be76'),
          grass: new THREE.Color('#c8a75d'),
          mossBright: new THREE.Color('#9ea957'),
          cliffLight: new THREE.Color('#be9462'),
          cliffDark: new THREE.Color('#8e6840'),
          boulderHex: '#b3895b',
          canopyDark: '#698541',
          canopyBright: '#8ca853',
        };
      case 'ancient':
        return {
          wetSand: new THREE.Color('#baa87c'),
          sand: new THREE.Color('#dfd0a4'),
          trail: new THREE.Color('#cfc094'),
          grass: new THREE.Color('#448556'),
          mossBright: new THREE.Color('#68a96b'),
          cliffLight: new THREE.Color('#8c8c80'),
          cliffDark: new THREE.Color('#5f635b'),
          boulderHex: '#7d8075',
          canopyDark: '#2f6d46',
          canopyBright: '#599d62',
        };
      case 'forest':
        return {
          wetSand: new THREE.Color('#cbb177'),
          sand: new THREE.Color('#e9d298'),
          trail: new THREE.Color('#d5ba7e'),
          grass: new THREE.Color('#3b8333'),
          mossBright: new THREE.Color('#64ab43'),
          cliffLight: new THREE.Color('#95856f'),
          cliffDark: new THREE.Color('#6b6154'),
          boulderHex: '#877865',
          canopyDark: '#286429',
          canopyBright: '#4f993b',
        };
      default:
        // Tropical paradise — tuned directly to the sunlit craggy twin-peak reference island!
        return {
          wetSand: new THREE.Color('#d4b97c'),
          sand: new THREE.Color('#f2dca2'),
          trail: new THREE.Color('#dfc383'),
          grass: new THREE.Color('#4c9436'),
          mossBright: new THREE.Color('#7aba48'),
          cliffLight: new THREE.Color('#a7937a'),
          cliffDark: new THREE.Color('#786a5a'),
          boulderHex: '#96826c',
          canopyDark: '#35742c',
          canopyBright: '#66ad3f',
        };
    }
  }

  private mountBaseBlock(rt: CustomIslandRuntime, block: IslandBaseBlock) {
    const lx = block.gx * RAFT_TILE_SIZE;
    const ly = block.baseY + block.gy * RAFT_STORY_HEIGHT;
    const lz = block.gz * RAFT_TILE_SIZE;
    const rotY = block.rot * (Math.PI / 2);

    const mesh =
      block.type === 'base_element'
        ? buildBaseElementMesh(block.elementId || 'elem_001', this.mats)
        : buildRaftBlockMesh(block.type, this.mats, block.propId);

    const elemDef = block.type === 'base_element' ? BASE_ELEMENT_MAP[block.elementId || 'elem_001'] : null;
    const cls = classifyBaseBlockSlot(block.type, block.elementId);
    const hasFloorHere = this.hasWalkableDeckAt(rt.data.baseBlocks ?? [], block.gx, block.gy, block.gz);

    // Dynamically ground EVERY Story-0 piece to the lowest terrain corner so NOTHING ever floats in mid-air on slopes!
    let mountY = ly;
    if (block.gy === 0) {
      const terrain = this.sampleTileFootprintTerrain(rt.data, lx, lz);
      const dropBelowTile = Math.max(0.45, ly - terrain.minY + 0.75);

      if (cls.kind === 'floor' || elemDef?.archetype === 'watch_tower') {
        // Skip duplicate stilts on pier_platform unless slope drops deeper than its built-in 2.4m pilings
        const isPier = elemDef?.archetype === 'pier_platform';
        if (!isPier) {
          const stiltH = Math.max(1.2, dropBelowTile);
          const stiltGeo = new THREE.BoxGeometry(0.24, stiltH, 0.24);
          for (const sx of [-1.04, 1.04]) {
            for (const sz of [-1.04, 1.04]) {
              const stilt = new THREE.Mesh(stiltGeo, this.mats.darkWood);
              stilt.position.set(sx, -stiltH * 0.5 + 0.04, sz);
              stilt.castShadow = true;
              stilt.receiveShadow = true;
              mesh.add(stilt);
            }
          }
        } else if (dropBelowTile > 2.2) {
          const extraH = dropBelowTile - 2.0;
          const extGeo = new THREE.CylinderGeometry(0.15, 0.17, extraH, 8);
          for (const sx of [-1.05, 1.05]) {
            for (const sz of [-1.05, 1.05]) {
              const ext = new THREE.Mesh(extGeo, this.mats.darkWood);
              ext.position.set(sx, -2.2 - extraH * 0.5, sz);
              mesh.add(ext);
            }
          }
        }
      } else if (cls.kind === 'edge' && !hasFloorHere) {
        // Grounded stone footing beam under bare-ground walls/doors/windows/barricades so zero air gap shows on hillsides
        const footH = Math.max(0.75, dropBelowTile);
        const footing = new THREE.Mesh(new THREE.BoxGeometry(RAFT_TILE_SIZE, footH, 0.38), this.mats.stoneBrick);
        footing.position.set(0, -footH * 0.5 + 0.05, -1.1);
        footing.castShadow = true;
        footing.receiveShadow = true;
        mesh.add(footing);
      } else if (cls.kind === 'interior' && !hasFloorHere) {
        // For bare-ground raft_props, neutralize the +0.24m raft deck lift and seat firmly on a flush stone pad on slopes!
        if (block.type === 'raft_prop') {
          mountY = ly - 0.24;
        }
        const padH = Math.max(0.5, mountY - terrain.minY + 0.55);
        const pad = new THREE.Mesh(new THREE.BoxGeometry(1.75, padH, 1.75), this.mats.stoneBrick);
        pad.position.set(0, -padH * 0.5 + 0.06, 0);
        pad.receiveShadow = true;
        mesh.add(pad);
      }
    }

    mesh.position.set(lx, mountY, lz);
    mesh.rotation.y = rotY;
    mesh.userData.customIslandId = rt.data.id;
    mesh.userData.islandBaseBlockId = block.id;
    rt.group.add(mesh);
    rt.baseBlockMeshes.set(block.id, mesh);

    // Register walkable floor pads & solid wall colliders for real physical base exploration!
    const halfT = RAFT_TILE_SIZE * 0.5;
    if (
      block.type === 'foundation' ||
      block.type === 'iron_foundation' ||
      block.type === 'triangle_floor' ||
      block.type === 'triangle_iron' ||
      block.type === 'roof' ||
      block.type === 'triangle_roof' ||
      block.type === 'sloped_roof' ||
      elemDef?.walkableFloor
    ) {
      const isStairs = block.type === 'stairs' || elemDef?.archetype === 'stair_flight';
      const isTower = elemDef?.archetype === 'watch_tower';
      rt.floors.push({
        lx,
        lz,
        halfW: halfT,
        halfD: halfT,
        rotY,
        floorY: isTower ? ly + 2.86 : ly + 0.28,
        rampEndY: isStairs ? ly + RAFT_STORY_HEIGHT + 0.1 : undefined,
      });
    } else if (block.type === 'stairs') {
      rt.floors.push({
        lx,
        lz,
        halfW: halfT,
        halfD: halfT,
        rotY,
        floorY: ly + 0.22,
        rampEndY: ly + RAFT_STORY_HEIGHT + 0.14,
      });
    } else if (
      block.type === 'wall' ||
      block.type === 'window_wall' ||
      block.type === 'railing' ||
      elemDef?.solidWall
    ) {
      const edgeDist = halfT - 0.12;
      const wx = lx - Math.sin(rotY) * edgeDist;
      const wz = lz - Math.cos(rotY) * edgeDist;
      rt.boxes.push({
        lx: wx,
        lz: wz,
        halfW: halfT,
        halfD: 0.24,
        rotY,
        minY: ly,
        maxY: ly + (block.type === 'railing' || elemDef?.archetype === 'barricade' ? 1.15 : RAFT_STORY_HEIGHT),
      });
    }
  }

  private rebuildIslandMesh(data: CustomIslandData) {
    const existing = this.islands.get(data.id);
    if (existing) {
      this.rootGroup.remove(existing.group);
      this.disposeTree(existing.group);
    }

    const group = new THREE.Group();
    group.position.set(data.x, 0, data.z);
    const floors: StructureFloorPad[] = [];
    const boxes: StructureBoxCollider[] = [];
    const baseBlockMeshes = new Map<string, THREE.Group>();
    const obstacles: CustomIslandObstacle[] = [];

    // 1. High-resolution sculpted twin-peak terrain mesh with slope-driven rocky cliffs, mossy ledges & sandy trail
    const span = data.radius * 2.65;
    const segs = 56;
    const geo = new THREE.PlaneGeometry(span, span, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const lz = pos.getZ(i);
      const h = this.sampleLocalHeight(data, lx, lz);
      pos.setY(i, Math.max(-4.5, h));
    }
    geo.computeVertexNormals();

    const norms = geo.attributes.normal;
    const colors = new Float32Array(pos.count * 3);
    const pal = this.getBiomePalette(data.biome);
    const tmpC = new THREE.Color();
    const rockC = new THREE.Color();
    const grassC = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const h = pos.getY(i);
      const lz = pos.getZ(i);
      const ny = norms.getY(i);
      const u = lx / Math.max(10, data.radius);
      const v = lz / Math.max(10, data.radius);

      // Base elevation blend (wet sand -> golden sand -> lush tropical grass / bright moss)
      if (h < 0.25) {
        tmpC.copy(pal.wetSand);
      } else if (h < 1.15) {
        tmpC.copy(pal.wetSand).lerp(pal.sand, THREE.MathUtils.clamp((h - 0.25) / 0.9, 0, 1));
      } else {
        const grassT = THREE.MathUtils.clamp((h - 1.15) / 1.4, 0, 1);
        const lushNoise = 0.5 + 0.5 * Math.sin(lx * 0.28 + lz * 0.23);
        grassC.copy(pal.grass).lerp(pal.mossBright, lushNoise * 0.65);
        tmpC.copy(pal.sand).lerp(grassC, grassT);
      }

      // Paint winding sunlit sandy footpath from the cove beach into the central valley
      const trailDist = Math.abs(u - getIslandTrailCenterU(v));
      if (v > -0.14 && v < 0.85 && h > 0.35 && h < 5.2 && trailDist < 0.13) {
        const trailBlend = Math.pow(1 - trailDist / 0.13, 1.35) * 0.88;
        tmpC.lerp(pal.trail, trailBlend);
      }

      // Exposed craggy cliff rock on steep mountain slopes & coastal cliff faces!
      const cliffShade = 0.5 + 0.5 * Math.sin(lx * 0.42 - lz * 0.35 + h * 0.6);
      rockC.copy(pal.cliffDark).lerp(pal.cliffLight, cliffShade);
      if (h > 0.45 && ny < 0.88) {
        const rockMix = THREE.MathUtils.clamp((0.88 - ny) / 0.22, 0, 1);
        tmpC.lerp(rockC, rockMix);
      }
      // Sunlit craggy peak faces near the summit (while keeping horizontal mossy grass caps!)
      if (h > data.peakHeight * 1.15 && ny < 0.94) {
        const summitMix = THREE.MathUtils.clamp((h - data.peakHeight * 1.15) / (data.peakHeight * 0.7), 0, 0.72);
        tmpC.lerp(rockC, summitMix);
      }

      colors[i * 3] = tmpC.r;
      colors[i * 3 + 1] = tmpC.g;
      colors[i * 3 + 2] = tmpC.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const terrainMesh = new THREE.Mesh(geo, this.mats.islandTerrain);
    terrainMesh.receiveShadow = true;
    terrainMesh.castShadow = true;
    group.add(terrainMesh);

    // 2. Sculpted Angular Coastal Boulders & Craggy Cliff Buttresses framing the sandy cove & water edge
    const rockMat = getCliffRockMat(pal.boulderHex);
    const mossMat = getCanopyMat(pal.canopyBright);
    let rSeed = (data.seed ^ 0x9e3779b9) | 1;
    const rand = () => {
      rSeed = (rSeed * 16807) % 2147483647;
      return (rSeed - 1) / 2147483646;
    };

    // Frame left & right edges of the crescent sandy beach cove with signature angular boulders
    const coveBoulderCoords: Array<[number, number, number]> = [
      [-0.58, 0.58, 2.2],
      [-0.46, 0.66, 1.35],
      [-0.76, 0.42, 1.75],
      [0.48, 0.64, 1.95],
      [0.64, 0.52, 2.3],
      [0.36, 0.78, 1.15],
      [-0.3, 0.78, 0.95],
      [-0.84, 0.16, 2.4],
      [0.82, 0.22, 2.1],
      [-0.68, -0.35, 2.5],
      [0.62, -0.42, 2.2],
      [0.12, -0.78, 2.3],
    ];
    coveBoulderCoords.forEach(([bu, bv, br], idx) => {
      const bx = bu * data.radius;
      const bz = bv * data.radius;
      const by = this.sampleLocalHeight(data, bx, bz);
      const scaleR = br * (data.radius / 26);
      const bMesh = buildAngularBoulder(scaleR, rockMat, by > 0.6 && idx % 2 === 0 ? mossMat : null, data.seed + idx * 17);
      bMesh.position.set(bx, Math.max(-0.35, by - scaleR * 0.22), bz);
      bMesh.rotation.y = rand() * Math.PI * 2;
      group.add(bMesh);
      obstacles.push({ lx: bx, lz: bz, r: scaleR * 0.85, label: 'coastal boulder' });
    });

    // Craggy cliff rock outcrops anchored around the primary & secondary mountain flanks
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2 + 0.4;
      const isMain = i < 6;
      const cu = isMain ? -0.2 + Math.cos(ang) * 0.24 : 0.4 + Math.cos(ang) * 0.2;
      const cv = isMain ? -0.24 + Math.sin(ang) * 0.22 : -0.04 + Math.sin(ang) * 0.2;
      const bx = cu * data.radius;
      const bz = cv * data.radius;
      const by = this.sampleLocalHeight(data, bx, bz);
      if (by < 2.2) continue;
      const cragR = (1.6 + rand() * 1.4) * (data.radius / 26);
      const crag = buildAngularBoulder(cragR, rockMat, mossMat, data.seed + i * 31);
      crag.scale.set(1.2, 1.35, 0.95);
      crag.position.set(bx, by - 0.5, bz);
      crag.rotation.y = rand() * Math.PI * 2;
      group.add(crag);
      obstacles.push({ lx: bx, lz: bz, r: cragR * 0.85, label: 'cliff crag' });
    }

    // Pre-compute Prebuilt Landmark footprint zones so neither vegetation NOR player base blocks ever overlap them!
    const structOffsets: Record<
      Exclude<CustomIslandStructureType, 'palms'>,
      { u: number; v: number; rotY: number; clearR: number; label: string }
    > = {
      dock: { u: 0.0, v: 0.88, rotY: 0, clearR: 3.6, label: 'boat dock' },
      house: { u: -0.34, v: 0.24, rotY: 0.45, clearR: 4.4, label: 'beach villa' },
      tavern: { u: 0.34, v: 0.28, rotY: -0.55, clearR: 5.8, label: 'harbor tavern' },
      watchtower: { u: -0.56, v: 0.05, rotY: 0.7, clearR: 3.8, label: 'lighthouse tower' },
      temple: { u: 0.1, v: -0.18, rotY: 0, clearR: 5.6, label: 'ancient sanctuary' },
      campfire_plaza: { u: 0.02, v: 0.42, rotY: 0, clearR: 3.6, label: 'campfire plaza' },
    };
    for (const s of data.structures) {
      if (s === 'palms') continue;
      const slot = structOffsets[s];
      obstacles.push({
        lx: slot.u * data.radius,
        lz: slot.v * data.radius,
        r: slot.clearR,
        label: slot.label,
      });
    }
    // Home Flag Beacon obstacle zone
    const flagX = -data.radius * 0.28;
    const flagZ = data.radius * 0.46;
    obstacles.push({ lx: flagX, lz: flagZ, r: 1.35, label: 'island home flag' });

    const isOccupiedByBaseOrLandmark = (lx: number, lz: number, pad = 2.0): boolean => {
      for (const bb of data.baseBlocks ?? []) {
        if (Math.hypot(bb.gx * RAFT_TILE_SIZE - lx, bb.gz * RAFT_TILE_SIZE - lz) < pad) return true;
      }
      for (const o of obstacles) {
        if (Math.hypot(o.lx - lx, o.lz - lz) < o.r + 0.8) return true;
      }
      return false;
    };

    const tagClearableFoliage = (obj: THREE.Object3D, lx: number, lz: number) => {
      obj.userData.clearableFoliage = true;
      obj.userData.foliageLx = lx;
      obj.userData.foliageLz = lz;
    };

    // Helper to keep the golden crescent beach cove, sunlit sandy footpath, central base-building meadow, landmarks & bases clean
    const isClearWalkOrBuildArea = (u: number, v: number, padTrail = 0.14): boolean => {
      const trailDist = Math.abs(u - getIslandTrailCenterU(v));
      if (v > -0.14 && v < 0.88 && trailDist < padTrail) return true;
      // Front sandy beach cove & central base-building meadow
      if (v > 0.14 && v < 0.56 && Math.abs(u) < 0.28) return true;
      if (v > 0.56 && Math.abs(u) < 0.34) return true;
      if (isOccupiedByBaseOrLandmark(u * data.radius, v * data.radius, 2.2)) return true;
      return false;
    };

    // 3. Lush Multi-Layered Tropical Jungle Canopy carpeting the slopes, saddles, and cliff ledges
    const isLushCustomBiome = data.biome !== 'desert' && data.biome !== 'frozen' && data.biome !== 'volcanic';
    const canopyCount = data.biome === 'desert' ? 10 : data.biome === 'frozen' ? 14 : 38;
    for (let i = 0; i < canopyCount; i++) {
      const ang = i * 2.39996 + (data.seed % 13) * 0.2;
      const rFrac = 0.22 + (i / canopyCount) * 0.58;
      const lx = Math.cos(ang) * data.radius * rFrac;
      const lz = Math.sin(ang) * data.radius * rFrac;
      const u = lx / data.radius;
      const v = lz / data.radius;
      if (isClearWalkOrBuildArea(u, v, 0.16)) continue;
      const ty = this.sampleLocalHeight(data, lx, lz);
      if (ty < 1.05 || ty > data.peakHeight * 1.48) continue;
      const cl = buildJungleCanopyCluster(
        (0.95 + rand() * 0.75) * (data.radius / 26),
        pal.canopyDark,
        pal.canopyBright,
      );
      cl.position.set(lx, ty - 0.36, lz);
      cl.rotation.y = rand() * Math.PI * 2;
      tagClearableFoliage(cl, lx, lz);
      group.add(cl);
    }

    // 3B. Broadleaf Rainforest Canopy Trees & Hanging Cliff Vines framing twin peaks and ridges
    const broadleafTarget = isLushCustomBiome ? 11 : 4;
    const placedBroadleaf: Array<{ x: number; z: number }> = [];
    for (let attempt = 0; attempt < broadleafTarget * 5 && placedBroadleaf.length < broadleafTarget; attempt++) {
      const ang = rand() * Math.PI * 2;
      const rFrac = 0.24 + Math.sqrt(rand()) * 0.54;
      const lx = Math.cos(ang) * data.radius * rFrac;
      const lz = Math.sin(ang) * data.radius * rFrac;
      const u = lx / data.radius;
      const v = lz / data.radius;
      if (isClearWalkOrBuildArea(u, v, 0.19)) continue;
      if (placedBroadleaf.some((p) => Math.hypot(p.x - lx, p.z - lz) < 4.5)) continue;
      const ty = this.sampleLocalHeight(data, lx, lz);
      if (ty < 1.4 || ty > data.peakHeight * 1.25) continue;
      const sc = (0.78 + rand() * 0.45) * (data.radius / 26);
      const jt = buildBroadleafJungleTreeMesh(this.mats, sc, data.biome);
      jt.position.set(lx, ty - 0.34, lz);
      jt.rotation.y = rand() * Math.PI * 2;
      tagClearableFoliage(jt, lx, lz);
      group.add(jt);
      placedBroadleaf.push({ x: lx, z: lz });
    }

    if (isLushCustomBiome) {
      // Cascading mossy cliff vines draped from rocky mountain ledges
      for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2 + 0.25;
        const isMain = i < 8;
        const cu = isMain ? -0.2 + Math.cos(ang) * 0.28 : 0.4 + Math.cos(ang) * 0.22;
        const cv = isMain ? -0.24 + Math.sin(ang) * 0.26 : -0.04 + Math.sin(ang) * 0.22;
        const vx = cu * data.radius;
        const vz = cv * data.radius;
        const vy = this.sampleLocalHeight(data, vx, vz);
        const vyOut = this.sampleLocalHeight(data, vx + Math.cos(ang) * 1.6, vz + Math.sin(ang) * 1.6);
        if (vy > 3.6 && vy - vyOut > 0.9) {
          const vine = buildHangingVineCluster(this.mats, 2.2 + rand() * 1.8);
          vine.position.set(vx + Math.cos(ang) * 0.4, vy - 0.1, vz + Math.sin(ang) * 0.4);
          vine.rotation.y = ang;
          group.add(vine);
        }
      }
    }

    // 3C. Rich Understory: Banana / Monstera Plants, Flowering Bushes, Forest Ferns, Coastal Reeds, Instanced Grass & Wildflowers
    const bushPalette =
      data.biome === 'ancient' || data.biome === 'legendary'
        ? [0x5efce8, 0xffd166, 0xc77dff, 0x00f5d4]
        : [0xff5964, 0xffca3a, 0xf15bb5, 0xff8fab, 0xfff3d1];

    if (isLushCustomBiome) {
      // Broad-leaf tropical banana / monstera foliage clusters
      for (let i = 0; i < 16; i++) {
        const ang = rand() * Math.PI * 2;
        const rFrac = 0.2 + Math.sqrt(rand()) * 0.56;
        const lx = Math.cos(ang) * data.radius * rFrac;
        const lz = Math.sin(ang) * data.radius * rFrac;
        const u = lx / data.radius;
        const v = lz / data.radius;
        if (isClearWalkOrBuildArea(u, v, 0.15)) continue;
        const ty = this.sampleLocalHeight(data, lx, lz);
        if (ty < 1.05 || ty > data.peakHeight * 1.2) continue;
        const bp = buildTropicalBananaPlantMesh(this.mats, 0.78 + rand() * 0.52);
        bp.position.set(lx, ty - 0.24, lz);
        bp.rotation.y = rand() * Math.PI * 2;
        tagClearableFoliage(bp, lx, lz);
        group.add(bp);
      }

      // Blooming hibiscus / bougainvillea bushes
      for (let i = 0; i < 20; i++) {
        const ang = rand() * Math.PI * 2;
        const rFrac = 0.18 + Math.sqrt(rand()) * 0.6;
        const lx = Math.cos(ang) * data.radius * rFrac;
        const lz = Math.sin(ang) * data.radius * rFrac;
        const u = lx / data.radius;
        const v = lz / data.radius;
        if (isClearWalkOrBuildArea(u, v, 0.14)) continue;
        const ty = this.sampleLocalHeight(data, lx, lz);
        if (ty < 0.95 || ty > data.peakHeight * 1.25) continue;
        const bush = buildTropicalBushMesh(this.mats, 0.68 + rand() * 0.55, bushPalette[i % bushPalette.length]);
        bush.position.set(lx, ty - 0.24, lz);
        bush.rotation.y = rand() * Math.PI * 2;
        tagClearableFoliage(bush, lx, lz);
        group.add(bush);
      }

      // Lush tropical ferns carpeting slopes, boulders & footpath edges
      for (let i = 0; i < 28; i++) {
        const ang = rand() * Math.PI * 2;
        const rFrac = 0.16 + Math.sqrt(rand()) * 0.64;
        const lx = Math.cos(ang) * data.radius * rFrac;
        const lz = Math.sin(ang) * data.radius * rFrac;
        const u = lx / data.radius;
        const v = lz / data.radius;
        if (isClearWalkOrBuildArea(u, v, 0.12)) continue;
        const ty = this.sampleLocalHeight(data, lx, lz);
        if (ty < 0.8 || ty > data.peakHeight * 1.28) continue;
        const fern = buildFernMesh(this.mats, 0.7 + rand() * 0.58);
        fern.position.set(lx, ty - 0.2, lz);
        fern.rotation.y = rand() * Math.PI * 2;
        tagClearableFoliage(fern, lx, lz);
        group.add(fern);
      }
    }

    // Shoreline sea-oat / coastal reed tufts along the sandy cove perimeter & rocky shore
    for (let i = 0; i < 36; i++) {
      const ang = rand() * Math.PI * 2;
      const rFrac = 0.54 + rand() * 0.28;
      const lx = Math.cos(ang) * data.radius * rFrac;
      const lz = Math.sin(ang) * data.radius * rFrac;
      const u = lx / data.radius;
      const v = lz / data.radius;
      // Keep the main landing beach opening clean while framing the cove sides!
      if (v > 0.55 && Math.abs(u) < 0.28) continue;
      if (Math.abs(u - getIslandTrailCenterU(v)) < 0.14 && v > 0) continue;
      if (isOccupiedByBaseOrLandmark(lx, lz, 2.0)) continue;
      const ty = this.sampleLocalHeight(data, lx, lz);
      if (ty > 0.32 && ty < 1.9) {
        const reed = buildCoastalReedCluster(this.mats, 0.76 + rand() * 0.48);
        reed.position.set(lx, ty - 0.15, lz);
        reed.rotation.y = rand() * Math.PI * 2;
        tagClearableFoliage(reed, lx, lz);
        group.add(reed);
      }
    }

    // Instanced Lush Grass Tufts (1 draw call!) carpeting grassy slopes & ridges
    const grassTarget = isLushCustomBiome ? 260 : 95;
    const grassQuad = new THREE.PlaneGeometry(1.18, 0.98);
    grassQuad.translate(0, 0.39, 0);
    const grassInst = new THREE.InstancedMesh(grassQuad, this.mats.grassBlade, grassTarget * 2);
    const gDummy = new THREE.Object3D();
    const gTint = new THREE.Color();
    let gPlaced = 0;

    for (let i = 0; i < grassTarget; i++) {
      const ang = rand() * Math.PI * 2;
      const rFrac = 0.12 + Math.sqrt(rand()) * 0.68;
      const lx = Math.cos(ang) * data.radius * rFrac;
      const lz = Math.sin(ang) * data.radius * rFrac;
      const u = lx / data.radius;
      const v = lz / data.radius;
      if (isClearWalkOrBuildArea(u, v, 0.13)) continue;
      const ty = this.sampleLocalHeight(data, lx, lz);
      if (ty < 0.95 || ty > data.peakHeight * 1.35) continue;
      const sc = 0.72 + rand() * 0.68;
      const ry = rand() * Math.PI;
      if (data.biome === 'desert') {
        gTint.setHSL(0.16 + (rand() - 0.5) * 0.04, 0.45, 0.52 + (rand() - 0.5) * 0.1);
      } else if (data.biome === 'frozen') {
        gTint.setHSL(0.47 + (rand() - 0.5) * 0.04, 0.32, 0.68 + (rand() - 0.5) * 0.1);
      } else if (data.biome === 'volcanic') {
        gTint.setHSL(0.22 + (rand() - 0.5) * 0.04, 0.34, 0.34 + (rand() - 0.5) * 0.08);
      } else {
        gTint.setHSL(0.26 + (rand() - 0.5) * 0.06, 0.64, 0.48 + (rand() - 0.5) * 0.16);
      }
      for (let q = 0; q < 2; q++) {
        gDummy.position.set(lx, ty - 0.22, lz);
        gDummy.rotation.set(0, ry + q * (Math.PI / 2), 0);
        gDummy.scale.set(sc, sc, sc);
        gDummy.updateMatrix();
        grassInst.setMatrixAt(gPlaced, gDummy.matrix);
        grassInst.setColorAt(gPlaced, gTint);
        gPlaced++;
      }
    }
    grassInst.count = gPlaced;
    grassInst.instanceMatrix.needsUpdate = true;
    if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
    grassInst.computeBoundingSphere();
    group.add(grassInst);

    // Instanced Wildflower Patches (2 draw calls!) dotting meadows & framing the sandy footpath
    if (isLushCustomBiome) {
      const flowerSpots: Array<{ x: number; y: number; z: number; scale: number; colorHex: number }> = [];
      for (let i = 0; i < 125; i++) {
        const ang = rand() * Math.PI * 2;
        const rFrac = 0.15 + Math.sqrt(rand()) * 0.64;
        const lx = Math.cos(ang) * data.radius * rFrac;
        const lz = Math.sin(ang) * data.radius * rFrac;
        const u = lx / data.radius;
        const v = lz / data.radius;
        if (isClearWalkOrBuildArea(u, v, 0.13)) continue;
        const ty = this.sampleLocalHeight(data, lx, lz);
        if (ty < 1.0 || ty > data.peakHeight * 1.22) continue;
        flowerSpots.push({
          x: lx,
          y: ty - 0.14,
          z: lz,
          scale: 0.8 + rand() * 0.62,
          colorHex: bushPalette[i % bushPalette.length],
        });
      }
      if (flowerSpots.length > 0) {
        group.add(buildWildflowerInstancedMesh(flowerSpots));
      }
    }

    // 4. Coastal Home Flag Beacon overlooking the sandy cove so players spot their island from afar
    const flagH = Math.max(0.8, this.sampleLocalHeight(data, flagX, flagZ));
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 5.4, 8), this.mats.brass);
    pole.position.set(flagX, flagH + 2.5, flagZ);
    pole.castShadow = true;
    group.add(pole);
    const banner = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.15, 0.08), this.mats.flagBanner);
    banner.position.set(flagX + 1.08, flagH + 4.4, flagZ);
    group.add(banner);
    const beaconOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.3, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x5efce8, emissive: 0x00f5d4, emissiveIntensity: 1.9 }),
    );
    beaconOrb.position.set(flagX, flagH + 5.35, flagZ);
    group.add(beaconOrb);

    // 5. Player-added Prebuilt Island Landmarks + Signature Cove/Ridge Palm Groves
    let palmBatchIdx = 0;
    const placedNonPalm = new Set<string>();
    for (const s of data.structures) {
      if (s === 'palms') {
        // First palm batch frames the sandy cove, shoulders & scenic mountain ridges with lush coconut palms
        const presetPalms: Array<[number, number, number]> =
          palmBatchIdx === 0
            ? [
                [-0.48, 0.46, 1.18],
                [-0.36, 0.5, 1.02],
                [-0.24, 0.42, 0.94],
                [0.24, 0.44, 1.14],
                [0.36, 0.48, 1.0],
                [0.52, 0.38, 1.08],
                [-0.66, 0.22, 0.98],
                [0.68, 0.18, 0.96],
                [-0.42, -0.38, 0.9],
                [0.06, -0.44, 0.94],
                [0.56, -0.16, 0.92],
                [-0.12, 0.02, 1.06],
                [-0.56, 0.34, 0.92],
                [0.58, 0.28, 1.02],
                [-0.64, -0.06, 0.96],
                [0.64, -0.04, 0.92],
                [-0.28, -0.52, 0.88],
                [0.34, -0.44, 0.95],
                [-0.38, 0.14, 1.08],
                [0.42, 0.1, 1.04],
              ]
            : Array.from({ length: 9 }, (_, i) => {
                const ang = (palmBatchIdx * 9 + i) * 2.39996 + (data.seed % 11) * 0.3;
                const rf = 0.38 + ((i + palmBatchIdx) % 3) * 0.15;
                return [Math.cos(ang) * rf, Math.sin(ang) * rf, 0.9 + (i % 3) * 0.16];
              });

        for (let i = 0; i < presetPalms.length; i++) {
          const [pu, pv, sc] = presetPalms[i];
          const tx = pu * data.radius;
          const tz = pv * data.radius;
          if (isOccupiedByBaseOrLandmark(tx, tz, 2.2)) continue;
          const ty = this.sampleLocalHeight(data, tx, tz);
          if (ty < 0.35) continue;
          const tree = buildPalmTreeMesh(this.mats, sc, 0.16);
          tree.position.set(tx, ty - 0.18, tz);
          tree.rotation.y = Math.atan2(tx, tz) + (i % 2 === 0 ? 0.35 : -0.35);
          tagClearableFoliage(tree, tx, tz);
          group.add(tree);

          if (i % 3 === 0) {
            const bx = tx + 1.1;
            const bz = tz + 0.9;
            if (!isOccupiedByBaseOrLandmark(bx, bz, 1.8)) {
              const bush = buildTropicalBushMesh(this.mats, 0.92, bushPalette[i % bushPalette.length]);
              bush.position.set(bx, Math.max(0.25, this.sampleLocalHeight(data, bx, bz) - 0.18), bz);
              tagClearableFoliage(bush, bx, bz);
              group.add(bush);
            }
          } else if (i % 3 === 1) {
            const fx = tx - 1.0;
            const fz = tz + 0.7;
            if (!isOccupiedByBaseOrLandmark(fx, fz, 1.8)) {
              const fern = buildFernMesh(this.mats, 1.08);
              fern.position.set(fx, Math.max(0.25, this.sampleLocalHeight(data, fx, fz) - 0.18), fz);
              tagClearableFoliage(fern, fx, fz);
              group.add(fern);
            }
          } else {
            const bnx = tx + 0.9;
            const bnz = tz - 0.85;
            if (!isOccupiedByBaseOrLandmark(bnx, bnz, 1.8)) {
              const banana = buildTropicalBananaPlantMesh(this.mats, 0.88);
              banana.position.set(bnx, Math.max(0.25, this.sampleLocalHeight(data, bnx, bnz) - 0.2), bnz);
              tagClearableFoliage(banana, bnx, bnz);
              group.add(banana);
            }
          }
        }
        palmBatchIdx++;
        continue;
      }

      if (placedNonPalm.has(s)) continue;
      placedNonPalm.add(s);
      const slot = structOffsets[s];
      const ox = slot.u * data.radius;
      const oz = slot.v * data.radius;
      const oy = s === 'dock' ? 0.35 : Math.max(0.55, this.sampleLocalHeight(data, ox, oz) + 0.08);
      const built = buildCustomIslandLandmark(s, ox, oy, oz, slot.rotY, data.seed + placedNonPalm.size * 31, this.mats);
      group.add(built.group);
      floors.push(...built.floors);
      boxes.push(...built.boxes);
    }

    // 6. Rebuild all custom placed 500 Raft Props on this island
    for (const p of data.props) {
      const ly = Math.max(0.15, this.sampleLocalHeight(data, p.lx, p.lz));
      p.ly = Number(ly.toFixed(2));
      const pm = buildRaftPropMesh(p.propId, this.mats);
      pm.position.set(p.lx, p.ly - 0.04, p.lz);
      pm.rotation.y = p.rot * (Math.PI / 2);
      pm.userData.customIslandId = data.id;
      pm.userData.customPropId = p.id;
      group.add(pm);
    }

    const runtime: CustomIslandRuntime = { data, group, floors, boxes, baseBlockMeshes, obstacles };
    // 7. Rebuild all grid-snapped Base Blocks (40 Core Pieces + 200 Base Elements + 500 Props)
    for (const bb of data.baseBlocks ?? []) {
      this.mountBaseBlock(runtime, bb);
    }

    this.rootGroup.add(group);
    this.islands.set(data.id, runtime);
  }

  private disposeTree(obj: THREE.Object3D) {
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const m = child as THREE.Mesh;
        m.geometry?.dispose();
      }
    });
  }
}
