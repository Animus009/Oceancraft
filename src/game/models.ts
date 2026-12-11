import * as THREE from 'three';
import { buildBaseElementMesh } from './baseElements';
import { buildRaftPropMesh } from './raftProps';
import type { ProceduralMaterialBank } from './textures';
import type { BossDefinition, BuildPieceType, CrewJob, IslandAnimalKind, IslandBiome } from './types';

export const RAFT_TILE_SIZE = 2.4;
export const RAFT_STORY_HEIGHT = 2.6;

let cachedRadarScreenMat: THREE.MeshStandardMaterial | null = null;
function getRadarScreenMaterial(): THREE.MeshStandardMaterial {
  if (cachedRadarScreenMat) return cachedRadarScreenMat;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#03191d';
  ctx.fillRect(0, 0, 256, 192);
  // Subtle tactical grid
  ctx.strokeStyle = 'rgba(0, 245, 212, 0.18)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 256; x += 24) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 192); ctx.stroke();
  }
  for (let y = 0; y <= 192; y += 24) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
  }
  // Radar rings
  const cx = 104, cy = 96;
  for (const r of [24, 50, 76]) {
    ctx.strokeStyle = 'rgba(0, 245, 212, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  }
  // Sweep wedge
  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 76);
  grad.addColorStop(0, 'rgba(0, 245, 212, 0.55)');
  grad.addColorStop(1, 'rgba(0, 245, 212, 0.04)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, 76, -1.0, -0.2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5efce8';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(-0.2) * 76, cy + Math.sin(-0.2) * 76); ctx.stroke();
  // Boss & island blips
  ctx.fillStyle = '#ff5c5c';
  ctx.beginPath(); ctx.arc(cx + 34, cy - 28, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(cx - 42, cy + 20, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4ade80';
  ctx.beginPath(); ctx.arc(cx + 18, cy + 44, 4, 0, Math.PI * 2); ctx.fill();
  // Right readout bars
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 12px monospace';
  ctx.fillText('RADAR', 192, 34);
  ctx.fillStyle = '#5efce8';
  ctx.fillRect(192, 46, 48, 8);
  ctx.fillStyle = '#ff6b6b';
  ctx.fillRect(192, 64, 38, 8);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(192, 82, 42, 8);
  ctx.fillStyle = 'rgba(0,245,212,0.5)';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(192, 108 + i * 14, 30 + (i % 2) * 18, 6);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedRadarScreenMat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: 0x16a39a,
    emissiveMap: tex,
    emissiveIntensity: 1.1,
    roughness: 0.18,
    metalness: 0.15,
  });
  return cachedRadarScreenMat;
}

/**
 * Composite 3-12 part procedural 3D models with bottom-center pivots
 * and contrasting PBR roughness/metalness.
 */
export function buildRaftBlockMesh(
  type: BuildPieceType,
  mats: ProceduralMaterialBank,
  propId?: string,
  elementId?: string,
): THREE.Group {
  if (type === 'raft_prop') {
    const propGroup = buildRaftPropMesh(propId || 'prop_001', mats);
    propGroup.position.y = 0.24;
    return propGroup;
  }
  if (type === 'base_element') {
    return buildBaseElementMesh(elementId || 'elem_001', mats);
  }
  const g = new THREE.Group();
  const S = RAFT_TILE_SIZE;
  const H = RAFT_STORY_HEIGHT;

  if (type === 'foundation') {
    // Main buoyant plank deck (uses active raft paint/wood texture!)
    const deck = new THREE.Mesh(new THREE.BoxGeometry(S - 0.04, 0.24, S - 0.04), mats.raftPlank);
    deck.position.y = 0.12;
    deck.castShadow = true;
    deck.receiveShadow = true;
    g.add(deck);

    // Colorful painted border strake + brass corner caps
    const borderGeoX = new THREE.BoxGeometry(S - 0.02, 0.08, 0.08);
    const borderGeoZ = new THREE.BoxGeometry(0.08, 0.08, S - 0.02);
    for (const side of [-1, 1]) {
      const bx = new THREE.Mesh(borderGeoX, mats.paintedTrim);
      bx.position.set(0, 0.21, side * (S / 2 - 0.05));
      g.add(bx);
      const bz = new THREE.Mesh(borderGeoZ, mats.paintedTrim);
      bz.position.set(side * (S / 2 - 0.05), 0.21, 0);
      g.add(bz);
    }

    // Cross timber float logs underneath
    const logGeo = new THREE.CylinderGeometry(0.16, 0.16, S - 0.08, 8);
    logGeo.rotateZ(Math.PI / 2);
    for (const lz of [-0.72, 0.72]) {
      const log = new THREE.Mesh(logGeo, mats.darkWood);
      log.position.set(0, -0.06, lz);
      g.add(log);
    }

    // Corner rope lashings
    const lashGeo = new THREE.TorusGeometry(0.14, 0.035, 6, 10);
    for (const [lx, lz] of [[-0.85, -0.72], [0.85, -0.72], [-0.85, 0.72], [0.85, 0.72]]) {
      const lash = new THREE.Mesh(lashGeo, mats.rope);
      lash.position.set(lx, 0.05, lz);
      lash.rotation.y = Math.PI / 2;
      g.add(lash);
    }
  } else if (type === 'iron_foundation') {
    // Riveted steel diamond-plate deck with brass corner guards and buoyancy pontoons
    const deck = new THREE.Mesh(new THREE.BoxGeometry(S - 0.03, 0.26, S - 0.03), mats.ironDeck);
    deck.position.y = 0.13;
    deck.castShadow = true;
    deck.receiveShadow = true;
    g.add(deck);
    for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const corner = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 0.26), mats.brass);
      corner.position.set(cx * (S / 2 - 0.13), 0.13, cz * (S / 2 - 0.13));
      g.add(corner);
    }
    const pontoonGeo = new THREE.CylinderGeometry(0.19, 0.19, S - 0.08, 10);
    pontoonGeo.rotateZ(Math.PI / 2);
    for (const lz of [-0.74, 0.74]) {
      const p = new THREE.Mesh(pontoonGeo, mats.iron);
      p.position.set(0, -0.08, lz);
      g.add(p);
    }
  } else if (type === 'wall' || type === 'window_wall' || type === 'door_wall') {
    // Corner support posts
    const postGeo = new THREE.BoxGeometry(0.18, H, 0.18);
    for (const px of [-S / 2 + 0.11, S / 2 - 0.11]) {
      const post = new THREE.Mesh(postGeo, mats.darkWood);
      post.position.set(px, H / 2, -S / 2 + 0.12);
      post.castShadow = true;
      post.receiveShadow = true;
      g.add(post);
    }
    if (type === 'wall') {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(S - 0.18, H - 0.08, 0.14), mats.raftPlank);
      panel.position.set(0, H / 2, -S / 2 + 0.12);
      panel.castShadow = true;
      panel.receiveShadow = true;
      g.add(panel);
      const beam = new THREE.Mesh(new THREE.BoxGeometry(S, 0.16, 0.2), mats.paintedTrim);
      beam.position.set(0, H - 0.08, -S / 2 + 0.12);
      g.add(beam);
      const dado = new THREE.Mesh(new THREE.BoxGeometry(S - 0.16, 0.14, 0.18), mats.paintedTrim);
      dado.position.set(0, 0.96, -S / 2 + 0.12);
      g.add(dado);
    } else if (type === 'window_wall') {
      const lower = new THREE.Mesh(new THREE.BoxGeometry(S - 0.18, 0.95, 0.14), mats.raftPlank);
      lower.position.set(0, 0.475, -S / 2 + 0.12);
      lower.castShadow = true;
      g.add(lower);
      const upper = new THREE.Mesh(new THREE.BoxGeometry(S - 0.18, 0.55, 0.14), mats.raftPlank);
      upper.position.set(0, H - 0.275, -S / 2 + 0.12);
      upper.castShadow = true;
      g.add(upper);
      for (const sx of [-0.82, 0.82]) {
        const side = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.12, 0.14), mats.raftPlank);
        side.position.set(sx, 1.5, -S / 2 + 0.12);
        g.add(side);
      }
      const sill = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 0.24), mats.darkWood);
      sill.position.set(0, 0.96, -S / 2 + 0.12);
      g.add(sill);
    } else {
      // Doorway
      const header = new THREE.Mesh(new THREE.BoxGeometry(S - 0.18, 0.52, 0.16), mats.raftPlank);
      header.position.set(0, H - 0.26, -S / 2 + 0.12);
      header.castShadow = true;
      g.add(header);
      for (const sx of [-0.85, 0.85]) {
        const side = new THREE.Mesh(new THREE.BoxGeometry(0.46, H - 0.5, 0.14), mats.raftPlank);
        side.position.set(sx, (H - 0.5) / 2, -S / 2 + 0.12);
        side.castShadow = true;
        g.add(side);
      }
    }
  } else if (type === 'roof') {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(S - 0.02, 0.2, S - 0.02), mats.roofShingle);
    slab.position.y = 0.1;
    slab.castShadow = true;
    slab.receiveShadow = true;
    g.add(slab);
    for (const bx of [-0.9, 0, 0.9]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, S - 0.06), mats.darkWood);
      beam.position.set(bx, -0.06, 0);
      g.add(beam);
    }
  } else if (type === 'stairs') {
    const steps = 6;
    for (let i = 0; i < steps; i++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(S * 0.78, 0.18, S / steps + 0.06), mats.raftPlank);
      step.position.set(0, ((i + 0.5) / steps) * H, S / 2 - ((i + 0.5) / steps) * S);
      step.castShadow = true;
      step.receiveShadow = true;
      g.add(step);
    }
    for (const sx of [-S * 0.4, S * 0.4]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, Math.hypot(S, H)), mats.darkWood);
      rail.position.set(sx, H * 0.5, 0);
      rail.rotation.x = Math.atan2(H, S);
      g.add(rail);
    }
  } else if (type === 'railing') {
    for (const px of [-S / 2 + 0.14, 0, S / 2 - 0.14]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.96, 0.12), mats.darkWood);
      post.position.set(px, 0.48, -S / 2 + 0.12);
      post.castShadow = true;
      g.add(post);
    }
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(S, 0.11, 0.18), mats.paintedTrim);
    topRail.position.set(0, 0.96, -S / 2 + 0.12);
    g.add(topRail);
    const midRail = new THREE.Mesh(new THREE.BoxGeometry(S - 0.12, 0.08, 0.08), mats.rope);
    midRail.position.set(0, 0.52, -S / 2 + 0.12);
    g.add(midRail);
  } else if (type === 'archway') {
    for (const px of [-S / 2 + 0.16, S / 2 - 0.16]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.22, H, 0.22), mats.darkWood);
      pillar.position.set(px, H / 2, -S / 2 + 0.14);
      pillar.castShadow = true;
      g.add(pillar);
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.72, 0.14), mats.paintedTrim);
      brace.position.set(px + (px < 0 ? 0.26 : -0.26), H - 0.44, -S / 2 + 0.14);
      brace.rotation.z = px < 0 ? -0.72 : 0.72;
      g.add(brace);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(S, 0.24, 0.28), mats.paintedTrim);
    lintel.position.set(0, H - 0.12, -S / 2 + 0.14);
    lintel.castShadow = true;
    g.add(lintel);
    const lanternRod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.14, 5), mats.iron);
    lanternRod.position.set(0, H - 0.27, -S / 2 + 0.14);
    const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.14, 6), mats.brass);
    lanternCap.position.set(0, H - 0.36, -S / 2 + 0.14);
    const lanternGlow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.08, 0.22, 6),
      new THREE.MeshBasicMaterial({ color: 0xffd166 }),
    );
    lanternGlow.position.set(0, H - 0.52, -S / 2 + 0.14);
    const lanternBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.05, 6), mats.brass);
    lanternBase.position.set(0, H - 0.65, -S / 2 + 0.14);
    g.add(lanternRod, lanternCap, lanternGlow, lanternBase);
  } else if (type === 'boarding_ramp') {
    // Sloped shore boarding gangplank extending cleanly off the deck edge
    const plank = new THREE.Mesh(new THREE.BoxGeometry(S * 0.76, 0.14, S * 1.15), mats.raftPlank);
    plank.position.set(0, 0.06, -S * 0.25);
    plank.rotation.x = 0.24;
    plank.castShadow = true;
    plank.receiveShadow = true;
    g.add(plank);
    for (let i = 0; i < 5; i++) {
      const cleat = new THREE.Mesh(new THREE.BoxGeometry(S * 0.72, 0.05, 0.09), mats.paintedTrim);
      const t = i / 4;
      cleat.position.set(0, 0.36 - t * 0.54, 0.72 - t * 2.1);
      g.add(cleat);
    }
    for (const sx of [-S * 0.38, S * 0.38]) {
      const postA = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.95, 6), mats.darkWood);
      postA.position.set(sx, 0.65, 0.8);
      const postB = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.85, 6), mats.darkWood);
      postB.position.set(sx, 0.15, -1.35);
      const ropeRail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.28, 6), mats.rope);
      ropeRail.position.set(sx, 0.82, -0.28);
      ropeRail.rotation.x = Math.PI / 2 + 0.23;
      g.add(postA, postB, ropeRail);
    }
  } else if (type === 'campfire') {
    // Stone ring hearth + crossed logs + glowing flame + iron grill grate seated flush on 0.24 deck
    const stoneGeo = new THREE.DodecahedronGeometry(0.18, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const st = new THREE.Mesh(stoneGeo, mats.rock);
      st.position.set(Math.cos(a) * 0.56, 0.3, Math.sin(a) * 0.56);
      st.scale.set(1.1, 0.75, 1.1);
      g.add(st);
    }
    for (let i = 0; i < 3; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.85, 6), mats.darkWood);
      log.position.set(0, 0.34, 0);
      log.rotation.z = Math.PI / 2 - 0.28;
      log.rotation.y = (i / 3) * Math.PI;
      g.add(log);
    }
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.58, 7),
      new THREE.MeshBasicMaterial({ color: 0xff8c24 }),
    );
    flame.position.y = 0.64;
    flame.name = 'animated_flame';
    g.add(flame);

    const grate = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.05, 0.86), mats.iron);
    grate.position.y = 0.94;
    g.add(grate);
    for (const [lx, lz] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.74, 6), mats.iron);
      leg.position.set(lx, 0.58, lz);
      g.add(leg);
    }
  } else if (type === 'purifier') {
    // Wooden A-frame + suspended blue solar water drum + catch basin seated flush on deck
    for (const sx of [-0.62, 0.62]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.85, 7), mats.darkWood);
      post.position.set(sx, 1.12, 0);
      post.castShadow = true;
      g.add(post);
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.45, 7), mats.darkWood);
    bar.rotation.z = Math.PI / 2;
    bar.position.y = 1.98;
    g.add(bar);
    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.36, 0.72, 12),
      mats.verdigrisCopper,
    );
    tank.position.y = 1.44;
    tank.castShadow = true;
    g.add(tank);
    const funnel = new THREE.Mesh(
      new THREE.ConeGeometry(0.36, 0.32, 12),
      mats.brass,
    );
    funnel.rotation.x = Math.PI;
    funnel.position.y = 0.94;
    g.add(funnel);
    const basin = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.24, 0.56),
      mats.stoneBrick,
    );
    basin.position.y = 0.35;
    g.add(basin);
    const waterTop = new THREE.Mesh(
      new THREE.PlaneGeometry(0.58, 0.46),
      mats.freshWater,
    );
    waterTop.rotation.x = -Math.PI / 2;
    waterTop.position.y = 0.48;
    g.add(waterTop);
  } else if (type === 'chest') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.62, 0.74), mats.crateWood);
    base.position.y = 0.54;
    base.castShadow = true;
    g.add(base);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.22, 0.78), mats.darkWood);
    lid.position.y = 0.94;
    lid.castShadow = true;
    g.add(lid);
    for (const bx of [-0.42, 0.42]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.86, 0.8), mats.iron);
      band.position.set(bx, 0.66, 0);
      g.add(band);
    }
    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.08), mats.brass);
    clasp.position.set(0, 0.84, 0.4);
    g.add(clasp);
  } else if (type === 'crafting_table') {
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.16, 0.92), mats.raftPlank);
    top.position.y = 1.08;
    top.castShadow = true;
    g.add(top);
    for (const [lx, lz] of [[-0.6, -0.35], [0.6, -0.35], [-0.6, 0.35], [0.6, 0.35]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.88, 0.14), mats.darkWood);
      leg.position.set(lx, 0.64, lz);
      g.add(leg);
    }
    const anvil = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.22), mats.iron);
    anvil.position.set(-0.35, 1.26, 0);
    g.add(anvil);
    const blueprint = new THREE.Mesh(
      new THREE.PlaneGeometry(0.55, 0.42),
      mats.blueprintPaper,
    );
    blueprint.rotation.x = -Math.PI / 2;
    blueprint.position.set(0.26, 1.17, 0.04);
    g.add(blueprint);
  } else if (type === 'crop_plot') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.42, 1.6), mats.darkWood);
    box.position.y = 0.44;
    box.castShadow = true;
    g.add(box);
    const dirt = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.38, 1.42), mats.soil);
    dirt.position.y = 0.48;
    g.add(dirt);
    // Lush arched palm sprout + fern tufts inside planter
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 1.15, 7), mats.palmBark);
    trunk.position.y = 1.18;
    trunk.castShadow = true;
    g.add(trunk);

    const crown = new THREE.Group();
    crown.position.y = 1.72;
    crown.name = 'crop_crown';
    crown.userData = { sway: true, swaySpeed: 1.6, swayAmp: 0.07, phase: 1.4 };
    const frondGeo = createArchedFrondGeometry(1.45, 0.64);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const frond = new THREE.Mesh(frondGeo, mats.palmLeaf);
      frond.rotation.y = a;
      frond.rotation.z = 0.22 + (i % 2) * 0.16;
      frond.castShadow = true;
      crown.add(frond);
    }
    g.add(crown);

    const fernGeo = createArchedFrondGeometry(0.62, 0.3);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const fern = new THREE.Mesh(fernGeo, mats.fernLeaf);
      fern.position.set(Math.cos(a) * 0.28, 0.68, Math.sin(a) * 0.28);
      fern.rotation.y = a;
      fern.rotation.z = 0.35;
      g.add(fern);
    }
  } else if (type === 'sail') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.32, 0.95), mats.darkWood);
    base.position.y = 0.36;
    g.add(base);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 5.2, 10), mats.darkWood);
    mast.position.y = 2.7;
    mast.castShadow = true;
    g.add(mast);
    const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.6, 8), mats.darkWood);
    yard.rotation.z = Math.PI / 2;
    yard.position.set(0, 4.4, 0.12);
    g.add(yard);
    const lowerYard = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.4, 8), mats.darkWood);
    lowerYard.rotation.z = Math.PI / 2;
    lowerYard.position.set(0, 1.65, 0.12);
    g.add(lowerYard);
    // Billowing sail curve
    const sailGeo = new THREE.PlaneGeometry(3.2, 2.7, 8, 6);
    const pos = sailGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const bulge = Math.cos((y / 2.7) * Math.PI) * 0.45;
      pos.setZ(i, bulge);
    }
    sailGeo.computeVertexNormals();
    const sail = new THREE.Mesh(sailGeo, mats.sailCloth);
    sail.position.set(0, 3.05, 0.16);
    sail.castShadow = true;
    sail.name = 'sail_cloth';
    g.add(sail);
    const pennant = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.95, 3),
      mats.flagBanner,
    );
    pennant.rotation.z = -Math.PI / 2;
    pennant.position.set(0.45, 5.15, 0);
    g.add(pennant);
  } else if (type === 'wheel') {
    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.12, 0.36), mats.darkWood);
    ped.position.y = 0.56;
    ped.castShadow = true;
    g.add(ped);
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(0, 1.15, 0.24);
    wheelGroup.name = 'ship_wheel';
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.055, 8, 18), mats.darkWood);
    wheelGroup.add(rim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.16, 10), mats.brass);
    hub.rotation.x = Math.PI / 2;
    wheelGroup.add(hub);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.24, 6), mats.raftPlank);
      spoke.rotation.z = a;
      wheelGroup.add(spoke);
    }
    g.add(wheelGroup);
  } else if (type === 'cannon') {
    // Swivel naval harpoon/cannon turret (inspired by reference image 5!)
    const carriage = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.45, 1.2), mats.darkWood);
    carriage.position.y = 0.32;
    carriage.castShadow = true;
    g.add(carriage);
    const wheelGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.1, 10);
    wheelGeo.rotateZ(Math.PI / 2);
    for (const [wx, wz] of [[-0.55, -0.36], [0.55, -0.36], [-0.55, 0.36], [0.55, 0.36]]) {
      const w = new THREE.Mesh(wheelGeo, mats.iron);
      w.position.set(wx, 0.18, wz);
      g.add(w);
    }
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.23, 1.55, 12), mats.iron);
    barrel.rotation.x = Math.PI / 2 - 0.08;
    barrel.position.set(0, 0.72, -0.12);
    barrel.castShadow = true;
    g.add(barrel);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.04, 8, 12), mats.brass);
    ring.position.set(0, 0.76, -0.78);
    g.add(ring);
  } else if (type === 'lantern') {
    const baseFoot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.32), mats.iron);
    baseFoot.position.y = 0.26;
    g.add(baseFoot);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.62, 7), mats.darkWood);
    pole.position.y = 1.02;
    g.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.48), mats.darkWood);
    arm.position.set(0, 1.76, 0.2);
    g.add(arm);
    const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 5), mats.iron);
    hook.position.set(0, 1.69, 0.38);
    g.add(hook);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.14, 6), mats.iron);
    cap.position.set(0, 1.6, 0.38);
    g.add(cap);
    const glow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.09, 0.24, 6),
      new THREE.MeshBasicMaterial({ color: 0xffd166 }),
    );
    glow.position.set(0, 1.44, 0.38);
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.05, 6), mats.iron);
    dish.position.set(0, 1.31, 0.38);
    g.add(glow, dish);
  } else if (type === 'armor_wall') {
    // Reinforced riveted ironclad timber bulwark
    for (const px of [-S / 2 + 0.12, S / 2 - 0.12]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, H, 0.24), mats.iron);
      post.position.set(px, H / 2, -S / 2 + 0.14);
      post.castShadow = true;
      g.add(post);
    }
    const core = new THREE.Mesh(new THREE.BoxGeometry(S - 0.18, H - 0.06, 0.18), mats.darkWood);
    core.position.set(0, H / 2, -S / 2 + 0.14);
    core.castShadow = true;
    core.receiveShadow = true;
    g.add(core);
    for (const py of [0.55, 1.35, 2.15]) {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(S - 0.22, 0.52, 0.23), mats.iron);
      plate.position.set(0, py, -S / 2 + 0.14);
      plate.castShadow = true;
      g.add(plate);
    }
    const trim = new THREE.Mesh(new THREE.BoxGeometry(S, 0.14, 0.28), mats.brass);
    trim.position.set(0, H - 0.07, -S / 2 + 0.14);
    g.add(trim);
  } else if (type === 'watchtower') {
    // 4-post timber lookout tower with ladder rungs, top crow's nest platform & safety rails
    const towerH = H * 1.45;
    for (const [px, pz] of [[-0.88, -0.88], [0.88, -0.88], [-0.88, 0.88], [0.88, 0.88]]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, towerH, 0.18), mats.darkWood);
      post.position.set(px, towerH / 2 + 0.12, pz);
      post.castShadow = true;
      g.add(post);
    }
    for (const sx of [-0.42, 0.42]) {
      const stile = new THREE.Mesh(new THREE.BoxGeometry(0.08, towerH + 0.04, 0.09), mats.darkWood);
      stile.position.set(sx, towerH / 2 + 0.12, 0.88);
      g.add(stile);
    }
    for (let i = 0; i < 8; i++) {
      const rung = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.07, 0.09), mats.raftPlank);
      rung.position.set(0, 0.55 + i * 0.42, 0.88);
      g.add(rung);
    }
    const nestDeck = new THREE.Mesh(new THREE.BoxGeometry(S - 0.1, 0.2, S - 0.1), mats.raftPlank);
    nestDeck.position.y = towerH + 0.12;
    nestDeck.castShadow = true;
    nestDeck.receiveShadow = true;
    g.add(nestDeck);
    // Corner and mid railing posts connecting crow's nest deck cleanly to the top safety rails
    for (const [rx, rz] of [
      [-S / 2 + 0.14, -S / 2 + 0.14],
      [S / 2 - 0.14, -S / 2 + 0.14],
      [-S / 2 + 0.14, S / 2 - 0.14],
      [S / 2 - 0.14, S / 2 - 0.14],
      [0, -S / 2 + 0.14],
      [-S / 2 + 0.14, 0],
      [S / 2 - 0.14, 0],
    ]) {
      const rPost = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.82, 0.11), mats.darkWood);
      rPost.position.set(rx, towerH + 0.56, rz);
      g.add(rPost);
    }
    for (const side of [-1, 1]) {
      const railX = new THREE.Mesh(new THREE.BoxGeometry(S - 0.1, 0.12, 0.12), mats.darkWood);
      railX.position.set(0, towerH + 0.92, side * (S / 2 - 0.12));
      g.add(railX);
      const railZ = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, S - 0.1), mats.darkWood);
      railZ.position.set(side * (S / 2 - 0.12), towerH + 0.92, 0);
      g.add(railZ);
    }
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.5, 6), mats.brass);
    pole.position.set(-0.9, towerH + 0.9, -0.9);
    g.add(pole);
    const flag = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.36, 0.04),
      mats.flagBanner,
    );
    flag.position.set(-0.55, towerH + 1.4, -0.9);
    g.add(flag);
  } else if (type === 'anchor') {
    // Wooden winch frame, coiled rope drum, and heavy iron anchor flukes
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.22, 0.95), mats.darkWood);
    base.position.y = 0.32;
    base.castShadow = true;
    g.add(base);
    for (const sx of [-0.46, 0.46]) {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.82, 0.24), mats.darkWood);
      stand.position.set(sx, 0.78, 0);
      stand.castShadow = true;
      g.add(stand);
    }
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.78, 12), mats.rope);
    drum.rotation.z = Math.PI / 2;
    drum.position.set(0, 0.92, 0);
    g.add(drum);
    const shank = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.05, 0.14), mats.iron);
    shank.position.set(0, 0.72, 0.56);
    shank.rotation.x = 0.22;
    g.add(shank);
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 0.14), mats.iron);
    cross.position.set(0, 1.12, 0.48);
    g.add(cross);
    const fluke = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.075, 6, 12, Math.PI), mats.iron);
    fluke.rotation.z = Math.PI;
    fluke.position.set(0, 0.52, 0.64);
    g.add(fluke);
  } else if (type === 'trophy_pedestal') {
    // Carved stone & gilded brass Boss Trophy Altar with glowing sovereign crystal
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.26, 1.15), mats.stoneBrick);
    plinth.position.y = 0.35;
    plinth.castShadow = true;
    g.add(plinth);
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.95, 0.68), mats.stoneBrick);
    pillar.position.y = 0.92;
    pillar.castShadow = true;
    g.add(pillar);
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.14, 0.86), mats.brass);
    collar.position.y = 1.44;
    g.add(collar);
    // Brass cradle prongs anchoring the sovereign trophy crystal cleanly to the collar
    const cradleStem = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.18, 0.24, 6), mats.brass);
    cradleStem.position.y = 1.58;
    g.add(cradleStem);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const prong = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.06), mats.brass);
      prong.position.set(Math.cos(a) * 0.22, 1.68, Math.sin(a) * 0.22);
      prong.rotation.z = -Math.cos(a) * 0.26;
      prong.rotation.x = Math.sin(a) * 0.26;
      g.add(prong);
    }
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      new THREE.MeshStandardMaterial({
        color: 0xffd166,
        emissive: 0xf4a261,
        emissiveIntensity: 0.75,
        roughness: 0.22,
        metalness: 0.55,
      }),
    );
    crystal.position.y = 1.82;
    crystal.name = 'animated_flame';
    g.add(crystal);
  } else if (type === 'smelter') {
    // Stone-brick Foundry Forge Smelter with glowing ember firebox & iron chimney
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.24, 1.18), mats.stoneBrick);
    plinth.position.y = 0.34;
    plinth.castShadow = true;
    g.add(plinth);
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.16, 1.05, 1.02), mats.stoneBrick);
    body.position.y = 0.95;
    body.castShadow = true;
    g.add(body);
    const ember = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.42, 0.18),
      new THREE.MeshBasicMaterial({ color: 0xff6b1a }),
    );
    ember.position.set(0, 0.76, 0.48);
    ember.name = 'animated_flame';
    g.add(ember);
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.66, 0.56, 4), mats.iron);
    hood.rotation.y = Math.PI / 4;
    hood.position.y = 1.72;
    g.add(hood);
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.15, 8), mats.iron);
    chimney.position.y = 2.42;
    chimney.castShadow = true;
    g.add(chimney);
    const brassBand = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.1, 1.08), mats.brass);
    brassBand.position.y = 1.44;
    g.add(brassBand);
  } else if (type === 'rain_catcher') {
    // Wide canvas rainwater funnel draining into a banded oak barrel
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.38, 0.9, 12), mats.barrelWood);
    barrel.position.y = 0.68;
    barrel.castShadow = true;
    g.add(barrel);
    const waterDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.35, 0.04, 12),
      mats.freshWater,
    );
    waterDisc.position.y = 1.12;
    g.add(waterDisc);
    for (const [px, pz] of [[-0.78, -0.78], [0.78, -0.78], [-0.78, 0.78], [0.78, 0.78]]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.85, 7), mats.darkWood);
      post.position.set(px, 1.12, pz);
      post.castShadow = true;
      g.add(post);
    }
    const funnel = new THREE.Mesh(new THREE.ConeGeometry(1.12, 0.65, 4, 1, true), mats.sailCloth);
    funnel.rotation.x = Math.PI;
    funnel.rotation.y = Math.PI / 4;
    funnel.position.y = 1.72;
    funnel.castShadow = true;
    g.add(funnel);
  } else if (type === 'cargo_crate') {
    // Stacked colorful maritime cargo crates & banded rum barrels on deck pallet
    const pallet = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.12, 1.45), mats.darkWood);
    pallet.position.y = 0.28;
    g.add(pallet);
    const crateA = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.74, 0.86), mats.crateWood);
    crateA.position.set(-0.36, 0.71, -0.18);
    crateA.castShadow = true;
    g.add(crateA);
    const crateB = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.56, 0.62), mats.paintedTrim);
    crateB.position.set(-0.32, 1.36, -0.14);
    crateB.rotation.y = 0.28;
    crateB.castShadow = true;
    g.add(crateB);
    const barrelA = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.84, 10), mats.barrelWood);
    barrelA.position.set(0.46, 0.76, 0.16);
    barrelA.castShadow = true;
    g.add(barrelA);
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.065, 7, 12), mats.rope);
    coil.rotation.x = Math.PI / 2;
    coil.position.set(0.42, 0.4, -0.45);
    g.add(coil);
  } else if (type === 'hammock') {
    // Cozy sailor's striped hammock suspended between angled posts with sun canopy
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 1.85, 8), mats.darkWood);
      post.position.set(side * 0.96, 1.12, 0);
      post.rotation.z = side * -0.14;
      post.castShadow = true;
      g.add(post);
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1.1), mats.paintedTrim);
      brace.position.set(side * 0.84, 0.3, 0);
      g.add(brace);
    }
    const slingGeo = new THREE.PlaneGeometry(1.75, 0.86, 10, 4);
    const spos = slingGeo.attributes.position;
    for (let i = 0; i < spos.count; i++) {
      const x = spos.getX(i);
      const sag = Math.cos((x / 1.75) * Math.PI) * -0.34;
      spos.setZ(i, sag);
    }
    slingGeo.computeVertexNormals();
    const sling = new THREE.Mesh(slingGeo, mats.hammockFabric);
    sling.rotation.x = -Math.PI / 2;
    sling.position.set(0, 1.06, 0);
    sling.castShadow = true;
    g.add(sling);
    const pillow = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.12, 0.56),
      new THREE.MeshStandardMaterial({
        color: 0xfefae0,
        map: mats.clothWeaveMap,
        normalMap: mats.clothWeaveNormal,
        roughness: 0.88,
      }),
    );
    pillow.position.set(-0.56, 0.92, 0);
    g.add(pillow);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.06, 1.15), mats.paintedTrim);
    canopy.position.set(0, 1.98, 0);
    canopy.castShadow = true;
    g.add(canopy);
  } else if (type === 'ballista') {
    // Twin-bow repeating sea harpoon ballista turret
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.68, 0.34, 10), mats.darkWood);
    base.position.y = 0.4;
    base.castShadow = true;
    g.add(base);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.72, 8), mats.iron);
    ped.position.y = 0.86;
    g.add(ped);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 1.65), mats.paintedTrim);
    rail.position.set(0, 1.24, -0.05);
    rail.castShadow = true;
    g.add(rail);
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.11, 0.14), mats.raftPlank);
      arm.position.set(side * 0.52, 1.26, -0.45);
      arm.rotation.y = side * -0.28;
      arm.castShadow = true;
      g.add(arm);
    }
    const string = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.82, 5), mats.rope);
    string.rotation.z = Math.PI / 2;
    string.position.set(0, 1.26, 0.12);
    g.add(string);
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.48, 6), mats.brass);
    bolt.rotation.x = Math.PI / 2;
    bolt.position.set(0, 1.36, -0.24);
    g.add(bolt);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 5), mats.iron);
    tip.rotation.x = -Math.PI / 2;
    tip.position.set(0, 1.36, -1.04);
    g.add(tip);
  } else if (type === 'flagpole') {
    // Tall gilded flagpole flying active raft color banner
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.42, 8), mats.paintedTrim);
    ped.position.y = 0.42;
    ped.castShadow = true;
    g.add(ped);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 4.6, 8), mats.darkWood);
    pole.position.y = 2.65;
    pole.castShadow = true;
    g.add(pole);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), mats.brass);
    finial.position.y = 5.0;
    g.add(finial);
    const bannerGeo = new THREE.PlaneGeometry(1.65, 0.92, 8, 2);
    bannerGeo.translate(0.825, 0, 0);
    const banner = new THREE.Mesh(bannerGeo, mats.flagBanner);
    banner.position.set(0.04, 4.35, 0);
    banner.name = 'animated_flag';
    banner.castShadow = true;
    g.add(banner);
    const trimStripe = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.1, 0.03), mats.brass);
    trimStripe.position.set(0.84, 4.35, 0);
    g.add(trimStripe);
  } else if (type === 'triangle_floor' || type === 'triangle_iron') {
    const isIron = type === 'triangle_iron';
    const h = S / 2 - 0.02;
    const triShape = new THREE.Shape();
    triShape.moveTo(-h, h);
    triShape.lineTo(h, h);
    triShape.lineTo(-h, -h);
    triShape.closePath();
    const deckH = isIron ? 0.26 : 0.24;
    const triGeo = new THREE.ExtrudeGeometry(triShape, {
      depth: deckH,
      bevelEnabled: false,
    });
    triGeo.rotateX(-Math.PI / 2);
    const deck = new THREE.Mesh(triGeo, isIron ? mats.ironDeck : mats.raftPlank);
    deck.castShadow = true;
    deck.receiveShadow = true;
    g.add(deck);

    // Painted/brass perimeter trim along North, West, and diagonal hypotenuse edges
    const trimMat = isIron ? mats.brass : mats.paintedTrim;
    const northTrim = new THREE.Mesh(new THREE.BoxGeometry(S - 0.04, 0.08, 0.09), trimMat);
    northTrim.position.set(0, deckH - 0.02, -h + 0.045);
    const westTrim = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, S - 0.04), trimMat);
    westTrim.position.set(-h + 0.045, deckH - 0.02, 0);
    const diagLen = Math.hypot(S - 0.08, S - 0.08);
    const diagTrim = new THREE.Mesh(new THREE.BoxGeometry(diagLen, 0.08, 0.09), trimMat);
    diagTrim.position.set(0, deckH - 0.02, 0);
    diagTrim.rotation.y = Math.PI / 4;
    g.add(northTrim, westTrim, diagTrim);

    // Buoyant float log / iron pontoon tucked beneath the triangle hull
    const floatGeo = new THREE.CylinderGeometry(isIron ? 0.17 : 0.15, isIron ? 0.17 : 0.15, diagLen * 0.78, 8);
    floatGeo.rotateZ(Math.PI / 2);
    const floatLog = new THREE.Mesh(floatGeo, isIron ? mats.iron : mats.darkWood);
    floatLog.position.set(-0.22, -0.07, -0.22);
    floatLog.rotation.y = Math.PI / 4;
    g.add(floatLog);

    // Corner brass guard or rope lashing at the acute tips
    const accentGeo = isIron ? new THREE.BoxGeometry(0.24, 0.3, 0.24) : new THREE.TorusGeometry(0.12, 0.032, 6, 8);
    for (const [cx, cz] of [[-h + 0.16, -h + 0.16], [h - 0.26, -h + 0.16], [-h + 0.16, h - 0.26]]) {
      const cap = new THREE.Mesh(accentGeo, isIron ? mats.brass : mats.rope);
      cap.position.set(cx, isIron ? 0.13 : 0.06, cz);
      g.add(cap);
    }
  } else if (type === 'collection_net') {
    // Open timber frame with criss-cross braided rope salvage net and buoyant corner floats
    const frameThick = 0.18;
    const beamX = new THREE.BoxGeometry(S - 0.04, 0.18, frameThick);
    const beamZ = new THREE.BoxGeometry(frameThick, 0.18, S - 0.04);
    for (const side of [-1, 1]) {
      const bx = new THREE.Mesh(beamX, mats.raftPlank);
      bx.position.set(0, 0.11, side * (S / 2 - frameThick / 2 - 0.02));
      bx.castShadow = true;
      bx.receiveShadow = true;
      g.add(bx);
      const bz = new THREE.Mesh(beamZ, mats.raftPlank);
      bz.position.set(side * (S / 2 - frameThick / 2 - 0.02), 0.11, 0);
      bz.castShadow = true;
      bz.receiveShadow = true;
      g.add(bz);
    }
    // Criss-cross braided salvage rope lattice
    const ropeSpan = S - 0.36;
    const ropeXGeo = new THREE.CylinderGeometry(0.024, 0.024, ropeSpan, 5);
    ropeXGeo.rotateZ(Math.PI / 2);
    const ropeZGeo = new THREE.CylinderGeometry(0.024, 0.024, ropeSpan, 5);
    ropeZGeo.rotateX(Math.PI / 2);
    for (let i = -2; i <= 2; i++) {
      const off = i * 0.36;
      const rx = new THREE.Mesh(ropeXGeo, mats.rope);
      rx.position.set(0, 0.08, off);
      const rz = new THREE.Mesh(ropeZGeo, mats.rope);
      rz.position.set(off, 0.08, 0);
      g.add(rx, rz);
    }
    // Corner cork/wood buoy floats
    for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const buoy = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.24, 8), mats.paintedTrim);
      buoy.position.set(cx * (S / 2 - 0.15), 0.08, cz * (S / 2 - 0.15));
      g.add(buoy);
    }
  } else if (type === 'half_wall') {
    // Waist-high reinforced timber cover parapet along -Z edge
    const halfH = 1.08;
    const postGeo = new THREE.BoxGeometry(0.18, halfH + 0.08, 0.18);
    for (const px of [-S / 2 + 0.11, S / 2 - 0.11]) {
      const post = new THREE.Mesh(postGeo, mats.darkWood);
      post.position.set(px, (halfH + 0.08) / 2, -S / 2 + 0.12);
      post.castShadow = true;
      g.add(post);
    }
    const panel = new THREE.Mesh(new THREE.BoxGeometry(S - 0.18, halfH - 0.06, 0.16), mats.raftPlank);
    panel.position.set(0, halfH / 2, -S / 2 + 0.12);
    panel.castShadow = true;
    panel.receiveShadow = true;
    g.add(panel);
    const ironCap = new THREE.Mesh(new THREE.BoxGeometry(S, 0.12, 0.22), mats.iron);
    ironCap.position.set(0, halfH, -S / 2 + 0.12);
    ironCap.castShadow = true;
    g.add(ironCap);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(S - 0.16, 0.1, 0.2), mats.paintedTrim);
    trim.position.set(0, halfH * 0.52, -S / 2 + 0.12);
    g.add(trim);
  } else if (type === 'pillar') {
    // Slim corner wooden support pillar (supports upper stories without blocking walkway!)
    const px = -S / 2 + 0.18;
    const pz = -S / 2 + 0.18;
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.22, H, 0.22), mats.darkWood);
    col.position.set(px, H / 2, pz);
    col.castShadow = true;
    col.receiveShadow = true;
    g.add(col);
    const baseShoe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.32), mats.iron);
    baseShoe.position.set(px, 0.32, pz);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.36), mats.paintedTrim);
    cap.position.set(px, H - 0.09, pz);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.26), mats.brass);
    band.position.set(px, H * 0.5, pz);
    g.add(baseShoe, cap, band);
  } else if (type === 'triangle_roof') {
    const h = S / 2 - 0.01;
    const triShape = new THREE.Shape();
    triShape.moveTo(-h, h);
    triShape.lineTo(h, h);
    triShape.lineTo(-h, -h);
    triShape.closePath();
    const triGeo = new THREE.ExtrudeGeometry(triShape, {
      depth: 0.2,
      bevelEnabled: false,
    });
    triGeo.rotateX(-Math.PI / 2);
    const slab = new THREE.Mesh(triGeo, mats.roofShingle);
    slab.castShadow = true;
    slab.receiveShadow = true;
    g.add(slab);
    const diagLen = Math.hypot(S - 0.06, S - 0.06);
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(diagLen, 0.14, 0.09), mats.paintedTrim);
    fascia.position.set(0, 0.11, 0);
    fascia.rotation.y = Math.PI / 4;
    const joist = new THREE.Mesh(new THREE.BoxGeometry(diagLen * 0.8, 0.14, 0.14), mats.darkWood);
    joist.position.set(-0.24, -0.05, -0.24);
    joist.rotation.y = Math.PI / 4;
    g.add(fascia, joist);
  } else if (type === 'sloped_roof') {
    // Angled maritime shingle cabin roof sloping smoothly across the tile
    const slopeLen = Math.hypot(S, H * 0.62);
    const pitch = Math.atan2(H * 0.62, S);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(S - 0.02, 0.16, slopeLen), mats.roofShingle);
    deck.position.set(0, H * 0.31 + 0.12, 0);
    deck.rotation.x = pitch;
    deck.castShadow = true;
    deck.receiveShadow = true;
    g.add(deck);
    for (const rx of [-S * 0.42, 0, S * 0.42]) {
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, slopeLen - 0.08), mats.darkWood);
      rafter.position.set(rx, H * 0.31, 0);
      rafter.rotation.x = pitch;
      g.add(rafter);
    }
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(S, 0.18, 0.2), mats.paintedTrim);
    ridge.position.set(0, H * 0.62 + 0.16, -S / 2 + 0.08);
    const eave = new THREE.Mesh(new THREE.BoxGeometry(S, 0.14, 0.18), mats.paintedTrim);
    eave.position.set(0, 0.14, S / 2 - 0.08);
    g.add(ridge, eave);
  } else if (type === 'engine') {
    // Steam Paddle Engine: riveted boiler, firebox glow, brass gauge, smokestack & rotating paddlewheel!
    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.18, 1.55), mats.ironDeck);
    bed.position.y = 0.32;
    bed.castShadow = true;
    bed.receiveShadow = true;
    g.add(bed);
    const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 1.24, 14), mats.iron);
    boiler.rotation.x = Math.PI / 2;
    boiler.position.set(-0.1, 0.9, 0);
    boiler.castShadow = true;
    g.add(boiler);
    // Brass compression rings around boiler
    for (const bz of [-0.42, 0, 0.42]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.04, 6, 16), mats.brass);
      ring.position.set(-0.1, 0.9, bz);
      g.add(ring);
    }
    // Glowing furnace firebox at rear
    const firebox = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.34, 0.12),
      new THREE.MeshBasicMaterial({ color: 0xff7b1c }),
    );
    firebox.position.set(-0.1, 0.72, 0.61);
    firebox.name = 'animated_flame';
    g.add(firebox);
    // Tall smokestack chimney with flared crown
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.55, 10), mats.iron);
    stack.position.set(-0.1, 1.92, -0.26);
    stack.castShadow = true;
    stack.name = 'engine_stack';
    const stackLip = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.15, 0.16, 10), mats.brass);
    stackLip.position.set(-0.1, 2.72, -0.26);
    const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 10), mats.brass);
    gauge.rotation.x = Math.PI / 2;
    gauge.position.set(-0.1, 1.2, 0.62);
    g.add(stack, stackLip, gauge);

    // Side rotating paddlewheel assembly
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(0.68, 0.78, 0);
    wheelGroup.name = 'engine_wheel';
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.56, 8), mats.brass);
    axle.rotation.z = Math.PI / 2;
    wheelGroup.add(axle);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.05, 6, 16), mats.brass);
    rim.rotation.y = Math.PI / 2;
    wheelGroup.add(rim);
    const paddleGeo = new THREE.BoxGeometry(0.32, 0.16, 0.06);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.06), mats.iron);
      spoke.position.set(0, Math.sin(a) * 0.28, Math.cos(a) * 0.28);
      spoke.rotation.x = -a + Math.PI / 2;
      const blade = new THREE.Mesh(paddleGeo, mats.paintedTrim);
      blade.position.set(0.06, Math.sin(a) * 0.6, Math.cos(a) * 0.6);
      blade.rotation.x = -a;
      wheelGroup.add(spoke, blade);
    }
    g.add(wheelGroup);
  } else if (type === 'turbo_engine') {
    // Armored Twin-Boiler Marine Engine: twin iron boilers, copper manifold, dual stacks & brass flywheel!
    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.22, 1.8), mats.ironDeck);
    bed.position.y = 0.34;
    bed.castShadow = true;
    bed.receiveShadow = true;
    g.add(bed);
    for (const bx of [-0.46, 0.46]) {
      const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 1.48, 12), mats.iron);
      boiler.rotation.x = Math.PI / 2;
      boiler.position.set(bx, 0.88, 0);
      boiler.castShadow = true;
      g.add(boiler);
      for (const bz of [-0.48, 0, 0.48]) {
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.038, 6, 14), mats.brass);
        band.position.set(bx, 0.88, bz);
        g.add(band);
      }
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.72, 9), mats.iron);
      stack.position.set(bx, 1.98, -0.32);
      stack.castShadow = true;
      if (bx < 0) stack.name = 'engine_stack';
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.13, 0.16, 9), mats.brass);
      cap.position.set(bx, 2.86, -0.32);
      g.add(stack, cap);
    }
    // Central patinated verdigris copper steam dome & manifold
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), mats.verdigrisCopper);
    dome.position.set(0, 1.32, 0.05);
    const manifold = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.05, 8), mats.verdigrisCopper);
    manifold.rotation.z = Math.PI / 2;
    manifold.position.set(0, 1.24, 0.05);
    const furnace = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.32, 0.12),
      new THREE.MeshBasicMaterial({ color: 0xff5a14 }),
    );
    furnace.position.set(0, 0.72, 0.74);
    furnace.name = 'animated_flame';
    g.add(dome, manifold, furnace);

    // Rear heavy brass marine turbine flywheel
    const flyGroup = new THREE.Group();
    flyGroup.position.set(0, 0.96, -0.84);
    flyGroup.name = 'engine_wheel';
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.075, 8, 18), mats.brass);
    flyGroup.add(outerRing);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.08, 0.08), mats.paintedTrim);
      blade.rotation.z = a;
      flyGroup.add(blade);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.22, 10), mats.iron);
    hub.rotation.x = Math.PI / 2;
    flyGroup.add(hub);
    g.add(flyGroup);
  } else if (type === 'radar_computer') {
    // Heavy marine console desk + CRT tactical radar monitor + battery bank + copper conduit
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.78, 0.96), mats.iron);
    base.position.set(0, 0.63, 0);
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.08, 1.04), mats.darkWood);
    trim.position.set(0, 1.04, 0);
    trim.castShadow = true;
    g.add(trim);

    // Battery power cell pack mounted cleanly at lower front-right
    const battery = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.44, 0.36),
      new THREE.MeshStandardMaterial({ color: 0x1e4066, roughness: 0.4, metalness: 0.45 }),
    );
    battery.position.set(0.46, 0.48, 0.36);
    g.add(battery);
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.03, 6, 12), mats.verdigrisCopper);
    coil.position.set(-0.48, 0.56, 0.48);
    g.add(coil);

    // Dual-housing CRT Tactical Monitor
    const monitorBox = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.84, 0.52), mats.iron);
    monitorBox.position.set(0, 1.5, -0.14);
    monitorBox.castShadow = true;
    g.add(monitorBox);

    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 0.68), getRadarScreenMaterial());
    screen.position.set(0, 1.52, 0.13);
    g.add(screen);

    // Slanted keyboard deck + brass joystick + indicator LEDs
    const kb = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.07, 0.34), mats.ironDeck);
    kb.position.set(-0.08, 1.12, 0.28);
    kb.rotation.x = 0.2;
    g.add(kb);

    const ledGreen = new THREE.Mesh(
      new THREE.SphereGeometry(0.04, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 1.8 }),
    );
    ledGreen.position.set(0.56, 1.13, 0.32);
    g.add(ledGreen);

    const ledCyan = new THREE.Mesh(
      new THREE.SphereGeometry(0.04, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 1.8 }),
    );
    ledCyan.position.set(0.66, 1.13, 0.32);
    g.add(ledCyan);

    // Side transceiver antenna whip
    const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.03, 0.92, 6), mats.brass);
    whip.position.set(0.58, 2.18, -0.2);
    g.add(whip);
    const tip = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x5efce8, emissive: 0x00f5d4, emissiveIntensity: 2.0 }),
    );
    tip.position.set(0.58, 2.66, -0.2);
    g.add(tip);
  } else if (type === 'radar_antenna') {
    // Heavy steel-and-verdigris lattice mast + rotating parabolic radar dish + pulsing beacon
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.68, 0.28, 8), mats.stoneBrick);
    plinth.position.set(0, 0.38, 0);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    g.add(plinth);

    const copperHub = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 0.32, 10), mats.verdigrisCopper);
    copperHub.position.set(0, 0.68, 0);
    g.add(copperHub);

    // 4 angled lattice mast legs
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 2.35, 6), mats.iron);
      leg.position.set(Math.cos(a) * 0.24, 1.9, Math.sin(a) * 0.24);
      leg.rotation.z = Math.cos(a) * 0.1;
      leg.rotation.x = -Math.sin(a) * 0.1;
      leg.castShadow = true;
      g.add(leg);
    }
    // Cross braces
    for (const cy of [1.3, 2.0, 2.7]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28 - (cy - 1.3) * 0.05, 0.024, 6, 8), mats.brass);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = cy;
      g.add(ring);
    }

    // Animated rotating parabolic dish assembly
    const rotor = new THREE.Group();
    rotor.position.set(0, 3.12, 0);
    rotor.userData.radarDish = true;

    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.34, 10), mats.iron);
    rotor.add(motor);

    const dishPts = [
      new THREE.Vector2(0.02, 0),
      new THREE.Vector2(0.28, 0.04),
      new THREE.Vector2(0.54, 0.14),
      new THREE.Vector2(0.76, 0.32),
      new THREE.Vector2(0.84, 0.42),
    ];
    const dishGeo = new THREE.LatheGeometry(dishPts, 18);
    const dishMat = new THREE.MeshStandardMaterial({
      color: 0xdbe5ee,
      roughness: 0.28,
      metalness: 0.72,
      side: THREE.DoubleSide,
    });
    const dish = new THREE.Mesh(dishGeo, dishMat);
    dish.rotation.x = Math.PI / 2 - 0.32;
    dish.position.set(0, 0.18, 0.14);
    dish.castShadow = true;
    rotor.add(dish);

    const dishRim = new THREE.Mesh(new THREE.TorusGeometry(0.83, 0.032, 6, 20), mats.verdigrisCopper);
    dishRim.position.set(0, 0.32, 0.54);
    dishRim.rotation.x = -0.32;
    rotor.add(dishRim);

    // Feed horn receiver extending from center of dish
    const hornArm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.62, 6), mats.brass);
    hornArm.rotation.x = Math.PI / 2 - 0.32;
    hornArm.position.set(0, 0.28, 0.44);
    rotor.add(hornArm);

    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x5efce8, emissive: 0x00f5d4, emissiveIntensity: 2.2 }),
    );
    beacon.position.set(0, 0.38, 0.74);
    rotor.add(beacon);

    g.add(rotor);
  }

  return g;
}

export function buildFloatingDebrisMesh(
  kind: 'wood' | 'plastic' | 'leaf' | 'barrel' | 'crate' | 'scrap',
  mats: ProceduralMaterialBank,
): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'barrel') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.96, 12), mats.barrelWood);
    body.castShadow = true;
    g.add(body);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.06, 12), mats.darkWood);
    lid.position.y = 0.49;
    g.add(lid);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.025, 6, 10), mats.iron);
    handle.position.y = 0.54;
    g.add(handle);
  } else if (kind === 'crate') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.74, 0.88), mats.crateWood);
    box.castShadow = true;
    g.add(box);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.12, 0.92), mats.rope);
    g.add(strap);
  } else if (kind === 'wood') {
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.12, 0.34), mats.raftPlank);
    const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.11, 0.28), mats.darkWood);
    p2.position.set(0.08, 0.09, 0.1);
    p2.rotation.y = 0.25;
    g.add(p1, p2);
  } else if (kind === 'plastic') {
    const bottleMat = new THREE.MeshStandardMaterial({ color: 0x72c8e8, roughness: 0.25, metalness: 0.05 });
    const jug = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.52, 8), bottleMat);
    jug.rotation.z = Math.PI / 2.2;
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 0.1, 8),
      new THREE.MeshStandardMaterial({ color: 0xd9483b, roughness: 0.4 }),
    );
    cap.position.set(-0.28, 0.04, 0);
    cap.rotation.z = Math.PI / 2.2;
    g.add(jug, cap);
  } else if (kind === 'leaf') {
    for (let i = 0; i < 3; i++) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.05, 0.34), mats.palmLeaf);
      f.rotation.y = i * 0.72;
      f.position.y = i * 0.04;
      g.add(f);
    }
  } else {
    // Scrap metal bundle
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.1, 0.62), mats.iron);
    const gear = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 6, 10), mats.brass);
    gear.rotation.x = Math.PI / 2;
    gear.position.y = 0.08;
    g.add(plate, gear);
  }
  return g;
}

function createArchedFrondGeometry(length: number, width: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(length, width, 6, 2);
  geo.translate(length * 0.5, 0, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = x / length;
    // Graceful upward then drooping parabolic arch + slight V-trough cross section
    const archY = Math.sin(t * Math.PI * 0.85) * length * 0.22 - t * t * length * 0.38;
    const vFold = -Math.abs(y) * 0.22;
    pos.setZ(i, y);
    pos.setY(i, archY + vFold);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildPalmTreeMesh(mats: ProceduralMaterialBank, scale = 1, lean = 0.16): THREE.Group {
  const g = new THREE.Group();
  const segs = 7;

  // Deeply rooted flared stump extends far underground so sloped hillsides NEVER show a floating tree base
  const stumpHeight = 2.6 * scale;
  const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * scale, 0.68 * scale, stumpHeight, 8), mats.palmBark);
  stump.position.y = -0.76 * scale;
  stump.castShadow = true;
  stump.receiveShadow = true;
  stump.name = 'tree_stump';
  g.add(stump);

  // Fresh pale cut-timber ring exposed on top of the stump once the upper trunk falls
  const cutFace = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28 * scale, 0.28 * scale, 0.04 * scale, 8),
    mats.raftPlank,
  );
  cutFace.position.y = 0.55 * scale;
  cutFace.name = 'tree_cut_face';
  g.add(cutFace);

  // Upper trunk + canopy group pivoted right at stump height so chopping shakes and topples realistically
  const upper = new THREE.Group();
  upper.name = 'tree_upper';
  upper.position.set(0, 0.52 * scale, 0);

  let curX = 0;
  let curY = 0;

  for (let i = 0; i < segs; i++) {
    const t = i / segs;
    const rBot = (0.33 - t * 0.15) * scale;
    const rTop = (0.3 - t * 0.15) * scale;
    const h = 1.02 * scale;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, 8), mats.palmBark);
    const angle = lean * (i + 0.45);
    seg.position.set(curX + Math.sin(angle) * h * 0.45, curY + Math.cos(angle) * h * 0.45, 0);
    seg.rotation.z = -angle;
    seg.castShadow = true;
    seg.receiveShadow = true;
    upper.add(seg);
    curX += Math.sin(angle) * h * 0.92;
    curY += Math.cos(angle) * h * 0.92;
  }

  // Swaying canopy crown pivot
  const crown = new THREE.Group();
  crown.position.set(curX, curY + 0.05 * scale, 0);
  crown.userData = { sway: true, swaySpeed: 1.4, swayAmp: 0.06, phase: scale * 7.3 };

  // Cluster of fibrous textured coconuts tucked under the canopy
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const coco = new THREE.Mesh(new THREE.SphereGeometry(0.21 * scale, 8, 6), mats.coconutHusk);
    coco.position.set(Math.cos(a) * 0.28 * scale, -0.18 * scale, Math.sin(a) * 0.28 * scale);
    crown.add(coco);
  }

  // Two tiers of arched feathered alpha-cut palm fronds (10 total)
  const lowerGeo = createArchedFrondGeometry(3.2 * scale, 1.35 * scale);
  const upperGeo = createArchedFrondGeometry(2.45 * scale, 1.1 * scale);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const frond = new THREE.Mesh(lowerGeo, mats.palmLeaf);
    frond.rotation.y = a;
    frond.rotation.z = 0.08;
    frond.castShadow = true;
    crown.add(frond);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const frond = new THREE.Mesh(upperGeo, mats.palmLeaf);
    frond.position.y = 0.18 * scale;
    frond.rotation.y = a;
    frond.rotation.z = 0.42;
    frond.castShadow = true;
    crown.add(frond);
  }

  upper.add(crown);
  g.add(upper);
  return g;
}

export function buildFernMesh(mats: ProceduralMaterialBank, scale = 1): THREE.Group {
  const g = new THREE.Group();
  g.userData = { sway: true, swaySpeed: 2.1, swayAmp: 0.08, phase: scale * 11 };
  // Embedded earth root crown so ferns never float on sloped terrain
  const root = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * scale, 0.26 * scale, 0.65 * scale, 6), mats.soil);
  root.position.y = -0.24 * scale;
  g.add(root);
  const geo = createArchedFrondGeometry(1.35 * scale, 0.62 * scale);
  const count = 6;
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, mats.fernLeaf);
    m.rotation.y = (i / count) * Math.PI * 2 + (i % 2) * 0.25;
    m.rotation.z = 0.28 + (i % 2) * 0.14;
    m.position.y = -0.02 * scale;
    g.add(m);
  }
  return g;
}

export function buildTropicalBushMesh(mats: ProceduralMaterialBank, scale = 1, blossomHex = 0xff5c8a): THREE.Group {
  const g = new THREE.Group();
  g.userData = { sway: true, swaySpeed: 1.7, swayAmp: 0.045, phase: scale * 9 };
  // Deeply seated foliage root skirt so bushes look firmly rooted into hillsides
  const baseSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.68 * scale, 0.88 * scale, 0.9 * scale, 8), mats.bushLeaf);
  baseSkirt.position.y = -0.32 * scale;
  g.add(baseSkirt);

  const geo = new THREE.DodecahedronGeometry(0.65 * scale, 1);
  const offsets: Array<[number, number, number, number]> = [
    [0, 0.34, 0, 1.05],
    [0.45, 0.24, 0.22, 0.78],
    [-0.42, 0.26, 0.18, 0.82],
    [0.12, 0.22, -0.44, 0.76],
    [0, 0.64, -0.05, 0.68],
  ];
  for (const [ox, oy, oz, sc] of offsets) {
    const lobe = new THREE.Mesh(geo, mats.bushLeaf);
    lobe.position.set(ox * scale, oy * scale, oz * scale);
    lobe.scale.set(sc, sc * 0.84, sc);
    lobe.castShadow = true;
    lobe.receiveShadow = true;
    g.add(lobe);
  }

  // Vibrant tropical flower accents
  const flowerMat = new THREE.MeshStandardMaterial({
    color: blossomHex,
    emissive: blossomHex,
    emissiveIntensity: 0.18,
    roughness: 0.55,
  });
  const flowerGeo = new THREE.SphereGeometry(0.11 * scale, 6, 5);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const fl = new THREE.Mesh(flowerGeo, flowerMat);
    fl.position.set(Math.cos(a) * 0.52 * scale, (0.44 + (i % 2) * 0.22) * scale, Math.sin(a) * 0.52 * scale);
    g.add(fl);
  }
  return g;
}

const JUNGLE_CANOPY_MAT_CACHE = new Map<number, THREE.MeshStandardMaterial>();
function getCachedFoliageMat(hex: number, roughness = 0.82): THREE.MeshStandardMaterial {
  let m = JUNGLE_CANOPY_MAT_CACHE.get(hex);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color: hex,
      roughness,
      metalness: 0.02,
      flatShading: true,
    });
    JUNGLE_CANOPY_MAT_CACHE.set(hex, m);
  }
  return m;
}

/**
 * Broad-leaf tropical banana / monstera / bird-of-paradise foliage cluster with deeply seated stem.
 */
export function buildTropicalBananaPlantMesh(mats: ProceduralMaterialBank, scale = 1): THREE.Group {
  const g = new THREE.Group();
  g.userData = { sway: true, swaySpeed: 1.9, swayAmp: 0.065, phase: scale * 13.7 };

  // Rooted fibrous pseudostem seated below terrain so it never floats on sloped cliffs
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18 * scale, 0.28 * scale, 1.15 * scale, 7),
    mats.palmBark,
  );
  stem.position.y = 0.12 * scale;
  stem.castShadow = true;
  g.add(stem);

  const lowerLeafGeo = createArchedFrondGeometry(1.75 * scale, 0.92 * scale);
  const upperLeafGeo = createArchedFrondGeometry(1.38 * scale, 0.74 * scale);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + (i % 2) * 0.16;
    const leaf = new THREE.Mesh(lowerLeafGeo, i % 2 === 0 ? mats.palmLeaf : mats.fernLeaf);
    leaf.position.y = 0.56 * scale;
    leaf.rotation.y = a;
    leaf.rotation.z = 0.26 + (i % 2) * 0.1;
    leaf.castShadow = true;
    g.add(leaf);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const leaf = new THREE.Mesh(upperLeafGeo, mats.palmLeaf);
    leaf.position.y = 0.78 * scale;
    leaf.rotation.y = a;
    leaf.rotation.z = 0.55;
    g.add(leaf);
  }

  // Tropical bird-of-paradise / banana blossom accent tucked in crown
  const blossom = new THREE.Mesh(
    new THREE.ConeGeometry(0.14 * scale, 0.42 * scale, 5),
    getCachedFoliageMat(0xff7b29, 0.55),
  );
  blossom.position.set(0.18 * scale, 0.85 * scale, 0.1 * scale);
  blossom.rotation.z = -0.45;
  g.add(blossom);

  return g;
}

/**
 * Lush multi-tiered broadleaf rainforest / coastal hardwood tree with gnarled root buttress and hanging vines.
 */
export function buildBroadleafJungleTreeMesh(
  mats: ProceduralMaterialBank,
  scale = 1,
  biome: IslandBiome = 'tropical',
): THREE.Group {
  const g = new THREE.Group();
  g.userData = { sway: true, swaySpeed: 1.35, swayAmp: 0.032, phase: scale * 7.3 };

  const darkHex =
    biome === 'frozen'
      ? 0x2d6a62
      : biome === 'desert'
        ? 0x5c7c38
        : biome === 'volcanic'
          ? 0x455a34
          : biome === 'ancient' || biome === 'legendary'
            ? 0x236b3a
            : 0x2a6f28;
  const brightHex =
    biome === 'frozen'
      ? 0x7cbdb6
      : biome === 'desert'
        ? 0x86a84c
        : biome === 'volcanic'
          ? 0x677c43
          : biome === 'ancient' || biome === 'legendary'
            ? 0x46b36b
            : 0x56ab38;
  const sunHex =
    biome === 'frozen'
      ? 0xbce3de
      : biome === 'desert'
        ? 0xa4bf62
        : biome === 'volcanic'
          ? 0x889950
          : 0x82c946;

  const darkMat = getCachedFoliageMat(darkHex, 0.85);
  const brightMat = getCachedFoliageMat(brightHex, 0.82);
  const sunMat = getCachedFoliageMat(sunHex, 0.8);

  // Flared root base deeply embedded into hillslopes so trunks never float
  const rootBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42 * scale, 0.78 * scale, 1.55 * scale, 7),
    mats.palmBark,
  );
  rootBase.position.y = 0.05 * scale;
  rootBase.castShadow = true;
  rootBase.receiveShadow = true;
  g.add(rootBase);

  // Slightly leaning hardwood trunk
  const trunkH = 3.3 * scale;
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26 * scale, 0.44 * scale, trunkH, 7),
    mats.palmBark,
  );
  trunk.position.set(0.12 * scale, trunkH * 0.5 + 0.5 * scale, 0.04 * scale);
  trunk.rotation.z = -0.07;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  // 3 spreading boughs
  const boughGeo = new THREE.CylinderGeometry(0.11 * scale, 0.2 * scale, 1.9 * scale, 5);
  for (let b = 0; b < 3; b++) {
    const ba = (b / 3) * Math.PI * 2 + 0.4;
    const bough = new THREE.Mesh(boughGeo, mats.palmBark);
    bough.position.set(
      0.16 * scale + Math.cos(ba) * 0.55 * scale,
      trunkH + 0.55 * scale,
      0.04 * scale + Math.sin(ba) * 0.55 * scale,
    );
    bough.rotation.z = -Math.cos(ba) * 0.62;
    bough.rotation.x = Math.sin(ba) * 0.62;
    g.add(bough);
  }

  // Multi-tiered lush umbrella canopy puffs
  const puffGeo = new THREE.DodecahedronGeometry(1.15 * scale, 1);
  const lobes: Array<[number, number, number, number, number, THREE.MeshStandardMaterial]> = [
    [0.2, trunkH + 1.45, 0.05, 1.65, 0.92, darkMat],
    [-1.1, trunkH + 1.08, 0.65, 1.25, 0.82, brightMat],
    [1.25, trunkH + 1.05, -0.5, 1.22, 0.8, darkMat],
    [0.18, trunkH + 1.15, -1.15, 1.15, 0.84, brightMat],
    [0.45, trunkH + 1.2, 1.12, 1.12, 0.78, brightMat],
    [0.15, trunkH + 2.02, -0.08, 1.18, 0.76, sunMat],
  ];
  for (const [ox, oy, oz, sx, sy, mat] of lobes) {
    const puff = new THREE.Mesh(puffGeo, mat);
    puff.position.set(ox * scale, oy * scale, oz * scale);
    puff.scale.set(sx, sy, sx * 0.94);
    puff.castShadow = true;
    puff.receiveShadow = true;
    g.add(puff);
  }

  // Hanging rainforest vines dangling under the canopy on lush biomes
  if (biome !== 'desert' && biome !== 'frozen') {
    const vineGeo = new THREE.CylinderGeometry(0.03 * scale, 0.02 * scale, 1.65 * scale, 4);
    for (let v = 0; v < 4; v++) {
      const va = (v / 4) * Math.PI * 2 + 0.35;
      const vr = (1.1 + (v % 2) * 0.45) * scale;
      const vine = new THREE.Mesh(vineGeo, mats.kelpLeaf);
      vine.position.set(
        0.18 * scale + Math.cos(va) * vr,
        trunkH + 0.18 * scale - (v % 2) * 0.25 * scale,
        0.05 * scale + Math.sin(va) * vr,
      );
      g.add(vine);
    }
  }

  return g;
}

/**
 * Swaying coastal sea-oat / beach reed cluster for the sand-to-grass transition and shoreline rocks.
 */
export function buildCoastalReedCluster(mats: ProceduralMaterialBank, scale = 1): THREE.Group {
  const g = new THREE.Group();
  g.userData = { sway: true, swaySpeed: 2.35, swayAmp: 0.095, phase: scale * 15.1 };

  const root = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18 * scale, 0.26 * scale, 0.48 * scale, 6),
    mats.soil,
  );
  root.position.y = -0.18 * scale;
  g.add(root);

  const bladeGeo = new THREE.PlaneGeometry(0.32 * scale, 1.48 * scale, 1, 3);
  const bPos = bladeGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < bPos.count; i++) {
    const y = bPos.getY(i) + 0.74 * scale;
    const t = Math.max(0, y / (1.48 * scale));
    bPos.setY(i, y);
    bPos.setX(i, bPos.getX(i) * (1 - t * 0.72));
    bPos.setZ(i, t * t * 0.42 * scale);
  }
  bladeGeo.computeVertexNormals();

  const plumeMat = getCachedFoliageMat(0xd9c26f, 0.75);
  const plumeGeo = new THREE.ConeGeometry(0.06 * scale, 0.28 * scale, 4);

  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + (i % 2) * 0.22;
    const hSc = 0.78 + (i % 3) * 0.22;
    const blade = new THREE.Mesh(bladeGeo, mats.grassBlade);
    blade.rotation.y = a;
    blade.rotation.x = 0.12 + (i % 2) * 0.1;
    blade.scale.set(1, hSc, 1);
    blade.position.y = -0.05 * scale;
    g.add(blade);

    if (i % 2 === 0) {
      const plume = new THREE.Mesh(plumeGeo, plumeMat);
      plume.position.set(
        Math.sin(a) * 0.42 * scale * hSc,
        1.32 * scale * hSc,
        Math.cos(a) * 0.42 * scale * hSc,
      );
      plume.rotation.x = 0.32;
      plume.rotation.y = a;
      g.add(plume);
    }
  }
  return g;
}

/**
 * Draped cliff-edge hanging vine tendrils with leaf tufts for steep island crags.
 */
export function buildHangingVineCluster(mats: ProceduralMaterialBank, length = 3.2): THREE.Group {
  const g = new THREE.Group();
  g.userData = { sway: true, swaySpeed: 1.6, swayAmp: 0.05, phase: length * 4.7 };
  const vineMat = getCachedFoliageMat(0x2f7d32, 0.85);
  const leafGeo = new THREE.DodecahedronGeometry(0.24, 0);

  for (let i = 0; i < 3; i++) {
    const segLen = length * (0.68 + (i % 2) * 0.34);
    const ox = (i - 1) * 0.55;
    const oz = (i % 2) * 0.22;
    const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.025, segLen, 4), vineMat);
    strand.position.set(ox, -segLen * 0.48, oz);
    g.add(strand);

    const tuftCount = Math.max(3, Math.round(segLen * 1.4));
    for (let t = 0; t < tuftCount; t++) {
      const f = (t + 0.5) / tuftCount;
      const tuft = new THREE.Mesh(leafGeo, t % 2 === 0 ? mats.bushLeaf : vineMat);
      tuft.scale.set(1.1, 0.75, 0.85);
      tuft.position.set(
        ox + (t % 2 === 0 ? 0.14 : -0.14),
        -f * segLen,
        oz + 0.08,
      );
      g.add(tuft);
    }
  }
  return g;
}

/**
 * Ultra-fast InstancedMesh wildflower cluster generator (only 2 draw calls for 100+ blooms!).
 */
export function buildWildflowerInstancedMesh(
  spots: Array<{ x: number; y: number; z: number; scale: number; colorHex: number }>,
): THREE.Group {
  const group = new THREE.Group();
  if (spots.length === 0) return group;

  const stemGeo = new THREE.CylinderGeometry(0.035, 0.06, 0.42, 4);
  stemGeo.translate(0, 0.18, 0);
  const stemMat = getCachedFoliageMat(0x3a8a35, 0.85);

  const bloomGeo = new THREE.DodecahedronGeometry(0.14, 0);
  bloomGeo.scale(1.18, 0.72, 1.18);
  const bloomMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.52,
    metalness: 0.02,
    flatShading: true,
  });

  // Each spot renders 3 tiny clustered blossoms for a rich natural wildflower patch
  const total = spots.length * 3;
  const stems = new THREE.InstancedMesh(stemGeo, stemMat, total);
  const blooms = new THREE.InstancedMesh(bloomGeo, bloomMat, total);

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const offsets: Array<[number, number, number, number]> = [
    [0, 0.36, 0, 1.0],
    [0.24, 0.28, 0.16, 0.82],
    [-0.21, 0.31, 0.18, 0.88],
  ];

  let idx = 0;
  for (let s = 0; s < spots.length; s++) {
    const sp = spots[s];
    color.setHex(sp.colorHex);
    const baseRot = s * 2.13;
    for (let k = 0; k < 3; k++) {
      const [ox, oy, oz, subSc] = offsets[k];
      const cosR = Math.cos(baseRot);
      const sinR = Math.sin(baseRot);
      const wx = sp.x + (ox * cosR - oz * sinR) * sp.scale;
      const wz = sp.z + (ox * sinR + oz * cosR) * sp.scale;
      const sc = sp.scale * subSc;

      dummy.position.set(wx, sp.y - 0.1, wz);
      dummy.rotation.set((k - 1) * 0.12, baseRot + k * 1.1, (k % 2 === 0 ? 1 : -1) * 0.1);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      stems.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(wx, sp.y - 0.1 + oy * sp.scale, wz);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      blooms.setMatrixAt(idx, dummy.matrix);
      blooms.setColorAt(idx, color);
      idx++;
    }
  }

  stems.count = idx;
  blooms.count = idx;
  stems.instanceMatrix.needsUpdate = true;
  blooms.instanceMatrix.needsUpdate = true;
  if (blooms.instanceColor) blooms.instanceColor.needsUpdate = true;
  stems.computeBoundingSphere();
  blooms.computeBoundingSphere();

  group.add(stems, blooms);
  return group;
}

export interface StructureBoxCollider {
  lx: number;
  lz: number;
  halfW: number;
  halfD: number;
  rotY: number;
  minY: number;
  maxY: number;
}

export interface StructureFloorPad {
  lx: number;
  lz: number;
  halfW: number;
  halfD: number;
  rotY: number;
  floorY: number;
  rampEndY?: number; // If set, smoothly interpolates from floorY (at local z = +halfD) to rampEndY (at local z = -halfD)
}

export interface IslandChestRecord {
  id: string;
  lx: number;
  ly: number;
  lz: number;
  label: string;
  tier: 'house' | 'tavern' | 'watchtower' | 'temple';
  looted: boolean;
  mesh: THREE.Group;
  lidPivot: THREE.Object3D;
}

export interface IslandTreeRecord {
  id: string;
  lx: number;
  lz: number;
  baseY: number;
  scale: number;
  hp: number;
  maxHp: number;
  chopped: boolean;
  falling: boolean;
  fallProgress: number;
  fallAxisX: number;
  fallAxisZ: number;
  shakeTimer: number;
  group: THREE.Group;
  upperGroup: THREE.Group;
  collider: IslandCollider;
}

interface StructureBuildCollector {
  ox: number;
  oy: number;
  oz: number;
  rotY: number;
  boxes: StructureBoxCollider[];
  floors: StructureFloorPad[];
  chests: IslandChestRecord[];
}

function toIslandLocal(col: StructureBuildCollector, sx: number, sz: number): { lx: number; lz: number } {
  const c = Math.cos(col.rotY);
  const s = Math.sin(col.rotY);
  return {
    lx: col.ox + sx * c + sz * s,
    lz: col.oz - sx * s + sz * c,
  };
}

function registerBoxWall(
  col: StructureBuildCollector,
  sx: number,
  syMin: number,
  syMax: number,
  sz: number,
  w: number,
  d: number,
  extraRotY = 0,
) {
  const p = toIslandLocal(col, sx, sz);
  col.boxes.push({
    lx: p.lx,
    lz: p.lz,
    halfW: w * 0.5,
    halfD: d * 0.5,
    rotY: col.rotY + extraRotY,
    minY: col.oy + syMin,
    maxY: col.oy + syMax,
  });
}

function registerFloorPad(
  col: StructureBuildCollector,
  sx: number,
  sy: number,
  sz: number,
  w: number,
  d: number,
  rampEndSy?: number,
  extraRotY = 0,
) {
  const p = toIslandLocal(col, sx, sz);
  col.floors.push({
    lx: p.lx,
    lz: p.lz,
    halfW: w * 0.5,
    halfD: d * 0.5,
    rotY: col.rotY + extraRotY,
    floorY: col.oy + sy,
    rampEndY: rampEndSy !== undefined ? col.oy + rampEndSy : undefined,
  });
}

function buildInteriorLootChest(
  id: string,
  label: string,
  tier: IslandChestRecord['tier'],
  mats: ProceduralMaterialBank,
  looted: boolean,
): { group: THREE.Group; lidPivot: THREE.Group } {
  const g = new THREE.Group();
  const isTemple = tier === 'temple';
  const bodyMat = isTemple ? mats.brass : mats.crateWood;
  const trimMat = isTemple ? mats.iron : mats.brass;

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.52, 0.66), bodyMat);
  base.position.y = 0.26;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.52, -0.33);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.2, 0.7), bodyMat);
  lid.position.set(0, 0.1, 0.33);
  lid.castShadow = true;
  lidPivot.add(lid);
  const band = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.07, 0.72), trimMat);
  band.position.set(0, 0.04, 0.33);
  lidPivot.add(band);

  if (looted) {
    lidPivot.rotation.x = -1.25;
  } else {
    const clasp = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.18, 0.08),
      new THREE.MeshBasicMaterial({ color: isTemple ? 0x48cae4 : 0xffd166 }),
    );
    clasp.position.set(0, -0.02, 0.68);
    lidPivot.add(clasp);
  }
  g.add(lidPivot);
  g.userData = { chestId: id, label, tier };
  return { group: g, lidPivot };
}

function addLanternProp(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  mats: ProceduralMaterialBank,
  hanging = false,
  chainLength = 0.62,
) {
  if (hanging) {
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, chainLength, 5), mats.iron);
    chain.position.set(x, y + 0.15 + chainLength * 0.5, z);
    parent.add(chain);
  }
  const frame = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.34, 6), mats.iron);
  frame.position.set(x, y, z);
  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 7, 6),
    new THREE.MeshBasicMaterial({ color: 0xffca63 }),
  );
  glow.position.set(x, y, z);
  parent.add(frame, glow);
}

/**
 * Enterable Coastal Island House — open 1.9m doorway, framed open windows,
 * walkable front porch + entry steps, furnished interior (bed, table, hanging lantern, loot chest),
 * and deep foundation pilings so hillside placement never floats.
 */
function buildEnterableHouse(
  col: StructureBuildCollector,
  mats: ProceduralMaterialBank,
  chestId: string,
  chestLooted: boolean,
): THREE.Group {
  const g = new THREE.Group();
  const wallH = 3.0;
  const floorY = 0.24;

  // Main timber deck + front porch
  const floor = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.26, 6.8), mats.raftPlank);
  floor.position.set(0, 0.11, 0.6);
  floor.receiveShadow = true;
  floor.castShadow = true;
  g.add(floor);
  registerFloorPad(col, 0, floorY, 0.6, 5.6, 6.8);

  // Solid stone/timber basement plinth descending deeply into sloped earth (eliminates any floating gaps!)
  const basement = new THREE.Mesh(new THREE.BoxGeometry(5.55, 4.4, 6.75), mats.stoneBrick);
  basement.position.set(0, -2.2, 0.6);
  basement.receiveShadow = true;
  basement.castShadow = true;
  g.add(basement);

  // Walkable front entry steps with solid stone base columns reaching straight into hillside
  for (let step = 0; step < 4; step++) {
    const stepTopY = 0.14 - step * 0.22;
    const stepBase = new THREE.Mesh(new THREE.BoxGeometry(2.34, 3.6, 0.58), mats.stoneBrick);
    stepBase.position.set(0, stepTopY - 1.82, 4.25 + step * 0.48);
    stepBase.receiveShadow = true;
    g.add(stepBase);
    const tread = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 0.6), mats.raftPlank);
    tread.position.set(0, stepTopY, 4.25 + step * 0.48);
    tread.receiveShadow = true;
    tread.castShadow = true;
    g.add(tread);
  }
  registerFloorPad(col, 0, -0.78, 4.95, 2.5, 2.2, floorY);

  // Back wall (z = -2.65)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(5.4, wallH, 0.24), mats.darkWood);
  backWall.position.set(0, floorY + wallH * 0.5, -2.65);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  g.add(backWall);
  registerBoxWall(col, 0, 0, wallH + 0.4, -2.65, 5.5, 0.36);

  // Left & Right walls with framed open windows (x = ±2.65, z = -2.65..+2.35)
  for (const side of [-1, 1]) {
    const wx = side * 2.65;
    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.08, 5.1), mats.darkWood);
    lower.position.set(wx, floorY + 0.54, -0.15);
    lower.castShadow = true;
    lower.receiveShadow = true;
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 5.1), mats.darkWood);
    upper.position.set(wx, floorY + wallH - 0.36, -0.15);
    upper.castShadow = true;
    const pierA = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.25, 1.5), mats.darkWood);
    pierA.position.set(wx, floorY + 1.68, -1.9);
    const pierB = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.25, 1.5), mats.darkWood);
    pierB.position.set(wx, floorY + 1.68, 1.6);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 2.15), mats.raftPlank);
    sill.position.set(wx, floorY + 1.1, -0.15);
    g.add(lower, upper, pierA, pierB, sill);
    registerBoxWall(col, wx, 0, wallH + 0.4, -0.15, 0.38, 5.2);
  }

  // Front wall with wide 1.95m OPEN WALK-THROUGH DOORWAY (z = +2.35)
  for (const side of [-1, 1]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(1.72, wallH, 0.24), mats.darkWood);
    panel.position.set(side * 1.84, floorY + wallH * 0.5, 2.35);
    panel.castShadow = true;
    panel.receiveShadow = true;
    g.add(panel);
    registerBoxWall(col, side * 1.84, 0, wallH + 0.4, 2.35, 1.78, 0.36);
  }
  // Doorway header transom beam (y = 2.48..3.24 so 1.7m player walks straight under!)
  const header = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.68, 0.26), mats.darkWood);
  header.position.set(0, floorY + wallH - 0.34, 2.35);
  header.castShadow = true;
  g.add(header);

  // Porch corner posts
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, wallH, 6), mats.darkWood);
    post.position.set(side * 2.55, floorY + wallH * 0.5, 3.72);
    post.castShadow = true;
    g.add(post);
  }

  // Pitched Gable Shingle Roof overhanging the porch
  const roofL = new THREE.Mesh(new THREE.BoxGeometry(3.65, 0.22, 7.2), mats.roofShingle);
  roofL.position.set(-1.45, floorY + wallH + 0.72, 0.58);
  roofL.rotation.z = 0.46;
  roofL.castShadow = true;
  roofL.receiveShadow = true;
  const roofR = new THREE.Mesh(new THREE.BoxGeometry(3.65, 0.22, 7.2), mats.roofShingle);
  roofR.position.set(1.45, floorY + wallH + 0.72, 0.58);
  roofR.rotation.z = -0.46;
  roofR.castShadow = true;
  roofR.receiveShadow = true;
  const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 7.3), mats.darkWood);
  ridgeBeam.position.set(0, floorY + wallH + 1.48, 0.58);
  g.add(roofL, roofR, ridgeBeam);

  // Cozy furnished interior: bed, wooden table, barrel, glowing hanging lantern, and loot chest!
  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.36, 2.05), mats.darkWood);
  bedFrame.position.set(-1.75, floorY + 0.18, -1.25);
  const mattress = new THREE.Mesh(
    new THREE.BoxGeometry(1.04, 0.18, 1.92),
    new THREE.MeshStandardMaterial({
      color: 0x2a9d8f,
      map: mats.clothWeaveMap,
      normalMap: mats.clothWeaveNormal,
      roughness: 0.85,
    }),
  );
  mattress.position.set(-1.75, floorY + 0.44, -1.25);
  const pillow = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 0.14, 0.38),
    new THREE.MeshStandardMaterial({
      color: 0xf4ece0,
      map: mats.clothWeaveMap,
      normalMap: mats.clothWeaveNormal,
      roughness: 0.9,
    }),
  );
  pillow.position.set(-1.75, floorY + 0.56, -1.96);
  g.add(bedFrame, mattress, pillow);

  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.12, 0.85), mats.raftPlank);
  tableTop.position.set(1.65, floorY + 0.84, -0.45);
  const tableLeg = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.8, 0.55), mats.darkWood);
  tableLeg.position.set(1.65, floorY + 0.4, -0.45);
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.18, 7), mats.crateWood);
  mug.position.set(1.52, floorY + 0.98, -0.38);
  g.add(tableTop, tableLeg, mug);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.88, 9), mats.barrelWood);
  barrel.position.set(1.9, floorY + 0.44, 1.35);
  g.add(barrel);

  addLanternProp(g, 0, floorY + wallH - 0.15, -0.2, mats, true, 1.55);
  // Porch lantern mounted cleanly onto the right porch corner post via an iron bracket (never floating!)
  const porchBracket = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.06), mats.iron);
  porchBracket.position.set(2.38, floorY + 2.48, 3.72);
  g.add(porchBracket);
  addLanternProp(g, 2.25, floorY + 2.3, 3.72, mats, true, 0.18);

  // Interactive Interior Loot Chest
  const chestLocalX = 0.25;
  const chestLocalZ = -1.92;
  const builtChest = buildInteriorLootChest(chestId, 'House Supply Chest', 'house', mats, chestLooted);
  builtChest.group.position.set(chestLocalX, floorY, chestLocalZ);
  g.add(builtChest.group);
  const cWorld = toIslandLocal(col, chestLocalX, chestLocalZ);
  col.chests.push({
    id: chestId,
    lx: cWorld.lx,
    ly: col.oy + floorY + 0.4,
    lz: cWorld.lz,
    label: 'House Supply Chest',
    tier: 'house',
    looted: chestLooted,
    mesh: builtChest.group,
    lidPivot: builtChest.lidPivot,
  });

  return g;
}

/**
 * Enterable Two-Story Harbor Tavern / Island Manor (for Big & Massive islands) —
 * Spacious main hall with double-wide open doorway, bar counter, tables, hearth,
 * lootable Captain's Chest, AND an interior staircase leading to an overlook balcony!
 */
function buildEnterableTavern(
  col: StructureBuildCollector,
  mats: ProceduralMaterialBank,
  chestId: string,
  chestLooted: boolean,
): THREE.Group {
  const g = new THREE.Group();
  const floorY = 0.26;
  const upperY = 3.25;
  const wallH = 5.6;

  // Ground floor + wide veranda porch
  const floor = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.28, 9.0), mats.raftPlank);
  floor.position.set(0, 0.12, 0.8);
  floor.receiveShadow = true;
  floor.castShadow = true;
  g.add(floor);
  registerFloorPad(col, 0, floorY, 0.8, 8.6, 9.0);

  // Solid masonry tavern cellar foundation descending deeply into terrain (zero floating edges!)
  const cellar = new THREE.Mesh(new THREE.BoxGeometry(8.55, 4.8, 8.95), mats.stoneBrick);
  cellar.position.set(0, -2.4, 0.8);
  cellar.receiveShadow = true;
  cellar.castShadow = true;
  g.add(cellar);

  // Wide front entry steps with solid stone stair foundation
  for (let step = 0; step < 5; step++) {
    const stepTopY = 0.14 - step * 0.22;
    const riser = new THREE.Mesh(new THREE.BoxGeometry(3.26, 3.8, 0.58), mats.stoneBrick);
    riser.position.set(0, stepTopY - 1.92, 5.5 + step * 0.48);
    riser.receiveShadow = true;
    g.add(riser);
    const tread = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.16, 0.6), mats.raftPlank);
    tread.position.set(0, stepTopY, 5.5 + step * 0.48);
    tread.receiveShadow = true;
    g.add(tread);
  }
  registerFloorPad(col, 0, -0.96, 6.45, 3.4, 2.6, floorY);

  // Back wall (z = -3.6)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(8.4, wallH, 0.28), mats.darkWood);
  backWall.position.set(0, floorY + wallH * 0.5, -3.6);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  g.add(backWall);
  registerBoxWall(col, 0, 0, wallH + 0.5, -3.6, 8.5, 0.42);

  // Left & Right full-height walls with ground & upper windows
  for (const side of [-1, 1]) {
    const wx = side * 4.2;
    const baseWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.15, 7.2), mats.darkWood);
    baseWall.position.set(wx, floorY + 0.58, -0.05);
    const midBand = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.9, 7.2), mats.darkWood);
    midBand.position.set(wx, floorY + 3.25, -0.05);
    const topBand = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.6, 7.2), mats.darkWood);
    topBand.position.set(wx, floorY + wallH - 0.3, -0.05);
    for (const pz of [-3.1, 0, 3.0]) {
      const colMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, wallH, 0.9), mats.darkWood);
      colMesh.position.set(wx, floorY + wallH * 0.5, pz);
      g.add(colMesh);
    }
    g.add(baseWall, midBand, topBand);
    registerBoxWall(col, wx, 0, wallH + 0.5, -0.05, 0.42, 7.3);
  }

  // Front wall (z = +3.5) with wide 2.4m OPEN DOUBLE DOORWAY
  for (const side of [-1, 1]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(3.0, wallH, 0.28), mats.darkWood);
    panel.position.set(side * 2.75, floorY + wallH * 0.5, 3.5);
    panel.castShadow = true;
    g.add(panel);
    registerBoxWall(col, side * 2.75, 0, wallH + 0.5, 3.5, 3.05, 0.42);
  }
  // Upper doorway header & balcony opening
  const transom = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.72, 0.3), mats.darkWood);
  transom.position.set(0, floorY + 2.75, 3.5);
  const upperDoorBeam = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 0.3), mats.darkWood);
  upperDoorBeam.position.set(0, floorY + wallH - 0.28, 3.5);
  g.add(transom, upperDoorBeam);

  // Second-floor interior gallery + exterior front balcony overlooking the bay!
  const upperDeckBack = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.24, 3.6), mats.raftPlank);
  upperDeckBack.position.set(0, upperY - 0.12, -1.75);
  upperDeckBack.receiveShadow = true;
  g.add(upperDeckBack);
  registerFloorPad(col, 0, upperY, -1.75, 8.2, 3.6);

  const upperDeckRight = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.24, 3.6), mats.raftPlank);
  upperDeckRight.position.set(2.15, upperY - 0.12, 1.85);
  upperDeckRight.receiveShadow = true;
  g.add(upperDeckRight);
  registerFloorPad(col, 2.15, upperY, 1.85, 3.8, 3.6);

  const balconyDeck = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.24, 1.85), mats.raftPlank);
  balconyDeck.position.set(0, upperY - 0.12, 4.4);
  balconyDeck.receiveShadow = true;
  g.add(balconyDeck);
  registerFloorPad(col, 0, upperY, 4.4, 8.4, 1.85);

  // Balcony safety rail + balusters + front veranda posts
  const balcRail = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.14, 0.14), mats.darkWood);
  balcRail.position.set(0, upperY + 0.92, 5.22);
  g.add(balcRail);
  for (let bx = -3.4; bx <= 3.45; bx += 0.85) {
    const baluster = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.92, 0.08), mats.darkWood);
    baluster.position.set(bx, upperY + 0.46, 5.22);
    g.add(baluster);
  }
  registerBoxWall(col, 0, upperY, upperY + 1.1, 5.22, 8.4, 0.25);
  for (const sx of [-4.0, -1.5, 1.5, 4.0]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, wallH, 6), mats.darkWood);
    post.position.set(sx, floorY + wallH * 0.5, 5.15);
    g.add(post);
  }

  // Interior walkable wooden staircase on the left side (x = -2.85, climbing from z = +2.8 to z = -0.3)
  const stairSteps = 10;
  for (let i = 0; i < stairSteps; i++) {
    const t = (i + 0.5) / stairSteps;
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.16, 0.42), mats.raftPlank);
    step.position.set(-2.95, floorY + t * (upperY - floorY), 2.7 - t * 3.1);
    step.receiveShadow = true;
    step.castShadow = true;
    g.add(step);
  }
  registerFloorPad(col, -2.95, floorY, 1.15, 2.0, 3.3, upperY);

  // Grand pitched shingle roof
  const roofL = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.24, 9.6), mats.roofShingle);
  roofL.position.set(-2.2, floorY + wallH + 0.95, 0.78);
  roofL.rotation.z = 0.42;
  roofL.castShadow = true;
  const roofR = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.24, 9.6), mats.roofShingle);
  roofR.position.set(2.2, floorY + wallH + 0.95, 0.78);
  roofR.rotation.z = -0.42;
  roofR.castShadow = true;
  g.add(roofL, roofR);

  // Interior tavern furnishings: oak bar counter, barrels, stone hearth, hanging lanterns
  const barCounter = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.05, 0.72), mats.darkWood);
  barCounter.position.set(1.8, floorY + 0.52, -1.65);
  const barTop = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.12, 0.92), mats.raftPlank);
  barTop.position.set(1.8, floorY + 1.08, -1.65);
  g.add(barCounter, barTop);

  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.9, 9), mats.barrelWood);
    b.position.set(1.1 + i * 0.9, floorY + 0.45, -2.85);
    g.add(b);
  }

  // Warm tavern stone-brick hearth glow
  const hearth = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.6, 0.8), mats.stoneBrick);
  hearth.position.set(-1.3, floorY + 0.8, -3.1);
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.32, 0.7, 6),
    new THREE.MeshBasicMaterial({ color: 0xff8c2b }),
  );
  flame.position.set(-1.3, floorY + 0.55, -2.75);
  g.add(hearth, flame);

  addLanternProp(g, 0, floorY + 2.6, 0.6, mats, true, 0.65);
  addLanternProp(g, 0, upperY + 2.2, 0.2, mats, true, 2.05);
  for (const sx of [-1.5, 1.5]) {
    const pBracket = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.34), mats.iron);
    pBracket.position.set(sx, floorY + 2.48, 5.3);
    g.add(pBracket);
    addLanternProp(g, sx, floorY + 2.3, 5.42, mats, true, 0.16);
  }

  // Upstairs Captain's Tavern Treasure Chest
  const cx = 1.9;
  const cz = -2.45;
  const builtChest = buildInteriorLootChest(chestId, "Captain's Tavern Chest", 'tavern', mats, chestLooted);
  builtChest.group.position.set(cx, upperY, cz);
  g.add(builtChest.group);
  const cWorld = toIslandLocal(col, cx, cz);
  col.chests.push({
    id: chestId,
    lx: cWorld.lx,
    ly: col.oy + upperY + 0.4,
    lz: cWorld.lz,
    label: "Captain's Tavern Chest",
    tier: 'tavern',
    looted: chestLooted,
    mesh: builtChest.group,
    lidPivot: builtChest.lidPivot,
  });

  return g;
}

/**
 * Enterable Cliffside Watchtower / Lookout Outpost —
 * Open ground timber room + walkable ramp up to a high panoramic lookout deck with a beacon fire!
 */
function buildEnterableWatchtower(
  col: StructureBuildCollector,
  mats: ProceduralMaterialBank,
  chestId: string,
  chestLooted: boolean,
): THREE.Group {
  const g = new THREE.Group();
  const floorY = 0.24;
  const deckY = 3.6;

  // Ground deck + deep stilts
  const baseFloor = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.26, 5.0), mats.raftPlank);
  baseFloor.position.set(0, 0.11, 0);
  baseFloor.receiveShadow = true;
  g.add(baseFloor);
  registerFloorPad(col, 0, floorY, 0, 5.0, 5.0);

  // Solid stone watchtower foundation base reaching deep underground
  const towerPlinth = new THREE.Mesh(new THREE.BoxGeometry(4.95, 4.6, 4.95), mats.stoneBrick);
  towerPlinth.position.set(0, -2.3, 0);
  towerPlinth.receiveShadow = true;
  g.add(towerPlinth);

  for (const sx of [-2.2, 2.2]) {
    for (const sz of [-2.2, 2.2]) {
      // Tall corner watchtower timbers
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 6.4, 7), mats.darkWood);
      pillar.position.set(sx, floorY + 3.2, sz);
      pillar.castShadow = true;
      g.add(pillar);
    }
  }

  // Grounded stone & timber entry steps on front (+Z)
  for (let i = 0; i < 4; i++) {
    const stepTopY = 0.12 - i * 0.22;
    const riser = new THREE.Mesh(new THREE.BoxGeometry(2.14, 3.6, 0.56), mats.stoneBrick);
    riser.position.set(0, stepTopY - 1.82, 2.75 + i * 0.45);
    g.add(riser);
    const tread = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 0.58), mats.raftPlank);
    tread.position.set(0, stepTopY, 2.75 + i * 0.45);
    g.add(tread);
  }
  registerFloorPad(col, 0, -0.82, 3.42, 2.3, 2.1, floorY);

  // Ground enclosure walls (leaving open front doorway)
  const backW = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3.1, 0.24), mats.darkWood);
  backW.position.set(0, floorY + 1.55, -2.25);
  const leftW = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.1, 4.6), mats.darkWood);
  leftW.position.set(-2.25, floorY + 1.55, 0);
  g.add(backW, leftW);
  registerBoxWall(col, 0, 0, 3.3, -2.25, 4.7, 0.36);
  registerBoxWall(col, -2.25, 0, 3.3, 0, 0.36, 4.7);

  // Exterior walkable wooden staircase on the right (+X) with solid stringers & grounded support posts
  const stairX = 3.1;
  for (let i = 0; i < 11; i++) {
    const t = (i + 0.5) / 11;
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, 0.46), mats.raftPlank);
    step.position.set(stairX, floorY + t * (deckY - floorY), 2.3 - t * 4.5);
    step.receiveShadow = true;
    g.add(step);
  }
  const stairRise = deckY - floorY;
  const stairRun = 4.5;
  const stairDiag = Math.hypot(stairRise, stairRun);
  const stairPitch = Math.atan2(stairRise, stairRun);
  for (const sx of [stairX - 0.68, stairX + 0.68]) {
    const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, stairDiag), mats.darkWood);
    stringer.position.set(sx, (floorY + deckY) * 0.5 - 0.12, 0.05);
    stringer.rotation.x = stairPitch;
    stringer.castShadow = true;
    g.add(stringer);
  }
  // Deeply grounded exterior support posts beneath the overhanging stair landing & stairs
  for (const [px, pz, topY] of [
    [3.78, -2.4, deckY - 0.12],
    [3.78, 2.4, deckY - 0.12],
    [3.78, 0.0, (floorY + deckY) * 0.5 - 0.15],
  ] as Array<[number, number, number]>) {
    const hPost = topY + 2.8;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, hPost, 7), mats.darkWood);
    leg.position.set(px, topY - hPost * 0.5, pz);
    leg.castShadow = true;
    g.add(leg);
  }
  registerFloorPad(col, stairX, floorY, 0.05, 1.7, 4.7, deckY);

  // Upper lookout platform (extended right to meet stairs cleanly)
  const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.24, 5.4), mats.raftPlank);
  upperDeck.position.set(0.65, deckY - 0.12, 0);
  upperDeck.receiveShadow = true;
  upperDeck.castShadow = true;
  g.add(upperDeck);
  registerFloorPad(col, 0.65, deckY, 0, 6.6, 5.4);

  // Upper lookout railings with grounded corner & mid balusters connected cleanly to upperDeck
  const railFront = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.14, 0.14), mats.darkWood);
  railFront.position.set(0, deckY + 0.96, 2.55);
  const railBack = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.14, 0.14), mats.darkWood);
  railBack.position.set(0, deckY + 0.96, -2.55);
  const railLeft = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 5.2), mats.darkWood);
  railLeft.position.set(-2.55, deckY + 0.96, 0);
  g.add(railFront, railBack, railLeft);
  for (const [rx, rz] of [
    [-2.55, 2.55], [0, 2.55], [2.55, 2.55],
    [-2.55, -2.55], [0, -2.55], [2.55, -2.55],
    [-2.55, 0],
  ]) {
    const balPost = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.98, 0.12), mats.darkWood);
    balPost.position.set(rx, deckY + 0.49, rz);
    g.add(balPost);
  }
  registerBoxWall(col, 0, deckY, deckY + 1.1, 2.55, 5.2, 0.24);
  registerBoxWall(col, 0, deckY, deckY + 1.1, -2.55, 5.2, 0.24);
  registerBoxWall(col, -2.55, deckY, deckY + 1.1, 0, 0.24, 5.2);

  // Patinated copper & shingle canopy roof + blazing lighthouse beacon fire on top
  const cap = new THREE.Mesh(new THREE.ConeGeometry(3.8, 1.85, 4), mats.roofShingle);
  cap.position.set(0, deckY + 3.55, 0);
  cap.rotation.y = Math.PI / 4;
  cap.castShadow = true;
  const beaconBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.42, 0.42, 8), mats.verdigrisCopper);
  beaconBowl.position.set(0, deckY + 4.58, 0);
  const beaconFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.48, 1.2, 7),
    new THREE.MeshBasicMaterial({ color: 0xffa62b }),
  );
  beaconFlame.position.set(0, deckY + 5.22, 0);
  g.add(cap, beaconBowl, beaconFlame);

  // Supply Chest inside ground room
  const builtChest = buildInteriorLootChest(chestId, 'Watchtower Supply Chest', 'watchtower', mats, chestLooted);
  builtChest.group.position.set(-0.9, floorY, -1.25);
  g.add(builtChest.group);
  const cWorld = toIslandLocal(col, -0.9, -1.25);
  col.chests.push({
    id: chestId,
    lx: cWorld.lx,
    ly: col.oy + floorY + 0.4,
    lz: cWorld.lz,
    label: 'Watchtower Supply Chest',
    tier: 'watchtower',
    looted: chestLooted,
    mesh: builtChest.group,
    lidPivot: builtChest.lidPivot,
  });

  return g;
}

/**
 * Enterable Ancient Stone Temple / Island Sanctuary —
 * Stepped stone terrace, tall open portal archway, carved colonnade walls, glowing braziers,
 * and a central Ancient Relic Altar Chest you can walk right up to!
 */
function buildEnterableTemple(
  col: StructureBuildCollector,
  mats: ProceduralMaterialBank,
  chestId: string,
  chestLooted: boolean,
): THREE.Group {
  const g = new THREE.Group();
  const floorY = 0.65;
  const wallH = 4.2;

  // Deep dressed-stone masonry foundation plinth so slopes never leave floating edges
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(8.6, 4.4, 8.6), mats.stoneBrick);
  plinth.position.set(0, floorY - 2.2, 0);
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  g.add(plinth);
  registerFloorPad(col, 0, floorY, 0, 8.6, 8.6);

  // Stepped stone grand staircase on +Z face with full grounded foundation blocks underneath
  for (let i = 0; i < 5; i++) {
    const topY = floorY - 0.14 - i * 0.24;
    const step = new THREE.Mesh(new THREE.BoxGeometry(3.4 + i * 0.32, 3.8, 0.66), mats.stoneBrick);
    step.position.set(0, topY - 1.88, 4.5 + i * 0.52);
    step.receiveShadow = true;
    g.add(step);
  }
  registerFloorPad(col, 0, floorY - 1.32, 5.5, 3.8, 2.7, floorY);

  // Back sanctuary wall + side colonnade walls (open arches along sides!)
  const backW = new THREE.Mesh(new THREE.BoxGeometry(8.0, wallH, 0.72), mats.stoneBrick);
  backW.position.set(0, floorY + wallH * 0.5, -3.75);
  backW.castShadow = true;
  g.add(backW);
  registerBoxWall(col, 0, 0, wallH + 1, -3.75, 8.1, 0.84);

  // 8 Stone Colonnade Pillars around perimeter (leaving wide 2.8m front portal open!)
  const pillarPositions: Array<[number, number]> = [
    [-3.6, -3.4], [3.6, -3.4],
    [-3.6, -1.1], [3.6, -1.1],
    [-3.6, 1.3], [3.6, 1.3],
    [-3.6, 3.6], [3.6, 3.6],
    [-1.7, 3.6], [1.7, 3.6],
  ];
  for (const [px, pz] of pillarPositions) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, wallH, 8), mats.stoneBrick);
    pillar.position.set(px, floorY + wallH * 0.5, pz);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    g.add(pillar);
    registerBoxWall(col, px, 0, wallH + 1, pz, 0.92, 0.92);
  }

  // Carved stone entablature lintel beams overhead + weathered broken arch roof
  const lintelFront = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.78, 0.95), mats.stoneBrick);
  lintelFront.position.set(0, floorY + wallH + 0.35, 3.6);
  const lintelL = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.78, 8.2), mats.stoneBrick);
  lintelL.position.set(-3.6, floorY + wallH + 0.35, 0);
  const lintelR = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.78, 8.2), mats.stoneBrick);
  lintelR.position.set(3.6, floorY + wallH + 0.35, 0);
  const roofBack = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.45, 4.4), mats.stoneBrick);
  roofBack.position.set(0, floorY + wallH + 0.85, -1.8);
  roofBack.castShadow = true;
  g.add(lintelFront, lintelL, lintelR, roofBack);

  // Glowing cyan rune braziers on verdigris copper pedestals flanking the sanctuary interior
  const runeGlowMat = new THREE.MeshBasicMaterial({ color: 0x48cae4 });
  for (const side of [-1, 1]) {
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.48, 1.0, 6), mats.verdigrisCopper);
    stand.position.set(side * 2.2, floorY + 0.5, -1.6);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), runeGlowMat);
    orb.position.set(side * 2.2, floorY + 1.35, -1.6);
    g.add(stand, orb);
  }

  // Central Stone Altar Pedestal + Ancient Relic Chest
  const altar = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.56, 1.4), mats.stoneBrick);
  altar.position.set(0, floorY + 0.28, -1.45);
  g.add(altar);

  const builtChest = buildInteriorLootChest(chestId, 'Ancient Temple Relic Chest', 'temple', mats, chestLooted);
  builtChest.group.position.set(0, floorY + 0.56, -1.45);
  g.add(builtChest.group);
  const cWorld = toIslandLocal(col, 0, -1.45);
  col.chests.push({
    id: chestId,
    lx: cWorld.lx,
    ly: col.oy + floorY + 0.96,
    lz: cWorld.lz,
    label: 'Ancient Temple Relic Chest',
    tier: 'temple',
    looted: chestLooted,
    mesh: builtChest.group,
    lidPivot: builtChest.lidPivot,
  });

  return g;
}

/**
 * Walkable Coastal Wooden Harbor Pier extending from sandy beach into turquoise ocean shallows.
 */
function buildIslandDock(col: StructureBuildCollector, mats: ProceduralMaterialBank): THREE.Group {
  const g = new THREE.Group();
  const deckY = 0.72;
  const dockLen = 11.5;

  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.24, dockLen), mats.raftPlank);
  deck.position.set(0, deckY - 0.12, dockLen * 0.5);
  deck.receiveShadow = true;
  deck.castShadow = true;
  g.add(deck);
  registerFloorPad(col, 0, deckY, dockLen * 0.5, 3.4, dockLen);

  // Beach approach ramp
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.18, 2.6), mats.raftPlank);
  ramp.position.set(0, deckY - 0.35, -1.15);
  ramp.rotation.x = 0.22;
  ramp.receiveShadow = true;
  g.add(ramp);
  registerFloorPad(col, 0, deckY, -1.15, 3.2, 2.6, deckY - 0.58);

  // Pilings & mooring bollards
  const pilingGeo = new THREE.CylinderGeometry(0.16, 0.2, 4.4, 7);
  for (let z = 0.8; z <= dockLen - 0.6; z += 2.6) {
    for (const sx of [-1.52, 1.52]) {
      const p = new THREE.Mesh(pilingGeo, mats.darkWood);
      p.position.set(sx, deckY - 1.75, z);
      p.castShadow = true;
      g.add(p);
    }
  }
  // Pier end lantern post & supply crates
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.4, 6), mats.darkWood);
  post.position.set(1.38, deckY + 1.2, dockLen - 0.7);
  g.add(post);
  addLanternProp(g, 1.38, deckY + 2.35, dockLen - 0.7, mats, false);

  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.78, 0.85), mats.crateWood);
  crate.position.set(-1.05, deckY + 0.39, dockLen - 1.4);
  crate.castShadow = true;
  g.add(crate);

  return g;
}

export function buildCustomIslandLandmark(
  kind: 'dock' | 'house' | 'tavern' | 'watchtower' | 'temple' | 'campfire_plaza',
  ox: number,
  oy: number,
  oz: number,
  rotY: number,
  seed: number,
  mats: ProceduralMaterialBank,
): { group: THREE.Group; floors: StructureFloorPad[]; boxes: StructureBoxCollider[] } {
  const boxes: StructureBoxCollider[] = [];
  const floors: StructureFloorPad[] = [];
  const chests: IslandChestRecord[] = [];
  const col: StructureBuildCollector = { ox, oy, oz, rotY, boxes, floors, chests };
  let group: THREE.Group;

  if (kind === 'dock') {
    group = buildIslandDock(col, mats);
    group.position.set(ox, oy, oz);
    group.rotation.y = rotY;
  } else if (kind === 'house') {
    group = buildEnterableHouse(col, mats, `cust-h-${seed}`, true);
    group.position.set(ox, oy, oz);
    group.rotation.y = rotY;
  } else if (kind === 'tavern') {
    group = buildEnterableTavern(col, mats, `cust-t-${seed}`, true);
    group.position.set(ox, oy, oz);
    group.rotation.y = rotY;
  } else if (kind === 'watchtower') {
    group = buildEnterableWatchtower(col, mats, `cust-w-${seed}`, true);
    group.position.set(ox, oy, oz);
    group.rotation.y = rotY;
  } else if (kind === 'temple') {
    group = buildEnterableTemple(col, mats, `cust-m-${seed}`, true);
    group.position.set(ox, oy, oz);
    group.rotation.y = rotY;
  } else {
    group = new THREE.Group();
    const patio = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.8, 0.35, 14), mats.stoneBrick);
    patio.position.y = 0.05;
    patio.receiveShadow = true;
    group.add(patio);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.22, 6, 12), mats.rock);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.28;
    group.add(ring);

    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.45, 0.95, 7),
      new THREE.MeshStandardMaterial({ color: 0xff8c1a, emissive: 0xff5500, emissiveIntensity: 1.9, roughness: 0.3 }),
    );
    flame.position.y = 0.72;
    group.add(flame);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const bench = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.34, 0.45), mats.raftPlank);
      bench.position.set(Math.cos(a) * 2.35, 0.38, Math.sin(a) * 2.35);
      bench.rotation.y = -a + Math.PI / 2;
      bench.castShadow = true;
      bench.receiveShadow = true;
      group.add(bench);
    }

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.9, 8), mats.darkWood);
    post.position.set(2.4, 1.45, -1.6);
    group.add(post);
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xffe49e, emissive: 0xffb703, emissiveIntensity: 1.8 }),
    );
    orb.position.set(2.4, 2.95, -1.6);
    group.add(orb);

    registerFloorPad(col, 0, 0.23, 0, 6.4, 6.4);
    group.position.set(ox, oy, oz);
    group.rotation.y = rotY;
  }

  return { group, floors, boxes };
}

export function buildSharkMesh(
  scale = 1,
  primaryColor = '#466173',
  accentColor = '#dce8ee',
  mats?: ProceduralMaterialBank,
): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: primaryColor,
    map: mats?.sharkSkinMap ?? null,
    normalMap: mats?.sharkSkinNormal ?? null,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.36,
    metalness: 0.14,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    normalMap: mats?.sharkSkinNormal ?? null,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.48,
    metalness: 0.06,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111111 });

  const torso = new THREE.Mesh(new THREE.ConeGeometry(0.55 * scale, 2.8 * scale, 10), bodyMat);
  torso.rotation.x = Math.PI / 2;
  torso.scale.set(0.85, 1, 1.05);
  torso.castShadow = true;
  g.add(torso);

  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.46 * scale, 1.35 * scale, 10), bodyMat);
  snout.rotation.x = -Math.PI / 2;
  snout.position.set(0, 0.05 * scale, 1.95 * scale);
  g.add(snout);

  // Upper teeth ridge & crimson mouth cavity
  const toothMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.05 });
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0x8f2230, roughness: 0.65 });
  const toothGeo = new THREE.ConeGeometry(0.045 * scale, 0.14 * scale, 4);

  const mouthCavity = new THREE.Mesh(new THREE.BoxGeometry(0.44 * scale, 0.18 * scale, 0.62 * scale), mouthMat);
  mouthCavity.position.set(0, -0.14 * scale, 1.48 * scale);
  g.add(mouthCavity);

  for (let i = -2; i <= 2; i++) {
    const ut = new THREE.Mesh(toothGeo, toothMat);
    ut.rotation.x = Math.PI;
    ut.position.set(i * 0.095 * scale, -0.12 * scale, (1.84 - Math.abs(i) * 0.11) * scale);
    g.add(ut);
  }

  // Articulated lower jaw with lower teeth (animates open & shut during bites!)
  const jawGroup = new THREE.Group();
  jawGroup.name = 'shark_jaw';
  jawGroup.position.set(0, -0.22 * scale, 1.18 * scale);
  const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(0.46 * scale, 0.14 * scale, 0.72 * scale), bellyMat);
  lowerJaw.position.set(0, -0.04 * scale, 0.34 * scale);
  jawGroup.add(lowerJaw);
  for (let i = -2; i <= 2; i++) {
    const lt = new THREE.Mesh(toothGeo, toothMat);
    lt.position.set(i * 0.09 * scale, 0.06 * scale, (0.62 - Math.abs(i) * 0.1) * scale);
    jawGroup.add(lt);
  }
  g.add(jawGroup);

  const belly = new THREE.Mesh(new THREE.BoxGeometry(0.62 * scale, 0.26 * scale, 1.85 * scale), bellyMat);
  belly.position.set(0, -0.28 * scale, 0.25 * scale);
  g.add(belly);

  const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.28 * scale, 1.05 * scale, 5), bodyMat);
  dorsal.position.set(0, 0.68 * scale, 0.35 * scale);
  dorsal.rotation.x = -0.35;
  dorsal.castShadow = true;
  g.add(dorsal);

  for (const s of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(1.15 * scale, 0.09 * scale, 0.52 * scale), bodyMat);
    fin.position.set(s * 0.78 * scale, -0.12 * scale, 0.55 * scale);
    fin.rotation.y = s * -0.4;
    fin.rotation.z = s * -0.25;
    g.add(fin);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08 * scale, 6, 6), eyeMat);
    eye.position.set(s * 0.32 * scale, 0.14 * scale, 1.55 * scale);
    g.add(eye);
  }

  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0, -1.35 * scale);
  tailGroup.name = 'shark_tail';
  const tailSeg = new THREE.Mesh(new THREE.ConeGeometry(0.32 * scale, 1.3 * scale, 7), bodyMat);
  tailSeg.rotation.x = Math.PI / 2;
  tailSeg.position.z = -0.55 * scale;
  tailGroup.add(tailSeg);
  const caudal = new THREE.Mesh(new THREE.BoxGeometry(0.12 * scale, 1.35 * scale, 0.55 * scale), bodyMat);
  caudal.position.set(0, 0.15 * scale, -1.18 * scale);
  caudal.rotation.x = 0.22;
  tailGroup.add(caudal);
  g.add(tailGroup);

  return g;
}

export function buildHumanoidMesh(opts: {
  skinColor: string;
  outfitColor: string;
  hatColor?: string;
  hairColor?: string;
  isPirate?: boolean;
  scale?: number;
  mats?: ProceduralMaterialBank;
}): THREE.Group {
  const s = opts.scale ?? 1;
  const g = new THREE.Group();
  const mats = opts.mats;
  const hairHex = opts.hairColor ?? '#2c1e16';

  const skinMat = new THREE.MeshStandardMaterial({
    color: opts.skinColor,
    normalMap: mats?.skinNormal ?? null,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.72,
  });
  const faceMat = mats
    ? new THREE.MeshStandardMaterial({
        map: mats.getFaceTexture(opts.skinColor, Boolean(opts.isPirate), hairHex),
        normalMap: mats.skinNormal,
        normalScale: new THREE.Vector2(0.35, 0.35),
        roughness: 0.68,
      })
    : skinMat;

  const clothMat = new THREE.MeshStandardMaterial({
    color: opts.outfitColor,
    map: mats?.clothWeaveMap ?? null,
    normalMap: mats?.clothWeaveNormal ?? null,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.84,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: opts.hatColor ?? '#d4a359',
    map: mats?.clothWeaveMap ?? null,
    normalMap: mats?.clothWeaveNormal ?? null,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.68,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x263446,
    map: mats?.clothWeaveMap ?? null,
    normalMap: mats?.clothWeaveNormal ?? null,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.88,
  });
  const bootMat = mats?.leather ?? new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.74 });
  const brassMat = mats?.brass ?? new THREE.MeshStandardMaterial({ color: 0xd6a54b, roughness: 0.28, metalness: 0.88 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.88 });

  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.16 * s, 0.82 * s, 0);
    leg.name = side < 0 ? 'leg_l' : 'leg_r';
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.22 * s, 0.58 * s, 0.24 * s), pantsMat);
    thigh.position.y = -0.29 * s;
    thigh.castShadow = true;
    leg.add(thigh);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.24 * s, 0.3 * s, 0.31 * s), bootMat);
    boot.position.set(0, -0.67 * s, 0.04 * s);
    leg.add(boot);
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.255 * s, 0.06 * s, 0.27 * s), trimMat);
    cuff.position.set(0, -0.52 * s, 0.01 * s);
    leg.add(cuff);
    g.add(leg);
  }

  // Articulated upper body torso pivot (allows breathing, leaning, hammering, and celebrate hops!)
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.84 * s, 0);
  torsoGroup.name = 'torso';

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56 * s, 0.66 * s, 0.3 * s), clothMat);
  torso.position.y = 0.33 * s;
  torso.castShadow = true;
  torsoGroup.add(torso);

  // Leather sea belt with gleaming brass buckle
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.59 * s, 0.1 * s, 0.33 * s), bootMat);
  belt.position.y = 0.06 * s;
  torsoGroup.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.12 * s, 0.11 * s, 0.05 * s), brassMat);
  buckle.position.set(0, 0.06 * s, 0.16 * s);
  torsoGroup.add(buckle);

  // Diagonal maritime baldric strap + collared lapel
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.09 * s, 0.66 * s, 0.32 * s), bootMat);
  strap.position.set(0, 0.34 * s, 0);
  strap.rotation.z = 0.52;
  torsoGroup.add(strap);

  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.46 * s, 0.1 * s, 0.33 * s), trimMat);
  collar.position.y = 0.62 * s;
  torsoGroup.add(collar);

  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.38 * s, 0.6 * s, 0);
    arm.name = side < 0 ? 'arm_l' : 'arm_r';
    const shoulder = new THREE.Mesh(new THREE.BoxGeometry(0.22 * s, 0.12 * s, 0.24 * s), trimMat);
    shoulder.position.y = 0.02 * s;
    arm.add(shoulder);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.19 * s, 0.32 * s, 0.21 * s), clothMat);
    sleeve.position.y = -0.14 * s;
    sleeve.castShadow = true;
    arm.add(sleeve);
    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.15 * s, 0.32 * s, 0.16 * s), skinMat);
    forearm.position.y = -0.44 * s;
    arm.add(forearm);
    if (opts.isPirate && side === 1) {
      // Attach pirate cutlass directly to right arm so sword swings with combat animation!
      const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.16 * s, 0.06 * s, 0.08 * s), brassMat);
      hilt.position.set(0, -0.58 * s, 0.12 * s);
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.055 * s, 0.78 * s, 0.1 * s),
        mats?.iron ?? new THREE.MeshStandardMaterial({ color: 0xd0d8e0, roughness: 0.22, metalness: 0.9 }),
      );
      blade.position.set(0, -0.58 * s, 0.52 * s);
      blade.rotation.x = Math.PI / 2;
      arm.add(hilt, blade);
    }
    torsoGroup.add(arm);
  }

  // Articulated head pivot with painted expressive face texture on +Z front face!
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.7 * s, 0);
  headGroup.name = 'head';

  const headMaterials = [skinMat, skinMat, hairMat, skinMat, faceMat, hairMat];
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.42 * s, 0.42 * s, 0.42 * s), headMaterials);
  head.position.y = 0.2 * s;
  head.castShadow = true;
  headGroup.add(head);

  if (!mats) {
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x161616 });
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.065 * s, 0.065 * s, 0.04 * s), eyeMat);
      eye.position.set(side * 0.095 * s, 0.22 * s, 0.21 * s);
      headGroup.add(eye);
    }
  }

  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.45 * s, 0.14 * s, 0.45 * s), hairMat);
  hair.position.y = 0.42 * s;
  headGroup.add(hair);

  if (opts.isPirate) {
    const hatMat = new THREE.MeshStandardMaterial({
      color: opts.hatColor ?? '#261e2a',
      map: mats?.leather.map ?? null,
      normalMap: mats?.leather.normalMap ?? null,
      roughness: 0.76,
    });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.44 * s, 0.46 * s, 0.07 * s, 6), hatMat);
    brim.position.y = 0.44 * s;
    headGroup.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * s, 0.31 * s, 0.24 * s, 6), hatMat);
    crown.position.y = 0.56 * s;
    headGroup.add(crown);
    const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.305 * s, 0.315 * s, 0.055 * s, 6), brassMat);
    hatBand.position.y = 0.48 * s;
    headGroup.add(hatBand);
    const skull = new THREE.Mesh(
      new THREE.BoxGeometry(0.11 * s, 0.11 * s, 0.04 * s),
      new THREE.MeshBasicMaterial({ color: 0xf4f1de }),
    );
    skull.position.set(0, 0.58 * s, 0.28 * s);
    headGroup.add(skull);
  } else if (opts.hatColor) {
    const bandana = new THREE.Mesh(new THREE.BoxGeometry(0.46 * s, 0.11 * s, 0.46 * s), trimMat);
    bandana.position.y = 0.36 * s;
    headGroup.add(bandana);
    const knot = new THREE.Mesh(new THREE.BoxGeometry(0.12 * s, 0.18 * s, 0.08 * s), trimMat);
    knot.position.set(0.14 * s, 0.3 * s, -0.25 * s);
    knot.rotation.z = -0.35;
    headGroup.add(knot);
  }

  torsoGroup.add(headGroup);
  g.add(torsoGroup);
  return g;
}

/**
 * Completely redesigned Dark Corsair Galleon — multi-deck tapered warship with crimson strakes,
 * iron ram bowsprit, skull figurehead, forecastle, glowing lantern stern cabin, twin masts with
 * billowing curved Jolly Roger sails, crow's nest, rigging shrouds, and 8 brass-banded cannons!
 */
export function buildPirateShipMesh(mats: ProceduralMaterialBank): THREE.Group {
  const g = new THREE.Group();
  const crimsonTrim = new THREE.MeshStandardMaterial({ color: 0x8f1d1d, roughness: 0.68, metalness: 0.15 });
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xefe7d6, roughness: 0.72 });
  const lanternGlow = new THREE.MeshBasicMaterial({ color: 0xffae34 });

  // 1. Multi-tier tapered dark hull (keel + lower hull + flared upper hull)
  const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.5, 13.8), mats.pirateHull);
  lowerHull.position.set(0, 0.45, 0);
  lowerHull.castShadow = true;
  lowerHull.receiveShadow = true;
  g.add(lowerHull);

  const upperHull = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.4, 14.6), mats.pirateHull);
  upperHull.position.set(0, 1.7, 0);
  upperHull.castShadow = true;
  upperHull.receiveShadow = true;
  g.add(upperHull);

  // Main wooden deck floor
  const deck = new THREE.Mesh(new THREE.BoxGeometry(5.7, 0.2, 14.0), mats.darkWood);
  deck.position.set(0, 2.35, 0);
  deck.receiveShadow = true;
  g.add(deck);

  // Bold crimson gunwale battle stripes & gilded brass molding along both flanks
  for (const side of [-1, 1]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 14.8), crimsonTrim);
    stripe.position.set(side * 3.12, 2.05, 0);
    g.add(stripe);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.65, 14.4), mats.pirateHull);
    rail.position.set(side * 2.98, 2.75, 0);
    g.add(rail);
    const brassStrip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 14.9), mats.brass);
    brassStrip.position.set(side * 3.14, 2.38, 0);
    g.add(brassStrip);
  }

  // 2. Sculpted sharp prow, raised forecastle deck, iron-spiked bowsprit & skull figurehead
  const prowLower = new THREE.Mesh(new THREE.ConeGeometry(3.25, 5.4, 4), mats.pirateHull);
  prowLower.rotation.x = Math.PI / 2;
  prowLower.rotation.y = Math.PI / 4;
  prowLower.scale.set(1.0, 0.62, 1.0);
  prowLower.position.set(0, 1.25, 9.6);
  prowLower.castShadow = true;
  g.add(prowLower);

  const forecastle = new THREE.Mesh(new THREE.BoxGeometry(5.4, 1.15, 3.4), mats.pirateHull);
  forecastle.position.set(0, 2.9, 5.6);
  forecastle.castShadow = true;
  g.add(forecastle);

  const bowsprit = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.24, 7.6, 8), mats.darkWood);
  bowsprit.rotation.x = Math.PI / 2 - 0.34;
  bowsprit.position.set(0, 3.65, 11.4);
  bowsprit.castShadow = true;
  g.add(bowsprit);

  const ironRam = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.8, 6), mats.iron);
  ironRam.rotation.x = Math.PI / 2 - 0.34;
  ironRam.position.set(0, 4.95, 15.1);
  g.add(ironRam);

  const skullHead = new THREE.Mesh(new THREE.DodecahedronGeometry(0.52, 0), boneMat);
  skullHead.position.set(0, 2.45, 11.5);
  g.add(skullHead);
  for (const s of [-1, 1]) {
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 6), lanternGlow);
    socket.position.set(s * 0.2, 2.52, 11.95);
    g.add(socket);
  }

  // 3. Towering Captain's Quarterdeck Cabin at Stern with glowing golden windows & brass lanterns
  const sternBase = new THREE.Mesh(new THREE.BoxGeometry(6.0, 2.6, 4.6), mats.pirateHull);
  sternBase.position.set(0, 3.5, -5.2);
  sternBase.castShadow = true;
  g.add(sternBase);

  const sternTrim = new THREE.Mesh(new THREE.BoxGeometry(6.22, 0.36, 4.82), crimsonTrim);
  sternTrim.position.set(0, 4.75, -5.2);
  g.add(sternTrim);

  const sternBalcony = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.22, 1.1), mats.brass);
  sternBalcony.position.set(0, 3.05, -7.85);
  g.add(sternBalcony);

  // Glowing stern cabin transom windows
  for (let w = -2; w <= 2; w++) {
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.05, 0.14), lanternGlow);
    pane.position.set(w * 1.02, 3.85, -7.52);
    g.add(pane);
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.12, 0.18), mats.brass);
    mullion.position.set(w * 1.02, 3.85, -7.54);
    g.add(mullion);
  }

  // Twin glowing stern taffrail brass lanterns
  for (const side of [-1, 1]) {
    const lPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.25, 6), mats.iron);
    lPost.position.set(side * 2.55, 5.45, -7.25);
    const lGlobe = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), lanternGlow);
    lGlobe.position.set(side * 2.55, 6.18, -7.25);
    g.add(lPost, lGlobe);
  }

  // Helper: create billowing curved pirate sail mesh
  const makeCurvedSail = (width: number, height: number, mat: THREE.Material) => {
    const geo = new THREE.PlaneGeometry(width, height, 10, 6);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const bulge = Math.cos((y / height) * Math.PI) * Math.cos((x / width) * Math.PI * 0.65) * 0.95;
      p.setZ(i, bulge);
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    return m;
  };

  // 4. Dual Masts (Mainmast + Foremast) with double-tier curved Jolly Roger sails, crow's nest & rigging
  const mastConfigs = [
    { z: -0.6, h: 14.5, sailW: 7.4, mainH: 5.2, topW: 5.2, topH: 3.4 },
    { z: 4.5, h: 11.4, sailW: 5.6, mainH: 4.1, topW: 4.0, topH: 2.6 },
  ];
  for (const mc of mastConfigs) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, mc.h, 10), mats.darkWood);
    mast.position.set(0, 2.2 + mc.h * 0.5, mc.z);
    mast.castShadow = true;
    g.add(mast);

    // Lower yard + main curved pirate sail
    const lowerYardY = 2.2 + mc.h * 0.56;
    const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, mc.sailW + 1.0, 8), mats.darkWood);
    yard.rotation.z = Math.PI / 2;
    yard.position.set(0, lowerYardY, mc.z + 0.36);
    g.add(yard);

    const mainSail = makeCurvedSail(mc.sailW, mc.mainH, mats.pirateSail);
    mainSail.position.set(0, lowerYardY - mc.mainH * 0.48, mc.z + 0.42);
    g.add(mainSail);

    // Upper topsail yard + crimson-trimmed topsail
    const topYardY = 2.2 + mc.h * 0.86;
    const topYard = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, mc.topW + 0.8, 7), mats.darkWood);
    topYard.rotation.z = Math.PI / 2;
    topYard.position.set(0, topYardY, mc.z + 0.3);
    g.add(topYard);

    const topSail = makeCurvedSail(mc.topW, mc.topH, crimsonTrim);
    topSail.position.set(0, topYardY - mc.topH * 0.48, mc.z + 0.34);
    g.add(topSail);

    // Crow's nest basket near mast top
    const nest = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.72, 0.85, 10), mats.darkWood);
    nest.position.set(0, 2.2 + mc.h * 0.65, mc.z);
    g.add(nest);

    // Fluttering crimson pirate pennant at masthead
    const pennant = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.4, 3), crimsonTrim);
    pennant.rotation.x = -Math.PI / 2;
    pennant.position.set(0, 2.2 + mc.h + 0.15, mc.z - 1.2);
    g.add(pennant);

    // Rope shrouds anchoring mast down to gunwales
    for (const side of [-1, 1]) {
      const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, mc.h * 0.72, 5), mats.rope);
      shroud.position.set(side * 1.6, 2.4 + mc.h * 0.34, mc.z);
      shroud.rotation.z = side * 0.28;
      g.add(shroud);
    }
  }

  // 5. Eight heavy brass-banded broadside cannons protruding from gunports
  for (const side of [-1, 1]) {
    for (const cz of [-2.4, 0.2, 2.8, 5.2]) {
      const port = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.62, 0.68), mats.iron);
      port.position.set(side * 3.05, 1.9, cz);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.26, 1.45, 9), mats.iron);
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(side * 3.45, 1.9, cz);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.045, 6, 10), mats.brass);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(side * 4.05, 1.9, cz);
      g.add(port, barrel, ring);
    }
  }

  return g;
}

/**
 * Living 3D procedural island wildlife models (bottom-center grounded pivot + articulated animated limbs).
 */
export function buildIslandAnimalMesh(
  kind: IslandAnimalKind,
  scale = 1,
  mats?: ProceduralMaterialBank,
): THREE.Group {
  const g = new THREE.Group();
  const s = scale;
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111111 });

  if (kind === 'boar') {
    const furMat = new THREE.MeshStandardMaterial({
      color: 0x6b462f,
      map: mats?.animalFurMap ?? null,
      normalMap: mats?.animalFurNormal ?? null,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.9,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x3f281b,
      map: mats?.animalFurMap ?? null,
      normalMap: mats?.animalFurNormal ?? null,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughness: 0.88,
    });
    const tuskMat = new THREE.MeshStandardMaterial({ color: 0xf4ecd8, roughness: 0.45 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.68 * s, 0.56 * s, 1.18 * s), furMat);
    body.position.set(0, 0.58 * s, 0);
    body.castShadow = true;
    g.add(body);

    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.24 * s, 0.16 * s, 0.82 * s), darkMat);
    mane.position.set(0, 0.9 * s, 0.08 * s);
    g.add(mane);

    const head = new THREE.Group();
    head.position.set(0, 0.64 * s, 0.58 * s);
    head.name = 'head';
    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.48 * s, 0.44 * s, 0.48 * s), furMat);
    skull.position.set(0, 0, 0.16 * s);
    skull.castShadow = true;
    head.add(skull);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.28 * s, 0.22 * s, 0.24 * s), darkMat);
    snout.position.set(0, -0.06 * s, 0.46 * s);
    head.add(snout);
    for (const side of [-1, 1]) {
      const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.045 * s, 0.24 * s, 5), tuskMat);
      tusk.position.set(side * 0.15 * s, -0.02 * s, 0.48 * s);
      tusk.rotation.z = side * -0.45;
      tusk.rotation.x = 0.25;
      head.add(tusk);
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.14 * s, 0.16 * s, 0.08 * s), darkMat);
      ear.position.set(side * 0.22 * s, 0.24 * s, 0.1 * s);
      head.add(ear);
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.05 * s, 0.05 * s, 0.04 * s), eyeMat);
      eye.position.set(side * 0.22 * s, 0.08 * s, 0.34 * s);
      head.add(eye);
    }
    g.add(head);

    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * s, 0.04 * s, 0.28 * s, 5), darkMat);
    tail.position.set(0, 0.68 * s, -0.64 * s);
    tail.rotation.x = -0.65;
    tail.name = 'tail';
    g.add(tail);

    const legs: Array<[string, number, number]> = [
      ['leg_fl', -0.22, 0.38],
      ['leg_fr', 0.22, 0.38],
      ['leg_bl', -0.22, -0.38],
      ['leg_br', 0.22, -0.38],
    ];
    for (const [name, lx, lz] of legs) {
      const leg = new THREE.Group();
      leg.position.set(lx * s, 0.36 * s, lz * s);
      leg.name = name;
      const limb = new THREE.Mesh(new THREE.BoxGeometry(0.16 * s, 0.38 * s, 0.16 * s), darkMat);
      limb.position.y = -0.18 * s;
      limb.castShadow = true;
      leg.add(limb);
      g.add(leg);
    }
  } else if (kind === 'crab') {
    const shellMat = mats?.crabShell ?? new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.42, metalness: 0.12 });
    const legMat = mats?.crabShell ?? new THREE.MeshStandardMaterial({ color: 0xd62828, roughness: 0.55 });
    const shell = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42 * s, 1), shellMat);
    shell.scale.set(1.25, 0.52, 0.95);
    shell.position.y = 0.26 * s;
    shell.castShadow = true;
    g.add(shell);

    for (const side of [-1, 1]) {
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.025 * s, 0.03 * s, 0.18 * s, 5), legMat);
      stalk.position.set(side * 0.14 * s, 0.46 * s, 0.26 * s);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045 * s, 6, 5), eyeMat);
      eye.position.set(side * 0.14 * s, 0.56 * s, 0.26 * s);
      g.add(stalk, eye);

      const claw = new THREE.Group();
      claw.position.set(side * 0.44 * s, 0.28 * s, 0.32 * s);
      claw.name = side < 0 ? 'claw_l' : 'claw_r';
      const pincer = new THREE.Mesh(new THREE.BoxGeometry(0.22 * s, 0.16 * s, 0.34 * s), shellMat);
      pincer.position.set(side * 0.08 * s, 0.06 * s, 0.14 * s);
      claw.add(pincer);
      g.add(claw);

      const legCluster = new THREE.Group();
      legCluster.name = side < 0 ? 'leg_fl' : 'leg_fr';
      for (let i = 0; i < 3; i++) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * s, 0.022 * s, 0.42 * s, 5), legMat);
        leg.position.set(side * 0.52 * s, 0.14 * s, (i - 1) * 0.2 * s);
        leg.rotation.z = side * 0.82;
        legCluster.add(leg);
      }
      g.add(legCluster);
    }
  } else if (kind === 'turtle') {
    const shellMat = mats?.turtleShell ?? new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.52, metalness: 0.08 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xd4a359, roughness: 0.65 });
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0x52b788,
      normalMap: mats?.skinNormal ?? null,
      roughness: 0.72,
    });

    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.56 * s, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), shellMat);
    dome.scale.set(1.0, 0.72, 1.25);
    dome.position.y = 0.14 * s;
    dome.castShadow = true;
    g.add(dome);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.58 * s, 0.62 * s, 0.1 * s, 10), rimMat);
    rim.scale.set(1.0, 1.0, 1.24);
    rim.position.y = 0.16 * s;
    g.add(rim);

    const head = new THREE.Group();
    head.position.set(0, 0.24 * s, 0.72 * s);
    head.name = 'head';
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.24 * s, 0.2 * s, 0.36 * s), skinMat);
    head.add(neck);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.045 * s, 0.045 * s, 0.04 * s), eyeMat);
      eye.position.set(side * 0.1 * s, 0.04 * s, 0.16 * s);
      head.add(eye);
    }
    g.add(head);

    const flippers: Array<[string, number, number]> = [
      ['leg_fl', -0.52, 0.36],
      ['leg_fr', 0.52, 0.36],
      ['leg_bl', -0.46, -0.4],
      ['leg_br', 0.46, -0.4],
    ];
    for (const [name, fx, fz] of flippers) {
      const fl = new THREE.Group();
      fl.position.set(fx * s, 0.12 * s, fz * s);
      fl.name = name;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.38 * s, 0.08 * s, 0.24 * s), skinMat);
      fin.position.x = Math.sign(fx) * 0.14 * s;
      fl.add(fin);
      g.add(fl);
    }
  } else if (kind === 'parrot') {
    const redMat = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.6 });
    const blueMat = new THREE.MeshStandardMaterial({ color: 0x0077b6, roughness: 0.58 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffbe0b, roughness: 0.52 });

    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.18 * s, 0.32 * s, 5, 8), redMat);
    body.position.set(0, 0.42 * s, 0);
    body.rotation.x = 0.25;
    body.castShadow = true;
    g.add(body);

    const head = new THREE.Group();
    head.position.set(0, 0.68 * s, 0.08 * s);
    head.name = 'head';
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.16 * s, 8, 7), redMat);
    head.add(skull);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.065 * s, 0.22 * s, 5), goldMat);
    beak.rotation.x = Math.PI / 2 + 0.35;
    beak.position.set(0, -0.02 * s, 0.18 * s);
    head.add(beak);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032 * s, 5, 5), eyeMat);
      eye.position.set(side * 0.11 * s, 0.04 * s, 0.1 * s);
      head.add(eye);
    }
    g.add(head);

    for (const side of [-1, 1]) {
      const wing = new THREE.Group();
      wing.position.set(side * 0.18 * s, 0.48 * s, 0);
      wing.name = side < 0 ? 'wing_l' : 'wing_r';
      const feather = new THREE.Mesh(new THREE.BoxGeometry(0.08 * s, 0.34 * s, 0.28 * s), blueMat);
      feather.position.set(side * 0.04 * s, -0.08 * s, -0.04 * s);
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.07 * s, 0.14 * s, 0.22 * s), goldMat);
      tip.position.set(side * 0.04 * s, -0.22 * s, -0.08 * s);
      wing.add(feather, tip);
      g.add(wing);

      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.022 * s, 0.025 * s, 0.2 * s, 5), goldMat);
      foot.position.set(side * 0.08 * s, 0.1 * s, 0);
      g.add(foot);
    }

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14 * s, 0.05 * s, 0.52 * s), blueMat);
    tail.position.set(0, 0.24 * s, -0.3 * s);
    tail.rotation.x = -0.35;
    tail.name = 'tail';
    g.add(tail);
  } else {
    // Coastal Island Goat / Stag
    const coatMat = new THREE.MeshStandardMaterial({
      color: 0xe0ccb0,
      map: mats?.animalFurMap ?? null,
      normalMap: mats?.animalFurNormal ?? null,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.86,
    });
    const hornMat = new THREE.MeshStandardMaterial({ color: 0x5c4738, roughness: 0.62 });
    const hoofMat = new THREE.MeshStandardMaterial({ color: 0x2f251e, roughness: 0.78 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.56 * s, 0.54 * s, 1.15 * s), coatMat);
    body.position.set(0, 0.78 * s, 0);
    body.castShadow = true;
    g.add(body);

    const head = new THREE.Group();
    head.position.set(0, 1.08 * s, 0.55 * s);
    head.name = 'head';
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.26 * s, 0.42 * s, 0.28 * s), coatMat);
    neck.position.set(0, -0.08 * s, 0.04 * s);
    neck.rotation.x = 0.28;
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.32 * s, 0.3 * s, 0.44 * s), coatMat);
    face.position.set(0, 0.14 * s, 0.22 * s);
    head.add(neck, face);
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.045 * s, 0.38 * s, 5), hornMat);
      horn.position.set(side * 0.11 * s, 0.38 * s, 0.12 * s);
      horn.rotation.x = -0.52;
      horn.rotation.z = side * -0.18;
      head.add(horn);
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.045 * s, 0.045 * s, 0.04 * s), eyeMat);
      eye.position.set(side * 0.16 * s, 0.18 * s, 0.34 * s);
      head.add(eye);
    }
    g.add(head);

    const legs: Array<[string, number, number]> = [
      ['leg_fl', -0.18, 0.4],
      ['leg_fr', 0.18, 0.4],
      ['leg_bl', -0.18, -0.4],
      ['leg_br', 0.18, -0.4],
    ];
    for (const [name, lx, lz] of legs) {
      const leg = new THREE.Group();
      leg.position.set(lx * s, 0.56 * s, lz * s);
      leg.name = name;
      const limb = new THREE.Mesh(new THREE.BoxGeometry(0.13 * s, 0.46 * s, 0.13 * s), coatMat);
      limb.position.y = -0.22 * s;
      limb.castShadow = true;
      const hoof = new THREE.Mesh(new THREE.BoxGeometry(0.14 * s, 0.12 * s, 0.15 * s), hoofMat);
      hoof.position.y = -0.5 * s;
      leg.add(limb, hoof);
      g.add(leg);
    }
  }

  return g;
}

export function buildBossMesh(boss: BossDefinition, mats: ProceduralMaterialBank): THREE.Group {
  const s = boss.scale;
  const g = new THREE.Group();
  const pMat = new THREE.MeshStandardMaterial({
    color: boss.primaryColor,
    map: mats.sharkSkinMap,
    normalMap: mats.sharkSkinNormal,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughness: 0.42,
    metalness: 0.22,
  });
  const aMat = new THREE.MeshStandardMaterial({
    color: boss.accentColor,
    emissive: boss.accentColor,
    emissiveIntensity: 0.35,
    roughness: 0.3,
    metalness: 0.4,
  });

  if (boss.archetype === 'megalodon') {
    const shark = buildSharkMesh(2.3 * s, boss.primaryColor, boss.accentColor, mats);
    g.add(shark);
  } else if (boss.archetype === 'kraken' || boss.archetype === 'reef_hydra') {
    const mantle = new THREE.Mesh(new THREE.SphereGeometry(2.1 * s, 14, 12), pMat);
    mantle.scale.set(1, 1.35, 1);
    mantle.position.y = 2.4 * s;
    mantle.castShadow = true;
    g.add(mantle);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.42 * s, 10, 8), aMat);
      eye.position.set(side * 1.15 * s, 2.1 * s, 1.65 * s);
      g.add(eye);
    }
    const count = boss.archetype === 'kraken' ? 8 : 5;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const limb = new THREE.Group();
      limb.name = `boss_limb_${i}`;
      limb.position.set(Math.cos(a) * 1.8 * s, 1.2 * s, Math.sin(a) * 1.8 * s);
      const tent = new THREE.Mesh(new THREE.ConeGeometry(0.45 * s, 4.4 * s, 8), pMat);
      tent.position.set(Math.cos(a) * 1.4 * s, 1.1 * s, Math.sin(a) * 1.4 * s);
      tent.rotation.z = -Math.cos(a) * 0.6;
      tent.rotation.x = Math.sin(a) * 0.6;
      limb.add(tent);
      g.add(limb);
    }
  } else if (boss.archetype === 'crab_colossus') {
    const shell = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6 * s, 1), pMat);
    shell.scale.set(1.25, 0.72, 1.0);
    shell.position.y = 1.9 * s;
    shell.castShadow = true;
    g.add(shell);
    for (const side of [-1, 1]) {
      const claw = new THREE.Mesh(new THREE.BoxGeometry(1.5 * s, 0.9 * s, 2.1 * s), aMat);
      claw.position.set(side * 2.8 * s, 1.8 * s, 2.1 * s);
      claw.name = side < 0 ? 'boss_limb_0' : 'boss_limb_1';
      g.add(claw);
      for (let l = 0; l < 3; l++) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * s, 0.14 * s, 2.4 * s, 6), pMat);
        leg.position.set(side * 2.7 * s, 0.9 * s, (l - 1) * 1.3 * s);
        leg.rotation.z = side * 0.55;
        g.add(leg);
      }
    }
  } else if (boss.archetype === 'cursed_captain') {
    const cap = buildHumanoidMesh({
      skinColor: '#7a8a7e',
      outfitColor: boss.primaryColor,
      hatColor: boss.accentColor,
      isPirate: true,
      scale: 2.1 * s,
      mats,
    });
    g.add(cap);
    const aura = new THREE.Mesh(new THREE.TorusGeometry(2.2 * s, 0.12 * s, 8, 24), aMat);
    aura.rotation.x = Math.PI / 2;
    aura.position.y = 0.4;
    g.add(aura);
  } else if (boss.archetype === 'ancient_automaton' || boss.archetype === 'coral_golem' || boss.archetype === 'tidal_titan') {
    const chest = new THREE.Mesh(new THREE.BoxGeometry(2.8 * s, 3.2 * s, 1.8 * s), pMat);
    chest.position.y = 3.2 * s;
    chest.castShadow = true;
    g.add(chest);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.85 * s, 0), aMat);
    core.position.set(0, 3.4 * s, 0.92 * s);
    g.add(core);
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.4 * s, 1.3 * s, 1.4 * s), pMat);
    head.position.y = 5.5 * s;
    g.add(head);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(1.1 * s, 0.28 * s, 0.2 * s), aMat);
    visor.position.set(0, 5.55 * s, 0.72 * s);
    g.add(visor);
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.95 * s, 3.1 * s, 0.95 * s), pMat);
      arm.position.set(side * 2.1 * s, 3.0 * s, 0.2 * s);
      arm.name = side < 0 ? 'boss_limb_0' : 'boss_limb_1';
      g.add(arm);
    }
  } else {
    const isRay = boss.archetype === 'abyssal_ray';
    if (isRay) {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(4.4 * s, 1.2 * s, 4), pMat);
      wing.scale.set(1.4, 0.4, 1.1);
      wing.position.y = 1.6 * s;
      g.add(wing);
      const spine = new THREE.Mesh(new THREE.ConeGeometry(0.5 * s, 5.5 * s, 6), aMat);
      spine.rotation.x = Math.PI / 2;
      spine.position.set(0, 1.7 * s, -2.5 * s);
      g.add(spine);
    } else {
      for (let i = 0; i < 6; i++) {
        const seg = new THREE.Mesh(new THREE.SphereGeometry((1.45 - i * 0.16) * s, 10, 8), i % 2 === 0 ? pMat : mats.volcanicRock);
        seg.position.set(0, (1.4 + Math.sin(i * 0.9) * 1.1) * s, (2.2 - i * 1.55) * s);
        seg.name = `boss_limb_${i}`;
        seg.castShadow = true;
        g.add(seg);
      }
      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.9 * s, 2.3 * s, 6), aMat);
      crest.position.set(0, 3.4 * s, 2.4 * s);
      crest.rotation.x = 0.45;
      g.add(crest);
    }
  }

  return g;
}

export interface IslandCollider {
  lx: number;
  lz: number;
  radius: number;
  active?: boolean;
}

export interface BuiltIslandChunk {
  group: THREE.Group;
  colliders: IslandCollider[];
  boxColliders: StructureBoxCollider[];
  floors: StructureFloorPad[];
  trees: IslandTreeRecord[];
  chests: IslandChestRecord[];
  swayNodes: THREE.Object3D[];
}

export function buildIslandChunkProps(
  islandId: string,
  biome: IslandBiome,
  radius: number,
  sizeTier: 'small' | 'big' | 'massive',
  seed: number,
  mats: ProceduralMaterialBank,
  getHeight: (lx: number, lz: number) => number,
  choppedTreeIds: Set<string>,
  lootedChestIds: Set<string>,
): BuiltIslandChunk {
  const group = new THREE.Group();
  const colliders: IslandCollider[] = [];
  const boxColliders: StructureBoxCollider[] = [];
  const floors: StructureFloorPad[] = [];
  const trees: IslandTreeRecord[] = [];
  const chests: IslandChestRecord[] = [];
  const swayNodes: THREE.Object3D[] = [];
  // Keep clear zones around enterable structures so trees/rocks never block doorways or poke through floors
  const clearZones: Array<{ lx: number; lz: number; r: number }> = [];

  let s = seed | 1;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  // High-resolution sculpted twin-peak terrain mesh with slope-driven craggy cliffs, mossy ledges & sandy trail
  const segs = sizeTier === 'massive' ? 68 : sizeTier === 'big' ? 54 : 42;
  const geo = new THREE.PlaneGeometry(radius * 2.6, radius * 2.6, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const lz = pos.getZ(i);
    pos.setY(i, getHeight(lx, lz));
  }
  geo.computeVertexNormals();

  const norms = geo.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  const cWetSand = new THREE.Color(biome === 'frozen' ? 0x9fc5dc : biome === 'volcanic' ? 0x2c2424 : 0xd4b97c);
  const cSand = new THREE.Color(biome === 'frozen' ? 0xd8effa : biome === 'volcanic' ? 0x453b3c : 0xf2dca2);
  const cTrail = new THREE.Color(biome === 'frozen' ? 0xe8f6ff : biome === 'volcanic' ? 0x61544f : 0xdfc383);
  const cMid = new THREE.Color(
    biome === 'desert'
      ? 0xdcb46c
      : biome === 'volcanic'
        ? 0x4a5739
        : biome === 'frozen'
          ? 0xebf5fa
          : biome === 'rocky'
            ? 0x5d8546
            : 0x4c9436,
  );
  const cBrightMoss = new THREE.Color(
    biome === 'desert' ? 0xc2aa5d : biome === 'frozen' ? 0xffffff : biome === 'volcanic' ? 0x627045 : 0x7aba48,
  );
  const cCliffLight = new THREE.Color(
    biome === 'volcanic' ? 0x4a4344 : biome === 'frozen' ? 0x86a3b8 : biome === 'desert' ? 0xc29560 : 0xa7937a,
  );
  const cCliffDark = new THREE.Color(
    biome === 'volcanic' ? 0x272022 : biome === 'frozen' ? 0x557185 : biome === 'desert' ? 0x8d673f : 0x766858,
  );
  const tmp = new THREE.Color();
  const grassC = new THREE.Color();
  const rockC = new THREE.Color();

  const peakStart = sizeTier === 'massive' ? 10.5 : sizeTier === 'big' ? 7.8 : 5.4;
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const h = pos.getY(i);
    const lz = pos.getZ(i);
    const ny = norms.getY(i);
    const u = lx / Math.max(10, radius);
    const v = lz / Math.max(10, radius);

    if (h < 0.3) {
      tmp.copy(cWetSand);
    } else if (h < 1.35) {
      tmp.copy(cWetSand).lerp(cSand, Math.min(1, (h - 0.3) / 1.05));
    } else {
      const grassT = Math.min(1, (h - 1.35) / 1.5);
      const lushNoise = 0.5 + 0.5 * Math.sin(lx * 0.24 + lz * 0.21);
      grassC.copy(cMid).lerp(cBrightMoss, lushNoise * 0.65);
      tmp.copy(cSand).lerp(grassC, grassT);
    }

    // Winding sandy footpath leading from front cove up into the hills
    const trailCenter = -0.16 * Math.sin((v - 0.14) * 3.1) - 0.04 * Math.cos(v * 4.2);
    const trailDist = Math.abs(u - trailCenter);
    if (v > -0.15 && v < 0.85 && h > 0.38 && h < 5.5 && trailDist < 0.12) {
      tmp.lerp(cTrail, Math.pow(1 - trailDist / 0.12, 1.35) * 0.85);
    }

    // Slope-based warm craggy cliff rock facets
    const cliffShade = 0.5 + 0.5 * Math.sin(lx * 0.38 - lz * 0.32 + h * 0.55);
    rockC.copy(cCliffDark).lerp(cCliffLight, cliffShade);
    if (h > 0.5 && ny < 0.87) {
      const rockMix = Math.min(1, (0.87 - ny) / 0.23);
      tmp.lerp(rockC, rockMix);
    }
    if (h > peakStart && ny < 0.94) {
      tmp.lerp(rockC, Math.min(0.75, (h - peakStart) / 6.5));
    }

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const terrain = new THREE.Mesh(geo, mats.islandTerrain);
  terrain.receiveShadow = true;
  terrain.castShadow = true;
  group.add(terrain);

  // Sculpted angular coastal boulders & lush layered jungle canopy clusters (matching reference island!)
  const cliffRockMat = new THREE.MeshStandardMaterial({
    color: biome === 'volcanic' ? 0x3e3739 : biome === 'frozen' ? 0x7d97ab : 0x95816b,
    roughness: 0.9,
    metalness: 0.04,
    flatShading: true,
  });
  const canopyDarkMat = new THREE.MeshStandardMaterial({
    color: biome === 'desert' ? 0x6b8742 : biome === 'frozen' ? 0x457d73 : 0x34732b,
    roughness: 0.84,
    metalness: 0.02,
    flatShading: true,
  });
  const canopyBrightMat = new THREE.MeshStandardMaterial({
    color: biome === 'desert' ? 0x8ea855 : biome === 'frozen' ? 0x8cc4c0 : 0x66ad3f,
    roughness: 0.82,
    metalness: 0.02,
    flatShading: true,
  });

  const coastalBoulderPts: Array<[number, number, number]> = [
    [-0.58, 0.58, 2.3],
    [-0.44, 0.68, 1.4],
    [0.5, 0.64, 2.0],
    [0.66, 0.5, 2.3],
    [-0.82, 0.16, 2.5],
    [0.82, 0.2, 2.2],
    [-0.65, -0.38, 2.6],
    [0.64, -0.42, 2.3],
  ];
  for (let bi = 0; bi < coastalBoulderPts.length; bi++) {
    const [bu, bv, br] = coastalBoulderPts[bi];
    const bx = bu * radius;
    const bz = bv * radius;
    const by = getHeight(bx, bz);
    const sc = br * (radius / 28);
    const rockGeo = new THREE.DodecahedronGeometry(sc, 0);
    const rockMesh = new THREE.Mesh(rockGeo, cliffRockMat);
    rockMesh.scale.set(1.15, 0.78, 0.96);
    rockMesh.position.set(bx, Math.max(-0.35, by - sc * 0.2), bz);
    rockMesh.rotation.set(0.15 * bi, bi * 1.1, 0.1);
    rockMesh.castShadow = true;
    rockMesh.receiveShadow = true;
    group.add(rockMesh);
  }

  if (biome !== 'frozen') {
    const clusterCount =
      biome === 'desert'
        ? sizeTier === 'massive'
          ? 12
          : sizeTier === 'big'
            ? 8
            : 5
        : sizeTier === 'massive'
          ? 44
          : sizeTier === 'big'
            ? 30
            : 18;
    const lobeGeo = new THREE.DodecahedronGeometry(1.15, 1);
    for (let ci = 0; ci < clusterCount; ci++) {
      const ang = ci * 2.39996 + (seed % 19) * 0.25;
      const rf = 0.2 + (ci / clusterCount) * 0.58;
      const cx = Math.cos(ang) * radius * rf;
      const cz = Math.sin(ang) * radius * rf;
      const cy = getHeight(cx, cz);
      if (cy < 1.25 || cy > peakStart + 3.6) continue;
      const clGroup = new THREE.Group();
      const sc = (0.95 + (ci % 4) * 0.28) * (radius / 30);
      const l1 = new THREE.Mesh(lobeGeo, ci % 2 === 0 ? canopyDarkMat : canopyBrightMat);
      l1.scale.set(1.28 * sc, 0.8 * sc, 1.14 * sc);
      l1.position.y = 0.55 * sc;
      l1.castShadow = true;
      l1.receiveShadow = true;
      const l2 = new THREE.Mesh(lobeGeo, ci % 2 === 0 ? canopyBrightMat : canopyDarkMat);
      l2.scale.set(0.92 * sc, 0.72 * sc, 0.88 * sc);
      l2.position.set(0.68 * sc, 0.5 * sc, 0.24 * sc);
      l2.castShadow = true;
      const l3 = new THREE.Mesh(lobeGeo, ci % 3 === 0 ? canopyBrightMat : canopyDarkMat);
      l3.scale.set(0.76 * sc, 0.62 * sc, 0.78 * sc);
      l3.position.set(-0.56 * sc, 0.42 * sc, -0.34 * sc);
      clGroup.add(l1, l2, l3);
      clGroup.position.set(cx, cy - 0.34, cz);
      clGroup.rotation.y = ang;
      group.add(clGroup);
    }
  }

  const getGroundedHeight = (lx: number, lz: number, footRadius: number): number => {
    const hC = getHeight(lx, lz);
    if (footRadius <= 0.1) return hC;
    return Math.min(
      hC,
      getHeight(lx + footRadius, lz),
      getHeight(lx - footRadius, lz),
      getHeight(lx, lz + footRadius),
      getHeight(lx, lz - footRadius),
    );
  };

  const isInsideClearZone = (lx: number, lz: number, pad = 0): boolean => {
    for (const cz of clearZones) {
      const d = Math.hypot(lx - cz.lx, lz - cz.lz);
      if (d < cz.r + pad) return true;
    }
    return false;
  };

  // Helper to find a firm dry hillside/beach site for an enterable structure
  const findStructureSite = (
    preferredAngle: number,
    minFrac: number,
    maxFrac: number,
    footRadius: number,
    minH: number,
    maxH: number,
  ): { lx: number; lz: number; y: number; rotY: number } | null => {
    for (let attempt = 0; attempt < 24; attempt++) {
      const a = preferredAngle + (attempt === 0 ? 0 : (attempt % 2 === 0 ? 1 : -1) * Math.ceil(attempt / 2) * 0.28);
      for (const frac of [minFrac, (minFrac + maxFrac) * 0.5, maxFrac]) {
        const lx = Math.cos(a) * radius * frac;
        const lz = Math.sin(a) * radius * frac;
        if (isInsideClearZone(lx, lz, footRadius + 2.2)) continue;
        const r = footRadius * 0.85;
        const d = r * 0.707;
        const samples = [
          getHeight(lx, lz),
          getHeight(lx + r, lz),
          getHeight(lx - r, lz),
          getHeight(lx, lz + r),
          getHeight(lx, lz - r),
          getHeight(lx + d, lz + d),
          getHeight(lx - d, lz + d),
          getHeight(lx + d, lz - d),
          getHeight(lx - d, lz - d),
        ];
        const hMin = Math.min(...samples);
        const hMax = Math.max(...samples);
        const slope = hMax - hMin;
        if (hMin >= minH && hMax <= maxH && slope < 1.95) {
          // Face seaward (+Z local faces outward toward ocean) and seat floor strictly above highest ground point
          // (all structures have 4.4m solid stone foundation plinths descending deeply into sloped earth!)
          const rotY = Math.atan2(lx, lz);
          return { lx, lz, y: hMax + 0.04, rotY };
        }
      }
    }
    return null;
  };

  // ==================== 1. ENTERABLE HOUSES, TAVERNS, WATCHTOWERS, TEMPLES & DOCKS ====================
  let chestIndex = 0;
  const placeStructure = (
    kind: 'house' | 'tavern' | 'watchtower' | 'temple' | 'dock',
    lx: number,
    y: number,
    lz: number,
    rotY: number,
    clearR: number,
  ) => {
    const cid = `${islandId}-chest-${chestIndex++}`;
    const looted = lootedChestIds.has(cid);
    const col: StructureBuildCollector = {
      ox: lx,
      oy: y,
      oz: lz,
      rotY,
      boxes: boxColliders,
      floors,
      chests,
    };
    let mesh: THREE.Group;
    if (kind === 'tavern') {
      mesh = buildEnterableTavern(col, mats, cid, looted);
    } else if (kind === 'watchtower') {
      mesh = buildEnterableWatchtower(col, mats, cid, looted);
    } else if (kind === 'temple') {
      mesh = buildEnterableTemple(col, mats, cid, looted);
    } else if (kind === 'dock') {
      mesh = buildIslandDock(col, mats);
    } else {
      mesh = buildEnterableHouse(col, mats, cid, looted);
    }
    mesh.position.set(lx, y, lz);
    mesh.rotation.y = rotY;
    group.add(mesh);
    clearZones.push({ lx, lz, r: clearR });
  };

  const harborAngle = (seed % 360) * (Math.PI / 180);

  if (sizeTier === 'massive') {
    // Massive island settlement: Wooden Boat Pier + Grand Two-Story Tavern + 3 Enterable Coastal Houses + Cliffside Watchtower + Ancient Temple!
    // 1) Coastal Pier extending out into the harbor shallows
    for (let frac = 0.72; frac <= 1.05; frac += 0.05) {
      const dx = Math.cos(harborAngle) * radius * frac;
      const dz = Math.sin(harborAngle) * radius * frac;
      const dh = getHeight(dx, dz);
      if (dh <= 0.55 && dh >= -0.65) {
        placeStructure('dock', dx, 0, dz, Math.atan2(dx, dz), 5.2);
        break;
      }
    }

    // 2) Grand Harbor Tavern overlooking the bay
    const tavernSite = findStructureSite(harborAngle + 0.18, 0.35, 0.58, 4.4, 1.35, 7.5);
    if (tavernSite) {
      placeStructure('tavern', tavernSite.lx, tavernSite.y, tavernSite.lz, tavernSite.rotY, 7.4);
    }

    // 3) Village of 3 Enterable Coastal Houses around the island meadows
    for (let hIdx = 0; hIdx < 3; hIdx++) {
      const angle = harborAngle + 0.95 + hIdx * 1.45;
      const site = findStructureSite(angle, 0.32, 0.62, 3.2, 1.25, 8.5);
      if (site) {
        placeStructure('house', site.lx, site.y, site.lz, site.rotY, 5.4);
      }
    }

    // 4) Cliffside Watchtower on a scenic ridge
    const towerSite = findStructureSite(harborAngle - 1.15, 0.24, 0.54, 3.0, 2.2, 14.0);
    if (towerSite) {
      placeStructure('watchtower', towerSite.lx, towerSite.y, towerSite.lz, towerSite.rotY, 5.2);
    }

    // 5) Enterable Ancient Stone Temple near the upper plateau / heart of the massive island
    const templeSite = findStructureSite(harborAngle + Math.PI, 0.1, 0.36, 4.5, 2.4, 18.0);
    if (templeSite) {
      placeStructure('temple', templeSite.lx, templeSite.y, templeSite.lz, templeSite.rotY, 7.2);
    }
  } else if (sizeTier === 'big') {
    // Big island: Wooden Pier + Tavern or Temple + 2 Enterable Houses + Watchtower
    for (let frac = 0.7; frac <= 1.05; frac += 0.06) {
      const dx = Math.cos(harborAngle) * radius * frac;
      const dz = Math.sin(harborAngle) * radius * frac;
      const dh = getHeight(dx, dz);
      if (dh <= 0.55 && dh >= -0.65) {
        placeStructure('dock', dx, 0, dz, Math.atan2(dx, dz), 5.0);
        break;
      }
    }

    const useTemple = biome === 'ancient' || biome === 'boss_atoll' || biome === 'legendary' || biome === 'rocky';
    const mainSite = findStructureSite(harborAngle + 0.3, 0.16, 0.44, 4.4, 1.35, 11.0);
    if (mainSite) {
      placeStructure(useTemple ? 'temple' : 'tavern', mainSite.lx, mainSite.y, mainSite.lz, mainSite.rotY, 7.0);
    }

    for (let hIdx = 0; hIdx < 2; hIdx++) {
      const site = findStructureSite(harborAngle + 1.55 + hIdx * 1.9, 0.28, 0.58, 3.2, 1.2, 9.0);
      if (site) {
        placeStructure('house', site.lx, site.y, site.lz, site.rotY, 5.2);
      }
    }

    const towerSite = findStructureSite(harborAngle - 1.1, 0.22, 0.5, 2.9, 2.0, 12.0);
    if (towerSite) {
      placeStructure('watchtower', towerSite.lx, towerSite.y, towerSite.lz, towerSite.rotY, 4.8);
    }
  } else {
    // Small island: 1 Enterable House or Enterable Ancient Temple
    const isAncient = biome === 'ancient' || biome === 'boss_atoll' || biome === 'legendary';
    const site = findStructureSite(harborAngle, 0.04, 0.34, isAncient ? 4.2 : 3.0, 1.1, 7.5);
    if (site) {
      placeStructure(isAncient ? 'temple' : 'house', site.lx, site.y, site.lz, site.rotY, isAncient ? 6.6 : 5.0);
    }
  }

  const lushBiome = biome !== 'desert' && biome !== 'frozen' && biome !== 'volcanic';

  // ==================== 2. CHOPPABLE PALM TREES (WITH FALLING PHYSICS & STUMPS) ====================
  const sizeMult = sizeTier === 'massive' ? 3.8 : sizeTier === 'big' ? 2.2 : 1.0;
  const baseTrees = biome === 'forest' ? 18 : biome === 'tropical' ? 15 : lushBiome ? 11 : 6;
  const treeTarget = Math.round(baseTrees * sizeMult);
  let treeIdx = 0;

  for (let attempt = 0; attempt < treeTarget * 2 && treeIdx < treeTarget; attempt++) {
    const a = rand() * Math.PI * 2;
    const d = radius * (0.1 + Math.sqrt(rand()) * 0.74);
    const lx = Math.cos(a) * d;
    const lz = Math.sin(a) * d;
    if (isInsideClearZone(lx, lz, 1.6)) continue;

    // Avoid trees overlapping tightly
    let tooClose = false;
    for (const t of trees) {
      if (Math.hypot(t.lx - lx, t.lz - lz) < 2.4) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    const h = getGroundedHeight(lx, lz, 0.62);
    const maxTreeH = sizeTier === 'massive' ? 18.0 : sizeTier === 'big' ? 13.0 : 8.8;
    if (h > 0.78 && h < maxTreeH) {
      const sc = 0.88 + rand() * 0.64;
      const treeId = `${islandId}-tree-${treeIdx++}`;
      const alreadyChopped = choppedTreeIds.has(treeId);
      const palm = buildPalmTreeMesh(mats, sc, 0.08 + rand() * 0.14);
      palm.position.set(lx, h - 0.24, lz);
      palm.rotation.y = rand() * Math.PI * 2;
      group.add(palm);

      const upperGroup = (palm.getObjectByName('tree_upper') as THREE.Group) ?? palm;
      if (alreadyChopped) {
        upperGroup.visible = false;
      } else {
        palm.traverse((n) => {
          if (n.userData?.sway) swayNodes.push(n);
        });
      }

      const col: IslandCollider = {
        lx,
        lz,
        radius: 0.55 * sc,
        active: !alreadyChopped,
      };
      colliders.push(col);

      const maxHp = Math.round(75 + sc * 25);
      trees.push({
        id: treeId,
        lx,
        lz,
        baseY: h - 0.24,
        scale: sc,
        hp: alreadyChopped ? 0 : maxHp,
        maxHp,
        chopped: alreadyChopped,
        falling: false,
        fallProgress: 0,
        fallAxisX: 1,
        fallAxisZ: 0,
        shakeTimer: 0,
        group: palm,
        upperGroup,
        collider: col,
      });
    }
  }

  // ==================== 2B. BROADLEAF JUNGLE HARDWOOD CANOPY TREES & HANGING VINES ====================
  const canopyTreeTarget = lushBiome
    ? sizeTier === 'massive'
      ? 18
      : sizeTier === 'big'
        ? 11
        : 5
    : sizeTier === 'massive'
      ? 7
      : sizeTier === 'big'
        ? 4
        : 2;
  const canopyTreeCoords: Array<{ lx: number; lz: number }> = [];
  for (let attempt = 0; attempt < canopyTreeTarget * 3 && canopyTreeCoords.length < canopyTreeTarget; attempt++) {
    const a = rand() * Math.PI * 2;
    const d = radius * (0.14 + Math.sqrt(rand()) * 0.64);
    const lx = Math.cos(a) * d;
    const lz = Math.sin(a) * d;
    if (isInsideClearZone(lx, lz, 2.5)) continue;
    if (canopyTreeCoords.some((c) => Math.hypot(c.lx - lx, c.lz - lz) < 4.2)) continue;
    const h = getGroundedHeight(lx, lz, 0.85);
    const maxCanopyH = sizeTier === 'massive' ? 16.5 : sizeTier === 'big' ? 11.8 : 7.8;
    if (h > 1.35 && h < maxCanopyH) {
      const sc = 0.82 + rand() * 0.52;
      const jt = buildBroadleafJungleTreeMesh(mats, sc, biome);
      jt.position.set(lx, h - 0.32, lz);
      jt.rotation.y = rand() * Math.PI * 2;
      group.add(jt);
      swayNodes.push(jt);
      colliders.push({ lx, lz, radius: 0.65 * sc, active: true });
      canopyTreeCoords.push({ lx, lz });
    }
  }

  // ==================== 3. BANANA PLANTS, FLOWERING BUSHES, FERNS, SHORELINE REEDS, GRASS & WILDFLOWERS ====================
  const tierVegMult = sizeTier === 'massive' ? 2.75 : sizeTier === 'big' ? 1.7 : 1.0;

  if (lushBiome) {
    // Broad-leaf tropical banana / monstera foliage clusters
    const bananaCount = Math.round((biome === 'forest' ? 12 : 9) * (sizeTier === 'massive' ? 2.4 : sizeTier === 'big' ? 1.55 : 1.0));
    for (let i = 0; i < bananaCount; i++) {
      const a = rand() * Math.PI * 2;
      const d = radius * (0.12 + Math.sqrt(rand()) * 0.68);
      const lx = Math.cos(a) * d;
      const lz = Math.sin(a) * d;
      if (isInsideClearZone(lx, lz, 1.1)) continue;
      const h = getGroundedHeight(lx, lz, 0.6);
      if (h > 1.05 && h < 13.5) {
        const bp = buildTropicalBananaPlantMesh(mats, 0.76 + rand() * 0.56);
        bp.position.set(lx, h - 0.24, lz);
        bp.rotation.y = rand() * Math.PI * 2;
        group.add(bp);
        swayNodes.push(bp);
      }
    }

    // Lush blooming tropical hibiscus / bougainvillea bushes
    const bushColors =
      biome === 'ancient' || biome === 'legendary'
        ? [0x00f5d4, 0xffd166, 0x9b5de5, 0x5efce8]
        : [0xff5964, 0xffbe0b, 0xf15bb5, 0xff8fab, 0xfff1d0];
    const bushCount = Math.round((biome === 'forest' ? 24 : 17) * tierVegMult);
    for (let i = 0; i < bushCount; i++) {
      const a = rand() * Math.PI * 2;
      const d = radius * (0.1 + Math.sqrt(rand()) * 0.72);
      const lx = Math.cos(a) * d;
      const lz = Math.sin(a) * d;
      if (isInsideClearZone(lx, lz, 0.9)) continue;
      const h = getGroundedHeight(lx, lz, 0.62);
      if (h > 1.0 && h < 14.5) {
        const bush = buildTropicalBushMesh(mats, 0.68 + rand() * 0.58, bushColors[i % bushColors.length]);
        bush.position.set(lx, h - 0.26, lz);
        bush.rotation.y = rand() * Math.PI * 2;
        group.add(bush);
        swayNodes.push(bush);
      }
    }

    // Dense tropical forest ferns carpeting tree bases & hills
    const fernCount = Math.round((biome === 'forest' ? 32 : 24) * tierVegMult);
    for (let i = 0; i < fernCount; i++) {
      const a = rand() * Math.PI * 2;
      const d = radius * (0.08 + Math.sqrt(rand()) * 0.75);
      const lx = Math.cos(a) * d;
      const lz = Math.sin(a) * d;
      if (isInsideClearZone(lx, lz, 0.65)) continue;
      const h = getGroundedHeight(lx, lz, 0.55);
      if (h > 0.8 && h < 14.2) {
        const fern = buildFernMesh(mats, 0.68 + rand() * 0.62);
        fern.position.set(lx, h - 0.22, lz);
        fern.rotation.y = rand() * Math.PI * 2;
        group.add(fern);
        swayNodes.push(fern);
      }
    }

    // Shoreline sea-oat / coastal reed clusters along the beach-to-grass rim
    const reedCount = Math.round(14 * (sizeTier === 'massive' ? 2.2 : sizeTier === 'big' ? 1.5 : 1.0));
    for (let i = 0; i < reedCount * 2; i++) {
      const a = rand() * Math.PI * 2;
      const d = radius * (0.58 + rand() * 0.28);
      const lx = Math.cos(a) * d;
      const lz = Math.sin(a) * d;
      if (isInsideClearZone(lx, lz, 1.0)) continue;
      const h = getGroundedHeight(lx, lz, 0.45);
      if (h > 0.35 && h < 1.75) {
        const reed = buildCoastalReedCluster(mats, 0.78 + rand() * 0.5);
        reed.position.set(lx, h - 0.16, lz);
        reed.rotation.y = rand() * Math.PI * 2;
        group.add(reed);
        swayNodes.push(reed);
      }
    }

    // Hanging mossy cliff vines draped on upper steep rock ledges
    const vineCount = sizeTier === 'massive' ? 12 : sizeTier === 'big' ? 7 : 4;
    for (let i = 0; i < vineCount * 2; i++) {
      const a = rand() * Math.PI * 2;
      const d = radius * (0.18 + rand() * 0.46);
      const lx = Math.cos(a) * d;
      const lz = Math.sin(a) * d;
      const h = getHeight(lx, lz);
      const hOut = getHeight(lx + Math.cos(a) * 1.4, lz + Math.sin(a) * 1.4);
      if (h > 4.2 && h - hOut > 1.05) {
        const vine = buildHangingVineCluster(mats, 2.2 + rand() * 1.8);
        vine.position.set(lx + Math.cos(a) * 0.45, h - 0.15, lz + Math.sin(a) * 0.45);
        vine.rotation.y = a;
        group.add(vine);
        swayNodes.push(vine);
      }
    }
  } else {
    // Hardy biome-specific scrub flora for desert, volcanic, and frozen islands
    const hardyCount = Math.round(10 * tierVegMult);
    for (let i = 0; i < hardyCount; i++) {
      const a = rand() * Math.PI * 2;
      const d = radius * (0.15 + Math.sqrt(rand()) * 0.65);
      const lx = Math.cos(a) * d;
      const lz = Math.sin(a) * d;
      if (isInsideClearZone(lx, lz, 0.85)) continue;
      const h = getGroundedHeight(lx, lz, 0.55);
      if (h > 0.9 && h < 11.5) {
        const tuft =
          biome === 'desert' && i % 2 === 0
            ? buildCoastalReedCluster(mats, 0.72 + rand() * 0.4)
            : buildFernMesh(mats, 0.58 + rand() * 0.42);
        tuft.position.set(lx, h - 0.22, lz);
        tuft.rotation.y = rand() * Math.PI * 2;
        group.add(tuft);
        swayNodes.push(tuft);
      }
    }
  }

  // Instanced Tall Grass Tufts (1 draw call even on massive islands — 2.2x lush density!)
  const grassCount = Math.round(
    (lushBiome ? (biome === 'forest' ? 245 : 185) : 75) *
      (sizeTier === 'massive' ? 2.65 : sizeTier === 'big' ? 1.75 : 1.0),
  );
  const grassQuadA = new THREE.PlaneGeometry(1.22, 1.02);
  grassQuadA.translate(0, 0.4, 0);
  const grassInst = new THREE.InstancedMesh(grassQuadA, mats.grassBlade, grassCount * 2);
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  let placed = 0;

  for (let i = 0; i < grassCount; i++) {
    const a = rand() * Math.PI * 2;
    const d = radius * (0.06 + Math.sqrt(rand()) * 0.76);
    const lx = Math.cos(a) * d;
    const lz = Math.sin(a) * d;
    if (isInsideClearZone(lx, lz, 0.5)) continue;
    const h = getGroundedHeight(lx, lz, 0.45);
    if (h <= 0.88 || h > 14.5) continue;
    const sc = 0.72 + rand() * 0.72;
    const ry = rand() * Math.PI;
    if (biome === 'desert') {
      tint.setHSL(0.16 + (rand() - 0.5) * 0.04, 0.46, 0.52 + (rand() - 0.5) * 0.1);
    } else if (biome === 'frozen') {
      tint.setHSL(0.47 + (rand() - 0.5) * 0.04, 0.32, 0.68 + (rand() - 0.5) * 0.1);
    } else if (biome === 'volcanic') {
      tint.setHSL(0.22 + (rand() - 0.5) * 0.04, 0.32, 0.34 + (rand() - 0.5) * 0.08);
    } else {
      tint.setHSL(0.26 + (rand() - 0.5) * 0.06, 0.62, 0.48 + (rand() - 0.5) * 0.16);
    }

    for (let q = 0; q < 2; q++) {
      dummy.position.set(lx, h - 0.22, lz);
      dummy.rotation.set(0, ry + q * (Math.PI / 2), 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      grassInst.setMatrixAt(placed, dummy.matrix);
      grassInst.setColorAt(placed, tint);
      placed++;
    }
  }
  grassInst.count = placed;
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  grassInst.computeBoundingSphere();
  group.add(grassInst);

  // Instanced Wildflower Patches (2 draw calls total across entire island!)
  if (lushBiome) {
    const flowerPalette =
      biome === 'ancient' || biome === 'legendary'
        ? [0x5efce8, 0xffd166, 0xc77dff, 0xffffff]
        : [0xff5964, 0xffca3a, 0xff85a1, 0xfff8e7, 0xf15bb5, 0xff9f1c];
    const flowerTarget = Math.round((biome === 'forest' ? 110 : 85) * (sizeTier === 'massive' ? 2.5 : sizeTier === 'big' ? 1.65 : 1.0));
    const flowerSpots: Array<{ x: number; y: number; z: number; scale: number; colorHex: number }> = [];
    for (let i = 0; i < flowerTarget; i++) {
      const a = rand() * Math.PI * 2;
      const d = radius * (0.09 + Math.sqrt(rand()) * 0.72);
      const lx = Math.cos(a) * d;
      const lz = Math.sin(a) * d;
      if (isInsideClearZone(lx, lz, 0.6)) continue;
      const h = getGroundedHeight(lx, lz, 0.4);
      if (h <= 1.05 || h > 13.0) continue;
      flowerSpots.push({
        x: lx,
        y: h - 0.14,
        z: lz,
        scale: 0.78 + rand() * 0.65,
        colorHex: flowerPalette[i % flowerPalette.length],
      });
    }
    if (flowerSpots.length > 0) {
      group.add(buildWildflowerInstancedMesh(flowerSpots));
    }
  }

  // ==================== 4. SCULPTED COASTAL & CLIFF BOULDERS ====================
  const rockMat = biome === 'volcanic' ? mats.volcanicRock : mats.rock;
  const rockGeo = new THREE.DodecahedronGeometry(1.45, 0);
  const rockCount = sizeTier === 'massive' ? 24 : sizeTier === 'big' ? 15 : 9;
  for (let i = 0; i < rockCount; i++) {
    const a = rand() * Math.PI * 2;
    const d = radius * (0.24 + rand() * 0.68);
    const lx = Math.cos(a) * d;
    const lz = Math.sin(a) * d;
    if (isInsideClearZone(lx, lz, 2.2)) continue;
    const sc = 0.7 + rand() * (sizeTier === 'massive' ? 2.1 : 1.45);
    const h = getGroundedHeight(lx, lz, sc * 0.95);
    if (h < -0.75) continue;
    const rock = new THREE.Mesh(rockGeo, rockMat);
    rock.scale.set(sc * 1.2, sc * 0.92, sc);
    rock.position.set(lx, h - 0.58 * sc, lz);
    rock.rotation.set(rand(), rand(), rand());
    rock.castShadow = sc > 1.35;
    rock.receiveShadow = true;
    group.add(rock);
    colliders.push({ lx, lz, radius: 1.3 * sc, active: true });
  }

  // ==================== 5. SHALLOW CORAL REEFS & SWAYING KELP ====================
  const coralColors = [0xff4d6d, 0xffbe0b, 0x00bbf9, 0x9b5de5, 0xf15bb5, 0x2ec4b6];
  const coralGeo = new THREE.ConeGeometry(0.42, 1.35, 5);
  const coralCount = sizeTier === 'massive' ? 38 : sizeTier === 'big' ? 26 : 18;
  for (let i = 0; i < coralCount; i++) {
    const a = rand() * Math.PI * 2;
    const d = radius * (0.84 + rand() * 0.32);
    const lx = Math.cos(a) * d;
    const lz = Math.sin(a) * d;
    const seaBedY = getHeight(lx, lz);
    if (seaBedY > -0.25 || seaBedY < -3.2) continue;
    const coralCluster = new THREE.Group();
    const cMat = new THREE.MeshStandardMaterial({
      color: coralColors[i % coralColors.length],
      roughness: 0.58,
      metalness: 0.05,
    });
    for (let b = 0; b < 4; b++) {
      const branch = new THREE.Mesh(coralGeo, cMat);
      branch.position.set((b - 1.5) * 0.25, 0.32, ((b * 7) % 3 - 1) * 0.22);
      branch.rotation.z = (b - 1.5) * 0.32;
      branch.scale.setScalar(0.6 + rand() * 0.55);
      coralCluster.add(branch);
    }
    coralCluster.position.set(lx, seaBedY - 0.14, lz);
    group.add(coralCluster);
  }

  const kelpGeo = new THREE.PlaneGeometry(1.1, 2.4);
  kelpGeo.translate(0, 1.2, 0);
  const kelpCount = sizeTier === 'massive' ? 30 : sizeTier === 'big' ? 22 : 16;
  for (let i = 0; i < kelpCount; i++) {
    const a = rand() * Math.PI * 2;
    const d = radius * (0.9 + rand() * 0.34);
    const lx = Math.cos(a) * d;
    const lz = Math.sin(a) * d;
    const seaBedY = getHeight(lx, lz);
    if (seaBedY > -0.65 || seaBedY < -3.6) continue;
    const kelp = new THREE.Group();
    kelp.position.set(lx, seaBedY - 0.15, lz);
    kelp.userData = { sway: true, swaySpeed: 1.5, swayAmp: 0.16, phase: i * 1.3 };
    const k1 = new THREE.Mesh(kelpGeo, mats.kelpLeaf);
    const k2 = new THREE.Mesh(kelpGeo, mats.kelpLeaf);
    k2.rotation.y = Math.PI / 2;
    kelp.add(k1, k2);
    group.add(kelp);
    swayNodes.push(kelp);
  }

  return { group, colliders, boxColliders, floors, trees, chests, swayNodes };
}

export function buildViewmodelMesh(itemId: string, mats: ProceduralMaterialBank): THREE.Group {
  const g = new THREE.Group();

  if (itemId === 'hook' || itemId === 'hook_iron') {
    const metal = itemId === 'hook_iron' ? mats.brass : mats.iron;
    // Build grappling hook along a single aligned local +Y axis then tilt forward-upward cleanly
    const hookRig = new THREE.Group();
    hookRig.rotation.x = -Math.PI / 2.25;
    hookRig.position.set(0, -0.02, -0.02);

    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.42, 8), mats.darkWood);
    handle.position.set(0, 0.12, 0);
    hookRig.add(handle);

    const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.034, 0.06, 8), mats.brass);
    ferrule.position.set(0, 0.34, 0);
    hookRig.add(ferrule);

    const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.28, 8), metal);
    shank.position.set(0, 0.48, 0);
    hookRig.add(shank);

    const hub = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 6), metal);
    hub.position.set(0, 0.62, 0);
    hookRig.add(hub);

    for (let i = 0; i < 3; i++) {
      const angle = (i / 3) * Math.PI * 2 + Math.PI / 6;
      const armPivot = new THREE.Group();
      armPivot.position.set(0, 0.61, 0);
      armPivot.rotation.y = angle;
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.13, 6), metal);
      arm.position.set(0.055, -0.02, 0);
      arm.rotation.z = -1.25;
      armPivot.add(arm);
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.18, 6), metal);
      claw.position.set(0.115, -0.095, 0);
      claw.rotation.z = 2.65;
      armPivot.add(claw);
      hookRig.add(armPivot);
    }
    g.add(hookRig);
  } else if (itemId === 'hammer') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.56, 8), mats.raftPlank);
    shaft.position.set(0, -0.04, -0.15);
    shaft.rotation.x = -0.35;
    g.add(shaft);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.32), mats.iron);
    head.position.set(0, 0.22, -0.25);
    g.add(head);
  } else if (itemId === 'repair_kit') {
    // Composite maritime Raft Repair Kit: oak toolbox + brass handle & clasps + spare plank slats + repair mallet
    const kit = new THREE.Group();
    kit.position.set(-0.02, -0.04, -0.24);
    kit.rotation.set(0.12, -0.32, 0.06);

    const box = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.17, 0.2), mats.darkWood);
    kit.add(box);

    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.295, 0.042, 0.215), mats.raftPlank);
    lid.position.set(0, 0.095, 0);
    kit.add(lid);

    const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.18, 0.21), mats.iron);
    strapL.position.set(-0.09, 0.01, 0);
    const strapR = strapL.clone();
    strapR.position.x = 0.09;
    kit.add(strapL, strapR);

    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.045, 0.02), mats.brass);
    clasp.position.set(0, 0.065, 0.105);
    kit.add(clasp);

    // Top carry handle
    const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.13, 8), mats.brass);
    handleBar.rotation.z = Math.PI / 2;
    handleBar.position.set(0, 0.155, 0);
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.045, 6), mats.brass);
    postL.position.set(-0.055, 0.132, 0);
    const postR = postL.clone();
    postR.position.x = 0.055;
    kit.add(handleBar, postL, postR);

    // Spare oak patch planks tucked on the side
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.022, 0.075), mats.raftPlank);
    plank.position.set(0.02, 0.125, -0.07);
    plank.rotation.y = 0.12;
    kit.add(plank);

    // Green maritime repair cross emblem on front
    const emblemMat = new THREE.MeshStandardMaterial({ color: 0x38d9a9, roughness: 0.35, metalness: 0.1 });
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.072, 0.012), emblemMat);
    crossV.position.set(0, -0.01, 0.104);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.022, 0.012), emblemMat);
    crossH.position.set(0, -0.01, 0.104);
    kit.add(crossV, crossH);

    g.add(kit);
  } else if (itemId === 'axe') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.032, 0.72, 8), mats.darkWood);
    handle.position.set(0, -0.02, -0.18);
    handle.rotation.x = -0.32;
    g.add(handle);
    const poll = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.13, 0.14), mats.iron);
    poll.position.set(0, 0.28, -0.3);
    poll.rotation.x = -0.32;
    g.add(poll);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.22, 0.22), mats.iron);
    blade.position.set(0, 0.29, -0.44);
    blade.rotation.x = -0.32;
    g.add(blade);
    const edge = new THREE.Mesh(
      new THREE.BoxGeometry(0.016, 0.23, 0.05),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.18 }),
    );
    edge.position.set(0, 0.29, -0.55);
    edge.rotation.x = -0.32;
    g.add(edge);
  } else if (itemId === 'wooden_spear' || itemId === 'iron_spear' || itemId === 'leviathan_trident') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 1.25, 8), mats.darkWood);
    shaft.rotation.x = -Math.PI / 2.15;
    shaft.position.set(0, -0.02, -0.36);
    g.add(shaft);
    const tipMat =
      itemId === 'leviathan_trident'
        ? new THREE.MeshStandardMaterial({ color: 0x48cae4, emissive: 0x00b4d8, emissiveIntensity: 0.6, metalness: 0.9, roughness: 0.15 })
        : itemId === 'iron_spear'
          ? mats.iron
          : mats.raftPlank;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.34, 6), tipMat);
    tip.rotation.x = -Math.PI / 2.15;
    tip.position.set(0, 0.06, -1.02);
    g.add(tip);
    if (itemId === 'leviathan_trident') {
      const crossbar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.036, 0.045), tipMat);
      crossbar.position.set(0, 0.045, -0.84);
      g.add(crossbar);
      for (const s of [-1, 1]) {
        const tine = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.28, 5), tipMat);
        tine.rotation.x = -Math.PI / 2.15;
        tine.position.set(s * 0.11, 0.06, -0.96);
        g.add(tine);
      }
    }
  } else if (itemId === 'cutlass' || itemId === 'pirate_king_cutlass') {
    const isCursed = itemId === 'pirate_king_cutlass';
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.24, 8), mats.darkWood);
    grip.position.set(0, -0.08, -0.14);
    g.add(grip);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.1), mats.brass);
    guard.position.set(0, 0.04, -0.16);
    g.add(guard);
    const bladeMat = isCursed
      ? new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 0.7, metalness: 0.88, roughness: 0.16 })
      : mats.iron;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.038, isCursed ? 0.86 : 0.72, 0.1), bladeMat);
    blade.position.set(0, isCursed ? 0.42 : 0.36, -0.25);
    blade.rotation.x = -0.3;
    g.add(blade);
  } else if (itemId === 'guardian_halberd') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 1.32, 8), mats.brass);
    shaft.rotation.x = -Math.PI / 2.2;
    shaft.position.set(0, -0.02, -0.38);
    g.add(shaft);
    const runeMat = new THREE.MeshStandardMaterial({ color: 0x5eead4, emissive: 0x2dd4bf, emissiveIntensity: 0.8, metalness: 0.85, roughness: 0.18 });
    const axeHead = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.32, 0.28), runeMat);
    axeHead.position.set(0, 0.14, -0.94);
    g.add(axeHead);
    const spearTip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.3, 4), mats.brass);
    spearTip.rotation.x = -Math.PI / 2.2;
    spearTip.position.set(0, 0.06, -1.14);
    g.add(spearTip);
  } else if (itemId === 'worldbreaker_hammer') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.92, 8), mats.iron);
    shaft.position.set(0, -0.04, -0.24);
    shaft.rotation.x = -0.35;
    g.add(shaft);
    const magmaMat = new THREE.MeshStandardMaterial({ color: 0x241616, emissive: 0xff5a1f, emissiveIntensity: 0.95, metalness: 0.6, roughness: 0.35 });
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.46), magmaMat);
    head.position.set(0, 0.36, -0.4);
    head.rotation.x = -0.35;
    g.add(head);
  } else if (itemId === 'void_scythe') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 1.38, 8), mats.iron);
    shaft.rotation.x = -Math.PI / 2.3;
    shaft.position.set(0, -0.02, -0.38);
    g.add(shaft);
    const voidMat = new THREE.MeshStandardMaterial({ color: 0xe879f9, emissive: 0xa855f7, emissiveIntensity: 1.0, metalness: 0.9, roughness: 0.12 });
    const curved = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.12, 0.58), voidMat);
    curved.position.set(-0.22, 0.14, -0.98);
    curved.rotation.y = 0.95;
    g.add(curved);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), voidMat);
    gem.position.set(0, 0.12, -1.04);
    g.add(gem);
  } else if (
    itemId === 'flintlock' ||
    itemId === 'twin_pistols' ||
    itemId === 'musket' ||
    itemId === 'repeater_carbine' ||
    itemId === 'blunderbuss'
  ) {
    const buildDetailedPistol = (xOffset: number, scale = 1) => {
      const pg = new THREE.Group();
      pg.position.set(xOffset, 0, 0);
      pg.scale.setScalar(scale);

      // Curved walnut pistol grip + brass pommel cap
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.16, 0.075), mats.darkWood);
      grip.position.set(0, -0.09, -0.06);
      grip.rotation.x = 0.42;
      pg.add(grip);
      const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), mats.brass);
      pommel.position.set(0, -0.165, -0.025);
      pg.add(pommel);

      // Carved forend stock
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.075, 0.42), mats.darkWood);
      stock.position.set(0, -0.018, -0.24);
      pg.add(stock);

      // Octagonal forged steel barrel + bore recess + front brass sight bead
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.48, 8), mats.iron);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.035, -0.32);
      pg.add(barrel);

      const sight = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.024, 0.014), mats.brass);
      sight.position.set(0, 0.064, -0.53);
      pg.add(sight);

      // Brass barrel band, lockplate, flint hammer & trigger guard
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.032, 8), mats.brass);
      band.rotation.x = Math.PI / 2;
      band.position.set(0, 0.024, -0.42);
      pg.add(band);

      const lockplate = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.055, 0.14), mats.brass);
      lockplate.position.set(0, 0.012, -0.16);
      pg.add(lockplate);

      const hammer = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.065, 0.032), mats.iron);
      hammer.position.set(0.042, 0.055, -0.14);
      hammer.rotation.x = -0.35;
      pg.add(hammer);

      const guard = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.008, 6, 10, Math.PI), mats.brass);
      guard.rotation.y = Math.PI / 2;
      guard.rotation.z = Math.PI;
      guard.position.set(0, -0.055, -0.14);
      pg.add(guard);

      return pg;
    };

    if (itemId === 'flintlock') {
      g.add(buildDetailedPistol(0, 1.05));
      const muzzle = new THREE.Object3D();
      muzzle.name = 'muzzle_point';
      muzzle.position.set(0, 0.036, -0.6);
      g.add(muzzle);
    } else if (itemId === 'twin_pistols') {
      // Matched twin corsair flintlocks held side-by-side!
      g.add(buildDetailedPistol(0.03, 0.96));
      const offhand = buildDetailedPistol(-0.36, 0.96);
      offhand.rotation.y = 0.06;
      g.add(offhand);
      const muzzle = new THREE.Object3D();
      muzzle.name = 'muzzle_point';
      muzzle.position.set(-0.15, 0.036, -0.58);
      g.add(muzzle);
    } else if (itemId === 'blunderbuss') {
      // Heavy flared-brass maritime blunderbuss shotgun
      const butt = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.14, 0.28), mats.darkWood);
      butt.position.set(0, -0.08, 0.04);
      butt.rotation.x = 0.22;
      g.add(butt);

      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.1, 0.56), mats.darkWood);
      stock.position.set(0, -0.03, -0.28);
      g.add(stock);

      const breech = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.044, 0.42, 10), mats.iron);
      breech.rotation.x = Math.PI / 2;
      breech.position.set(0, 0.038, -0.3);
      g.add(breech);

      // Wide iconic flared brass bell muzzle!
      const flare = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.04, 0.28, 12), mats.brass);
      flare.rotation.x = Math.PI / 2;
      flare.position.set(0, 0.038, -0.62);
      g.add(flare);

      const lockplate = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.065, 0.16), mats.brass);
      lockplate.position.set(0, 0.012, -0.16);
      g.add(lockplate);

      const ramrod = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.52, 6), mats.brass);
      ramrod.rotation.x = Math.PI / 2;
      ramrod.position.set(0, -0.015, -0.4);
      g.add(ramrod);

      const muzzle = new THREE.Object3D();
      muzzle.name = 'muzzle_point';
      muzzle.position.set(0, 0.038, -0.78);
      g.add(muzzle);
    } else if (itemId === 'repeater_carbine') {
      // Lever-action Brass Repeater Carbine with brass receiver, tubular magazine & aperture sights!
      const butt = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.13, 0.34), mats.darkWood);
      butt.position.set(0, -0.065, 0.08);
      butt.rotation.x = 0.14;
      g.add(butt);

      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.11, 0.26), mats.brass);
      receiver.position.set(0, 0.015, -0.18);
      g.add(receiver);

      const forend = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.075, 0.42), mats.darkWood);
      forend.position.set(0, -0.018, -0.5);
      g.add(forend);

      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.78, 10), mats.iron);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.044, -0.66);
      g.add(barrel);

      // Under-barrel brass tubular magazine
      const magTube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.68, 8), mats.brass);
      magTube.rotation.x = Math.PI / 2;
      magTube.position.set(0, 0.008, -0.62);
      g.add(magTube);

      // Lever-action loop
      const lever = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.009, 6, 12), mats.brass);
      lever.rotation.y = Math.PI / 2;
      lever.scale.set(1.5, 0.8, 1);
      lever.position.set(0, -0.065, -0.16);
      g.add(lever);

      // Precision iron rear & front sights
      const rearSight = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.026, 0.018), mats.iron);
      rearSight.position.set(0, 0.08, -0.22);
      const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.032, 0.018), mats.brass);
      frontSight.position.set(0, 0.08, -1.01);
      g.add(rearSight, frontSight);

      const muzzle = new THREE.Object3D();
      muzzle.name = 'muzzle_point';
      muzzle.position.set(0, 0.044, -1.08);
      g.add(muzzle);
    } else {
      // Corsair Marksman Rifle (musket) — long octagonal rifled barrel, brass scope tube & bands
      const butt = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.14, 0.36), mats.darkWood);
      butt.position.set(0, -0.065, 0.08);
      butt.rotation.x = 0.14;
      g.add(butt);

      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.088, 0.8), mats.darkWood);
      stock.position.set(0, -0.022, -0.42);
      g.add(stock);

      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.03, 1.02, 8), mats.iron);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.036, -0.58);
      g.add(barrel);

      // Brass spyglass marksman scope mounted over receiver!
      const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.022, 0.36, 10), mats.brass);
      scope.rotation.x = Math.PI / 2;
      scope.position.set(0, 0.095, -0.32);
      g.add(scope);

      for (const bz of [-0.46, -0.78]) {
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.03, 8), mats.brass);
        band.rotation.x = Math.PI / 2;
        band.position.set(0, 0.02, bz);
        g.add(band);
      }

      const lockplate = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.058, 0.15), mats.brass);
      lockplate.position.set(0, 0.012, -0.18);
      g.add(lockplate);

      const muzzle = new THREE.Object3D();
      muzzle.name = 'muzzle_point';
      muzzle.position.set(0, 0.036, -1.12);
      g.add(muzzle);
    }
  } else if (itemId === 'tidebreaker_glaive') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 1.38, 8), mats.darkWood);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(0, 0.02, -0.52);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.03, 0.14, 8), mats.brass);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.02, -1.08);
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.16, 0.56),
      new THREE.MeshStandardMaterial({ color: 0x2ec4b6, roughness: 0.2, metalness: 0.65, emissive: 0x168aad, emissiveIntensity: 0.45 }),
    );
    blade.position.set(0, 0.06, -1.36);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), new THREE.MeshBasicMaterial({ color: 0x72efdd }));
    core.position.set(0, 0.03, -1.12);
    g.add(shaft, collar, blade, core);
  } else if (itemId === 'broadside_handcannon') {
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.18, 0.11), mats.darkWood);
    grip.position.set(0, -0.09, -0.14);
    grip.rotation.x = 0.25;
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.48), mats.darkWood);
    stock.position.set(0, -0.02, -0.34);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.064, 0.72, 12), mats.iron);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.05, -0.48);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.022, 6, 14), mats.brass);
    lip.position.set(0, 0.05, -0.84);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.074, 0.06, 10), mats.brass);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.05, -0.45);
    const muzzle = new THREE.Object3D();
    muzzle.name = 'muzzle_point';
    muzzle.position.set(0, 0.05, -0.88);
    g.add(grip, stock, barrel, lip, band, muzzle);
  } else if (itemId === 'magma_cleaver') {
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.28, 7), mats.iron);
    hilt.rotation.x = Math.PI / 2;
    hilt.position.set(0, -0.02, -0.14);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.06), mats.iron);
    guard.position.set(0, 0, -0.28);
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.14, 0.94),
      new THREE.MeshStandardMaterial({ color: 0x241c22, roughness: 0.35, metalness: 0.7 }),
    );
    blade.position.set(0, 0.03, -0.78);
    const lavaEdge = new THREE.Mesh(
      new THREE.BoxGeometry(0.048, 0.045, 0.88),
      new THREE.MeshBasicMaterial({ color: 0xff6b00 }),
    );
    lavaEdge.position.set(0, 0.085, -0.78);
    g.add(hilt, guard, blade, lavaEdge);
  } else if (itemId === 'frostbite_bow') {
    const iceMat = new THREE.MeshStandardMaterial({
      color: 0x74c7ec,
      roughness: 0.16,
      metalness: 0.35,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.4,
    });
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.026, 6, 16, Math.PI), iceMat);
    arc.rotation.z = -Math.PI / 2;
    arc.position.set(0, 0.06, -0.34);
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.78, 5), new THREE.MeshBasicMaterial({ color: 0xcaf0f8 }));
    str.position.set(0, 0.06, -0.28);
    const arrow = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.68, 6), new THREE.MeshBasicMaterial({ color: 0x90e0ef }));
    arrow.rotation.x = Math.PI / 2;
    arrow.position.set(0, 0.06, -0.44);
    const muzzle = new THREE.Object3D();
    muzzle.name = 'muzzle_point';
    muzzle.position.set(0, 0.06, -0.78);
    g.add(arc, str, arrow, muzzle);
  } else if (itemId === 'sunfire_lance') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 1.18, 10), mats.brass);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(0, 0.02, -0.52);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.016, 6, 14), mats.brass);
    ring.position.set(0, 0.02, -1.08);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 1), new THREE.MeshBasicMaterial({ color: 0xfff3b0 }));
    orb.position.set(0, 0.02, -1.08);
    const muzzle = new THREE.Object3D();
    muzzle.name = 'muzzle_point';
    muzzle.position.set(0, 0.02, -1.16);
    g.add(shaft, ring, orb, muzzle);
  } else if (itemId === 'abyssal_stormblade') {
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.26, 7), mats.iron);
    hilt.rotation.x = Math.PI / 2;
    hilt.position.set(0, -0.02, -0.14);
    const guard = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 6, 12), mats.brass);
    guard.position.set(0, 0.0, -0.26);
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.018, 0.072, 0.96),
      new THREE.MeshStandardMaterial({ color: 0x7c3aed, roughness: 0.18, metalness: 0.72, emissive: 0x6d28d9, emissiveIntensity: 0.55 }),
    );
    blade.position.set(0, 0.02, -0.76);
    const glowEdge = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.02, 0.94),
      new THREE.MeshBasicMaterial({ color: 0x5eead4 }),
    );
    glowEdge.position.set(0, 0.055, -0.76);
    g.add(hilt, guard, blade, glowEdge);
  } else if (itemId === 'bow') {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.024, 6, 14, Math.PI), mats.raftPlank);
    arc.rotation.z = -Math.PI / 2;
    arc.position.set(0, 0.06, -0.32);
    g.add(arc);
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.7, 5), mats.rope);
    str.position.set(0, 0.06, -0.26);
    g.add(str);
  } else if (itemId === 'fishing_rod' || itemId === 'fishing_rod_pro') {
    const isPro = itemId === 'fishing_rod_pro';
    const poleMat = isPro
      ? new THREE.MeshStandardMaterial({ color: 0x22a6d8, roughness: 0.25, metalness: 0.65 })
      : mats.raftPlank;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.026, isPro ? 1.55 : 1.35, 7), poleMat);
    pole.rotation.x = Math.PI / 2.6;
    pole.position.set(0, 0.18, -0.58);
    g.add(pole);
    const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.065, 8), isPro ? mats.verdigrisCopper : mats.brass);
    reel.rotation.z = Math.PI / 2;
    reel.position.set(0.04, -0.05, -0.18);
    g.add(reel);
    if (isPro) {
      const lure = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.036, 0),
        new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xffb703, emissiveIntensity: 1.4 }),
      );
      lure.position.set(0, 0.42, -1.16);
      g.add(lure);
    }
  } else if (itemId === 'cup_water' || itemId === 'cup_empty') {
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.18, 10), mats.crateWood);
    mug.position.set(0, -0.04, -0.26);
    g.add(mug);
    if (itemId === 'cup_water') {
      const liquid = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 0.03, 10),
        new THREE.MeshStandardMaterial({ color: 0x4cc9f0, roughness: 0.1 }),
      );
      liquid.position.set(0, 0.03, -0.26);
      g.add(liquid);
    }
  } else {
    // Generic held resource / food item
    const itemBox = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.18), mats.raftPlank);
    itemBox.position.set(0, -0.04, -0.26);
    g.add(itemBox);
  }

  return g;
}

/**
 * Visible 3D tool attached to a crew member's right forearm so players immediately
 * see what job each crew member is performing on the raft.
 */
export function buildCrewToolMesh(job: CrewJob, mats: ProceduralMaterialBank): THREE.Group {
  const g = new THREE.Group();
  // Oriented relative to right arm pivot (pointing forward +Z from hand at y = -0.58)
  g.position.set(0, -0.56, 0.14);

  if (job === 'fisher') {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.032, 1.7, 7), mats.raftPlank);
    rod.rotation.x = Math.PI / 2.6;
    rod.position.set(0, 0.28, 0.68);
    g.add(rod);
    const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.06, 8), mats.brass);
    reel.rotation.z = Math.PI / 2;
    reel.position.set(0.04, 0.02, 0.12);
    g.add(reel);
  } else if (job === 'collector') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.45, 7), mats.darkWood);
    handle.rotation.x = Math.PI / 2;
    handle.position.z = 0.15;
    g.add(handle);
    const hookHead = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 6, 10, Math.PI * 1.4), mats.iron);
    hookHead.position.set(0, 0.04, 0.44);
    g.add(hookHead);
  } else if (job === 'builder') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.56, 7), mats.raftPlank);
    shaft.rotation.x = Math.PI / 2.2;
    shaft.position.set(0, 0.04, 0.24);
    g.add(shaft);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.28), mats.iron);
    head.position.set(0, 0.1, 0.48);
    g.add(head);
  } else if (job === 'cook') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.42, 6), mats.darkWood);
    handle.rotation.x = Math.PI / 2;
    handle.position.z = 0.18;
    g.add(handle);
    const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.19, 0.06, 10), mats.iron);
    pan.position.set(0, 0, 0.5);
    g.add(pan);
  } else if (job === 'farmer') {
    const can = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.15, 0.24, 9),
      new THREE.MeshStandardMaterial({ color: 0x2a9d8f, roughness: 0.45, metalness: 0.35 }),
    );
    can.position.set(0, -0.04, 0.22);
    g.add(can);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.28, 6), mats.brass);
    spout.rotation.x = Math.PI / 3;
    spout.position.set(0, 0.04, 0.38);
    g.add(spout);
  } else if (job === 'engineer') {
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.54), mats.brass);
    shaft.position.set(0, 0, 0.26);
    g.add(shaft);
    const jaw = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.028, 6, 8, Math.PI * 1.4), mats.iron);
    jaw.rotation.x = Math.PI / 2;
    jaw.position.set(0, 0, 0.54);
    g.add(jaw);
  } else if (job === 'medic') {
    const bag = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.24, 0.16),
      new THREE.MeshStandardMaterial({ color: 0xf4f7fa, roughness: 0.65 }),
    );
    bag.position.set(0, -0.06, 0.18);
    g.add(bag);
    const crossH = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.045, 0.18),
      new THREE.MeshBasicMaterial({ color: 0xe63946 }),
    );
    crossH.position.set(0, -0.06, 0.18);
    const crossV = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.14, 0.18),
      new THREE.MeshBasicMaterial({ color: 0xe63946 }),
    );
    crossV.position.set(0, -0.06, 0.18);
    g.add(crossH, crossV);
  } else if (job === 'navigator') {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.032, 0.44, 10), mats.brass);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.04, 0.26);
    g.add(tube);
  } else {
    // Guard / Hunter: steel-tipped harpoon spear
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 1.45, 7), mats.darkWood);
    shaft.rotation.x = Math.PI / 2.2;
    shaft.position.set(0, 0.06, 0.46);
    g.add(shaft);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.34, 6), mats.iron);
    tip.rotation.x = Math.PI / 2.2;
    tip.position.set(0, 0.16, 1.24);
    g.add(tip);
  }

  return g;
}
