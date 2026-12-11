import * as THREE from 'three';
import type { ProceduralMaterialBank } from './textures';

export type RaftPropCategory =
  | 'Maritime'
  | 'Tavern'
  | 'Cabin'
  | 'Lighting'
  | 'Botanical'
  | 'Tech'
  | 'Treasure'
  | 'Workshop'
  | 'Statues'
  | 'Leisure';

export const RAFT_PROP_CATEGORIES: RaftPropCategory[] = [
  'Maritime',
  'Tavern',
  'Cabin',
  'Lighting',
  'Botanical',
  'Tech',
  'Treasure',
  'Workshop',
  'Statues',
  'Leisure',
];

export type PropArchetype =
  | 'bell_stand'
  | 'compass_pedestal'
  | 'life_ring_post'
  | 'spyglass_tripod'
  | 'barrel_cluster'
  | 'dining_table'
  | 'bar_counter'
  | 'stool_chair'
  | 'bookshelf'
  | 'bunk_bed'
  | 'writing_desk'
  | 'wardrobe'
  | 'floor_rug'
  | 'lantern_post'
  | 'tiki_torch'
  | 'brazier_stand'
  | 'potted_palm'
  | 'herb_planter'
  | 'coral_terrarium'
  | 'sonar_console'
  | 'battery_rack'
  | 'solar_panel'
  | 'treasure_pile'
  | 'weapon_rack'
  | 'anvil_bench'
  | 'tool_cabinet'
  | 'statue_plinth'
  | 'beach_umbrella'
  | 'sun_lounger'
  | 'music_stand';

export type PropFinish =
  | 'wood'
  | 'darkWood'
  | 'metal'
  | 'brass'
  | 'copper'
  | 'stone'
  | 'shingle';

export interface RaftPropDef {
  id: string;
  index: number; // 1..500
  name: string;
  category: RaftPropCategory;
  description: string;
  archetype: PropArchetype;
  finish: PropFinish;
  accentHex: string;
  secondaryHex: string;
  scale: number;
  cost: Record<string, number>;
  emitsLight?: boolean;
}

interface CategorySpec {
  category: RaftPropCategory;
  adjectives: string[];
  nouns: Array<{
    label: string;
    archetype: PropArchetype;
    finish: PropFinish;
    cost: Record<string, number>;
    emitsLight?: boolean;
    blurb: string;
  }>;
  accents: string[];
  secondaries: string[];
}

const CATEGORY_SPECS: CategorySpec[] = [
  {
    category: 'Maritime',
    adjectives: ['Admiral', 'Clipper', 'Harbor', 'Gilded', 'Weathered', 'Coral', 'Stormborn', 'Voyager', 'Driftwood', 'Corsair'],
    nouns: [
      { label: 'Ship Bell', archetype: 'bell_stand', finish: 'brass', cost: { wood: 2, scrap: 1 }, blurb: 'Polished deck bell mounted in an oak yoke.' },
      { label: 'Binnacle Compass', archetype: 'compass_pedestal', finish: 'copper', cost: { wood: 2, copper_wire: 1 }, blurb: 'Nautical brass compass housing for open-sea bearings.' },
      { label: 'Life Buoy Post', archetype: 'life_ring_post', finish: 'wood', cost: { wood: 1, rope: 1, plastic: 1 }, blurb: 'Sturdy timber mooring post with canvas rescue ring.' },
      { label: 'Spyglass Tripod', archetype: 'spyglass_tripod', finish: 'brass', cost: { wood: 2, scrap: 1 }, blurb: 'Mounted brass lookout telescope for scanning the horizon.' },
      { label: 'Rope Capstan', archetype: 'barrel_cluster', finish: 'darkWood', cost: { wood: 2, rope: 2 }, blurb: 'Heavy hawser winch coiled with braided deck line.' },
    ],
    accents: ['#e63946', '#1d4e89', '#f4c063', '#2a9d8f', '#e76f51', '#48cae4', '#9b2226', '#38b000', '#d4a359', '#64dfdf'],
    secondaries: ['#f1faee', '#ffe8c2', '#cbd5e1', '#ffd166', '#90e0ef'],
  },
  {
    category: 'Tavern',
    adjectives: ['Oak', 'Spiced', 'Smuggler', 'Seaside', 'Golden', 'Rustic', 'Portside', 'Buccaneer', 'Maple', 'Captain'],
    nouns: [
      { label: 'Rum Cask Stack', archetype: 'barrel_cluster', finish: 'wood', cost: { wood: 2, scrap: 1 }, blurb: 'Banded oak casks stowed neatly for long ocean crossings.' },
      { label: 'Galley Counter', archetype: 'bar_counter', finish: 'darkWood', cost: { wood: 3, rope: 1 }, blurb: 'Wide timber serving counter stocked with mugs and jars.' },
      { label: 'Feast Table', archetype: 'dining_table', finish: 'wood', cost: { wood: 3 }, blurb: 'Sturdy maritime dining table for crew meals.' },
      { label: 'Tavern Stool', archetype: 'stool_chair', finish: 'darkWood', cost: { wood: 2 }, blurb: 'Turned wooden seat bolted securely against ocean swells.' },
      { label: 'Spice & Bottle Rack', archetype: 'bookshelf', finish: 'wood', cost: { wood: 2, plastic: 1 }, blurb: 'Tiered galley cabinet holding sea salts, oils, and bottles.' },
    ],
    accents: ['#c84b31', '#e09f3e', '#52b788', '#3a86ff', '#9e2a2b', '#e76f51', '#b5838d', '#2a9d8f', '#d97706', '#6d597a'],
    secondaries: ['#f6ecd9', '#ffd166', '#d8f3dc', '#e2e8f0', '#fde68a'],
  },
  {
    category: 'Cabin',
    adjectives: ['Mahogany', 'Cozy', 'Teak', 'Navigator', 'Royal', 'Bamboo', 'Sunlit', 'Velvet', 'Coastal', 'Quartermaster'],
    nouns: [
      { label: 'Bunk Bed', archetype: 'bunk_bed', finish: 'wood', cost: { wood: 3, leaf: 2 }, blurb: 'Framed sailor berth with woven mattress and pillow.' },
      { label: 'Chart Desk', archetype: 'writing_desk', finish: 'darkWood', cost: { wood: 3, rope: 1 }, blurb: 'Captain writing table with nautical scroll and inkwell.' },
      { label: 'Sea Wardrobe', archetype: 'wardrobe', finish: 'darkWood', cost: { wood: 3, scrap: 1 }, blurb: 'Tall paneled cabin locker for coats and voyaging gear.' },
      { label: 'Logbook Shelf', archetype: 'bookshelf', finish: 'wood', cost: { wood: 3 }, blurb: 'Timber bookcase filled with leather-bound ocean atlases.' },
      { label: 'Woven Deck Rug', archetype: 'floor_rug', finish: 'wood', cost: { leaf: 3, rope: 1 }, blurb: 'Patterned woven floor mat adding warmth to cabin decks.' },
    ],
    accents: ['#264653', '#b56576', '#c84b31', '#2a9d8f', '#e9c46a', '#457b9d', '#7f5539', '#606c38', '#9b2226', '#3d405b'],
    secondaries: ['#f4f1de', '#faedcd', '#e0fbfc', '#fefae0', '#ede0d4'],
  },
  {
    category: 'Lighting',
    adjectives: ['Amber', 'Harbor', 'Emerald', 'Starlight', 'Copper', 'Volcanic', 'Moonbeam', 'Tidepool', 'Sunburst', 'Beacon'],
    nouns: [
      { label: 'Deck Lamp Post', archetype: 'lantern_post', finish: 'metal', cost: { wood: 2, scrap: 1 }, emitsLight: true, blurb: 'Tall wrought-iron deck post with a glowing storm lantern.' },
      { label: 'Tiki Torch', archetype: 'tiki_torch', finish: 'wood', cost: { wood: 2, leaf: 1 }, emitsLight: true, blurb: 'Carved bamboo torch topped with a bright flame cup.' },
      { label: 'Fire Brazier', archetype: 'brazier_stand', finish: 'stone', cost: { stone: 2, scrap: 1 }, emitsLight: true, blurb: 'Stone-and-iron coal basin radiating warm night light.' },
      { label: 'Copper Beacon', archetype: 'lantern_post', finish: 'copper', cost: { copper_wire: 1, wood: 2 }, emitsLight: true, blurb: 'Verdigris maritime beacon guiding ships through sea fog.' },
      { label: 'Glow Crystal Pillar', archetype: 'brazier_stand', finish: 'brass', cost: { stone: 2, plastic: 1 }, emitsLight: true, blurb: 'Ornate brass column cradling a luminescent sea orb.' },
    ],
    accents: ['#ffbe0b', '#fb5607', '#4cc9f0', '#80ed99', '#ffd166', '#ff9f1c', '#72efdd', '#f72585', '#fef08a', '#38bdf8'],
    secondaries: ['#fff3b0', '#e0fbfc', '#fde68a', '#ffedd5', '#dcfce7'],
  },
  {
    category: 'Botanical',
    adjectives: ['Lagoon', 'Emerald', 'Bonsai', 'Tropical', 'Orchid', 'Mossy', 'Bamboo', 'Sunlit', 'Reef', 'Verdant'],
    nouns: [
      { label: 'Potted Palm', archetype: 'potted_palm', finish: 'stone', cost: { wood: 1, leaf: 3 }, blurb: 'Ornamental miniature island palm in a carved planter.' },
      { label: 'Herb Planter Box', archetype: 'herb_planter', finish: 'wood', cost: { wood: 2, leaf: 2 }, blurb: 'Raised cedar box bursting with coastal herbs and blooms.' },
      { label: 'Coral Terrarium', archetype: 'coral_terrarium', finish: 'copper', cost: { plastic: 2, stone: 1 }, blurb: 'Glass reef display preserving vivid ocean corals.' },
      { label: 'Zen Rock Garden', archetype: 'herb_planter', finish: 'stone', cost: { stone: 2, leaf: 1 }, blurb: 'Raked sand tray with sculpted island stones and moss.' },
      { label: 'Hanging Vine Stand', archetype: 'potted_palm', finish: 'wood', cost: { wood: 2, leaf: 2, rope: 1 }, blurb: 'Timber trellis draped with lush tropical sea vines.' },
    ],
    accents: ['#2d6a4f', '#52b788', '#ff5c8a', '#fb8500', '#40916c', '#95d5b2', '#f72585', '#8ac926', '#06d6a0', '#ffb703'],
    secondaries: ['#d8f3dc', '#b7e4c7', '#ffd6e0', '#fefae0', '#caf0f8'],
  },
  {
    category: 'Tech',
    adjectives: ['Deep-Sea', 'Aegis', 'Pulse', 'Quantum', 'Tidal', 'Solar', 'Vector', 'Nautilus', 'Signal', 'Horizon'],
    nouns: [
      { label: 'Sonar Console', archetype: 'sonar_console', finish: 'metal', cost: { circuit_board: 1, metal: 1 }, emitsLight: true, blurb: 'Compact hydrophone readout terminal with glowing scope.' },
      { label: 'Battery Bank', archetype: 'battery_rack', finish: 'metal', cost: { battery_cell: 1, scrap: 1 }, blurb: 'Reinforced rack of waterproof marine power cells.' },
      { label: 'Solar Collector', archetype: 'solar_panel', finish: 'copper', cost: { plastic: 2, copper_wire: 1 }, blurb: 'Angled photovoltaic deck array harvesting ocean sunlight.' },
      { label: 'Radio Transceiver', archetype: 'sonar_console', finish: 'copper', cost: { copper_wire: 1, scrap: 2 }, emitsLight: true, blurb: 'Shortwave brass-and-steel marine dispatch station.' },
      { label: 'Signal Relay Box', archetype: 'battery_rack', finish: 'brass', cost: { copper_wire: 1, plastic: 2 }, blurb: 'Weatherproof junction cabinet with indicator dials.' },
    ],
    accents: ['#00f5d4', '#38bdf8', '#22c55e', '#f59e0b', '#06b6d4', '#a3e635', '#f43f5e', '#60a5fa', '#34d399', '#fbbf24'],
    secondaries: ['#0f172a', '#1e293b', '#334155', '#164e63', '#14532d'],
  },
  {
    category: 'Treasure',
    adjectives: ['Sunken', 'Gilded', 'Cursed', 'Emerald', 'Ruby', 'Corsair', 'Royal', 'Abyssal', 'Pharaoh', 'Kraken'],
    nouns: [
      { label: 'Gold Hoard Chest', archetype: 'treasure_pile', finish: 'brass', cost: { wood: 2, scrap: 2 }, blurb: 'Open ironbound chest brimming with glittering doubloons.' },
      { label: 'Cutlass Weapon Rack', archetype: 'weapon_rack', finish: 'darkWood', cost: { wood: 2, metal: 1 }, blurb: 'Mounted deck armory rack displaying forged blades.' },
      { label: 'Jewel Pedestal', archetype: 'compass_pedestal', finish: 'stone', cost: { stone: 2, scrap: 1 }, blurb: 'Carved pedestal showcasing a prized ocean gemstone.' },
      { label: 'Cannonball Pyramid', archetype: 'treasure_pile', finish: 'metal', cost: { scrap: 2, stone: 1 }, blurb: 'Stacked heavy iron naval shot ready for broadsides.' },
      { label: 'Bounty Display Table', archetype: 'dining_table', finish: 'darkWood', cost: { wood: 2, rope: 1 }, blurb: 'Map-strewn pirate table pinned with sea charts and coins.' },
    ],
    accents: ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#f59e0b', '#c084fc', '#fb7185', '#2dd4bf', '#facc15', '#fb923c'],
    secondaries: ['#fef08a', '#fde68a', '#e2e8f0', '#a7f3d0', '#bae6fd'],
  },
  {
    category: 'Workshop',
    adjectives: ['Ironclad', 'Shipwright', 'Foundry', 'Heavy', 'Riveted', 'Forge', 'Rigger', 'Machinist', 'Steel', 'Artisan'],
    nouns: [
      { label: 'Anvil Block', archetype: 'anvil_bench', finish: 'metal', cost: { metal: 1, wood: 2 }, blurb: 'Solid forging anvil seated on a banded oak stump.' },
      { label: 'Tool Cabinet', archetype: 'tool_cabinet', finish: 'darkWood', cost: { wood: 2, scrap: 2 }, blurb: 'Multi-drawer craft chest organizing hammers and wrenches.' },
      { label: 'Supply Drum Stack', archetype: 'barrel_cluster', finish: 'metal', cost: { scrap: 2, plastic: 1 }, blurb: 'Painted industrial steel drums lashed together on deck.' },
      { label: 'Repair Workbench', archetype: 'writing_desk', finish: 'wood', cost: { wood: 3, scrap: 1 }, blurb: 'Heavy plank bench fitted with vise, plans, and nails.' },
      { label: 'Gear Press Rack', archetype: 'battery_rack', finish: 'copper', cost: { scrap: 2, metal: 1 }, blurb: 'Mechanical brass gear assembly for raft engineering.' },
    ],
    accents: ['#e76f51', '#f4a261', '#64748b', '#0ea5e9', '#eab308', '#dc2626', '#2563eb', '#16a34a', '#d97706', '#475569'],
    secondaries: ['#cbd5e1', '#94a3b8', '#fde68a', '#fed7aa', '#e2e8f0'],
  },
  {
    category: 'Statues',
    adjectives: ['Ancient', 'Marble', 'Bronze', 'Coral', 'Obsidian', 'Gilded', 'Poseidon', 'Tempest', 'Jade', 'Sovereign'],
    nouns: [
      { label: 'Trident Monument', archetype: 'statue_plinth', finish: 'stone', cost: { stone: 3, scrap: 1 }, blurb: 'Sculpted stone plinth crowned with an oceanic crest.' },
      { label: 'Sea Obelisk', archetype: 'statue_plinth', finish: 'copper', cost: { stone: 3, metal: 1 }, blurb: 'Engraved pillar honoring conquerors of the deep.' },
      { label: 'Golden Anchor Shrine', archetype: 'bell_stand', finish: 'brass', cost: { metal: 1, stone: 2 }, blurb: 'Ceremonial gilded anchor suspended within an arch.' },
      { label: 'Kraken Totem', archetype: 'statue_plinth', finish: 'darkWood', cost: { wood: 3, stone: 1 }, blurb: 'Carved maritime totem honoring sea leviathans.' },
      { label: 'Guardian Bust', archetype: 'compass_pedestal', finish: 'stone', cost: { stone: 3 }, blurb: 'Weathered temple bust recovered from sunken ruins.' },
    ],
    accents: ['#48cae4', '#ffd166', '#52b788', '#e07a5f', '#a78bfa', '#38bdf8', '#f59e0b', '#34d399', '#f472b6', '#94a3b8'],
    secondaries: ['#f8fafc', '#fef3c7', '#ccfbf1', '#e0f2fe', '#e2e8f0'],
  },
  {
    category: 'Leisure',
    adjectives: ['Sunset', 'Cabana', 'Lagoon', 'Resort', 'Palm', 'Breeze', 'Tiki', 'Surf', 'Island', 'Boardwalk'],
    nouns: [
      { label: 'Beach Umbrella', archetype: 'beach_umbrella', finish: 'wood', cost: { wood: 2, leaf: 2 }, blurb: 'Striped sunshade canopy for relaxing on open decks.' },
      { label: 'Sun Lounger', archetype: 'sun_lounger', finish: 'wood', cost: { wood: 2, leaf: 1, rope: 1 }, blurb: 'Reclining slatted deck chair with soft coastal cushion.' },
      { label: 'Tiki Drink Bar', archetype: 'bar_counter', finish: 'shingle', cost: { wood: 3, leaf: 2 }, blurb: 'Thatched tropical drink kiosk stocked with coconuts.' },
      { label: 'Acoustic Stage Stand', archetype: 'music_stand', finish: 'wood', cost: { wood: 2, rope: 1 }, blurb: 'Deckside sea-shanty instrument stand and stool.' },
      { label: 'Surf & Rod Rack', archetype: 'weapon_rack', finish: 'wood', cost: { wood: 2, plastic: 1 }, blurb: 'Coastal timber rack holding bright boards and rods.' },
    ],
    accents: ['#ff6b6b', '#4ecdc4', '#ffe66d', '#ff9f1c', '#2ec4b6', '#e71d36', '#3a86ff', '#fb5607', '#8338ec', '#06d6a0'],
    secondaries: ['#ffffff', '#fff8e7', '#e0fbfc', '#fef3c7', '#fce7f3'],
  },
];

export const RAFT_PROPS: RaftPropDef[] = (() => {
  const list: RaftPropDef[] = [];
  let idx = 1;
  for (const spec of CATEGORY_SPECS) {
    for (let a = 0; a < spec.adjectives.length; a++) {
      for (let n = 0; n < spec.nouns.length; n++) {
        const adj = spec.adjectives[a];
        const noun = spec.nouns[n];
        const id = `prop_${String(idx).padStart(3, '0')}`;
        const accentHex = spec.accents[(a + n * 2) % spec.accents.length];
        const secondaryHex = spec.secondaries[(a * 2 + n) % spec.secondaries.length];
        const scale = 0.88 + (((a * 7 + n * 3) % 5) * 0.06);
        list.push({
          id,
          index: idx,
          name: `${adj} ${noun.label}`,
          category: spec.category,
          description: noun.blurb,
          archetype: noun.archetype,
          finish: noun.finish,
          accentHex,
          secondaryHex,
          scale: Number(scale.toFixed(2)),
          cost: { ...noun.cost },
          emitsLight: noun.emitsLight,
        });
        idx++;
      }
    }
  }
  return list;
})();

export const RAFT_PROP_MAP: Record<string, RaftPropDef> = Object.fromEntries(
  RAFT_PROPS.map((p) => [p.id, p]),
);

// Shared material caches keyed by hex so placing dozens of props uses minimal GPU materials
const accentMatCache = new Map<string, THREE.MeshStandardMaterial>();
const glowMatCache = new Map<string, THREE.MeshStandardMaterial>();

function getAccentMat(hex: string, roughness = 0.55, metalness = 0.12): THREE.MeshStandardMaterial {
  const key = `${hex}_${roughness}_${metalness}`;
  let m = accentMatCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: hex, roughness, metalness });
    accentMatCache.set(key, m);
  }
  return m;
}

function getGlowMat(hex: string, intensity = 1.4): THREE.MeshStandardMaterial {
  const key = `${hex}_${intensity}`;
  let m = glowMatCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color: hex,
      emissive: hex,
      emissiveIntensity: intensity,
      roughness: 0.25,
      metalness: 0.1,
    });
    glowMatCache.set(key, m);
  }
  return m;
}

function pickFinishMat(finish: PropFinish, mats: ProceduralMaterialBank): THREE.Material {
  switch (finish) {
    case 'darkWood':
      return mats.darkWood;
    case 'metal':
      return mats.iron;
    case 'brass':
      return mats.brass;
    case 'copper':
      return mats.verdigrisCopper;
    case 'stone':
      return mats.stoneBrick;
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
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}

/**
 * Builds a composite 3-9 part 3D procedural prop mesh pivoted at bottom-center (y = 0)
 * for any of the 500 Raft Props.
 */
export function buildRaftPropMesh(propId: string, mats: ProceduralMaterialBank): THREE.Group {
  const def = RAFT_PROP_MAP[propId] || RAFT_PROPS[0];
  const g = new THREE.Group();
  const baseMat = pickFinishMat(def.finish, mats);
  const accentMat = getAccentMat(def.accentHex, 0.45, def.finish === 'metal' || def.finish === 'brass' ? 0.5 : 0.12);
  const secMat = getAccentMat(def.secondaryHex, 0.6, 0.08);
  const glowMat = getGlowMat(def.accentHex, 1.5);

  switch (def.archetype) {
    case 'bell_stand': {
      addPart(g, new THREE.BoxGeometry(0.95, 0.12, 0.62), baseMat, 0, 0.06, 0);
      addPart(g, new THREE.CylinderGeometry(0.06, 0.07, 1.25, 8), mats.darkWood, -0.34, 0.72, 0);
      addPart(g, new THREE.CylinderGeometry(0.06, 0.07, 1.25, 8), mats.darkWood, 0.34, 0.72, 0);
      addPart(g, new THREE.BoxGeometry(0.9, 0.1, 0.14), mats.darkWood, 0, 1.36, 0);
      addPart(g, new THREE.CylinderGeometry(0.14, 0.28, 0.44, 14), mats.brass, 0, 1.04, 0);
      addPart(g, new THREE.SphereGeometry(0.08, 8, 8), accentMat, 0, 0.78, 0);
      addPart(g, new THREE.TorusGeometry(0.27, 0.025, 6, 16), accentMat, 0, 0.83, 0, Math.PI / 2);
      break;
    }
    case 'compass_pedestal': {
      addPart(g, new THREE.CylinderGeometry(0.36, 0.44, 0.16, 10), baseMat, 0, 0.08, 0);
      addPart(g, new THREE.CylinderGeometry(0.18, 0.26, 0.92, 10), baseMat, 0, 0.62, 0);
      addPart(g, new THREE.CylinderGeometry(0.34, 0.24, 0.18, 12), mats.brass, 0, 1.15, 0);
      addPart(g, new THREE.SphereGeometry(0.22, 12, 10), accentMat, 0, 1.32, 0);
      addPart(g, new THREE.TorusGeometry(0.28, 0.03, 6, 18), secMat, 0, 1.32, 0, Math.PI / 3, 0.4);
      break;
    }
    case 'life_ring_post': {
      addPart(g, new THREE.BoxGeometry(0.55, 0.12, 0.55), mats.darkWood, 0, 0.06, 0);
      addPart(g, new THREE.CylinderGeometry(0.11, 0.13, 1.25, 10), baseMat, 0, 0.72, 0);
      addPart(g, new THREE.CylinderGeometry(0.16, 0.15, 0.09, 10), mats.brass, 0, 1.36, 0);
      addPart(g, new THREE.TorusGeometry(0.32, 0.09, 10, 18), accentMat, 0, 0.88, 0.16);
      addPart(g, new THREE.BoxGeometry(0.12, 0.2, 0.2), secMat, 0.31, 0.88, 0.16);
      addPart(g, new THREE.BoxGeometry(0.12, 0.2, 0.2), secMat, -0.31, 0.88, 0.16);
      break;
    }
    case 'spyglass_tripod': {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        addPart(g, new THREE.CylinderGeometry(0.03, 0.04, 1.32, 6), mats.darkWood, Math.cos(a) * 0.24, 0.62, Math.sin(a) * 0.24, Math.sin(a) * 0.28, 0, -Math.cos(a) * 0.28);
      }
      addPart(g, new THREE.CylinderGeometry(0.11, 0.11, 0.12, 10), mats.brass, 0, 1.26, 0);
      addPart(g, new THREE.CylinderGeometry(0.08, 0.12, 0.96, 12), baseMat, 0, 1.44, 0.06, Math.PI / 2 - 0.18);
      addPart(g, new THREE.CylinderGeometry(0.115, 0.115, 0.08, 12), accentMat, 0, 1.52, 0.5, Math.PI / 2 - 0.18);
      break;
    }
    case 'barrel_cluster': {
      const coords = [[-0.28, 0.42, 0.14], [0.28, 0.42, 0.14], [0, 0.42, -0.28]];
      for (const [bx, by, bz] of coords) {
        addPart(g, new THREE.CylinderGeometry(0.25, 0.27, 0.84, 12), baseMat, bx, by, bz);
        addPart(g, new THREE.TorusGeometry(0.265, 0.022, 6, 14), accentMat, bx, by + 0.22, bz, Math.PI / 2);
        addPart(g, new THREE.TorusGeometry(0.265, 0.022, 6, 14), mats.iron, bx, by - 0.22, bz, Math.PI / 2);
      }
      addPart(g, new THREE.CylinderGeometry(0.21, 0.22, 0.62, 10), secMat, 0, 1.12, 0);
      break;
    }
    case 'dining_table': {
      addPart(g, new THREE.BoxGeometry(1.45, 0.1, 0.92), baseMat, 0, 0.78, 0);
      for (const lx of [-0.58, 0.58]) {
        for (const lz of [-0.34, 0.34]) {
          addPart(g, new THREE.BoxGeometry(0.1, 0.76, 0.1), mats.darkWood, lx, 0.38, lz);
        }
      }
      addPart(g, new THREE.BoxGeometry(1.18, 0.025, 0.34), accentMat, 0, 0.84, 0);
      addPart(g, new THREE.CylinderGeometry(0.08, 0.09, 0.18, 8), secMat, -0.25, 0.92, 0.08);
      addPart(g, new THREE.CylinderGeometry(0.07, 0.08, 0.22, 8), mats.brass, 0.28, 0.94, -0.06);
      break;
    }
    case 'bar_counter': {
      addPart(g, new THREE.BoxGeometry(1.56, 0.96, 0.66), baseMat, 0, 0.48, 0);
      addPart(g, new THREE.BoxGeometry(1.68, 0.1, 0.78), mats.darkWood, 0, 1.0, 0);
      addPart(g, new THREE.BoxGeometry(1.46, 0.18, 0.06), accentMat, 0, 0.52, 0.34);
      addPart(g, new THREE.CylinderGeometry(0.055, 0.07, 0.24, 8), accentMat, -0.42, 1.17, 0);
      addPart(g, new THREE.CylinderGeometry(0.06, 0.06, 0.18, 8), secMat, 0.1, 1.14, 0.08);
      addPart(g, new THREE.CylinderGeometry(0.06, 0.07, 0.26, 8), mats.brass, 0.48, 1.18, -0.05);
      break;
    }
    case 'stool_chair': {
      addPart(g, new THREE.CylinderGeometry(0.3, 0.28, 0.09, 12), baseMat, 0, 0.56, 0);
      addPart(g, new THREE.CylinderGeometry(0.25, 0.25, 0.05, 12), accentMat, 0, 0.62, 0);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        addPart(g, new THREE.CylinderGeometry(0.035, 0.04, 0.56, 6), mats.darkWood, Math.cos(a) * 0.2, 0.28, Math.sin(a) * 0.2);
      }
      addPart(g, new THREE.TorusGeometry(0.2, 0.02, 6, 14), mats.brass, 0, 0.22, 0, Math.PI / 2);
      break;
    }
    case 'bookshelf': {
      addPart(g, new THREE.BoxGeometry(1.18, 1.66, 0.42), baseMat, 0, 0.83, 0);
      addPart(g, new THREE.BoxGeometry(1.26, 0.09, 0.48), mats.darkWood, 0, 1.68, 0);
      for (let row = 0; row < 3; row++) {
        const ry = 0.34 + row * 0.44;
        addPart(g, new THREE.BoxGeometry(1.06, 0.05, 0.38), mats.darkWood, 0, ry - 0.16, 0.04);
        for (let b = 0; b < 4; b++) {
          const bm = b % 2 === 0 ? accentMat : secMat;
          addPart(g, new THREE.BoxGeometry(0.18, 0.28 + (b % 2) * 0.05, 0.24), bm, -0.36 + b * 0.24, ry, 0.08);
        }
      }
      break;
    }
    case 'bunk_bed': {
      addPart(g, new THREE.BoxGeometry(1.05, 0.22, 1.72), baseMat, 0, 0.36, 0);
      addPart(g, new THREE.BoxGeometry(0.94, 0.16, 1.6), secMat, 0, 0.54, 0);
      addPart(g, new THREE.BoxGeometry(0.95, 0.14, 1.05), accentMat, 0, 0.58, 0.24);
      addPart(g, new THREE.BoxGeometry(0.62, 0.14, 0.34), mats.clothWeaveMap ? secMat : mats.sailCloth, 0, 0.66, -0.54);
      for (const lx of [-0.48, 0.48]) {
        for (const lz of [-0.8, 0.8]) {
          addPart(g, new THREE.BoxGeometry(0.1, 1.15, 0.1), mats.darkWood, lx, 0.58, lz);
        }
      }
      addPart(g, new THREE.BoxGeometry(1.04, 0.45, 0.08), baseMat, 0, 0.85, -0.82);
      break;
    }
    case 'writing_desk': {
      addPart(g, new THREE.BoxGeometry(1.36, 0.09, 0.78), baseMat, 0, 0.82, 0);
      addPart(g, new THREE.BoxGeometry(0.36, 0.78, 0.68), mats.darkWood, -0.46, 0.39, 0);
      addPart(g, new THREE.BoxGeometry(0.36, 0.78, 0.68), mats.darkWood, 0.46, 0.39, 0);
      addPart(g, new THREE.BoxGeometry(0.56, 0.02, 0.42), mats.blueprintPaper, 0, 0.875, 0);
      addPart(g, new THREE.CylinderGeometry(0.06, 0.07, 0.14, 8), accentMat, 0.42, 0.93, -0.18);
      addPart(g, new THREE.BoxGeometry(0.24, 0.08, 0.28), secMat, -0.42, 0.91, -0.14);
      break;
    }
    case 'wardrobe': {
      addPart(g, new THREE.BoxGeometry(1.08, 1.82, 0.56), baseMat, 0, 0.91, 0);
      addPart(g, new THREE.BoxGeometry(1.18, 0.12, 0.64), mats.darkWood, 0, 1.85, 0);
      addPart(g, new THREE.BoxGeometry(0.46, 1.54, 0.04), accentMat, -0.26, 0.92, 0.28);
      addPart(g, new THREE.BoxGeometry(0.46, 1.54, 0.04), accentMat, 0.26, 0.92, 0.28);
      addPart(g, new THREE.SphereGeometry(0.045, 8, 8), mats.brass, -0.07, 0.95, 0.33);
      addPart(g, new THREE.SphereGeometry(0.045, 8, 8), mats.brass, 0.07, 0.95, 0.33);
      break;
    }
    case 'floor_rug': {
      addPart(g, new THREE.BoxGeometry(1.65, 0.035, 1.15), accentMat, 0, 0.02, 0);
      addPart(g, new THREE.BoxGeometry(1.38, 0.04, 0.88), secMat, 0, 0.023, 0);
      addPart(g, new THREE.BoxGeometry(0.92, 0.045, 0.48), accentMat, 0, 0.026, 0);
      addPart(g, new THREE.BoxGeometry(0.36, 0.05, 0.36), mats.brass, 0, 0.028, 0, 0, Math.PI / 4, 0);
      break;
    }
    case 'lantern_post': {
      addPart(g, new THREE.CylinderGeometry(0.24, 0.32, 0.16, 8), baseMat, 0, 0.08, 0);
      addPart(g, new THREE.CylinderGeometry(0.055, 0.08, 1.75, 8), baseMat, 0, 1.0, 0);
      addPart(g, new THREE.BoxGeometry(0.42, 0.07, 0.07), baseMat, 0.18, 1.82, 0);
      addPart(g, new THREE.CylinderGeometry(0.14, 0.11, 0.3, 8), glowMat, 0.34, 1.62, 0);
      addPart(g, new THREE.ConeGeometry(0.19, 0.14, 8), mats.brass, 0.34, 1.82, 0);
      break;
    }
    case 'tiki_torch': {
      addPart(g, new THREE.CylinderGeometry(0.18, 0.24, 0.12, 8), mats.rock, 0, 0.06, 0);
      addPart(g, new THREE.CylinderGeometry(0.055, 0.07, 1.5, 8), baseMat, 0, 0.82, 0);
      addPart(g, new THREE.CylinderGeometry(0.16, 0.09, 0.32, 8), mats.darkWood, 0, 1.56, 0);
      addPart(g, new THREE.TorusGeometry(0.13, 0.025, 6, 12), mats.rope, 0, 1.52, 0, Math.PI / 2);
      addPart(g, new THREE.ConeGeometry(0.13, 0.3, 8), glowMat, 0, 1.84, 0);
      break;
    }
    case 'brazier_stand': {
      addPart(g, new THREE.CylinderGeometry(0.32, 0.4, 0.22, 8), baseMat, 0, 0.11, 0);
      addPart(g, new THREE.CylinderGeometry(0.16, 0.24, 0.62, 8), baseMat, 0, 0.52, 0);
      addPart(g, new THREE.CylinderGeometry(0.42, 0.24, 0.24, 10), mats.iron, 0, 0.92, 0);
      addPart(g, new THREE.DodecahedronGeometry(0.24, 0), glowMat, 0, 1.12, 0);
      addPart(g, new THREE.TorusGeometry(0.41, 0.03, 6, 16), mats.brass, 0, 1.03, 0, Math.PI / 2);
      break;
    }
    case 'potted_palm': {
      addPart(g, new THREE.CylinderGeometry(0.34, 0.24, 0.48, 10), baseMat, 0, 0.24, 0);
      addPart(g, new THREE.CylinderGeometry(0.3, 0.3, 0.05, 10), mats.darkWood, 0, 0.46, 0);
      addPart(g, new THREE.CylinderGeometry(0.06, 0.09, 0.85, 8), mats.raftPlank, 0, 0.85, 0);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        addPart(g, new THREE.BoxGeometry(0.18, 0.04, 0.68), accentMat, Math.cos(a) * 0.26, 1.28, Math.sin(a) * 0.26, 0.35, -a + Math.PI / 2, 0);
      }
      break;
    }
    case 'herb_planter': {
      addPart(g, new THREE.BoxGeometry(1.24, 0.44, 0.62), baseMat, 0, 0.22, 0);
      addPart(g, new THREE.BoxGeometry(1.12, 0.08, 0.5), mats.darkWood, 0, 0.42, 0);
      for (let i = -2; i <= 2; i++) {
        addPart(g, new THREE.DodecahedronGeometry(0.18, 0), accentMat, i * 0.22, 0.56 + (Math.abs(i) % 2) * 0.08, (i % 2) * 0.08);
        addPart(g, new THREE.SphereGeometry(0.065, 6, 6), secMat, i * 0.22, 0.72, (i % 2) * 0.08);
      }
      break;
    }
    case 'coral_terrarium': {
      addPart(g, new THREE.BoxGeometry(0.86, 0.36, 0.62), baseMat, 0, 0.18, 0);
      addPart(g, new THREE.BoxGeometry(0.76, 0.54, 0.52), mats.freshWater, 0, 0.63, 0);
      addPart(g, new THREE.ConeGeometry(0.12, 0.32, 6), accentMat, -0.18, 0.54, 0.04);
      addPart(g, new THREE.ConeGeometry(0.1, 0.26, 6), secMat, 0.16, 0.52, -0.06);
      addPart(g, new THREE.BoxGeometry(0.86, 0.06, 0.62), mats.brass, 0, 0.93, 0);
      break;
    }
    case 'sonar_console': {
      addPart(g, new THREE.BoxGeometry(1.1, 0.72, 0.66), baseMat, 0, 0.36, 0);
      addPart(g, new THREE.BoxGeometry(0.96, 0.58, 0.44), mats.iron, 0, 1.0, -0.08);
      addPart(g, new THREE.BoxGeometry(0.78, 0.42, 0.04), glowMat, 0, 1.02, 0.15);
      addPart(g, new THREE.BoxGeometry(0.88, 0.06, 0.24), secMat, 0, 0.75, 0.18, 0.22);
      addPart(g, new THREE.CylinderGeometry(0.03, 0.03, 0.45, 6), mats.brass, 0.38, 1.48, -0.12);
      break;
    }
    case 'battery_rack': {
      addPart(g, new THREE.BoxGeometry(1.06, 0.12, 0.62), baseMat, 0, 0.06, 0);
      addPart(g, new THREE.BoxGeometry(1.04, 1.12, 0.08), mats.iron, 0, 0.64, -0.24);
      for (let i = -1; i <= 1; i++) {
        addPart(g, new THREE.CylinderGeometry(0.13, 0.13, 0.76, 10), secMat, i * 0.3, 0.5, 0.04);
        addPart(g, new THREE.CylinderGeometry(0.09, 0.09, 0.1, 8), accentMat, i * 0.3, 0.92, 0.04);
      }
      addPart(g, new THREE.BoxGeometry(1.06, 0.09, 0.58), baseMat, 0, 1.2, 0);
      break;
    }
    case 'solar_panel': {
      addPart(g, new THREE.CylinderGeometry(0.28, 0.34, 0.12, 8), mats.iron, 0, 0.06, 0);
      addPart(g, new THREE.CylinderGeometry(0.08, 0.1, 0.75, 8), baseMat, 0, 0.46, 0);
      addPart(g, new THREE.BoxGeometry(1.36, 0.06, 0.92), mats.iron, 0, 0.94, 0, 0.42);
      addPart(g, new THREE.BoxGeometry(1.26, 0.07, 0.82), accentMat, 0, 0.955, 0, 0.42);
      addPart(g, new THREE.BoxGeometry(1.26, 0.076, 0.04), secMat, 0, 0.96, 0, 0.42);
      break;
    }
    case 'treasure_pile': {
      addPart(g, new THREE.BoxGeometry(0.96, 0.52, 0.64), mats.darkWood, 0, 0.26, 0);
      addPart(g, new THREE.BoxGeometry(0.98, 0.18, 0.66), mats.brass, 0, 0.64, -0.22, -0.65);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        addPart(g, new THREE.DodecahedronGeometry(0.14, 0), accentMat, Math.cos(a) * 0.24, 0.54 + (i % 2) * 0.08, Math.sin(a) * 0.16);
      }
      addPart(g, new THREE.OctahedronGeometry(0.16, 0), secMat, 0, 0.68, 0.02);
      break;
    }
    case 'weapon_rack': {
      addPart(g, new THREE.BoxGeometry(1.18, 0.14, 0.48), baseMat, 0, 0.07, 0);
      addPart(g, new THREE.BoxGeometry(0.1, 1.38, 0.12), baseMat, -0.5, 0.76, 0);
      addPart(g, new THREE.BoxGeometry(0.1, 1.38, 0.12), baseMat, 0.5, 0.76, 0);
      addPart(g, new THREE.BoxGeometry(1.12, 0.1, 0.14), mats.darkWood, 0, 1.1, 0);
      for (let i = -1; i <= 1; i++) {
        addPart(g, new THREE.BoxGeometry(0.1, 1.24, 0.04), i === 0 ? accentMat : secMat, i * 0.26, 0.76, 0.08, 0, 0, i * 0.06);
        addPart(g, new THREE.BoxGeometry(0.24, 0.05, 0.06), mats.brass, i * 0.26, 0.36, 0.08);
      }
      break;
    }
    case 'anvil_bench': {
      addPart(g, new THREE.CylinderGeometry(0.36, 0.42, 0.56, 10), mats.darkWood, 0, 0.28, 0);
      addPart(g, new THREE.BoxGeometry(0.46, 0.22, 0.32), baseMat, 0, 0.66, 0);
      addPart(g, new THREE.BoxGeometry(0.74, 0.22, 0.34), mats.iron, 0, 0.88, 0);
      addPart(g, new THREE.ConeGeometry(0.14, 0.36, 8), mats.iron, 0.48, 0.88, 0, 0, 0, -Math.PI / 2);
      addPart(g, new THREE.BoxGeometry(0.24, 0.08, 0.09), accentMat, -0.1, 1.03, 0, 0, 0.4);
      break;
    }
    case 'tool_cabinet': {
      addPart(g, new THREE.BoxGeometry(1.06, 1.18, 0.58), baseMat, 0, 0.59, 0);
      addPart(g, new THREE.BoxGeometry(1.14, 0.08, 0.64), mats.iron, 0, 1.22, 0);
      for (let r = 0; r < 3; r++) {
        addPart(g, new THREE.BoxGeometry(0.92, 0.26, 0.05), accentMat, 0, 0.26 + r * 0.34, 0.29);
        addPart(g, new THREE.BoxGeometry(0.28, 0.05, 0.07), mats.brass, 0, 0.26 + r * 0.34, 0.33);
      }
      break;
    }
    case 'statue_plinth': {
      addPart(g, new THREE.BoxGeometry(0.92, 0.24, 0.92), baseMat, 0, 0.12, 0);
      addPart(g, new THREE.BoxGeometry(0.68, 0.72, 0.68), baseMat, 0, 0.6, 0);
      addPart(g, new THREE.BoxGeometry(0.84, 0.12, 0.84), mats.brass, 0, 1.02, 0);
      addPart(g, new THREE.OctahedronGeometry(0.32, 0), accentMat, 0, 1.48, 0);
      addPart(g, new THREE.TorusGeometry(0.38, 0.035, 6, 18), secMat, 0, 1.48, 0, Math.PI / 4, 0.5);
      break;
    }
    case 'beach_umbrella': {
      addPart(g, new THREE.CylinderGeometry(0.26, 0.32, 0.12, 10), mats.rock, 0, 0.06, 0);
      addPart(g, new THREE.CylinderGeometry(0.05, 0.055, 1.95, 8), baseMat, 0, 1.04, 0);
      addPart(g, new THREE.ConeGeometry(1.18, 0.42, 8), accentMat, 0, 2.02, 0);
      addPart(g, new THREE.ConeGeometry(0.76, 0.32, 8), secMat, 0, 2.12, 0);
      addPart(g, new THREE.SphereGeometry(0.09, 8, 8), mats.brass, 0, 2.28, 0);
      break;
    }
    case 'sun_lounger': {
      addPart(g, new THREE.BoxGeometry(0.82, 0.12, 1.72), baseMat, 0, 0.34, 0);
      addPart(g, new THREE.BoxGeometry(0.74, 0.1, 1.15), accentMat, 0, 0.44, 0.24);
      addPart(g, new THREE.BoxGeometry(0.74, 0.1, 0.64), accentMat, 0, 0.64, -0.58, -0.58);
      addPart(g, new THREE.BoxGeometry(0.56, 0.1, 0.22), secMat, 0, 0.82, -0.74, -0.58);
      for (const lx of [-0.34, 0.34]) {
        for (const lz of [-0.72, 0.72]) {
          addPart(g, new THREE.BoxGeometry(0.08, 0.32, 0.08), mats.darkWood, lx, 0.16, lz);
        }
      }
      break;
    }
    case 'music_stand': {
      addPart(g, new THREE.CylinderGeometry(0.28, 0.34, 0.1, 10), mats.darkWood, 0, 0.05, 0);
      addPart(g, new THREE.CylinderGeometry(0.04, 0.05, 1.15, 8), mats.brass, 0, 0.62, 0);
      addPart(g, new THREE.BoxGeometry(0.58, 0.42, 0.05), baseMat, 0, 1.24, 0.04, -0.42);
      addPart(g, new THREE.BoxGeometry(0.46, 0.32, 0.03), secMat, 0, 1.26, 0.07, -0.42);
      addPart(g, new THREE.CylinderGeometry(0.18, 0.22, 0.08, 12), accentMat, -0.42, 0.44, 0.12, 0, 0, 0.2);
      addPart(g, new THREE.BoxGeometry(0.07, 0.68, 0.05), mats.darkWood, -0.48, 0.84, 0.12, 0, 0, 0.2);
      break;
    }
  }

  g.scale.setScalar(def.scale);
  return g;
}
