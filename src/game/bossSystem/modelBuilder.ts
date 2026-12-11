import * as THREE from 'three';
import type { BossDefinition } from '../types';
import { getOrCreateBossMaterials, type BossMaterialSet } from './textures';
import type {
  BossAnimState,
  BossBackAccessory,
  BossHeadgear,
  BossWeaponType,
} from './types';

export interface BrobloxBossRig {
  boss: BossDefinition;
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  jaw?: THREE.Object3D;
  armL: THREE.Group;
  armR: THREE.Group;
  legL?: THREE.Group;
  legR?: THREE.Group;
  extraLimbs: THREE.Object3D[];
  tailSegments: THREE.Object3D[];
  wings: THREE.Object3D[];
  spinParts: THREE.Object3D[];
  auraRing: THREE.Mesh;
  shieldMesh: THREE.Mesh;
  materials: BossMaterialSet;
  dispose: () => void;
}

function makeBox(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material | THREE.Material[],
  x = 0,
  y = 0,
  z = 0,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function buildWeapon3D(type: BossWeaponType, mats: BossMaterialSet): THREE.Group {
  const g = new THREE.Group();

  if (type === 'trident') {
    g.add(makeBox(0.14, 3.6, 0.14, mats.armor, 0, 1.3, 0));
    g.add(makeBox(0.88, 0.18, 0.18, mats.secondary, 0, 3.05, 0));
    g.add(makeBox(0.14, 1.05, 0.14, mats.weaponBlade, 0, 3.65, 0));
    g.add(makeBox(0.12, 0.78, 0.12, mats.weaponBlade, -0.38, 3.5, 0));
    g.add(makeBox(0.12, 0.78, 0.12, mats.weaponBlade, 0.38, 3.5, 0));
    g.add(makeBox(0.24, 0.24, 0.24, mats.emissive, 0, 2.9, 0));
  } else if (type === 'cutlass' || type === 'dual_cutlass') {
    g.add(makeBox(0.13, 0.55, 0.13, mats.cloth, 0, 0.15, 0));
    g.add(makeBox(0.46, 0.14, 0.24, mats.secondary, 0, 0.45, 0.04));
    g.add(makeBox(0.1, 1.85, 0.26, mats.weaponBlade, 0, 1.42, 0.04));
    const tip = makeBox(0.08, 0.48, 0.2, mats.weaponBlade, 0, 2.48, -0.02);
    tip.rotation.x = -0.25;
    g.add(tip);
    g.add(makeBox(0.14, 1.5, 0.06, mats.emissive, 0, 1.4, 0.17));
  } else if (type === 'greatsword' || type === 'void_blade') {
    g.add(makeBox(0.15, 0.75, 0.15, mats.cloth, 0, 0.25, 0));
    g.add(makeBox(0.88, 0.18, 0.24, mats.secondary, 0, 0.65, 0));
    g.add(makeBox(0.32, 2.55, 0.12, mats.weaponBlade, 0, 2.0, 0));
    g.add(makeBox(0.12, 2.1, 0.16, mats.emissive, 0, 2.0, 0));
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.55, 4), mats.weaponBlade);
    tip.position.set(0, 3.55, 0);
    tip.rotation.y = Math.PI / 4;
    g.add(tip);
  } else if (type === 'battleaxe') {
    g.add(makeBox(0.16, 3.0, 0.16, mats.armor, 0, 1.2, 0));
    g.add(makeBox(1.25, 0.86, 0.14, mats.weaponBlade, 0, 2.35, 0));
    g.add(makeBox(1.36, 0.22, 0.18, mats.emissive, 0, 2.35, 0));
    g.add(makeBox(0.32, 0.42, 0.26, mats.secondary, 0, 2.35, 0));
  } else if (type === 'warhammer') {
    g.add(makeBox(0.18, 3.1, 0.18, mats.armor, 0, 1.2, 0));
    g.add(makeBox(1.35, 0.85, 0.82, mats.armor, 0, 2.65, 0));
    g.add(makeBox(1.44, 0.28, 0.86, mats.emissive, 0, 2.65, 0));
    g.add(makeBox(0.36, 0.95, 0.9, mats.secondary, 0, 2.65, 0));
  } else if (type === 'scythe') {
    g.add(makeBox(0.14, 3.8, 0.14, mats.armor, 0, 1.5, 0));
    const blade1 = makeBox(0.14, 0.34, 1.55, mats.weaponBlade, 0, 3.25, 0.72);
    blade1.rotation.x = 0.22;
    g.add(blade1);
    const blade2 = makeBox(0.1, 0.24, 0.95, mats.emissive, 0, 2.88, 1.55);
    blade2.rotation.x = 0.68;
    g.add(blade2);
    g.add(makeBox(0.32, 0.32, 0.32, mats.emissive, 0, 3.35, 0));
  } else if (type === 'halberd') {
    g.add(makeBox(0.14, 3.7, 0.14, mats.armor, 0, 1.45, 0));
    g.add(makeBox(0.12, 0.95, 0.78, mats.weaponBlade, 0, 2.75, 0.38));
    g.add(makeBox(0.12, 0.9, 0.18, mats.weaponBlade, 0, 3.55, 0));
    g.add(makeBox(0.24, 0.28, 0.24, mats.emissive, 0, 2.75, 0));
  } else if (type === 'cannon_arm') {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 1.9, 8), mats.armor);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.2, 0.95);
    g.add(barrel);
    g.add(makeBox(0.55, 0.55, 0.45, mats.secondary, 0, 0.2, 0.2));
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.18, 8), mats.emissive);
    core.rotation.x = Math.PI / 2;
    core.position.set(0, 0.2, 1.92);
    g.add(core);
  } else if (type === 'rune_staff') {
    g.add(makeBox(0.14, 3.4, 0.14, mats.armor, 0, 1.35, 0));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.08, 6, 12), mats.secondary);
    ring.position.set(0, 3.3, 0);
    g.add(ring);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), mats.emissive);
    orb.position.set(0, 3.3, 0);
    g.add(orb);
  } else {
    // giant_claws
    for (let i = -1; i <= 1; i++) {
      const claw = makeBox(0.14, 0.18, 1.15, mats.weaponBlade, i * 0.22, 0, 0.55);
      claw.rotation.x = 0.2;
      g.add(claw);
    }
  }

  return g;
}

function buildHeadgear3D(headgear: BossHeadgear, mats: BossMaterialSet, headW: number, headH: number): THREE.Group {
  const g = new THREE.Group();
  const topY = headH * 0.5;

  if (headgear === 'pirate_tricorn') {
    g.add(makeBox(headW * 1.65, 0.18, headW * 1.55, mats.cloth, 0, topY + 0.08, 0));
    g.add(makeBox(headW * 1.12, 0.52, headW * 1.08, mats.cloth, 0, topY + 0.36, 0));
    g.add(makeBox(headW * 1.18, 0.12, headW * 1.14, mats.secondary, 0, topY + 0.22, 0));
    // Glowing skull emblem on front of tricorn + feather plume
    g.add(makeBox(0.28, 0.26, 0.08, mats.emissive, 0, topY + 0.42, headW * 0.56));
    const plume = makeBox(0.14, 0.72, 0.34, mats.emissive, headW * 0.52, topY + 0.65, -0.15);
    plume.rotation.z = -0.32;
    g.add(plume);
  } else if (headgear === 'imperial_crown' || headgear === 'skull_crown') {
    g.add(makeBox(headW * 1.14, 0.24, headW * 1.14, mats.secondary, 0, topY + 0.1, 0));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spike = makeBox(0.16, i % 2 === 0 ? 0.58 : 0.38, 0.16, mats.secondary, Math.cos(a) * headW * 0.48, topY + 0.36, Math.sin(a) * headW * 0.48);
      g.add(spike);
    }
    g.add(makeBox(0.24, 0.24, 0.12, mats.emissive, 0, topY + 0.32, headW * 0.58));
  } else if (headgear === 'horned_helm' || headgear === 'dragon_horns') {
    g.add(makeBox(headW * 1.16, headH * 0.42, headW * 1.16, mats.armor, 0, topY + 0.02, 0));
    for (const s of [-1, 1]) {
      const h1 = makeBox(0.22, 0.68, 0.22, mats.secondary, s * headW * 0.62, topY + 0.26, -0.05);
      h1.rotation.z = -s * 0.52;
      g.add(h1);
      const h2 = makeBox(0.16, 0.56, 0.16, mats.emissive, s * headW * 0.92, topY + 0.68, -0.15);
      h2.rotation.z = -s * 0.25;
      g.add(h2);
    }
  } else if (headgear === 'runic_monolith') {
    g.add(makeBox(headW * 1.22, 0.48, headW * 1.22, mats.armor, 0, topY + 0.24, 0));
    g.add(makeBox(headW * 0.65, 0.56, headW * 0.65, mats.secondary, 0, topY + 0.72, 0));
    g.add(makeBox(0.24, 0.42, 0.24, mats.emissive, 0, topY + 1.12, 0));
  } else if (headgear === 'magma_crest') {
    for (let i = -2; i <= 2; i++) {
      const h = 0.72 - Math.abs(i) * 0.14;
      const spike = makeBox(0.18, h, 0.22, i === 0 ? mats.emissive : mats.armor, i * 0.24, topY + h * 0.45, 0);
      spike.rotation.z = -i * 0.14;
      g.add(spike);
    }
  } else if (headgear === 'void_halo_crown' || headgear === 'celestial_halo') {
    const halo = new THREE.Mesh(new THREE.TorusGeometry(headW * 0.85, 0.08, 6, 16), mats.emissive);
    halo.position.set(0, topY + 0.65, -0.1);
    halo.rotation.x = Math.PI * 0.32;
    g.add(halo);
    for (let i = -1; i <= 1; i++) {
      const shard = makeBox(0.16, 0.52 - Math.abs(i) * 0.12, 0.16, mats.secondary, i * 0.34, topY + 0.32, 0.18);
      g.add(shard);
    }
  } else if (headgear === 'frost_tiara' || headgear === 'coral_crest') {
    for (let i = -2; i <= 2; i++) {
      const h = 0.62 - Math.abs(i) * 0.11;
      const crystal = new THREE.Mesh(new THREE.ConeGeometry(0.14, h, 4), i % 2 === 0 ? mats.emissive : mats.secondary);
      crystal.position.set(i * 0.24, topY + h * 0.45, 0.12);
      crystal.rotation.z = -i * 0.18;
      g.add(crystal);
    }
  } else if (headgear === 'angler_lure') {
    const stalk = makeBox(0.08, 0.75, 0.08, mats.armor, 0, topY + 0.35, 0.25);
    stalk.rotation.x = 0.55;
    g.add(stalk);
    const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), mats.emissive);
    bulb.position.set(0, topY + 0.68, 0.68);
    g.add(bulb);
  } else if (headgear === 'pharaoh_nemes') {
    g.add(makeBox(headW * 1.48, 0.36, headW * 1.15, mats.secondary, 0, topY + 0.12, -0.05));
    g.add(makeBox(0.26, headH * 1.2, 0.32, mats.cloth, -headW * 0.62, 0, 0.05));
    g.add(makeBox(0.26, headH * 1.2, 0.32, mats.cloth, headW * 0.62, 0, 0.05));
    g.add(makeBox(0.16, 0.42, 0.16, mats.emissive, 0, topY + 0.34, headW * 0.56));
  } else if (headgear === 'mech_visor') {
    g.add(makeBox(headW * 1.18, 0.32, headW * 1.18, mats.armor, 0, topY + 0.14, 0));
    g.add(makeBox(0.08, 0.68, 0.08, mats.secondary, headW * 0.52, topY + 0.48, -0.1));
    g.add(makeBox(0.14, 0.14, 0.14, mats.emissive, headW * 0.52, topY + 0.82, -0.1));
  } else if (headgear === 'antler_canopy') {
    for (const s of [-1, 1]) {
      const b1 = makeBox(0.14, 0.85, 0.14, mats.armor, s * headW * 0.55, topY + 0.38, 0);
      b1.rotation.z = -s * 0.45;
      g.add(b1);
      g.add(makeBox(0.42, 0.32, 0.42, mats.secondary, s * headW * 0.88, topY + 0.78, 0));
    }
  }

  return g;
}

function buildBackAccessory3D(
  acc: BossBackAccessory,
  mats: BossMaterialSet,
  torsoW: number,
  torsoH: number,
  torsoD: number,
  wingsOut: THREE.Object3D[],
  spinOut: THREE.Object3D[],
): THREE.Group {
  const g = new THREE.Group();
  const backZ = -torsoD * 0.52;

  if (acc === 'tattered_cape') {
    const cape = makeBox(torsoW * 1.12, torsoH * 1.55, 0.12, mats.cloth, 0, -torsoH * 0.18, backZ - 0.16);
    cape.rotation.x = 0.14;
    g.add(cape);
    g.add(makeBox(torsoW * 1.24, 0.24, 0.26, mats.secondary, 0, torsoH * 0.48, backZ - 0.08));
  } else if (acc === 'dorsal_fins' || acc === 'bone_spines' || acc === 'frost_spires') {
    for (let i = 0; i < 4; i++) {
      const h = 0.85 - i * 0.14;
      const fin = makeBox(0.16, h, 0.55, i % 2 === 0 ? mats.emissive : mats.secondary, 0, torsoH * 0.4 - i * 0.42, backZ - 0.28);
      fin.rotation.x = -0.38;
      g.add(fin);
    }
  } else if (acc === 'rune_rings' || acc === 'void_halo') {
    const outer = new THREE.Mesh(new THREE.TorusGeometry(torsoW * 0.92, 0.1, 6, 18), mats.emissive);
    outer.position.set(0, torsoH * 0.22, backZ - 0.35);
    g.add(outer);
    spinOut.push(outer);
    const inner = new THREE.Mesh(new THREE.TorusGeometry(torsoW * 0.62, 0.08, 6, 12), mats.secondary);
    inner.position.set(0, torsoH * 0.22, backZ - 0.42);
    g.add(inner);
    spinOut.push(inner);
  } else if (acc === 'magma_vents' || acc === 'steam_pack') {
    for (const s of [-1, 1]) {
      g.add(makeBox(0.45, 1.3, 0.45, mats.armor, s * torsoW * 0.32, torsoH * 0.25, backZ - 0.32));
      g.add(makeBox(0.32, 0.22, 0.32, mats.emissive, s * torsoW * 0.32, torsoH * 0.92, backZ - 0.32));
    }
    if (acc === 'steam_pack') {
      const gear = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.16, 8), mats.secondary);
      gear.rotation.x = Math.PI / 2;
      gear.position.set(0, torsoH * 0.15, backZ - 0.58);
      g.add(gear);
      spinOut.push(gear);
    }
  } else if (acc === 'dragon_wings' || acc === 'celestial_wings') {
    for (const s of [-1, 1]) {
      const wingPivot = new THREE.Group();
      wingPivot.position.set(s * torsoW * 0.42, torsoH * 0.28, backZ - 0.12);
      const wingMain = makeBox(2.2, 1.15, 0.12, acc === 'celestial_wings' ? mats.emissive : mats.cloth, s * 1.15, 0.25, -0.2);
      wingMain.rotation.y = -s * 0.28;
      wingPivot.add(wingMain);
      const wingFrame = makeBox(2.35, 0.18, 0.18, mats.secondary, s * 1.18, 0.82, -0.2);
      wingFrame.rotation.y = -s * 0.28;
      wingPivot.add(wingFrame);
      g.add(wingPivot);
      wingsOut.push(wingPivot);
    }
  } else if (acc === 'war_banners') {
    for (const s of [-1, 1]) {
      g.add(makeBox(0.1, 2.2, 0.1, mats.secondary, s * torsoW * 0.42, torsoH * 0.72, backZ - 0.18));
      g.add(makeBox(0.55, 1.15, 0.08, mats.cloth, s * torsoW * 0.42, torsoH * 1.18, backZ - 0.24));
      g.add(makeBox(0.32, 0.32, 0.1, mats.emissive, s * torsoW * 0.42, torsoH * 1.18, backZ - 0.25));
    }
  } else if (acc === 'tentacle_mantle' || acc === 'shell_spikes') {
    for (let i = -2; i <= 2; i++) {
      const sp = makeBox(0.24, 0.9, 0.28, i % 2 === 0 ? mats.armor : mats.emissive, i * 0.35, torsoH * 0.25, backZ - 0.32);
      sp.rotation.x = -0.45;
      sp.rotation.z = -i * 0.2;
      g.add(sp);
    }
  }

  return g;
}

export function buildBrobloxBossRig(
  boss: BossDefinition,
  maxAnisotropy = 4,
  lowMemoryMode = false,
): BrobloxBossRig {
  const mats = getOrCreateBossMaterials(boss, maxAnisotropy, lowMemoryMode);
  const bp = boss.blueprint;

  const root = new THREE.Group();
  root.name = `boss_broblox_${boss.id}`;

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const torso = new THREE.Group();
  const head = new THREE.Group();
  const armL = new THREE.Group();
  const armR = new THREE.Group();
  let legL: THREE.Group | undefined;
  let legR: THREE.Group | undefined;
  let jaw: THREE.Object3D | undefined;
  const extraLimbs: THREE.Object3D[] = [];
  const tailSegments: THREE.Object3D[] = [];
  const wings: THREE.Object3D[] = [];
  const spinParts: THREE.Object3D[] = [];

  // Six-face material array so the custom BROBLOX Face Texture appears crisply on the front (+Z) of the head!
  const headMaterials: THREE.Material[] = [
    mats.body,
    mats.body,
    mats.body,
    mats.body,
    mats.face, // +Z front face
    mats.body,
  ];

  const chassis = bp.chassis;

  if (chassis === 'apex_shark') {
    // BROBLOX Armored Giant Shark Boss
    torso.position.set(0, 1.55, 0);
    torso.add(makeBox(1.85, 1.45, 3.6, mats.body, 0, 0, 0));
    torso.add(makeBox(1.98, 0.65, 2.5, mats.armor, 0, 0.45, 0.1));
    torso.add(makeBox(1.65, 0.42, 3.2, mats.cloth, 0, -0.58, 0));
    // Giant blocky dorsal fin
    const dorsal = makeBox(0.24, 1.65, 1.25, mats.armor, 0, 1.38, -0.1);
    dorsal.rotation.x = -0.35;
    torso.add(dorsal);
    torso.add(makeBox(0.28, 1.1, 0.25, mats.emissive, 0, 1.3, -0.52));

    // Snout & articulated jaw
    head.position.set(0, 0.1, 2.25);
    head.add(makeBox(1.65, 0.85, 1.45, headMaterials, 0, 0.22, 0.35));
    const jawPivot = new THREE.Group();
    jawPivot.position.set(0, -0.22, 0.1);
    jawPivot.add(makeBox(1.45, 0.36, 1.2, mats.body, 0, -0.15, 0.45));
    for (let t = -2; t <= 2; t++) {
      jawPivot.add(makeBox(0.14, 0.24, 0.14, mats.secondary, t * 0.26, 0.12, 0.92));
    }
    head.add(jawPivot);
    jaw = jawPivot;
    head.add(buildHeadgear3D(bp.headgear, mats, 1.4, 0.9));
    torso.add(head);

    // Pectoral fins
    armL.position.set(-0.98, -0.15, 0.4);
    const finL = makeBox(1.65, 0.22, 1.05, mats.armor, -0.78, -0.1, 0);
    finL.rotation.z = 0.28;
    armL.add(finL);
    torso.add(armL);

    armR.position.set(0.98, -0.15, 0.4);
    const finR = makeBox(1.65, 0.22, 1.05, mats.armor, 0.78, -0.1, 0);
    finR.rotation.z = -0.28;
    armR.add(finR);
    torso.add(armR);

    // Multi-segment swishing shark tail
    let parent: THREE.Object3D = torso;
    for (let s = 0; s < 4; s++) {
      const seg = new THREE.Group();
      seg.position.set(0, 0, s === 0 ? -1.85 : -1.05);
      const w = 1.4 - s * 0.28;
      const h = 1.2 - s * 0.22;
      seg.add(makeBox(w, h, 1.15, s % 2 === 0 ? mats.body : mats.armor, 0, 0, -0.5));
      if (s === 3) {
        const tailUp = makeBox(0.22, 1.9, 0.85, mats.armor, 0, 0.55, -0.85);
        tailUp.rotation.x = -0.4;
        seg.add(tailUp);
        const tailDown = makeBox(0.2, 1.25, 0.65, mats.emissive, 0, -0.55, -0.75);
        tailDown.rotation.x = 0.4;
        seg.add(tailDown);
      }
      parent.add(seg);
      tailSegments.push(seg);
      parent = seg;
    }
    bodyPivot.add(torso);
  } else if (chassis === 'leviathan_serpent') {
    // BROBLOX Armored Sea Leviathan (like #1 Leviathan King!)
    torso.position.set(0, 2.3, 0);
    torso.add(makeBox(1.9, 2.1, 1.5, mats.body, 0, 0, 0));
    torso.add(makeBox(2.08, 1.35, 1.64, mats.armor, 0, 0.25, 0));
    torso.add(makeBox(0.65, 0.75, 0.22, mats.emissive, 0, 0.3, 0.86));
    torso.add(buildBackAccessory3D(bp.backAccessory, mats, 1.9, 2.1, 1.5, wings, spinParts));

    // Blocky regal dragon-leviathan head + articulated jaw + crown
    head.position.set(0, 1.72, 0.32);
    head.add(makeBox(1.38, 1.22, 1.52, headMaterials, 0, 0, 0.15));
    const jawPivot = new THREE.Group();
    jawPivot.position.set(0, -0.45, 0.15);
    jawPivot.add(makeBox(1.22, 0.34, 1.35, mats.armor, 0, -0.1, 0.28));
    head.add(jawPivot);
    jaw = jawPivot;
    head.add(buildHeadgear3D(bp.headgear, mats, 1.38, 1.22));
    torso.add(head);

    // Muscular BROBLOX armored arms wielding Leviathan Trident
    armL.position.set(-1.35, 0.68, 0);
    armL.add(makeBox(0.72, 0.72, 0.78, mats.armor, 0, 0.1, 0));
    armL.add(makeBox(0.56, 1.55, 0.56, mats.body, 0, -0.78, 0));
    armL.add(makeBox(0.64, 0.55, 0.64, mats.secondary, 0, -1.45, 0));
    torso.add(armL);

    armR.position.set(1.35, 0.68, 0);
    armR.add(makeBox(0.72, 0.72, 0.78, mats.armor, 0, 0.1, 0));
    armR.add(makeBox(0.56, 1.55, 0.56, mats.body, 0, -0.78, 0));
    armR.add(makeBox(0.64, 0.55, 0.64, mats.secondary, 0, -1.45, 0));
    const weapon = buildWeapon3D(bp.weaponType, mats);
    weapon.position.set(0, -1.55, 0.4);
    weapon.rotation.x = Math.PI * 0.42;
    armR.add(weapon);
    torso.add(armR);

    // Coiling 5-segment armored sea serpent tail
    let parent: THREE.Object3D = torso;
    for (let s = 0; s < 5; s++) {
      const seg = new THREE.Group();
      seg.position.set(0, s === 0 ? -1.15 : -0.15, s === 0 ? -0.45 : -1.12);
      const sz = Math.max(0.55, 1.65 - s * 0.24);
      seg.add(makeBox(sz, sz * 0.85, 1.22, s % 2 === 0 ? mats.body : mats.armor, 0, 0, -0.5));
      seg.add(makeBox(0.18, sz * 0.65, 0.48, mats.emissive, 0, sz * 0.52, -0.5));
      parent.add(seg);
      tailSegments.push(seg);
      parent = seg;
    }
    bodyPivot.add(torso);
  } else if (chassis === 'armored_crustacean') {
    // BROBLOX Giant Crab / Sea Scorpion Colossus
    torso.position.set(0, 1.6, 0);
    torso.add(makeBox(3.1, 1.35, 2.35, mats.armor, 0, 0, 0));
    torso.add(makeBox(2.55, 0.55, 1.85, mats.body, 0, 0.78, -0.1));
    torso.add(buildBackAccessory3D(bp.backAccessory, mats, 2.8, 1.4, 2.2, wings, spinParts));

    head.position.set(0, 0.35, 1.25);
    head.add(makeBox(1.5, 0.92, 0.85, headMaterials, 0, 0, 0));
    head.add(buildHeadgear3D(bp.headgear, mats, 1.4, 0.92));
    torso.add(head);

    // Massive blocky crusher pincers
    for (const [side, pivot] of [
      [-1, armL],
      [1, armR],
    ] as const) {
      pivot.position.set(side * 1.65, 0.1, 0.65);
      pivot.add(makeBox(0.75, 0.65, 1.2, mats.body, side * 0.35, 0, 0.55));
      pivot.add(makeBox(1.15, 0.95, 1.55, mats.armor, side * 0.45, 0.08, 1.65));
      pivot.add(makeBox(0.45, 0.22, 1.3, mats.emissive, side * 0.45, 0.1, 1.85));
      torso.add(pivot);
    }

    // 6 articulated crustacean walking legs
    for (let i = 0; i < 6; i++) {
      const side = i < 3 ? -1 : 1;
      const idx = i % 3;
      const leg = new THREE.Group();
      leg.position.set(side * 1.45, -0.25, 0.45 - idx * 0.75);
      const upper = makeBox(1.15, 0.34, 0.34, mats.body, side * 0.55, 0.1, 0);
      upper.rotation.z = -side * 0.3;
      leg.add(upper);
      const lower = makeBox(0.32, 1.5, 0.32, mats.armor, side * 1.15, -0.62, 0);
      lower.rotation.z = side * 0.15;
      leg.add(lower);
      torso.add(leg);
      extraLimbs.push(leg);
    }
    bodyPivot.add(torso);
  } else if (chassis === 'kraken_horror' || chassis === 'mutated_aberration') {
    // BROBLOX Deep-Sea Horror / Multi-Limbed Mutated Colossus
    torso.position.set(0, 2.25, 0);
    torso.add(makeBox(2.05, 2.35, 1.85, mats.body, 0, 0, 0));
    torso.add(makeBox(2.22, 1.15, 1.98, mats.armor, 0, 0.45, 0));
    torso.add(makeBox(0.72, 0.72, 0.24, mats.emissive, 0, 0.25, 1.02));
    torso.add(buildBackAccessory3D(bp.backAccessory, mats, 2.1, 2.3, 1.85, wings, spinParts));

    head.position.set(0, 1.85, 0.2);
    head.add(makeBox(1.55, 1.45, 1.45, headMaterials, 0, 0, 0));
    head.add(buildHeadgear3D(bp.headgear, mats, 1.55, 1.45));
    torso.add(head);

    // Arms + weapon
    armL.position.set(-1.45, 0.75, 0);
    armL.add(makeBox(0.65, 1.85, 0.65, mats.body, 0, -0.82, 0));
    armL.add(makeBox(0.82, 0.75, 0.82, mats.armor, 0, 0.15, 0));
    torso.add(armL);

    armR.position.set(1.45, 0.75, 0);
    armR.add(makeBox(0.65, 1.85, 0.65, mats.body, 0, -0.82, 0));
    armR.add(makeBox(0.82, 0.75, 0.82, mats.armor, 0, 0.15, 0));
    const weapon = buildWeapon3D(bp.weaponType, mats);
    weapon.position.set(0, -1.6, 0.35);
    weapon.rotation.x = Math.PI * 0.42;
    armR.add(weapon);
    torso.add(armR);

    // 6 writhing BROBLOX blocky tentacles / extra mutated limbs
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const tent = new THREE.Group();
      tent.position.set(Math.cos(a) * 0.95, -1.05, Math.sin(a) * 0.95);
      tent.rotation.y = -a;
      tent.add(makeBox(0.42, 1.35, 0.42, mats.body, 0.55, -0.45, 0));
      tent.add(makeBox(0.32, 1.1, 0.32, mats.emissive, 1.05, -0.95, 0));
      torso.add(tent);
      extraLimbs.push(tent);
    }
    bodyPivot.add(torso);
  } else if (chassis === 'winged_dragon') {
    // BROBLOX Winged Dragon / Mythical Phoenix Boss
    torso.position.set(0, 2.35, 0);
    torso.add(makeBox(2.05, 1.65, 2.95, mats.body, 0, 0, 0));
    torso.add(makeBox(2.2, 0.85, 2.45, mats.armor, 0, 0.45, 0));
    torso.add(makeBox(1.55, 0.35, 2.6, mats.secondary, 0, -0.78, 0));

    // Neck + Dragon Head + Jaw
    head.position.set(0, 1.25, 1.75);
    head.add(makeBox(0.95, 1.25, 0.95, mats.body, 0, -0.45, -0.35));
    head.add(makeBox(1.38, 1.05, 1.62, headMaterials, 0, 0.35, 0.32));
    const jawPivot = new THREE.Group();
    jawPivot.position.set(0, -0.12, 0.3);
    jawPivot.add(makeBox(1.18, 0.32, 1.38, mats.armor, 0, -0.1, 0.35));
    head.add(jawPivot);
    jaw = jawPivot;
    head.add(buildHeadgear3D(bp.headgear, mats, 1.38, 1.05));
    torso.add(head);

    // Sweeping Blocky Dragon Wings
    for (const s of [-1, 1]) {
      const wing = new THREE.Group();
      wing.position.set(s * 1.05, 0.65, 0.1);
      wing.add(makeBox(2.9, 0.24, 0.24, mats.armor, s * 1.45, 0.35, 0));
      wing.add(makeBox(2.8, 1.35, 0.12, mats.cloth, s * 1.45, -0.25, -0.35));
      wing.add(makeBox(1.8, 0.22, 0.16, mats.emissive, s * 2.1, -0.2, -0.36));
      torso.add(wing);
      wings.push(wing);
    }

    // Foreclaws
    armL.position.set(-1.12, -0.45, 0.85);
    armL.add(makeBox(0.55, 1.45, 0.55, mats.armor, 0, -0.65, 0));
    torso.add(armL);
    armR.position.set(1.12, -0.45, 0.85);
    armR.add(makeBox(0.55, 1.45, 0.55, mats.armor, 0, -0.65, 0));
    torso.add(armR);

    // Segmented dragon tail
    let parent: THREE.Object3D = torso;
    for (let s = 0; s < 4; s++) {
      const seg = new THREE.Group();
      seg.position.set(0, -0.08, s === 0 ? -1.55 : -1.05);
      const w = 1.25 - s * 0.22;
      seg.add(makeBox(w, w * 0.8, 1.15, s % 2 === 0 ? mats.body : mats.armor, 0, 0, -0.5));
      seg.add(makeBox(0.18, 0.45, 0.35, mats.emissive, 0, w * 0.5, -0.5));
      parent.add(seg);
      tailSegments.push(seg);
      parent = seg;
    }
    bodyPivot.add(torso);
  } else {
    // BROBLOX Bipedal Hero Chassis:
    // humanoid_warlord | colossus_titan | clockwork_mech | ethereal_sovereign
    const isTitan = chassis === 'colossus_titan' || chassis === 'clockwork_mech';
    const isEthereal = chassis === 'ethereal_sovereign';

    const legH = isTitan ? 1.85 : 1.55;
    const torsoW = isTitan ? 2.25 : 1.75;
    const torsoH = isTitan ? 2.15 : 1.85;
    const torsoD = isTitan ? 1.25 : 0.98;
    const headSize = isTitan ? 1.28 : 1.15;

    // Legs (with armored greaves & boots)
    if (!isEthereal) {
      legL = new THREE.Group();
      legL.position.set(-torsoW * 0.27, legH, 0);
      legL.add(makeBox(torsoW * 0.4, legH, torsoD * 0.82, mats.cloth, 0, -legH * 0.5, 0));
      legL.add(makeBox(torsoW * 0.46, legH * 0.48, torsoD * 0.92, mats.armor, 0, -legH * 0.72, 0.04));
      legL.add(makeBox(torsoW * 0.48, 0.28, torsoD * 1.05, mats.secondary, 0, -legH + 0.14, 0.12));
      bodyPivot.add(legL);

      legR = new THREE.Group();
      legR.position.set(torsoW * 0.27, legH, 0);
      legR.add(makeBox(torsoW * 0.4, legH, torsoD * 0.82, mats.cloth, 0, -legH * 0.5, 0));
      legR.add(makeBox(torsoW * 0.46, legH * 0.48, torsoD * 0.92, mats.armor, 0, -legH * 0.72, 0.04));
      legR.add(makeBox(torsoW * 0.48, 0.28, torsoD * 1.05, mats.secondary, 0, -legH + 0.14, 0.12));
      bodyPivot.add(legR);
    } else {
      // Ethereal Sovereign (Void Emperor, Celestial Archons): floating layered shadow/starlight lower robe + levitating crystal ring
      const robe = makeBox(torsoW * 0.95, legH * 1.05, torsoD * 0.9, mats.cloth, 0, legH * 0.55, 0);
      bodyPivot.add(robe);
      const hoverRing = new THREE.Mesh(new THREE.TorusGeometry(torsoW * 0.75, 0.09, 6, 16), mats.emissive);
      hoverRing.rotation.x = Math.PI / 2;
      hoverRing.position.set(0, 0.45, 0);
      bodyPivot.add(hoverRing);
      spinParts.push(hoverRing);
    }

    // Torso + Layered Armor Breastplate + Core Emblem + Belt + Back Accessory
    torso.position.set(0, legH + torsoH * 0.5, 0);
    torso.add(makeBox(torsoW, torsoH, torsoD, mats.cloth, 0, 0, 0));
    torso.add(makeBox(torsoW * 1.08, torsoH * 0.68, torsoD * 1.14, mats.armor, 0, torsoH * 0.12, 0));
    torso.add(makeBox(torsoW * 1.1, 0.28, torsoD * 1.16, mats.secondary, 0, -torsoH * 0.32, 0));
    // Glowing chest core / armor sigil
    torso.add(makeBox(torsoW * 0.3, torsoH * 0.26, 0.18, mats.emissive, 0, torsoH * 0.15, torsoD * 0.58));
    torso.add(buildBackAccessory3D(bp.backAccessory, mats, torsoW, torsoH, torsoD, wings, spinParts));

    // Mechanical chest gears for clockwork_mech
    if (chassis === 'clockwork_mech') {
      const chestGear = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.16, 8), mats.secondary);
      chestGear.rotation.x = Math.PI / 2;
      chestGear.position.set(0, torsoH * 0.15, torsoD * 0.64);
      torso.add(chestGear);
      spinParts.push(chestGear);
    }

    // Sculpted BROBLOX Head + Detailed Face + Headgear
    head.position.set(0, torsoH * 0.5 + headSize * 0.55, 0);
    head.add(makeBox(headSize, headSize, headSize, headMaterials, 0, 0, 0));
    head.add(buildHeadgear3D(bp.headgear, mats, headSize, headSize));
    torso.add(head);

    // Armored Shoulders (Pauldrons), Arms, Gauntlets & Weapons
    const armW = isTitan ? 0.78 : 0.62;
    const armH = isTitan ? 1.95 : 1.62;
    armL.position.set(-(torsoW * 0.5 + armW * 0.52), torsoH * 0.34, 0);
    armL.add(makeBox(armW * 1.32, armW * 1.05, armW * 1.32, mats.armor, 0, 0.12, 0));
    armL.add(makeBox(armW * 1.38, 0.18, armW * 1.38, mats.secondary, 0, 0.58, 0));
    armL.add(makeBox(armW, armH, armW, mats.body, 0, -armH * 0.45, 0));
    armL.add(makeBox(armW * 1.12, armH * 0.35, armW * 1.12, mats.armor, 0, -armH * 0.78, 0));
    if (bp.weaponType === 'dual_cutlass') {
      const offhand = buildWeapon3D('cutlass', mats);
      offhand.position.set(0, -armH * 0.9, 0.32);
      offhand.rotation.x = Math.PI * 0.44;
      armL.add(offhand);
    }
    torso.add(armL);

    armR.position.set(torsoW * 0.5 + armW * 0.52, torsoH * 0.34, 0);
    armR.add(makeBox(armW * 1.32, armW * 1.05, armW * 1.32, mats.armor, 0, 0.12, 0));
    armR.add(makeBox(armW * 1.38, 0.18, armW * 1.38, mats.secondary, 0, 0.58, 0));
    armR.add(makeBox(armW, armH, armW, mats.body, 0, -armH * 0.45, 0));
    armR.add(makeBox(armW * 1.12, armH * 0.35, armW * 1.12, mats.armor, 0, -armH * 0.78, 0));
    const mainWeapon = buildWeapon3D(bp.weaponType, mats);
    mainWeapon.position.set(0, -armH * 0.9, 0.32);
    mainWeapon.rotation.x = Math.PI * 0.44;
    armR.add(mainWeapon);
    torso.add(armR);

    bodyPivot.add(torso);
  }

  // Grounding water/arena aura ring beneath boss
  const auraRingMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(bp.palette.emissive),
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const auraRing = new THREE.Mesh(new THREE.RingGeometry(1.75, 2.35, 28), auraRingMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.12;
  root.add(auraRing);

  // Defensive block shield visual (shown when boss enters 'block' state)
  const shieldMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(bp.palette.emissive),
    transparent: true,
    opacity: 0.28,
    wireframe: true,
    depthWrite: false,
  });
  const shieldMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(2.65, 1), shieldMat);
  shieldMesh.position.set(0, 2.3, 0);
  shieldMesh.visible = false;
  root.add(shieldMesh);

  root.scale.setScalar(boss.scale);

  return {
    boss,
    root,
    bodyPivot,
    torso,
    head,
    jaw,
    armL,
    armR,
    legL,
    legR,
    extraLimbs,
    tailSegments,
    wings,
    spinParts,
    auraRing,
    shieldMesh,
    materials: mats,
    dispose: () => {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry?.dispose();
        }
      });
      auraRingMat.dispose();
      shieldMat.dispose();
    },
  };
}

export function animateBrobloxBoss(
  rig: BrobloxBossRig,
  state: BossAnimState,
  dt: number,
  elapsed: number,
): void {
  const { bodyPivot, torso, head, jaw, armL, armR, legL, legR, extraLimbs, tailSegments, wings, spinParts, auraRing, shieldMesh, materials, boss } = rig;
  const phaseBoost = 1 + (state.phase - 1) * 0.28;
  const t = elapsed * (2.6 * phaseBoost);
  const progress = state.actionDuration > 0 ? Math.min(1, 1 - state.actionTimer / state.actionDuration) : 0;

  // Animated emissive pulse for magical/volcanic/void/abyssal bosses & hit flash feedback
  const pulse = 0.85 + Math.sin(elapsed * (state.enraged ? 7.5 : 3.2)) * 0.35;
  const hitGlow = state.hitFlash > 0 ? state.hitFlash * 2.2 : 0;
  const baseEm = boss.blueprint.materials.emissiveIntensity;
  materials.emissive.emissiveIntensity = baseEm * pulse + hitGlow;
  materials.armor.emissiveIntensity = baseEm * 0.85 * pulse + hitGlow * 0.6;
  materials.body.emissiveIntensity = baseEm * 0.7 * pulse + hitGlow * 0.5;

  // Aura ring & spinning rune rings / clockwork gears
  auraRing.rotation.z = elapsed * (state.enraged ? 1.4 : 0.55);
  const auraScale = state.action === 'phase_transition' ? 1.65 : state.enraged ? 1.22 : 1.0;
  auraRing.scale.setScalar(THREE.MathUtils.damp(auraRing.scale.x, auraScale, 6, dt));
  for (let i = 0; i < spinParts.length; i++) {
    spinParts[i].rotation.z = elapsed * (i % 2 === 0 ? 1.3 : -1.8) * phaseBoost;
  }

  shieldMesh.visible = state.action === 'block';
  if (shieldMesh.visible) {
    shieldMesh.rotation.y = elapsed * 1.8;
    shieldMesh.rotation.x = Math.sin(elapsed * 2) * 0.25;
  }

  // Default relaxed targets
  let targetBodyY = 0;
  let targetBodyRotX = 0;
  let targetBodyRotZ = 0;
  let targetArmLX = Math.sin(t) * 0.16;
  let targetArmRX = -Math.sin(t) * 0.16;
  let targetArmLZ = 0.08;
  let targetArmRZ = -0.08;
  let targetHeadY = Math.sin(elapsed * 0.9) * 0.16;
  let targetHeadX = 0;
  let targetJawX = Math.sin(elapsed * 2.2) * 0.08 + 0.06;

  if (state.action === 'intro') {
    // Dramatic rising emergence + arms raised roar
    targetBodyY = -2.2 * (1 - progress) + Math.sin(progress * Math.PI) * 0.45;
    targetArmLX = -2.2 * Math.sin(progress * Math.PI);
    targetArmRX = -2.2 * Math.sin(progress * Math.PI);
    targetArmLZ = 0.55;
    targetArmRZ = -0.55;
    targetHeadX = -0.35 * Math.sin(progress * Math.PI);
    targetJawX = 0.55;
  } else if (state.action === 'death') {
    // Collapse backward & sink into the ocean
    targetBodyY = -progress * 3.8;
    targetBodyRotX = -progress * 1.35;
    targetBodyRotZ = progress * 0.35;
    targetArmLX = -0.9;
    targetArmRX = -0.7;
  } else if (state.action === 'phase_transition') {
    // Enrage shockwave power-up stance
    targetBodyY = Math.sin(progress * Math.PI) * 0.9;
    targetArmLX = -2.5;
    targetArmRX = -2.5;
    targetArmLZ = 0.7;
    targetArmRZ = -0.7;
    targetHeadX = -0.4;
    targetJawX = 0.65;
  } else if (state.action === 'attack_melee') {
    // Telegraph raise then powerful downward weapon cleave
    if (progress < 0.42) {
      targetArmRX = -2.45;
      targetArmLX = -1.2;
      targetBodyRotX = -0.18;
    } else {
      targetArmRX = 1.15;
      targetArmLX = 0.6;
      targetBodyRotX = 0.28;
      targetJawX = 0.5;
    }
  } else if (state.action === 'attack_ranged' || state.action === 'attack_special') {
    // Channel & launch projectile / shockwave
    targetArmRX = -1.45;
    targetArmLX = -1.45;
    targetArmLZ = 0.45;
    targetArmRZ = -0.45;
    targetBodyY = state.action === 'attack_special' ? Math.sin(progress * Math.PI) * 0.75 : 0.15;
    targetJawX = 0.48;
  } else if (state.action === 'block') {
    targetArmLX = -1.25;
    targetArmRX = -1.25;
    targetArmLZ = -0.55;
    targetArmRZ = 0.55;
  } else if (state.action === 'damage' || state.action === 'stagger') {
    targetBodyRotX = -0.35;
    targetHeadX = -0.25;
    targetArmLX = -0.6;
    targetArmRX = -0.6;
  } else {
    // Idle / Walk / Run breathing & locomotion
    const moveAmp = Math.min(1, state.speedRatio);
    targetBodyY = Math.sin(elapsed * 2.2) * 0.12 + (boss.blueprint.chassis === 'ethereal_sovereign' ? 0.45 : 0);
    targetBodyRotX = moveAmp * 0.12;
    targetArmLX = Math.sin(t) * (0.2 + moveAmp * 0.65);
    targetArmRX = -Math.sin(t) * (0.2 + moveAmp * 0.55) - 0.18;
    if (legL && legR) {
      legL.rotation.x = THREE.MathUtils.damp(legL.rotation.x, -Math.sin(t) * 0.75 * moveAmp, 10, dt);
      legR.rotation.x = THREE.MathUtils.damp(legR.rotation.x, Math.sin(t) * 0.75 * moveAmp, 10, dt);
    }
  }

  // Smooth exponential damping so every boss movement feels heavy and polished
  bodyPivot.position.y = THREE.MathUtils.damp(bodyPivot.position.y, targetBodyY, 9, dt);
  bodyPivot.rotation.x = THREE.MathUtils.damp(bodyPivot.rotation.x, targetBodyRotX, 9, dt);
  bodyPivot.rotation.z = THREE.MathUtils.damp(bodyPivot.rotation.z, targetBodyRotZ, 9, dt);
  torso.scale.y = 1 + Math.sin(elapsed * 2.4) * 0.025; // Breathing chest expansion

  head.rotation.y = THREE.MathUtils.damp(head.rotation.y, targetHeadY, 8, dt);
  head.rotation.x = THREE.MathUtils.damp(head.rotation.x, targetHeadX, 8, dt);
  if (jaw) {
    jaw.rotation.x = THREE.MathUtils.damp(jaw.rotation.x, targetJawX, 12, dt);
  }

  armL.rotation.x = THREE.MathUtils.damp(armL.rotation.x, targetArmLX, 12, dt);
  armR.rotation.x = THREE.MathUtils.damp(armR.rotation.x, targetArmRX, 12, dt);
  armL.rotation.z = THREE.MathUtils.damp(armL.rotation.z, targetArmLZ, 10, dt);
  armR.rotation.z = THREE.MathUtils.damp(armR.rotation.z, targetArmRZ, 10, dt);

  // Tail undulation (leviathans, sharks, dragons)
  for (let i = 0; i < tailSegments.length; i++) {
    tailSegments[i].rotation.y = Math.sin(elapsed * (3.2 * phaseBoost) - i * 0.75) * (0.22 + i * 0.06);
  }

  // Wing flap animation (dragons, phoenixes, celestial bosses)
  for (let i = 0; i < wings.length; i++) {
    const side = i === 0 ? -1 : 1;
    wings[i].rotation.z = side * (0.15 + Math.sin(elapsed * (4.2 * phaseBoost)) * 0.42);
  }

  // Crustacean legs & Kraken tentacles
  for (let i = 0; i < extraLimbs.length; i++) {
    extraLimbs[i].rotation.z = Math.sin(elapsed * (3.8 * phaseBoost) + i * 1.1) * 0.34;
    extraLimbs[i].rotation.x = Math.cos(elapsed * (2.6 * phaseBoost) + i * 0.8) * 0.24;
  }
}
