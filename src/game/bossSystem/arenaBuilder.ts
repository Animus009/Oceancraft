import * as THREE from 'three';
import type { BossDefinition } from '../types';
import type { BossArenaType } from './types';

export interface ActiveBossArena {
  group: THREE.Group;
  center: THREE.Vector3;
  radius: number;
  arenaType: BossArenaType;
  spinners: THREE.Object3D[];
  pulsingMeshes: THREE.Mesh[];
  hazardRing: THREE.Mesh;
  hazardMat: THREE.MeshBasicMaterial;
  hazardActive: boolean;
  hazardProgress: number;
  hazardMaxRadius: number;
  dispose: () => void;
}

export function buildBossArena3D(boss: BossDefinition, center: THREE.Vector3): ActiveBossArena {
  const arenaType = boss.blueprint.arenaType;
  const pal = boss.blueprint.palette;
  const group = new THREE.Group();
  group.name = `boss_arena_${boss.id}`;
  group.position.set(center.x, 0, center.z);

  const radius = 34;
  const spinners: THREE.Object3D[] = [];
  const pulsingMeshes: THREE.Mesh[] = [];
  const ownMaterials: THREE.Material[] = [];

  const stoneMat = new THREE.MeshStandardMaterial({
    color:
      arenaType === 'volcanic_caldera'
        ? '#261a19'
        : arenaType === 'frozen_citadel'
          ? '#6cb4d8'
          : arenaType === 'sky_sanctum'
            ? '#d9e2ec'
            : arenaType === 'void_rift'
              ? '#18102b'
              : arenaType === 'pirate_fortress' || arenaType === 'haunted_galleon'
                ? '#4c3423'
                : '#354856',
    roughness: arenaType === 'frozen_citadel' ? 0.22 : 0.78,
    metalness: arenaType === 'clockwork_foundry' ? 0.72 : 0.18,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(pal.secondary),
    roughness: 0.35,
    metalness: 0.7,
  });

  const glowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(pal.emissive),
    emissive: new THREE.Color(pal.emissive),
    emissiveIntensity: 1.45,
    roughness: 0.25,
    metalness: 0.2,
  });
  ownMaterials.push(stoneMat, trimMat, glowMat);

  // Open-ocean perimeter ring of 8 thematic monoliths/pillars (no enclosed box walls!)
  const pillarCount = 8;
  for (let i = 0; i < pillarCount; i++) {
    const a = (i / pillarCount) * Math.PI * 2;
    const px = Math.cos(a) * radius;
    const pz = Math.sin(a) * radius;

    const pillar = new THREE.Group();
    pillar.position.set(px, -0.8, pz);
    pillar.lookAt(center.x, 0, center.z);

    if (arenaType === 'volcanic_caldera') {
      const crag = new THREE.Mesh(new THREE.ConeGeometry(2.8, 12 + (i % 3) * 3, 6), stoneMat);
      crag.position.y = 5.5;
      pillar.add(crag);
      const lavaStripe = new THREE.Mesh(new THREE.BoxGeometry(0.6, 8.5, 0.8), glowMat);
      lavaStripe.position.set(0, 4.2, 1.3);
      pillar.add(lavaStripe);
      pulsingMeshes.push(lavaStripe);
    } else if (arenaType === 'frozen_citadel') {
      const spire = new THREE.Mesh(new THREE.OctahedronGeometry(2.4, 0), stoneMat);
      spire.scale.set(1, 3.6, 1);
      spire.position.y = 6.2;
      pillar.add(spire);
      const crystal = new THREE.Mesh(new THREE.ConeGeometry(0.9, 4.5, 4), glowMat);
      crystal.position.set(0, 11.2, 0);
      pillar.add(crystal);
      pulsingMeshes.push(crystal);
    } else if (arenaType === 'pirate_fortress' || arenaType === 'haunted_galleon') {
      // Shipwreck masts / wooden bastion towers with glowing cursed lanterns
      const mast = new THREE.Mesh(new THREE.BoxGeometry(1.1, 13, 1.1), stoneMat);
      mast.position.y = 6.2;
      pillar.add(mast);
      const yard = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.45, 0.45), trimMat);
      yard.position.y = 10.2;
      pillar.add(yard);
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.3, 5), trimMat);
      chain.position.set(0, 9.65, 0.42);
      chain.rotation.x = 0.25;
      pillar.add(chain);
      const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.0, 0.85), glowMat);
      lantern.position.set(0, 8.65, 0.6);
      pillar.add(lantern);
      pulsingMeshes.push(lantern);
    } else if (arenaType === 'clockwork_foundry') {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(2.6, 11.5, 2.6), stoneMat);
      tower.position.y = 5.5;
      pillar.add(tower);
      const gear = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.35, 6, 10), trimMat);
      gear.position.set(0, 7.5, 1.5);
      pillar.add(gear);
      spinners.push(gear);
      const core = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), glowMat);
      core.position.set(0, 11.8, 0);
      pillar.add(core);
      pulsingMeshes.push(core);
    } else if (arenaType === 'void_rift' || arenaType === 'sky_sanctum') {
      // Sea-anchored dimensional monoliths + spinning crown rings
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.0, 2.8), trimMat);
      plinth.position.y = 0.6;
      pillar.add(plinth);
      const obelisk = new THREE.Mesh(new THREE.BoxGeometry(1.8, 11.5 + (i % 2) * 1.8, 1.8), stoneMat);
      obelisk.position.y = 6.2 + (i % 2) * 0.9;
      pillar.add(obelisk);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.16, 6, 14), glowMat);
      ring.position.set(0, 12.2 + (i % 2) * 1.6, 0);
      pillar.add(ring);
      spinners.push(ring);
      pulsingMeshes.push(ring);
    } else {
      // underwater_abyss / ancient_temple / coral_sanctuary
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.9, 2.2, 2.9), stoneMat);
      base.position.y = 1.0;
      pillar.add(base);
      const col = new THREE.Mesh(new THREE.BoxGeometry(2.0, 10.2, 2.0), stoneMat);
      col.position.y = 6.8;
      pillar.add(col);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.1, 2.7), trimMat);
      cap.position.y = 12.2;
      pillar.add(cap);
      const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), glowMat);
      beacon.position.y = 14.0;
      pillar.add(beacon);
      spinners.push(beacon);
      pulsingMeshes.push(beacon);
    }

    group.add(pillar);
  }

  // Subtle glowing sea boundary ring marking the boss arena perimeter
  const borderMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(pal.emissive),
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  ownMaterials.push(borderMat);
  const borderRing = new THREE.Mesh(new THREE.RingGeometry(radius - 0.55, radius + 0.55, 48), borderMat);
  borderRing.rotation.x = -Math.PI / 2;
  borderRing.position.y = 0.22;
  group.add(borderRing);

  // Expanding AoE Shockwave Hazard Telegraph Ring
  const hazardMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(pal.emissive),
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  ownMaterials.push(hazardMat);
  const hazardRing = new THREE.Mesh(new THREE.RingGeometry(0.82, 1.0, 36), hazardMat);
  hazardRing.rotation.x = -Math.PI / 2;
  hazardRing.position.y = 0.35;
  hazardRing.visible = false;
  group.add(hazardRing);

  return {
    group,
    center: center.clone(),
    radius,
    arenaType,
    spinners,
    pulsingMeshes,
    hazardRing,
    hazardMat,
    hazardActive: false,
    hazardProgress: 0,
    hazardMaxRadius: 24,
    dispose: () => {
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry?.dispose();
        }
      });
      ownMaterials.forEach((m) => m.dispose());
    },
  };
}

export function updateBossArena3D(arena: ActiveBossArena, dt: number, elapsed: number, bossPos: THREE.Vector3): void {
  for (let i = 0; i < arena.spinners.length; i++) {
    arena.spinners[i].rotation.y = elapsed * (0.9 + (i % 3) * 0.25);
    arena.spinners[i].rotation.z = Math.sin(elapsed + i) * 0.25;
  }

  if (arena.hazardActive) {
    arena.hazardProgress += dt * 1.15;
    arena.hazardRing.visible = true;
    arena.hazardRing.position.set(
      bossPos.x - arena.center.x,
      0.38,
      bossPos.z - arena.center.z,
    );
    const r = Math.max(1.5, arena.hazardProgress * arena.hazardMaxRadius);
    arena.hazardRing.scale.setScalar(r);
    arena.hazardMat.opacity = Math.max(0, 0.72 * (1 - arena.hazardProgress));
    if (arena.hazardProgress >= 1) {
      arena.hazardActive = false;
      arena.hazardProgress = 0;
      arena.hazardRing.visible = false;
    }
  }
}
