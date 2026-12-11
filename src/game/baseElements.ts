import * as THREE from 'three';
import type { ProceduralMaterialBank } from './textures';

export type BaseElementCategory =
  | 'Foundations'
  | 'Walls'
  | 'Windows'
  | 'Doors'
  | 'Roofs'
  | 'Stairs'
  | 'Pillars'
  | 'Towers'
  | 'Defenses'
  | 'Utilities';

export const BASE_ELEMENT_CATEGORIES: BaseElementCategory[] = [
  'Foundations',
  'Walls',
  'Windows',
  'Doors',
  'Roofs',
  'Stairs',
  'Pillars',
  'Towers',
  'Defenses',
  'Utilities',
];

export type BaseElementArchetype =
  | 'deck_slab'
  | 'pier_platform'
  | 'solid_wall'
  | 'battlement_wall'
  | 'window_wall'
  | 'balcony_wall'
  | 'door_frame'
  | 'double_gate'
  | 'pitched_roof'
  | 'flat_roof'
  | 'dome_roof'
  | 'stair_flight'
  | 'bridge_walkway'
  | 'column_pillar'
  | 'arch_span'
  | 'watch_tower'
  | 'beacon_spire'
  | 'barricade'
  | 'embrasure'
  | 'utility_tower';

export type BaseElementMaterial =
  | 'wood'
  | 'darkWood'
  | 'stone'
  | 'iron'
  | 'brass'
  | 'copper'
  | 'shingle';

export interface BaseElementDef {
  id: string;
  index: number; // 1..200
  name: string;
  category: BaseElementCategory;
  description: string;
  archetype: BaseElementArchetype;
  material: BaseElementMaterial;
  accentHex: string;
  trimHex: string;
  cost: Record<string, number>;
  walkableFloor?: boolean;
  solidWall?: boolean;
  emitsLight?: boolean;
}

interface CategoryBuilderSpec {
  category: BaseElementCategory;
  styles: Array<{
    prefix: string;
    material: BaseElementMaterial;
    accentHex: string;
    trimHex: string;
    extraCost: Record<string, number>;
  }>;
  forms: Array<{
    label: string;
    archetype: BaseElementArchetype;
    baseCost: Record<string, number>;
    walkableFloor?: boolean;
    solidWall?: boolean;
    emitsLight?: boolean;
    blurb: string;
  }>;
}

const ELEMENT_SPECS: CategoryBuilderSpec[] = [
  {
    category: 'Foundations',
    styles: [
      { prefix: 'Oak Timber', material: 'wood', accentHex: '#c69255', trimHex: '#7d532d', extraCost: { wood: 1 } },
      { prefix: 'Driftwood', material: 'darkWood', accentHex: '#8d6f54', trimHex: '#594230', extraCost: { wood: 1 } },
      { prefix: 'Ashlar Stone', material: 'stone', accentHex: '#9da5ab', trimHex: '#6c747a', extraCost: { stone: 2 } },
      { prefix: 'Armored Iron', material: 'iron', accentHex: '#6c7c89', trimHex: '#3b4852', extraCost: { scrap: 2 } },
      { prefix: 'Coral Marble', material: 'stone', accentHex: '#e6dcc8', trimHex: '#b9a88e', extraCost: { coral_sand: 1, stone: 1 } },
    ],
    forms: [
      { label: 'Base Foundation', archetype: 'deck_slab', baseCost: { wood: 2 }, walkableFloor: true, blurb: 'Sturdy load-bearing floor slab for island compounds and raft decks.' },
      { label: 'Stilted Pier Deck', archetype: 'pier_platform', baseCost: { wood: 2, rope: 1 }, walkableFloor: true, blurb: 'Elevated shoreline deck supported by deep timber pilings.' },
      { label: 'Terrace Patio Tile', archetype: 'deck_slab', baseCost: { wood: 1, stone: 1 }, walkableFloor: true, blurb: 'Trimmed courtyard slab ideal for scenic island plazas.' },
      { label: 'Heavy Dock Apron', archetype: 'pier_platform', baseCost: { wood: 2, scrap: 1 }, walkableFloor: true, blurb: 'Reinforced mooring platform built to take wave impacts.' },
    ],
  },
  {
    category: 'Walls',
    styles: [
      { prefix: 'Plank', material: 'wood', accentHex: '#b98249', trimHex: '#6f4824', extraCost: { wood: 1 } },
      { prefix: 'Log Cabin', material: 'darkWood', accentHex: '#7c5334', trimHex: '#4f321e', extraCost: { wood: 2 } },
      { prefix: 'Fortress Stone', material: 'stone', accentHex: '#8e979e', trimHex: '#5f686e', extraCost: { stone: 2 } },
      { prefix: 'Riveted Steel', material: 'iron', accentHex: '#5d6d7a', trimHex: '#323d46', extraCost: { scrap: 2 } },
      { prefix: 'Verdigris Copper', material: 'copper', accentHex: '#4f9d8c', trimHex: '#c6934b', extraCost: { copper_wire: 1 } },
    ],
    forms: [
      { label: 'Perimeter Wall', archetype: 'solid_wall', baseCost: { wood: 2 }, solidWall: true, blurb: 'Full-height protective wall with structural framing beams.' },
      { label: 'Crenellated Rampart', archetype: 'battlement_wall', baseCost: { wood: 1, stone: 2 }, solidWall: true, blurb: 'Castle-style parapet wall with defensive merlons.' },
      { label: 'Reinforced Bulkhead', archetype: 'solid_wall', baseCost: { wood: 2, scrap: 1 }, solidWall: true, blurb: 'Storm-proof cross-braced wall engineered for gales.' },
      { label: 'Coastal Bastion Wall', archetype: 'battlement_wall', baseCost: { stone: 2, rope: 1 }, solidWall: true, blurb: 'Thick fortress perimeter built to stop pirate raids.' },
    ],
  },
  {
    category: 'Windows',
    styles: [
      { prefix: 'Coastal', material: 'wood', accentHex: '#d4a36a', trimHex: '#f5efe2', extraCost: { wood: 1 } },
      { prefix: 'Mahogany', material: 'darkWood', accentHex: '#7e3f2b', trimHex: '#e2b86b', extraCost: { wood: 1 } },
      { prefix: 'Castle Stone', material: 'stone', accentHex: '#949ea6', trimHex: '#5c666e', extraCost: { stone: 2 } },
      { prefix: 'Brass Porthole', material: 'brass', accentHex: '#d9a441', trimHex: '#63471c', extraCost: { scrap: 1 } },
      { prefix: 'Observatory', material: 'iron', accentHex: '#7ad7f0', trimHex: '#34495e', extraCost: { plastic: 2 } },
    ],
    forms: [
      { label: 'Oceanview Window', archetype: 'window_wall', baseCost: { wood: 2 }, solidWall: true, blurb: 'Wide framed sea-view window with wooden shutters.' },
      { label: 'Sunlit Balcony Wall', archetype: 'balcony_wall', baseCost: { wood: 2, rope: 1 }, solidWall: true, blurb: 'Walk-out railing balcony overlooking the waves.' },
      { label: 'Panoramic Window', archetype: 'window_wall', baseCost: { wood: 2, plastic: 1 }, solidWall: true, blurb: 'Expansive glazed bay wall bringing bright light indoors.' },
      { label: 'Veranda Overlook', archetype: 'balcony_wall', baseCost: { wood: 2, stone: 1 }, solidWall: true, blurb: 'Covered porch overlook with decorative balustrades.' },
    ],
  },
  {
    category: 'Doors',
    styles: [
      { prefix: 'Harbor Oak', material: 'wood', accentHex: '#b37a42', trimHex: '#d9a441', extraCost: { wood: 1 } },
      { prefix: 'Tavern Timber', material: 'darkWood', accentHex: '#6e4228', trimHex: '#c68a3e', extraCost: { wood: 1 } },
      { prefix: 'Sanctuary Stone', material: 'stone', accentHex: '#8d969c', trimHex: '#c8b68c', extraCost: { stone: 2 } },
      { prefix: 'Vault Steel', material: 'iron', accentHex: '#586773', trimHex: '#e09f3e', extraCost: { scrap: 2 } },
      { prefix: 'Gilded Brass', material: 'brass', accentHex: '#e2b144', trimHex: '#7b5220', extraCost: { metal: 1 } },
    ],
    forms: [
      { label: 'Entry Doorway', archetype: 'door_frame', baseCost: { wood: 2 }, blurb: 'Clean framed doorway passage connecting rooms and decks.' },
      { label: 'Grand Double Gate', archetype: 'double_gate', baseCost: { wood: 2, scrap: 1 }, blurb: 'Wide twin-leaf compound gateway for base entrances.' },
      { label: 'Arched Portal Frame', archetype: 'door_frame', baseCost: { wood: 1, stone: 1 }, blurb: 'Curved architectural portal with carved keystone.' },
      { label: 'Fortress Portcullis', archetype: 'double_gate', baseCost: { stone: 2, scrap: 1 }, blurb: 'Heavy stronghold entrance crowned with iron bars.' },
    ],
  },
  {
    category: 'Roofs',
    styles: [
      { prefix: 'Tropical Thatch', material: 'shingle', accentHex: '#d4b36a', trimHex: '#8b6a38', extraCost: { leaf: 2 } },
      { prefix: 'Terracotta Tile', material: 'shingle', accentHex: '#c85a3a', trimHex: '#7d3421', extraCost: { stone: 1 } },
      { prefix: 'Slate Shingle', material: 'stone', accentHex: '#526273', trimHex: '#8da0b2', extraCost: { stone: 2 } },
      { prefix: 'Verdigris Copper', material: 'copper', accentHex: '#43a08b', trimHex: '#d4a359', extraCost: { copper_wire: 1 } },
      { prefix: 'Solar Glass', material: 'iron', accentHex: '#5ac8fa', trimHex: '#2f4558', extraCost: { plastic: 2 } },
    ],
    forms: [
      { label: 'Pitched Gable Roof', archetype: 'pitched_roof', baseCost: { wood: 2 }, walkableFloor: true, blurb: 'Classic sloped island roof shedding tropical rain.' },
      { label: 'Flat Deck Roof', archetype: 'flat_roof', baseCost: { wood: 2 }, walkableFloor: true, blurb: 'Walkable rooftop terrace ready for antennas and cannons.' },
      { label: 'Observatory Dome', archetype: 'dome_roof', baseCost: { wood: 2, scrap: 1 }, walkableFloor: true, blurb: 'Sculpted architectural dome crowning villas and temples.' },
      { label: 'Overhang Eaves Roof', archetype: 'pitched_roof', baseCost: { wood: 2, leaf: 1 }, walkableFloor: true, blurb: 'Deep shaded eaves protecting walls from storm spray.' },
    ],
  },
  {
    category: 'Stairs',
    styles: [
      { prefix: 'Cedar Plank', material: 'wood', accentHex: '#c48d52', trimHex: '#7c5228', extraCost: { wood: 1 } },
      { prefix: 'Shipwright Teak', material: 'darkWood', accentHex: '#805232', trimHex: '#d4a359', extraCost: { wood: 1 } },
      { prefix: 'Temple Stone', material: 'stone', accentHex: '#9ba3a8', trimHex: '#697278', extraCost: { stone: 2 } },
      { prefix: 'Industrial Grate', material: 'iron', accentHex: '#637380', trimHex: '#e09f3e', extraCost: { scrap: 2 } },
      { prefix: 'Rope & Bamboo', material: 'wood', accentHex: '#d1ba7b', trimHex: '#967c46', extraCost: { rope: 2 } },
    ],
    forms: [
      { label: 'Base Staircase', archetype: 'stair_flight', baseCost: { wood: 2 }, walkableFloor: true, blurb: 'Full-width staircase connecting upper compound floors.' },
      { label: 'Elevated Catwalk', archetype: 'bridge_walkway', baseCost: { wood: 2, rope: 1 }, walkableFloor: true, blurb: 'Guard-railed skybridge spanning towers and cliffs.' },
      { label: 'Hillside Step Ramp', archetype: 'stair_flight', baseCost: { wood: 1, stone: 1 }, walkableFloor: true, blurb: 'Gentle terraced steps climbing island slopes.' },
      { label: 'Suspension Footbridge', archetype: 'bridge_walkway', baseCost: { wood: 2, rope: 2 }, walkableFloor: true, blurb: 'Scenic timber-and-rope bridge linking base wings.' },
    ],
  },
  {
    category: 'Pillars',
    styles: [
      { prefix: 'Timber Post', material: 'wood', accentHex: '#b88248', trimHex: '#6b4623', extraCost: { wood: 1 } },
      { prefix: 'Carved Totem', material: 'darkWood', accentHex: '#7d4d2c', trimHex: '#48cae4', extraCost: { wood: 1 } },
      { prefix: 'Corinthian Stone', material: 'stone', accentHex: '#d9d4c7', trimHex: '#999284', extraCost: { stone: 2 } },
      { prefix: 'Steel I-Beam', material: 'iron', accentHex: '#5c6c78', trimHex: '#e09f3e', extraCost: { scrap: 2 } },
      { prefix: 'Brass Colonnade', material: 'brass', accentHex: '#d8a642', trimHex: '#6c4b1c', extraCost: { metal: 1 } },
    ],
    forms: [
      { label: 'Support Column', archetype: 'column_pillar', baseCost: { wood: 1 }, blurb: 'Tall vertical support column for multi-story roofs.' },
      { label: 'Grand Archway Span', archetype: 'arch_span', baseCost: { wood: 2 }, blurb: 'Vaulted architectural arch framing courtyards and halls.' },
      { label: 'Corner Buttress', archetype: 'column_pillar', baseCost: { wood: 1, stone: 1 }, blurb: 'Heavy diagonal-braced corner pillar for fortresses.' },
      { label: 'Garden Pergola Beam', archetype: 'arch_span', baseCost: { wood: 2, leaf: 1 }, blurb: 'Open overhead beam span ideal for vine-draped patios.' },
    ],
  },
  {
    category: 'Towers',
    styles: [
      { prefix: 'Lookout Timber', material: 'wood', accentHex: '#be894e', trimHex: '#734a24', extraCost: { wood: 2 } },
      { prefix: 'Beacon Stone', material: 'stone', accentHex: '#9aa4ac', trimHex: '#ffd166', extraCost: { stone: 2 } },
      { prefix: 'Harbor Iron', material: 'iron', accentHex: '#5e6f7d', trimHex: '#72efdd', extraCost: { scrap: 2 } },
      { prefix: 'Lighthouse Brass', material: 'brass', accentHex: '#e2b146', trimHex: '#ff9f1c', extraCost: { copper_wire: 1 } },
      { prefix: 'Ancient Spire', material: 'copper', accentHex: '#49a690', trimHex: '#72efdd', extraCost: { sonar_crystal: 1 } },
    ],
    forms: [
      { label: 'Watchtower Frame', archetype: 'watch_tower', baseCost: { wood: 3, rope: 1 }, walkableFloor: true, blurb: 'Elevated 4-post sentry deck scanning the horizon.' },
      { label: 'Beacon Lantern Spire', archetype: 'beacon_spire', baseCost: { wood: 2, scrap: 1 }, emitsLight: true, blurb: 'Glowing coastal beacon visible for miles across the sea.' },
      { label: 'Crow Nest Platform', archetype: 'watch_tower', baseCost: { wood: 3 }, walkableFloor: true, blurb: 'Railed high-altitude sniper and scout perch.' },
      { label: 'Signal Relay Pylon', archetype: 'beacon_spire', baseCost: { scrap: 2, copper_wire: 1 }, emitsLight: true, blurb: 'Tall illuminated mast crowning island headquarters.' },
    ],
  },
  {
    category: 'Defenses',
    styles: [
      { prefix: 'Spiked Oak', material: 'darkWood', accentHex: '#7a4f2c', trimHex: '#d62828', extraCost: { wood: 2 } },
      { prefix: 'Sandbag', material: 'wood', accentHex: '#d6c192', trimHex: '#7f6d4c', extraCost: { coral_sand: 1 } },
      { prefix: 'Ironclad', material: 'iron', accentHex: '#576570', trimHex: '#ef476f', extraCost: { scrap: 2 } },
      { prefix: 'Bastion Stone', material: 'stone', accentHex: '#8c969e', trimHex: '#545d63', extraCost: { stone: 2 } },
      { prefix: 'Naval Brass', material: 'brass', accentHex: '#d9a441', trimHex: '#495867', extraCost: { metal: 1 } },
    ],
    forms: [
      { label: 'Coastal Barricade', archetype: 'barricade', baseCost: { wood: 2 }, solidWall: true, blurb: 'Angled chest-high cover shielding defenders from gunfire.' },
      { label: 'Cannon Embrasure', archetype: 'embrasure', baseCost: { wood: 2, stone: 1 }, solidWall: true, blurb: 'Armored firing port wall tailored for cannons and rifles.' },
      { label: 'Anti-Shark Palisade', archetype: 'barricade', baseCost: { wood: 2, rope: 1 }, solidWall: true, blurb: 'Sharpened perimeter stakes guarding beaches and hulls.' },
      { label: 'Turret Shield Wall', archetype: 'embrasure', baseCost: { scrap: 2, wood: 1 }, solidWall: true, blurb: 'Slotted steel bunker front protecting rooftop batteries.' },
    ],
  },
  {
    category: 'Utilities',
    styles: [
      { prefix: 'Marine Solar', material: 'iron', accentHex: '#219ebc', trimHex: '#ffd166', extraCost: { plastic: 2 } },
      { prefix: 'Wind Power', material: 'copper', accentHex: '#52b788', trimHex: '#f4f9fc', extraCost: { copper_wire: 1 } },
      { prefix: 'Heavy Timber', material: 'wood', accentHex: '#b98249', trimHex: '#6e4926', extraCost: { wood: 2 } },
      { prefix: 'Industrial Steel', material: 'iron', accentHex: '#6c7a86', trimHex: '#f77f00', extraCost: { scrap: 2 } },
      { prefix: 'Crystal Tech', material: 'brass', accentHex: '#72efdd', trimHex: '#d8a642', extraCost: { sonar_crystal: 1 } },
    ],
    forms: [
      { label: 'Power Generator Rig', archetype: 'utility_tower', baseCost: { scrap: 2, copper_wire: 1 }, emitsLight: true, blurb: 'Base utility module powering lights, workshops, and beacons.' },
      { label: 'Elevated Water Tank', archetype: 'utility_tower', baseCost: { wood: 2, plastic: 2 }, blurb: 'Pressurized rainwater cistern supplying island bases.' },
      { label: 'Harbor Cargo Crane', archetype: 'beacon_spire', baseCost: { wood: 2, rope: 2, scrap: 1 }, blurb: 'Tall dockside loading crane for raft-to-island supply runs.' },
      { label: 'Beacon Floodlight', archetype: 'beacon_spire', baseCost: { scrap: 1, battery_cell: 1 }, emitsLight: true, blurb: 'High-output tower lamp lighting up base yards at night.' },
    ],
  },
];

export const BASE_ELEMENTS: BaseElementDef[] = [];
export const BASE_ELEMENT_MAP: Record<string, BaseElementDef> = {};

let elemCounter = 1;
for (const spec of ELEMENT_SPECS) {
  for (const style of spec.styles) {
    for (const form of spec.forms) {
      const id = `elem_${String(elemCounter).padStart(3, '0')}`;
      const mergedCost: Record<string, number> = { ...form.baseCost };
      for (const [k, v] of Object.entries(style.extraCost)) {
        mergedCost[k] = (mergedCost[k] || 0) + v;
      }
      const def: BaseElementDef = {
        id,
        index: elemCounter,
        name: `${style.prefix} ${form.label}`,
        category: spec.category,
        description: form.blurb,
        archetype: form.archetype,
        material: style.material,
        accentHex: style.accentHex,
        trimHex: style.trimHex,
        cost: mergedCost,
        walkableFloor: form.walkableFloor,
        solidWall: form.solidWall,
        emitsLight: form.emitsLight,
      };
      BASE_ELEMENTS.push(def);
      BASE_ELEMENT_MAP[id] = def;
      elemCounter++;
    }
  }
}

const elemMatCache = new Map<string, THREE.MeshStandardMaterial>();
function getCachedElemMat(hex: string, roughness = 0.65, metalness = 0.14, emissive = false): THREE.MeshStandardMaterial {
  const key = `${hex}_${roughness}_${metalness}_${emissive ? 1 : 0}`;
  let m = elemMatCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color: new THREE.Color(hex),
      roughness,
      metalness,
      emissive: emissive ? new THREE.Color(hex) : new THREE.Color(0x000000),
      emissiveIntensity: emissive ? 1.45 : 0,
    });
    elemMatCache.set(key, m);
  }
  return m;
}

function getBaseMat(kind: BaseElementMaterial, mats: ProceduralMaterialBank): THREE.Material {
  switch (kind) {
    case 'darkWood':
      return mats.darkWood;
    case 'stone':
      return mats.stoneBrick;
    case 'iron':
      return mats.iron;
    case 'brass':
      return mats.brass;
    case 'copper':
      return mats.verdigrisCopper;
    case 'shingle':
      return mats.roofShingle;
    default:
      return mats.raftPlank;
  }
}

function addPart(
  g: THREE.Group,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}

export function buildBaseElementMesh(elementId: string, mats: ProceduralMaterialBank): THREE.Group {
  const def = BASE_ELEMENT_MAP[elementId] ?? BASE_ELEMENTS[0];
  const g = new THREE.Group();
  const baseMat = getBaseMat(def.material, mats);
  const accentMat = getCachedElemMat(def.accentHex, 0.58, def.material === 'iron' || def.material === 'brass' ? 0.45 : 0.12);
  const trimMat = getCachedElemMat(def.trimHex, 0.52, 0.25);
  const glowMat = getCachedElemMat(def.accentHex, 0.25, 0.05, true);

  switch (def.archetype) {
    case 'deck_slab': {
      addPart(g, new THREE.BoxGeometry(2.5, 0.28, 2.5), baseMat, 0, 0.14, 0);
      addPart(g, new THREE.BoxGeometry(2.54, 0.1, 0.14), trimMat, 0, 0.24, 1.2);
      addPart(g, new THREE.BoxGeometry(2.54, 0.1, 0.14), trimMat, 0, 0.24, -1.2);
      addPart(g, new THREE.BoxGeometry(2.1, 0.04, 2.1), accentMat, 0, 0.29, 0);
      break;
    }
    case 'pier_platform': {
      addPart(g, new THREE.BoxGeometry(2.5, 0.24, 2.5), baseMat, 0, 0.16, 0);
      addPart(g, new THREE.BoxGeometry(2.56, 0.12, 0.16), trimMat, 0, 0.2, 1.18);
      addPart(g, new THREE.BoxGeometry(2.56, 0.12, 0.16), trimMat, 0, 0.2, -1.18);
      for (const sx of [-1.05, 1.05]) {
        for (const sz of [-1.05, 1.05]) {
          addPart(g, new THREE.CylinderGeometry(0.14, 0.16, 2.6, 8), mats.darkWood, sx, -1.12, sz);
        }
      }
      break;
    }
    case 'solid_wall': {
      addPart(g, new THREE.BoxGeometry(2.5, 2.75, 0.28), baseMat, 0, 1.375, -1.11);
      addPart(g, new THREE.BoxGeometry(2.54, 0.22, 0.34), trimMat, 0, 0.12, -1.11);
      addPart(g, new THREE.BoxGeometry(2.54, 0.2, 0.34), trimMat, 0, 2.68, -1.11);
      addPart(g, new THREE.BoxGeometry(0.22, 2.76, 0.34), accentMat, -1.15, 1.38, -1.11);
      addPart(g, new THREE.BoxGeometry(0.22, 2.76, 0.34), accentMat, 1.15, 1.38, -1.11);
      break;
    }
    case 'battlement_wall': {
      addPart(g, new THREE.BoxGeometry(2.5, 2.35, 0.36), baseMat, 0, 1.175, -1.07);
      addPart(g, new THREE.BoxGeometry(2.56, 0.24, 0.42), trimMat, 0, 0.14, -1.07);
      for (const mx of [-0.95, 0, 0.95]) {
        addPart(g, new THREE.BoxGeometry(0.56, 0.52, 0.4), accentMat, mx, 2.58, -1.07);
      }
      break;
    }
    case 'window_wall': {
      addPart(g, new THREE.BoxGeometry(2.5, 0.92, 0.28), baseMat, 0, 0.46, -1.11);
      addPart(g, new THREE.BoxGeometry(2.5, 0.56, 0.28), baseMat, 0, 2.48, -1.11);
      addPart(g, new THREE.BoxGeometry(0.56, 1.32, 0.28), baseMat, -0.97, 1.56, -1.11);
      addPart(g, new THREE.BoxGeometry(0.56, 1.32, 0.28), baseMat, 0.97, 1.56, -1.11);
      addPart(g, new THREE.BoxGeometry(1.48, 0.12, 0.38), trimMat, 0, 0.94, -1.11);
      addPart(g, new THREE.BoxGeometry(1.48, 0.12, 0.38), trimMat, 0, 2.18, -1.11);
      addPart(g, new THREE.BoxGeometry(0.08, 1.24, 0.14), accentMat, 0, 1.56, -1.11);
      addPart(g, new THREE.BoxGeometry(1.36, 0.08, 0.14), accentMat, 0, 1.56, -1.11);
      break;
    }
    case 'balcony_wall': {
      addPart(g, new THREE.BoxGeometry(2.5, 0.22, 0.95), baseMat, 0, 0.11, -1.32);
      addPart(g, new THREE.BoxGeometry(2.5, 0.12, 0.14), trimMat, 0, 1.05, -1.72);
      for (let i = -2; i <= 2; i++) {
        addPart(g, new THREE.BoxGeometry(0.11, 0.96, 0.11), accentMat, i * 0.54, 0.56, -1.72);
      }
      addPart(g, new THREE.BoxGeometry(0.24, 2.75, 0.24), trimMat, -1.14, 1.375, -1.12);
      addPart(g, new THREE.BoxGeometry(0.24, 2.75, 0.24), trimMat, 1.14, 1.375, -1.12);
      addPart(g, new THREE.BoxGeometry(2.5, 0.24, 0.28), trimMat, 0, 2.66, -1.12);
      break;
    }
    case 'door_frame': {
      addPart(g, new THREE.BoxGeometry(0.62, 2.75, 0.28), baseMat, -0.94, 1.375, -1.11);
      addPart(g, new THREE.BoxGeometry(0.62, 2.75, 0.28), baseMat, 0.94, 1.375, -1.11);
      addPart(g, new THREE.BoxGeometry(2.5, 0.52, 0.3), baseMat, 0, 2.5, -1.11);
      addPart(g, new THREE.BoxGeometry(0.14, 2.26, 0.36), trimMat, -0.62, 1.14, -1.11);
      addPart(g, new THREE.BoxGeometry(0.14, 2.26, 0.36), trimMat, 0.62, 1.14, -1.11);
      addPart(g, new THREE.BoxGeometry(1.42, 0.16, 0.38), accentMat, 0, 2.24, -1.11);
      break;
    }
    case 'double_gate': {
      addPart(g, new THREE.BoxGeometry(0.38, 2.8, 0.36), baseMat, -1.06, 1.4, -1.08);
      addPart(g, new THREE.BoxGeometry(0.38, 2.8, 0.36), baseMat, 1.06, 1.4, -1.08);
      addPart(g, new THREE.BoxGeometry(2.52, 0.44, 0.4), trimMat, 0, 2.62, -1.08);
      addPart(g, new THREE.BoxGeometry(0.54, 0.34, 0.44), accentMat, 0, 2.66, -1.08);
      // Half-open gate wings angled outward so player walks right through
      addPart(g, new THREE.BoxGeometry(0.75, 2.1, 0.12), accentMat, -0.82, 1.08, -0.78, 0, 0.65);
      addPart(g, new THREE.BoxGeometry(0.75, 2.1, 0.12), accentMat, 0.82, 1.08, -0.78, 0, -0.65);
      break;
    }
    case 'pitched_roof': {
      addPart(g, new THREE.BoxGeometry(2.56, 0.18, 2.56), baseMat, 0, 0.09, 0);
      addPart(g, new THREE.BoxGeometry(2.62, 0.18, 1.62), accentMat, 0, 0.62, -0.64, 0.54);
      addPart(g, new THREE.BoxGeometry(2.62, 0.18, 1.62), accentMat, 0, 0.62, 0.64, -0.54);
      addPart(g, new THREE.BoxGeometry(2.68, 0.18, 0.22), trimMat, 0, 1.12, 0);
      break;
    }
    case 'flat_roof': {
      addPart(g, new THREE.BoxGeometry(2.54, 0.24, 2.54), baseMat, 0, 0.12, 0);
      addPart(g, new THREE.BoxGeometry(2.58, 0.16, 0.14), trimMat, 0, 0.28, 1.2);
      addPart(g, new THREE.BoxGeometry(2.58, 0.16, 0.14), trimMat, 0, 0.28, -1.2);
      addPart(g, new THREE.BoxGeometry(2.14, 0.06, 2.14), accentMat, 0, 0.26, 0);
      break;
    }
    case 'dome_roof': {
      addPart(g, new THREE.BoxGeometry(2.5, 0.22, 2.5), baseMat, 0, 0.11, 0);
      addPart(g, new THREE.CylinderGeometry(1.08, 1.18, 0.35, 12), trimMat, 0, 0.36, 0);
      addPart(g, new THREE.SphereGeometry(1.06, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), accentMat, 0, 0.52, 0);
      addPart(g, new THREE.CylinderGeometry(0.06, 0.1, 0.55, 8), mats.brass, 0, 1.76, 0);
      break;
    }
    case 'stair_flight': {
      const steps = 8;
      for (let i = 0; i < steps; i++) {
        const t = i / steps;
        addPart(
          g,
          new THREE.BoxGeometry(2.26, 0.24, 0.36),
          i % 2 === 0 ? baseMat : accentMat,
          0,
          0.14 + t * 2.52,
          1.08 - t * 2.16,
        );
      }
      addPart(g, new THREE.BoxGeometry(0.14, 0.16, 3.45), trimMat, -1.14, 1.38, 0, 0.85);
      addPart(g, new THREE.BoxGeometry(0.14, 0.16, 3.45), trimMat, 1.14, 1.38, 0, 0.85);
      break;
    }
    case 'bridge_walkway': {
      addPart(g, new THREE.BoxGeometry(2.5, 0.22, 2.5), baseMat, 0, 0.12, 0);
      for (const sx of [-1.14, 1.14]) {
        addPart(g, new THREE.BoxGeometry(0.12, 0.1, 2.5), trimMat, sx, 1.02, 0);
        addPart(g, new THREE.BoxGeometry(0.12, 0.96, 0.12), accentMat, sx, 0.54, -1.05);
        addPart(g, new THREE.BoxGeometry(0.12, 0.96, 0.12), accentMat, sx, 0.54, 1.05);
      }
      break;
    }
    case 'column_pillar': {
      addPart(g, new THREE.BoxGeometry(0.56, 0.24, 0.56), trimMat, 0, 0.12, 0);
      addPart(g, new THREE.CylinderGeometry(0.22, 0.25, 2.45, 10), baseMat, 0, 1.4, 0);
      addPart(g, new THREE.BoxGeometry(0.58, 0.24, 0.58), accentMat, 0, 2.66, 0);
      break;
    }
    case 'arch_span': {
      addPart(g, new THREE.BoxGeometry(0.32, 2.75, 0.34), baseMat, -1.08, 1.375, 0);
      addPart(g, new THREE.BoxGeometry(0.32, 2.75, 0.34), baseMat, 1.08, 1.375, 0);
      addPart(g, new THREE.BoxGeometry(2.5, 0.26, 0.38), trimMat, 0, 2.66, 0);
      addPart(g, new THREE.BoxGeometry(0.75, 0.18, 0.28), accentMat, -0.78, 2.34, 0, 0, 0, 0.58);
      addPart(g, new THREE.BoxGeometry(0.75, 0.18, 0.28), accentMat, 0.78, 2.34, 0, 0, 0, -0.58);
      break;
    }
    case 'watch_tower': {
      for (const sx of [-1.04, 1.04]) {
        for (const sz of [-1.04, 1.04]) {
          addPart(g, new THREE.BoxGeometry(0.22, 2.85, 0.22), baseMat, sx, 1.425, sz);
        }
      }
      addPart(g, new THREE.BoxGeometry(2.45, 0.22, 2.45), accentMat, 0, 2.75, 0);
      addPart(g, new THREE.BoxGeometry(2.45, 0.12, 0.12), trimMat, 0, 3.65, 1.15);
      addPart(g, new THREE.BoxGeometry(2.45, 0.12, 0.12), trimMat, 0, 3.65, -1.15);
      addPart(g, new THREE.BoxGeometry(0.12, 0.12, 2.45), trimMat, 1.15, 3.65, 0);
      addPart(g, new THREE.BoxGeometry(0.12, 0.12, 2.45), trimMat, -1.15, 3.65, 0);
      break;
    }
    case 'beacon_spire': {
      addPart(g, new THREE.BoxGeometry(1.15, 0.42, 1.15), baseMat, 0, 0.21, 0);
      addPart(g, new THREE.CylinderGeometry(0.14, 0.28, 3.1, 8), trimMat, 0, 1.85, 0);
      addPart(g, new THREE.CylinderGeometry(0.42, 0.34, 0.22, 8), baseMat, 0, 3.45, 0);
      addPart(g, new THREE.OctahedronGeometry(0.36, 0), def.emitsLight ? glowMat : accentMat, 0, 3.88, 0);
      break;
    }
    case 'barricade': {
      addPart(g, new THREE.BoxGeometry(2.4, 0.96, 0.44), baseMat, 0, 0.48, -0.95);
      addPart(g, new THREE.BoxGeometry(2.46, 0.16, 0.5), trimMat, 0, 0.96, -0.95);
      for (let i = -2; i <= 2; i++) {
        addPart(g, new THREE.ConeGeometry(0.11, 0.62, 6), accentMat, i * 0.48, 1.22, -0.82, 0.48);
      }
      break;
    }
    case 'embrasure': {
      addPart(g, new THREE.BoxGeometry(2.5, 1.05, 0.38), baseMat, 0, 0.525, -1.06);
      addPart(g, new THREE.BoxGeometry(0.68, 1.45, 0.38), baseMat, -0.91, 1.78, -1.06);
      addPart(g, new THREE.BoxGeometry(0.68, 1.45, 0.38), baseMat, 0.91, 1.78, -1.06);
      addPart(g, new THREE.BoxGeometry(2.54, 0.32, 0.44), trimMat, 0, 2.6, -1.06);
      addPart(g, new THREE.BoxGeometry(1.26, 0.14, 0.46), accentMat, 0, 1.08, -1.06);
      break;
    }
    case 'utility_tower': {
      addPart(g, new THREE.BoxGeometry(1.85, 0.32, 1.85), baseMat, 0, 0.16, 0);
      addPart(g, new THREE.CylinderGeometry(0.64, 0.72, 1.65, 12), accentMat, 0, 1.15, 0);
      addPart(g, new THREE.CylinderGeometry(0.74, 0.74, 0.16, 12), trimMat, 0, 2.02, 0);
      addPart(g, new THREE.BoxGeometry(0.38, 0.46, 0.24), def.emitsLight ? glowMat : trimMat, 0, 1.2, 0.72);
      addPart(g, new THREE.CylinderGeometry(0.06, 0.06, 0.95, 6), mats.brass, 0.48, 2.45, -0.2);
      break;
    }
  }

  return g;
}
