import * as THREE from 'three';
import type { IslandBiome, OceanMonumentKind } from './types';
import type { ProceduralMaterialBank } from './textures';
import type { IslandChestRecord, StructureBoxCollider, StructureFloorPad } from './models';
import { getMonumentPBRMaterials } from './monumentTextures';

export interface MonumentBossSpec {
  kind: OceanMonumentKind;
  monumentTitle: string;
  bossName: string;
  bossTitle: string;
  weakness: 'spear' | 'firearm' | 'blade';
  dropWeaponId: string;
  dropWeaponName: string;
  biome: IslandBiome;
  accentHex: number;
  glowHex: number;
  primaryHex: number;
  secondaryHex: number;
  projectileHex: number;
  baseHp: number;
  baseDamage: number;
  moveSpeed: number;
  scale: number;
  attackNames: [string, string, string];
}

export const MONUMENT_KINDS: OceanMonumentKind[] = [
  'sunken_citadel',
  'pirate_fortress',
  'obsidian_sanctum',
  'glacier_vault',
  'sky_lighthouse',
  'abyssal_cathedral',
];

export const MONUMENT_SPECS: Record<OceanMonumentKind, MonumentBossSpec> = {
  sunken_citadel: {
    kind: 'sunken_citadel',
    monumentTitle: 'Sunken Prismarine Citadel',
    bossName: 'Tidebound Warden',
    bossTitle: 'Ancient Citadel Sentinel',
    weakness: 'spear',
    dropWeaponId: 'tidebreaker_glaive',
    dropWeaponName: 'Tidebreaker Glaive',
    biome: 'ancient',
    accentHex: 0x2ec4b6,
    glowHex: 0x72efdd,
    primaryHex: 0x265c67,
    secondaryHex: 0x1b3f4a,
    projectileHex: 0x48cae4,
    baseHp: 620,
    baseDamage: 16,
    moveSpeed: 4.3,
    scale: 1.55,
    attackNames: ['Tidal Cleave', 'Prismarine Surge', 'Abyssal Lance Volley'],
  },
  pirate_fortress: {
    kind: 'pirate_fortress',
    monumentTitle: 'Corsair Dreadnought Fort',
    bossName: 'Dread Admiral Ironjaw',
    bossTitle: 'Fortress Warlord',
    weakness: 'firearm',
    dropWeaponId: 'broadside_handcannon',
    dropWeaponName: 'Broadside Handcannon',
    biome: 'pirate',
    accentHex: 0xd9483b,
    glowHex: 0xff9f1c,
    primaryHex: 0x5c4632,
    secondaryHex: 0x3b2c20,
    projectileHex: 0xff7b00,
    baseHp: 740,
    baseDamage: 19,
    moveSpeed: 4.5,
    scale: 1.5,
    attackNames: ['Ironjaw Broadside', 'Powder Keg Blast', 'Boarding Rampage'],
  },
  obsidian_sanctum: {
    kind: 'obsidian_sanctum',
    monumentTitle: 'Obsidian Volcano Spire',
    bossName: 'Cinderforge Colossus',
    bossTitle: 'Molten Sanctum Guardian',
    weakness: 'spear',
    dropWeaponId: 'magma_cleaver',
    dropWeaponName: 'Magmaforged Cleaver',
    biome: 'volcanic',
    accentHex: 0xff5a1f,
    glowHex: 0xffb703,
    primaryHex: 0x241c22,
    secondaryHex: 0x3d2428,
    projectileHex: 0xff4d00,
    baseHp: 820,
    baseDamage: 21,
    moveSpeed: 3.9,
    scale: 1.72,
    attackNames: ['Magma Slam', 'Cinder Nova', 'Volcanic Meteor Bolt'],
  },
  glacier_vault: {
    kind: 'glacier_vault',
    monumentTitle: 'Frostbound Glacier Vault',
    bossName: 'Frostfang Jarl',
    bossTitle: 'Rimeheart Sovereign',
    weakness: 'blade',
    dropWeaponId: 'frostbite_bow',
    dropWeaponName: 'Frostbite Recurve Bow',
    biome: 'frozen',
    accentHex: 0x74c7ec,
    glowHex: 0xcaf0f8,
    primaryHex: 0x4b7796,
    secondaryHex: 0x2c4b66,
    projectileHex: 0x90e0ef,
    baseHp: 680,
    baseDamage: 17,
    moveSpeed: 4.7,
    scale: 1.55,
    attackNames: ['Glacial Rend', 'Permafrost Barrage', 'Rime Nova'],
  },
  sky_lighthouse: {
    kind: 'sky_lighthouse',
    monumentTitle: 'Sunstone Colossus Lighthouse',
    bossName: 'Solaris Automaton',
    bossTitle: 'Gilded Beacon Warden',
    weakness: 'firearm',
    dropWeaponId: 'sunfire_lance',
    dropWeaponName: 'Sunfire Beacon Lance',
    biome: 'legendary',
    accentHex: 0xf4c063,
    glowHex: 0xfff3b0,
    primaryHex: 0xcab89d,
    secondaryHex: 0x8b7355,
    projectileHex: 0xffd166,
    baseHp: 780,
    baseDamage: 20,
    moveSpeed: 4.4,
    scale: 1.65,
    attackNames: ['Solar Beam', 'Gilded Whirlwind', 'Helios Radiance'],
  },
  abyssal_cathedral: {
    kind: 'abyssal_cathedral',
    monumentTitle: 'Abyssal Coral Cathedral',
    bossName: 'Abyssal Choir Archon',
    bossTitle: 'Sunken Nave High Wraith',
    weakness: 'blade',
    dropWeaponId: 'abyssal_stormblade',
    dropWeaponName: 'Abyssal Stormblade',
    biome: 'boss_atoll',
    accentHex: 0xa855f7,
    glowHex: 0x5eead4,
    primaryHex: 0x2d2346,
    secondaryHex: 0x1b1530,
    projectileHex: 0xc084fc,
    baseHp: 880,
    baseDamage: 22,
    moveSpeed: 5.0,
    scale: 1.6,
    attackNames: ['Void Tide Pulse', 'Choir Storm Volley', 'Abyssal Reap'],
  },
};

export interface MonumentDescriptor {
  id: string;
  cx: number;
  cz: number;
  x: number;
  z: number;
  rotY: number;
  radius: number;
  kind: OceanMonumentKind;
  name: string;
  seed: number;
  tier: number;
  level: number;
  bossName: string;
  bossTitle: string;
  dropWeaponId: string;
  dropWeaponName: string;
  conquered: boolean;
}

export interface MonumentBossActor {
  monumentId: string;
  kind: OceanMonumentKind;
  spec: MonumentBossSpec;
  name: string;
  title: string;
  arenaName: string;
  level: number;
  tier: number;
  mesh: THREE.Group;
  homePos: THREE.Vector3;
  pos: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  damage: number;
  phase: number;
  engaged: boolean;
  alive: boolean;
  attackCooldown: number;
  specialCooldown: number;
  telegraphTimer: number;
  telegraphText: string | null;
  hitFlash: number;
  animPhase: number;
  slowTimer: number;
  burnTimer: number;
  burnTick: number;
}

export interface BuiltMonument {
  group: THREE.Group;
  floors: StructureFloorPad[];
  boxColliders: StructureBoxCollider[];
  chests: IslandChestRecord[];
  swayNodes: THREE.Object3D[];
  bossSpawnLocal: THREE.Vector3;
  beaconNode?: THREE.Object3D;
}

const MONUMENT_PREFIXES = [
  'Grand', 'Forgotten', 'Sovereign', 'Sunken', 'Eternal', 'Gilded',
  'Tempest', 'Abyssal', 'Crowned', 'Primeval', 'Starlit', 'Dread',
];

export function generateMonumentName(kind: OceanMonumentKind, seed: number): string {
  const prefix = MONUMENT_PREFIXES[Math.abs(seed) % MONUMENT_PREFIXES.length];
  return `${prefix} ${MONUMENT_SPECS[kind].monumentTitle}`;
}

function getMonumentMats(kind: OceanMonumentKind) {
  return getMonumentPBRMaterials(kind, 8);
}

/**
 * Helper: build a grand vault chest seated strictly above an interior floor pad.
 */
function createMonumentChest(
  group: THREE.Group,
  chests: IslandChestRecord[],
  monumentId: string,
  chestIndex: number,
  lx: number,
  floorY: number,
  lz: number,
  rotY: number,
  monumentRotY: number,
  label: string,
  mats: ProceduralMaterialBank,
  glowMat: THREE.MeshBasicMaterial,
  lootedIds: Set<string>,
) {
  const id = `${monumentId}-mchest-${chestIndex}`;
  const isLooted = lootedIds.has(id);

  const cg = new THREE.Group();
  cg.position.set(lx, floorY, lz);
  cg.rotation.y = rotY;

  const dais = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.14, 1.18), mats.rock);
  dais.position.y = 0.07;
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.56, 0.78), mats.darkWood);
  base.position.y = 0.42;
  base.castShadow = true;

  const bandL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.62, 0.82), mats.brass);
  bandL.position.set(-0.42, 0.44, 0);
  const bandR = bandL.clone();
  bandR.position.x = 0.42;

  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.7, -0.39);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.22, 0.82), mats.brass);
  lid.position.set(0, 0.11, 0.39);
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), glowMat);
  gem.position.set(0, 0.34, 0.39);
  lidPivot.add(lid, gem);
  if (isLooted) lidPivot.rotation.x = -1.25;

  cg.add(dais, base, bandL, bandR, lidPivot);
  group.add(cg);

  // Transform chest local coords into world-relative (monument-centered, unrotated) coords for interaction!
  const c = Math.cos(monumentRotY);
  const s = Math.sin(monumentRotY);
  const worldRelX = lx * c + lz * s;
  const worldRelZ = -lx * s + lz * c;

  chests.push({
    id,
    lx: worldRelX,
    ly: floorY + 0.52,
    lz: worldRelZ,
    tier: 'temple',
    label,
    looted: isLooted,
    mesh: cg,
    lidPivot,
  });
}

/**
 * Builds one of 6 colossal, fully textured, richly detailed & enterable Ocean Monuments
 * (34m..44m footprint, 28m..42m tall!). Every wall, pillar, boarding pier, ramp, dais,
 * and boss chamber has matching StructureFloorPad & StructureBoxCollider records.
 */
export function buildOceanMonumentMesh(
  desc: MonumentDescriptor,
  mats: ProceduralMaterialBank,
  lootedChestIds: Set<string>,
): BuiltMonument {
  const root = new THREE.Group();
  const inner = new THREE.Group();
  inner.rotation.y = desc.rotY;
  root.add(inner);

  const floors: StructureFloorPad[] = [];
  const boxColliders: StructureBoxCollider[] = [];
  const chests: IslandChestRecord[] = [];
  const swayNodes: THREE.Object3D[] = [];
  const m = getMonumentMats(desc.kind);

  const rotC = Math.cos(desc.rotY);
  const rotS = Math.sin(desc.rotY);

  const addFloor = (
    lx: number,
    lz: number,
    halfW: number,
    halfD: number,
    floorY: number,
    localRotY = 0,
    rampEndY?: number,
  ) => {
    const wx = lx * rotC + lz * rotS;
    const wz = -lx * rotS + lz * rotC;
    floors.push({
      lx: wx,
      lz: wz,
      halfW,
      halfD,
      rotY: desc.rotY + localRotY,
      floorY,
      rampEndY,
    });
  };

  const addCollider = (
    lx: number,
    lz: number,
    halfW: number,
    halfD: number,
    minY: number,
    maxY: number,
    localRotY = 0,
  ) => {
    const wx = lx * rotC + lz * rotS;
    const wz = -lx * rotS + lz * rotC;
    boxColliders.push({
      lx: wx,
      lz: wz,
      halfW,
      halfD,
      rotY: desc.rotY + localRotY,
      minY,
      maxY,
    });
  };

  // ===== SHARED COLOSSAL FOUNDATION, BOARDING PIER & GRAND HALL DIMENSIONS =====
  const hallHalf = 15.0;
  const floorY = 2.4;
  const wallH = 14.5;
  const wallThick = 1.6;
  const doorHalfW = 4.6; // Giant 9.2m wide entrance archway so players never snag

  // 1. Deep ocean-anchored stepped plinth & textured mosaic main hall floor
  const lowerPlinth = new THREE.Mesh(
    new THREE.BoxGeometry(hallHalf * 2 + 5.0, 7.8, hallHalf * 2 + 5.0),
    m.trim,
  );
  lowerPlinth.position.set(0, -4.5, 0);
  lowerPlinth.receiveShadow = true;
  inner.add(lowerPlinth);

  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(hallHalf * 2 + 3.2, 3.2, hallHalf * 2 + 3.2),
    m.wall,
  );
  plinth.position.set(0, 0.55, 0);
  plinth.receiveShadow = true;
  inner.add(plinth);

  const mainFloor = new THREE.Mesh(
    new THREE.BoxGeometry(hallHalf * 2 + 0.6, 0.45, hallHalf * 2 + 0.6),
    m.floor,
  );
  mainFloor.position.set(0, floorY - 0.225, 0);
  mainFloor.receiveShadow = true;
  inner.add(mainFloor);
  addFloor(0, 0, hallHalf + 0.6, hallHalf + 0.6, floorY);

  // Ornamental double glowing arena rings etched flush onto main hall floor
  const ringMesh = new THREE.Mesh(new THREE.RingGeometry(6.8, 7.45, 36), m.glow);
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.set(0, floorY + 0.03, -2.0);
  const outerRing = new THREE.Mesh(new THREE.RingGeometry(9.6, 9.95, 36), m.accent);
  outerRing.rotation.x = -Math.PI / 2;
  outerRing.position.set(0, floorY + 0.025, -2.0);
  inner.add(ringMesh, outerRing);

  // Stepped raised boss dais at the back center of the hall (easily walkable)
  const daisBase = new THREE.Mesh(new THREE.CylinderGeometry(6.1, 6.7, 0.24, 12), m.trim);
  daisBase.position.set(0, floorY + 0.12, -2.0);
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.9, 0.24, 12), m.floor);
  dais.position.set(0, floorY + 0.35, -2.0);
  dais.receiveShadow = true;
  const daisRim = new THREE.Mesh(new THREE.TorusGeometry(5.55, 0.09, 6, 24), m.accent);
  daisRim.rotation.x = Math.PI / 2;
  daisRim.position.set(0, floorY + 0.47, -2.0);
  inner.add(daisBase, dais, daisRim);
  addFloor(0, -2.0, 5.4, 5.4, floorY + 0.46);

  // 2. Wide Raft-Friendly Boarding Pier (+Z front) & Grand Sloped Ramp into the Hall
  const dockLen = 10.5;
  const dockW = 11.4;
  const dockY = 0.48;
  const dockZ = hallHalf + 1.6 + 6.5 + dockLen * 0.5;
  const dockDeck = new THREE.Mesh(new THREE.BoxGeometry(dockW, 0.42, dockLen), mats.darkWood);
  dockDeck.position.set(0, dockY - 0.21, dockZ);
  dockDeck.receiveShadow = true;
  inner.add(dockDeck);
  addFloor(0, dockZ, dockW * 0.5 + 0.4, dockLen * 0.5 + 0.4, dockY);

  // Timber mooring edge beams, iron cleats & submerged pilings + carved harbor lantern towers
  for (const sx of [-dockW * 0.47, dockW * 0.47]) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, dockLen), m.trim);
    curb.position.set(sx, dockY + 0.12, dockZ);
    inner.add(curb);

    for (const pz of [dockZ - dockLen * 0.36, dockZ, dockZ + dockLen * 0.42]) {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 7.6, 8), mats.darkWood);
      piling.position.set(sx, -2.4, pz);
      const ironBand = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.24, 8), mats.iron);
      ironBand.position.set(sx, dockY + 0.35, pz);
      inner.add(piling, ironBand);
    }

    // Tall carved harbor beacon pillar with finial + caged glowing crystal lantern at pier tip
    const postBase = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 1.1), m.trim);
    postBase.position.set(sx, dockY + 0.42, dockZ + dockLen * 0.42);
    const lanternPost = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 4.6, 8), m.pillar);
    lanternPost.position.set(sx, dockY + 2.8, dockZ + dockLen * 0.42);
    const lanternCage = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.5, 0.22, 6), mats.iron);
    lanternCage.position.set(sx, dockY + 5.05, dockZ + dockLen * 0.42);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.56, 0), m.glow);
    orb.position.set(sx, dockY + 5.65, dockZ + dockLen * 0.42);
    const roofCap = new THREE.Mesh(new THREE.ConeGeometry(0.74, 0.72, 6), m.accent);
    roofCap.position.set(sx, dockY + 6.45, dockZ + dockLen * 0.42);
    for (let ci = 0; ci < 4; ci++) {
      const ca = (ci / 4) * Math.PI * 2 + Math.PI / 4;
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.2, 5), mats.iron);
      strut.position.set(
        sx + Math.cos(ca) * 0.5,
        dockY + 5.65,
        dockZ + dockLen * 0.42 + Math.sin(ca) * 0.5,
      );
      inner.add(strut);
    }
    inner.add(postBase, lanternPost, lanternCage, orb, roofCap);
  }

  // Grand Stone Entrance Ramp rising smoothly from dockY (0.48) to floorY (2.4)
  const rampStartZ = hallHalf + 8.2;
  const rampEndZ = hallHalf + 0.2;
  const rampLen = rampStartZ - rampEndZ;
  const rampMidZ = (rampStartZ + rampEndZ) * 0.5;
  const rampAngle = Math.atan2(floorY - dockY, rampLen);
  const rampVisualLen = Math.hypot(rampLen, floorY - dockY);
  const rampSlab = new THREE.Mesh(
    new THREE.BoxGeometry(doorHalfW * 2 + 1.2, 0.6, rampVisualLen),
    m.floor,
  );
  rampSlab.position.set(0, (dockY + floorY) * 0.5 - 0.28, rampMidZ);
  rampSlab.rotation.x = rampAngle;
  rampSlab.receiveShadow = true;
  inner.add(rampSlab);
  const rampBase = new THREE.Mesh(
    new THREE.BoxGeometry(doorHalfW * 2 + 1.4, 3.8, rampLen),
    m.trim,
  );
  rampBase.position.set(0, -0.8, rampMidZ);
  inner.add(rampBase);
  addFloor(0, rampMidZ, doorHalfW + 0.6, rampLen * 0.5 + 0.5, dockY, 0, floorY);

  // Carved stepped stone balustrades anchored deeply below waterline + heraldic newels flanking the grand ramp
  for (const sx of [-doorHalfW - 0.9, doorHalfW + 0.9]) {
    const bal = new THREE.Mesh(new THREE.BoxGeometry(1.05, 5.6, rampLen + 0.6), m.wall);
    bal.position.set(sx, 0.4, rampMidZ);
    const balCap = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.3, rampLen + 0.8), m.trim);
    balCap.position.set(sx, (dockY + floorY) * 0.5 + 1.8, rampMidZ);
    const newel = new THREE.Mesh(new THREE.BoxGeometry(1.4, 6.2, 1.4), m.pillar);
    newel.position.set(sx, dockY + 0.3, rampStartZ + 0.1);
    const newelGlow = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), m.glow);
    newelGlow.position.set(sx, dockY + 3.68, rampStartZ + 0.1);
    inner.add(bal, balCap, newel, newelGlow);
    addCollider(sx, rampMidZ, 0.55, rampLen * 0.5 + 0.3, -1, floorY + 2.5);
  }

  // 3. Colossal Textured Outer Walls with Cornice Friezes, Pilasters & Giant 9.2m Portal!
  // Rear Wall (-Z) + Grand Interior Altar Backdrop Arch
  const rearWall = new THREE.Mesh(new THREE.BoxGeometry(hallHalf * 2 + 1.2, wallH, wallThick), m.wall);
  rearWall.position.set(0, floorY + wallH * 0.5, -hallHalf);
  rearWall.castShadow = true;
  rearWall.receiveShadow = true;
  inner.add(rearWall);
  addCollider(0, -hallHalf, hallHalf + 0.6, wallThick * 0.5, floorY - 1, floorY + wallH);

  // Exterior + interior stone cornice belt bands around all 4 walls
  for (const by of [floorY + 0.5, floorY + wallH * 0.52, floorY + wallH - 0.55]) {
    const rearBand = new THREE.Mesh(new THREE.BoxGeometry(hallHalf * 2 + 2.2, 0.72, wallThick + 0.55), m.trim);
    rearBand.position.set(0, by, -hallHalf);
    inner.add(rearBand);
  }

  // Twin Hanging Heraldic Monument Banners on the rear apse wall behind the boss
  for (const bx of [-7.5, 7.5]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.4, 8), mats.brass);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(bx, floorY + 11.2, -hallHalf + wallThick * 0.5 + 0.25);
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 5.6), m.banner);
    banner.position.set(bx, floorY + 8.3, -hallHalf + wallThick * 0.5 + 0.24);
    banner.userData = { sway: true, swaySpeed: 1.7, swayAmp: 0.04, phase: bx * 0.2 };
    inner.add(rod, banner);
    swayNodes.push(banner);
  }

  // Left & Right Side Walls (-X, +X) with carved exterior pilasters, interior ribs & glowing wall sconces
  for (const sx of [-hallHalf, hallHalf]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, wallH, hallHalf * 2 + 1.2), m.wall);
    sideWall.position.set(sx, floorY + wallH * 0.5, 0);
    sideWall.castShadow = true;
    sideWall.receiveShadow = true;
    inner.add(sideWall);
    addCollider(sx, 0, wallThick * 0.5, hallHalf + 0.6, floorY - 1, floorY + wallH);

    // Cornice bands along side walls
    for (const by of [floorY + 0.5, floorY + wallH * 0.52, floorY + wallH - 0.55]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(wallThick + 0.55, 0.72, hallHalf * 2 + 2.2), m.trim);
      band.position.set(sx, by, 0);
      inner.add(band);
    }

    const inward = sx < 0 ? 1 : -1;
    for (const wz of [-9.5, -3.2, 3.2, 9.5]) {
      // Exterior carved buttress pilaster
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(1.05, wallH + 0.8, 1.5), m.pillar);
      pilaster.position.set(sx - inward * (wallThick * 0.5 + 0.45), floorY + wallH * 0.5, wz);
      inner.add(pilaster);
    }

    for (const wz of [-8, 0, 8]) {
      // Recessed glowing rune conduit strip framed in stone trim on interior wall
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.6, 1.45), m.trim);
      frame.position.set(sx + inward * (wallThick * 0.5 + 0.15), floorY + 7.2, wz);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 6.6, 0.78), m.glow);
      strip.position.set(sx + inward * (wallThick * 0.5 + 0.34), floorY + 7.2, wz);
      inner.add(frame, strip);
    }
  }

  // Front Wall (+Z) split around giant 9.2m Portal Entrance with grand twin gate-jamb pillars
  const frontSegW = hallHalf - doorHalfW + 0.6;
  for (const dir of [-1, 1]) {
    const segCenter = dir * (doorHalfW + frontSegW * 0.5);
    const fWall = new THREE.Mesh(new THREE.BoxGeometry(frontSegW, wallH, wallThick), m.wall);
    fWall.position.set(segCenter, floorY + wallH * 0.5, hallHalf);
    fWall.castShadow = true;
    inner.add(fWall);
    addCollider(segCenter, hallHalf, frontSegW * 0.5, wallThick * 0.5, floorY - 1, floorY + wallH);

    // Ornate Portal Gate Jamb Column & Hanging Front Banner
    const jamb = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.92, 9.4, 10), m.pillar);
    jamb.position.set(dir * (doorHalfW + 0.45), floorY + 4.7, hallHalf + 0.9);
    const jambCap = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.75, 2.1), m.trim);
    jambCap.position.set(dir * (doorHalfW + 0.45), floorY + 9.4, hallHalf + 0.9);
    const frontBanner = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 4.8), m.banner);
    frontBanner.position.set(dir * (doorHalfW + 4.6), floorY + 7.5, hallHalf + wallThick * 0.5 + 0.25);
    frontBanner.userData = { sway: true, swaySpeed: 1.9, swayAmp: 0.05, phase: dir * 1.1 };
    inner.add(jamb, jambCap, frontBanner);
    swayNodes.push(frontBanner);
  }

  // Massive Carved Portal Lintel Header & Architrave Pediment (8.8m vertical clearance!)
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorHalfW * 2 + 2.8, wallH - 8.8, wallThick + 0.8), m.trim);
  lintel.position.set(0, floorY + 8.8 + (wallH - 8.8) * 0.5, hallHalf);
  const archCornice = new THREE.Mesh(new THREE.BoxGeometry(doorHalfW * 2 + 4.2, 0.85, wallThick + 1.5), m.accent);
  archCornice.position.set(0, floorY + wallH + 0.1, hallHalf + 0.2);
  const portalCrestFrame = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.24, 6, 16), m.accent);
  portalCrestFrame.position.set(0, floorY + 11.4, hallHalf + 1.25);
  const portalCrest = new THREE.Mesh(new THREE.OctahedronGeometry(1.45, 0), m.glow);
  portalCrest.position.set(0, floorY + 11.4, hallHalf + 1.3);
  inner.add(lintel, archCornice, portalCrestFrame, portalCrest);

  // 4. Interior Fluted Colonnade Pillars with Stepped Plinths, Carved Capitals & Hanging Braziers
  for (const px of [-9.4, 9.4]) {
    for (const pz of [-9.0, 0.0, 8.6]) {
      const plinthBase = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.9, 2.35), m.trim);
      plinthBase.position.set(px, floorY + 0.45, pz);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.96, wallH - 1.4, 10), m.pillar);
      col.position.set(px, floorY + wallH * 0.5, pz);
      col.castShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.9, 2.45), m.trim);
      cap.position.set(px, floorY + wallH - 0.45, pz);
      const abacus = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.35, 2.0), m.accent);
      abacus.position.set(px, floorY + wallH - 1.05, pz);

      // Iron wall bracket + glowing fire/crystal brazier bowl facing the battle arena
      const faceDir = px < 0 ? 1 : -1;
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.16, 0.18), mats.iron);
      bracket.position.set(px + faceDir * 1.05, floorY + 3.85, pz);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.26, 0.36, 8), mats.iron);
      bowl.position.set(px + faceDir * 1.35, floorY + 4.05, pz);
      const brazier = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), m.glow);
      brazier.position.set(px + faceDir * 1.35, floorY + 4.55, pz);

      inner.add(plinthBase, col, cap, abacus, bracket, bowl, brazier);
      addCollider(px, pz, 0.95, 0.95, floorY - 0.5, floorY + wallH);
    }
  }

  // 5. Vaulted Ceiling Coffer Beams & Open-Sky Central Oculus Framed in Trim
  for (const bx of [-hallHalf + 4.0, hallHalf - 4.0]) {
    const roofDeck = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.95, hallHalf * 2 + 1.8), m.trim);
    roofDeck.position.set(bx, floorY + wallH + 0.45, 0);
    inner.add(roofDeck);
  }
  for (const bz of [-hallHalf + 3.6, hallHalf - 3.6]) {
    const crossRoof = new THREE.Mesh(new THREE.BoxGeometry(hallHalf * 2 - 14.0, 0.95, 7.6), m.trim);
    crossRoof.position.set(0, floorY + wallH + 0.45, bz);
    inner.add(crossRoof);
  }
  // Ornate oculus coffer rim
  const oculusTrimN = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.55, 0.7), m.accent);
  oculusTrimN.position.set(0, floorY + wallH + 0.15, -7.8);
  const oculusTrimS = oculusTrimN.clone();
  oculusTrimS.position.z = 7.8;
  inner.add(oculusTrimN, oculusTrimS);

  // 6. Monument-Specific Colossal Textured Megastructure Silhouettes & Architectural Details!
  let beaconNode: THREE.Object3D | undefined;

  if (desc.kind === 'sunken_citadel') {
    // Tiered carved prismarine ziggurat crown with glowing aqua cornice trims
    for (let t = 0; t < 3; t++) {
      const sz = 25.5 - t * 5.8;
      const tier = new THREE.Mesh(new THREE.BoxGeometry(sz, 3.2, sz), t % 2 === 0 ? m.wall : m.trim);
      tier.position.set(0, floorY + wallH + 2.2 + t * 3.1, 0);
      const glowBand = new THREE.Mesh(new THREE.BoxGeometry(sz + 0.3, 0.38, sz + 0.3), m.accent);
      glowBand.position.set(0, floorY + wallH + 3.7 + t * 3.1, 0);
      inner.add(tier, glowBand);
    }
    // 4 Towering corner sea-lantern obelisks with stepped bases & crystal finials
    for (const [cx, cz] of [[-15.6, -15.6], [15.6, -15.6], [-15.6, 15.6], [15.6, 15.6]]) {
      const obBase = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.2, 4.4), m.trim);
      obBase.position.set(cx, floorY + 1.4, cz);
      const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 2.5, 26, 4), m.pillar);
      obelisk.position.set(cx, floorY + 13.0, cz);
      obelisk.rotation.y = Math.PI / 4;
      const collar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.65, 2.6), m.accent);
      collar.position.set(cx, floorY + 25.2, cz);
      const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(1.75, 0), m.glow);
      lantern.position.set(cx, floorY + 27.2, cz);
      inner.add(obBase, obelisk, collar, lantern);
    }
    // Twin Giant Sea-Trident Monoliths seated on deep sea-anchored piers flanking the entrance ramp
    for (const sx of [-doorHalfW - 2.6, doorHalfW + 2.6]) {
      const subPier = new THREE.Mesh(new THREE.BoxGeometry(2.8, 7.6, 2.8), m.wall);
      subPier.position.set(sx, -1.8, hallHalf + 4.4);
      const ped = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.4, 2.2), m.trim);
      ped.position.set(sx, floorY + 0.6, hallHalf + 4.4);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 7.6, 8), m.accent);
      shaft.position.set(sx, floorY + 5.6, hallHalf + 4.4);
      const cross = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.34, 0.34), m.accent);
      cross.position.set(sx, floorY + 8.6, hallHalf + 4.4);
      for (const px of [-1.05, 0, 1.05]) {
        const prong = new THREE.Mesh(new THREE.ConeGeometry(0.24, px === 0 ? 2.2 : 1.5, 5), m.glow);
        prong.position.set(sx + px, floorY + (px === 0 ? 10.1 : 9.6), hallHalf + 4.4);
        inner.add(prong);
      }
      inner.add(subPier, ped, shaft, cross);
    }
    // Carved spire pedestal supporting the rotating double-halo prismarine crystal core atop ziggurat
    const coreSpire = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.4, 5.2, 6), m.pillar);
    coreSpire.position.set(0, floorY + wallH + 11.4, 0);
    inner.add(coreSpire);
    const coreGroup = new THREE.Group();
    coreGroup.position.set(0, floorY + wallH + 14.2, 0);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(3.2, 0), m.glow);
    const halo1 = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.28, 6, 20), m.accent);
    halo1.rotation.x = Math.PI / 3;
    const halo2 = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.22, 6, 20), m.accent);
    halo2.rotation.y = Math.PI / 3;
    coreGroup.add(core, halo1, halo2);
    coreGroup.userData = { sway: true, swaySpeed: 1.2, swayAmp: 0.1, phase: 0.4 };
    inner.add(coreGroup);
    swayNodes.push(coreGroup);
    beaconNode = coreGroup;
  } else if (desc.kind === 'pirate_fortress') {
    // Massive Sea Fort Bastions with iron bands, battlements, merlons, broadside cannons & kegs!
    for (const [cx, cz] of [[-15.8, -15.8], [15.8, -15.8], [-15.8, 15.8], [15.8, 15.8]]) {
      const turret = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 4.3, 21.5, 8), m.wall);
      turret.position.set(cx, floorY + 10.2, cz);
      const ironBelt = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 4.1, 0.75, 8), mats.iron);
      ironBelt.position.set(cx, floorY + 11.0, cz);
      const battlement = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 3.6, 2.0, 8), m.trim);
      battlement.position.set(cx, floorY + 21.5, cz);
      const roofCone = new THREE.Mesh(new THREE.ConeGeometry(4.3, 5.6, 8), m.accent);
      roofCone.position.set(cx, floorY + 25.2, cz);
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.48, 8, 8), mats.brass);
      finial.position.set(cx, floorY + 28.2, cz);
      inner.add(turret, ironBelt, battlement, roofCone, finial);
    }
    // Crenellated fortress battlement merlons along the top roof parapet
    for (let mz = -12; mz <= 12; mz += 4) {
      for (const sx of [-hallHalf, hallHalf]) {
        const merlon = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.9, 2.1), m.wall);
        merlon.position.set(sx, floorY + wallH + 1.65, mz);
        inner.add(merlon);
      }
    }
    // Protruding iron cannon barrels + wooden gun carriages seated on corbelled wall gun-deck brackets
    for (const side of [-1, 1]) {
      for (const cz of [-7.5, 0, 7.5]) {
        const corbel = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 1.8), m.trim);
        corbel.position.set(side * (hallHalf + 0.45), floorY + 9.35, cz);
        const brace = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.6, 1.1), m.wall);
        brace.position.set(side * (hallHalf + 0.35), floorY + 8.35, cz);
        const carriage = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.75, 1.2), mats.darkWood);
        carriage.position.set(side * (hallHalf + 0.5), floorY + 10.1, cz);
        const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 3.5, 10), mats.iron);
        cannon.rotation.z = Math.PI / 2;
        cannon.position.set(side * (hallHalf + 1.5), floorY + 10.65, cz);
        const muzzleRing = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.08, 6, 12), mats.brass);
        muzzleRing.rotation.y = Math.PI / 2;
        muzzleRing.position.set(side * (hallHalf + 3.2), floorY + 10.65, cz);
        inner.add(corbel, brace, carriage, cannon, muzzleRing);
      }
    }
    // Stacked gunpowder kegs & cannonball pyramids inside hall corners (decorative flank props)
    for (const sx of [-12.6, 12.6]) {
      for (const kz of [-4.5, 4.5]) {
        const keg = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.05, 8), mats.barrelWood);
        keg.position.set(sx, floorY + 0.52, kz);
        const keg2 = keg.clone();
        keg2.position.set(sx, floorY + 0.52, kz + 0.95);
        inner.add(keg, keg2);
      }
    }
    // Central Admiral Watchtower + Textured Pirate Skull Banner Flag
    const tower = new THREE.Mesh(new THREE.BoxGeometry(7.6, 13.5, 7.6), m.wall);
    tower.position.set(0, floorY + wallH + 6.8, -9.5);
    const towerDeck = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.9, 9.0), m.trim);
    towerDeck.position.set(0, floorY + wallH + 13.6, -9.5);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 13.0, 8), mats.darkWood);
    mast.position.set(0, floorY + wallH + 20.0, -9.5);
    const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 5.2, 8), mats.darkWood);
    yard.rotation.z = Math.PI / 2;
    yard.position.set(0, floorY + wallH + 21.8, -9.5);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 3.6), m.banner);
    flag.position.set(3.4, floorY + wallH + 24.4, -9.5);
    flag.userData = { sway: true, swaySpeed: 2.2, swayAmp: 0.12, phase: 1.1 };
    inner.add(tower, towerDeck, mast, yard, flag);
    swayNodes.push(flag);
    beaconNode = flag;
  } else if (desc.kind === 'obsidian_sanctum') {
    // Towering jagged volcanic basalt fangs rising from the sea + glowing magma troughs inside hall!
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const hFang = 27 + (i % 2) * 8;
      const fang = new THREE.Mesh(new THREE.ConeGeometry(3.5, hFang, 5), m.wall);
      fang.position.set(Math.cos(a) * 16.8, floorY + hFang * 0.48 - 1.0, Math.sin(a) * 16.8);
      fang.rotation.z = -Math.cos(a) * 0.16;
      fang.rotation.x = Math.sin(a) * 0.16;
      inner.add(fang);
    }
    // Glowing molten magma channels inset along both sides of the arena floor
    for (const sx of [-12.2, 12.2]) {
      const lavaTrough = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 22.0), m.glow);
      lavaTrough.position.set(sx, floorY + 0.03, -1.0);
      const rim = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.14, 22.4), m.trim);
      rim.position.set(sx, floorY + 0.01, -1.0);
      inner.add(rim, lavaTrough);
    }
    // Central volcanic caldera crown + grounded basalt core spire + molten rune ring
    const caldera = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 9.6, 11.8, 7), m.wall);
    caldera.position.set(0, floorY + wallH + 5.6, -4.0);
    const calderaRim = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.72, 6, 14), m.trim);
    calderaRim.rotation.x = Math.PI / 2;
    calderaRim.position.set(0, floorY + wallH + 11.4, -4.0);
    const magmaSpire = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 3.2, 6.2, 7), m.trim);
    magmaSpire.position.set(0, floorY + wallH + 11.8, -4.0);
    const coreGroup = new THREE.Group();
    coreGroup.position.set(0, floorY + wallH + 15.2, -4.0);
    const magmaCore = new THREE.Mesh(new THREE.OctahedronGeometry(4.2, 1), m.glow);
    const runeRing = new THREE.Mesh(new THREE.TorusGeometry(7.0, 0.46, 6, 18), m.accent);
    runeRing.rotation.x = Math.PI / 2.6;
    const runeRing2 = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.3, 6, 16), m.accent);
    runeRing2.rotation.y = Math.PI / 2.8;
    coreGroup.add(magmaCore, runeRing, runeRing2);
    coreGroup.userData = { sway: true, swaySpeed: 1.5, swayAmp: 0.12, phase: 2.0 };
    inner.add(caldera, calderaRim, magmaSpire, coreGroup);
    swayNodes.push(coreGroup);
    beaconNode = coreGroup;
  } else if (desc.kind === 'glacier_vault') {
    // Crystalline Nordic ice spires, carved runestones, hanging portal icicles & snow-capped ledges!
    for (const [cx, cz] of [[-15.6, -15.6], [15.6, -15.6], [-15.6, 15.6], [15.6, 15.6]]) {
      const iceBase = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 5.0, 5.5, 6), m.trim);
      iceBase.position.set(cx, floorY + 2.5, cz);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(3.8, 29, 6), m.accent);
      spire.position.set(cx, floorY + 15.2, cz);
      inner.add(iceBase, spire);
    }
    // Hanging crystalline icicles along portal lintel & ceiling oculus
    for (let ix = -4.0; ix <= 4.0; ix += 1.6) {
      const icicle = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.6 + (Math.abs(ix) % 2) * 0.6, 5), m.glow);
      icicle.rotation.x = Math.PI;
      icicle.position.set(ix, floorY + 8.3, hallHalf + 0.9);
      inner.add(icicle);
    }
    // Carved Nordic glowing runestone monoliths seated on deep ice-stone piers flanking the entrance ramp
    for (const sx of [-doorHalfW - 2.4, doorHalfW + 2.4]) {
      const runePier = new THREE.Mesh(new THREE.BoxGeometry(2.5, 7.6, 2.2), m.trim);
      runePier.position.set(sx, -1.6, hallHalf + 4.4);
      const stone = new THREE.Mesh(new THREE.BoxGeometry(1.7, 5.4, 0.95), m.wall);
      stone.position.set(sx, floorY + 2.2, hallHalf + 4.4);
      const runeCore = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.6, 1.05), m.glow);
      runeCore.position.set(sx, floorY + 2.4, hallHalf + 4.4);
      inner.add(runePier, stone, runeCore);
    }
    const peak = new THREE.Mesh(new THREE.ConeGeometry(10.8, 22.5, 6), m.wall);
    peak.position.set(0, floorY + wallH + 11.2, -3.5);
    const peakCollar = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.8, 2.4, 6), m.trim);
    peakCollar.position.set(0, floorY + wallH + 20.8, -3.5);
    const crystalGroup = new THREE.Group();
    crystalGroup.position.set(0, floorY + wallH + 22.9, -3.5);
    const iceCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(3.5, 0), m.glow);
    const frostHalo = new THREE.Mesh(new THREE.TorusGeometry(4.9, 0.25, 6, 6), m.accent);
    frostHalo.rotation.x = Math.PI / 2;
    crystalGroup.add(iceCrystal, frostHalo);
    crystalGroup.userData = { sway: true, swaySpeed: 1.1, swayAmp: 0.1, phase: 0.8 };
    inner.add(peak, peakCollar, crystalGroup);
    swayNodes.push(crystalGroup);
    beaconNode = crystalGroup;
  } else if (desc.kind === 'sky_lighthouse') {
    // Classical Sunstone Triangular Pediment above the front portal
    const pedL = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.9, 2.2), m.trim);
    pedL.position.set(-3.4, floorY + wallH + 2.1, hallHalf + 0.3);
    pedL.rotation.z = 0.44;
    const pedR = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.9, 2.2), m.trim);
    pedR.position.set(3.4, floorY + wallH + 2.1, hallHalf + 0.3);
    pedR.rotation.z = -0.44;
    const sunDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 0.45, 16), m.accent);
    sunDisc.rotation.x = Math.PI / 2;
    sunDisc.position.set(0, floorY + wallH + 1.8, hallHalf + 1.2);
    inner.add(pedL, pedR, sunDisc);

    // Monumental 41m Sunstone Harbor Colossus Lighthouse with ribbed brass gallery & rotating Fresnel lens!
    const towerLower = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 8.2, 8.5, 12), m.wall);
    towerLower.position.set(0, floorY + wallH + 4.2, -6.0);
    const midCornice = new THREE.Mesh(new THREE.CylinderGeometry(7.3, 7.1, 1.1, 12), m.trim);
    midCornice.position.set(0, floorY + wallH + 8.6, -6.0);
    const towerUpper = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 6.4, 8.2, 12), m.pillar);
    towerUpper.position.set(0, floorY + wallH + 13.0, -6.0);
    const gallery = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 6.4, 1.4, 12), m.accent);
    gallery.position.set(0, floorY + wallH + 17.4, -6.0);
    const lanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.4, 5.4, 12), m.glow);
    lanternGlass.position.set(0, floorY + wallH + 20.6, -6.0);

    // Brass Fresnel lantern cage mullions
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 5.6, 6), mats.brass);
      bar.position.set(Math.cos(a) * 4.65, floorY + wallH + 20.6, -6.0 + Math.sin(a) * 4.65);
      inner.add(bar);
    }

    const dome = new THREE.Mesh(new THREE.SphereGeometry(5.2, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), m.accent);
    dome.position.set(0, floorY + wallH + 23.3, -6.0);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.75, 4.4, 8), mats.brass);
    spire.position.set(0, floorY + wallH + 30.2, -6.0);

    const beamGroup = new THREE.Group();
    beamGroup.position.set(0, floorY + wallH + 20.6, -6.0);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfff3b0,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    for (const dir of [-1, 1]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(4.4, 28, 12, 1, true), beamMat);
      cone.rotation.z = dir * (Math.PI / 2);
      cone.position.x = dir * 15.2;
      beamGroup.add(cone);
    }
    inner.add(towerLower, midCornice, towerUpper, gallery, lanternGlass, dome, spire, beamGroup);
    beaconNode = beamGroup;
  } else {
    // abyssal_cathedral: Gargantuan Gothic Twin Bell-Spires, external Flying Buttresses & Spoked Stained-Glass Rose Window!
    for (const sx of [-11.5, 11.5]) {
      const belfry = new THREE.Mesh(new THREE.BoxGeometry(6.4, 26.5, 6.4), m.wall);
      belfry.position.set(sx, floorY + 13.2, 11.2);
      const belfryCornice = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.1, 7.2), m.trim);
      belfryCornice.position.set(sx, floorY + 26.4, 11.2);
      const steeple = new THREE.Mesh(new THREE.ConeGeometry(4.7, 14.8, 4), m.trim);
      steeple.rotation.y = Math.PI / 4;
      steeple.position.set(sx, floorY + 34.0, 11.2);
      const bellGlow = new THREE.Mesh(new THREE.OctahedronGeometry(1.6, 0), m.glow);
      bellGlow.position.set(sx, floorY + 24.5, 11.2);
      inner.add(belfry, belfryCornice, steeple, bellGlow);
    }
    // Sweeping External Gothic Flying Buttresses anchored deeply below sea level on stepped plinths
    for (const side of [-1, 1]) {
      for (const bz of [-8.0, 0.0, 8.0]) {
        const pierFoot = new THREE.Mesh(new THREE.BoxGeometry(2.8, 6.2, 2.8), m.wall);
        pierFoot.position.set(side * (hallHalf + 4.4), -2.4, bz);
        const pier = new THREE.Mesh(new THREE.BoxGeometry(1.8, 12.6, 1.8), m.pillar);
        pier.position.set(side * (hallHalf + 4.4), floorY + 4.4, bz);
        const flyer = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.1, 1.1), m.trim);
        flyer.position.set(side * (hallHalf + 2.2), floorY + 11.4, bz);
        flyer.rotation.z = side * -0.58;
        const pinnacle = new THREE.Mesh(new THREE.ConeGeometry(1.15, 4.2, 4), m.accent);
        pinnacle.rotation.y = Math.PI / 4;
        pinnacle.position.set(side * (hallHalf + 4.4), floorY + 12.6, bz);
        inner.add(pierFoot, pier, flyer, pinnacle);
      }
    }
    // Giant Spoked Stained-Glass Rose Window over Rear Apse
    const roseGroup = new THREE.Group();
    roseGroup.position.set(0, floorY + 9.2, -hallHalf + 1.0);
    const roseFrame = new THREE.Mesh(new THREE.TorusGeometry(4.9, 0.56, 8, 20), m.accent);
    const roseInnerRing = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.24, 6, 16), m.trim);
    const roseGlass = new THREE.Mesh(new THREE.CircleGeometry(4.5, 18), m.glow);
    roseGlass.position.z = -0.08;
    roseGroup.add(roseFrame, roseInnerRing, roseGlass);
    for (let s = 0; s < 6; s++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.24, 0.24), m.trim);
      spoke.rotation.z = (s / 6) * Math.PI;
      roseGroup.add(spoke);
    }
    const naveSpine = new THREE.Mesh(new THREE.ConeGeometry(7.4, 18.5, 6), m.wall);
    naveSpine.position.set(0, floorY + wallH + 9.2, -5.0);
    inner.add(roseGroup, naveSpine);
    beaconNode = roseGroup;
  }

  // 7. Three Glowing Monument Vault Chests seated cleanly ABOVE the interior floor!
  createMonumentChest(
    inner, chests, desc.id, 0,
    -11.8, floorY, -11.6, Math.PI * 0.25, desc.rotY,
    `${MONUMENT_SPECS[desc.kind].monumentTitle} Relic Chest`,
    mats, m.glow, lootedChestIds,
  );
  createMonumentChest(
    inner, chests, desc.id, 1,
    11.8, floorY, -11.6, -Math.PI * 0.25, desc.rotY,
    `${MONUMENT_SPECS[desc.kind].monumentTitle} Armory Chest`,
    mats, m.glow, lootedChestIds,
  );
  createMonumentChest(
    inner, chests, desc.id, 2,
    0, floorY + 0.46, -5.8, 0, desc.rotY,
    `${MONUMENT_SPECS[desc.kind].bossName}'s Altar Coffer`,
    mats, m.glow, lootedChestIds,
  );

  // Boss stands prominently on the raised central dais inside the giant hall!
  const bossLocal = new THREE.Vector3(0, floorY + 0.46, -2.0);
  const bx = bossLocal.x * rotC + bossLocal.z * rotS;
  const bz = -bossLocal.x * rotS + bossLocal.z * rotC;

  return {
    group: root,
    floors,
    boxColliders,
    chests,
    swayNodes,
    bossSpawnLocal: new THREE.Vector3(bx, floorY + 0.46, bz),
    beaconNode,
  };
}

/**
 * Builds a distinctive, textured, articulated 3D Rare Monument Boss model tailored to each monument type.
 */
export function buildMonumentBossMesh(
  kind: OceanMonumentKind,
  mats: ProceduralMaterialBank,
): THREE.Group {
  const spec = MONUMENT_SPECS[kind];
  const m = getMonumentMats(kind);
  const g = new THREE.Group();
  const bodyMat = m.wall;
  const armorMat = m.accent;
  const trimMat = m.trim;
  const glowMat = m.glow;

  // Grounded energy aura ring beneath boss feet
  const aura = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.58, 24), glowMat);
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = 0.08;
  aura.name = 'aura_ring';
  g.add(aura);

  // Legs (or spectral floating robes for Abyssal Choir Archon)
  if (kind === 'abyssal_cathedral') {
    const robe = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.25, 10), bodyMat);
    robe.position.y = 1.35;
    const hemRing = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.07, 6, 16), armorMat);
    hemRing.rotation.x = Math.PI / 2;
    hemRing.position.y = 0.35;
    g.add(robe, hemRing);
  } else {
    for (const sx of [-0.36, 0.36]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.15, 0.44), bodyMat);
      leg.position.set(sx, 0.58, 0);
      leg.castShadow = true;
      const greave = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.5, 0.48), armorMat);
      greave.position.set(sx, 0.34, 0);
      g.add(leg, greave);
    }
  }

  // Broad Textured Armored Torso + Cape + Glowing Energy Core
  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.38, 0.88), bodyMat);
  torso.position.y = 1.75;
  torso.castShadow = true;
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.84, 0.96), armorMat);
  chestPlate.position.y = 1.92;
  const belt = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.24, 0.94), trimMat);
  belt.position.y = 1.24;
  const cape = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.85), m.banner);
  cape.position.set(0, 1.48, -0.52);
  cape.rotation.x = 0.14;
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), glowMat);
  core.position.set(0, 1.92, 0.52);
  core.name = 'boss_core';
  g.add(torso, chestPlate, belt, cape, core);

  // Sculpted Layered Pauldrons
  for (const sx of [-0.9, 0.9]) {
    const pauldron = new THREE.Mesh(new THREE.DodecahedronGeometry(0.44, 0), armorMat);
    pauldron.position.set(sx, 2.34, 0);
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.45, 5), trimMat);
    spike.position.set(sx * 1.12, 2.7, 0);
    spike.rotation.z = sx < 0 ? 0.35 : -0.35;
    g.add(pauldron, spike);
  }

  // Head + Crown / Horns / Tricorne / Halo
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.75, 0);
  headGroup.name = 'head';
  const helm = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.68, 0.68), armorMat);
  headGroup.add(helm);
  for (const ex of [-0.16, 0.16]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.08), glowMat);
    eye.position.set(ex, 0.06, 0.35);
    headGroup.add(eye);
  }

  if (kind === 'pirate_fortress') {
    const brim = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.14, 0.96), mats.darkWood);
    brim.position.y = 0.36;
    const hatCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 0.42, 6), mats.darkWood);
    hatCrown.position.y = 0.56;
    const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.45, 0.1, 6), mats.brass);
    hatBand.position.y = 0.46;
    headGroup.add(brim, hatCrown, hatBand);
  } else if (kind === 'glacier_vault' || kind === 'obsidian_sanctum') {
    for (const sx of [-0.4, 0.4]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.74, 6), glowMat);
      horn.position.set(sx, 0.48, 0);
      horn.rotation.z = sx < 0 ? 0.55 : -0.55;
      headGroup.add(horn);
    }
  } else if (kind === 'sky_lighthouse') {
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.08, 6, 16), glowMat);
    halo.position.set(0, 0.25, -0.15);
    headGroup.add(halo);
  } else {
    for (let i = -1; i <= 1; i++) {
      const prong = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.58 - Math.abs(i) * 0.1, 5), glowMat);
      prong.position.set(i * 0.22, 0.56, 0.08);
      headGroup.add(prong);
    }
  }
  g.add(headGroup);

  // Articulated Arms + Boss Signature Weapon in Right Hand!
  const armL = new THREE.Group();
  armL.position.set(-0.92, 2.25, 0);
  armL.name = 'arm_l';
  const armLMesh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.15, 0.38), bodyMat);
  armLMesh.position.y = -0.45;
  const vambraceL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), armorMat);
  vambraceL.position.y = -0.82;
  armL.add(armLMesh, vambraceL);
  g.add(armL);

  const armR = new THREE.Group();
  armR.position.set(0.92, 2.25, 0);
  armR.name = 'arm_r';
  const armRMesh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.15, 0.38), bodyMat);
  armRMesh.position.y = -0.45;
  const vambraceR = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), armorMat);
  vambraceR.position.y = -0.82;
  armR.add(armRMesh, vambraceR);

  const wep = new THREE.Group();
  wep.position.set(0, -0.95, 0.45);
  if (kind === 'pirate_fortress') {
    const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 1.48, 10), mats.iron);
    cannon.rotation.x = Math.PI / 2;
    const muzzleRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.05, 6, 12), mats.brass);
    muzzleRing.position.z = 0.72;
    wep.add(cannon, muzzleRing);
  } else if (kind === 'glacier_vault') {
    const bowArc = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.08, 6, 14, Math.PI), glowMat);
    bowArc.rotation.y = Math.PI / 2;
    wep.add(bowArc);
  } else {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.45, 8), armorMat);
    shaft.rotation.x = Math.PI / 2.2;
    shaft.position.z = 0.5;
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.18, 4), glowMat);
    blade.rotation.x = Math.PI / 2.2;
    blade.position.set(0, 0.24, 1.75);
    wep.add(shaft, blade);
  }
  armR.add(wep);
  g.add(armR);

  g.scale.setScalar(spec.scale);
  return g;
}
