import * as THREE from 'three';
import type { BossDefinition } from '../types';
import type { BossArmorStyle, BossFaceStyle, BossSkinPattern } from './types';

export interface BossMaterialSet {
  bossId: number;
  body: THREE.MeshStandardMaterial;
  secondary: THREE.MeshStandardMaterial;
  face: THREE.MeshStandardMaterial;
  armor: THREE.MeshPhysicalMaterial;
  cloth: THREE.MeshStandardMaterial;
  weaponBlade: THREE.MeshPhysicalMaterial;
  emissive: THREE.MeshStandardMaterial;
  textures: THREE.Texture[];
  dispose: () => void;
}

// Deterministic fast PRNG seeded by boss ID so every boss gets its own exact markings/scars/runes
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function toColorTexture(canvas: HTMLCanvasElement, anisotropy: number, repeat = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function toDataTexture(canvas: HTMLCanvasElement, anisotropy: number, repeat = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  // Linear color space for bump/roughness data maps
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function drawBodyTextures(
  pattern: BossSkinPattern,
  primary: string,
  secondary: string,
  emissive: string,
  seed: number,
  size: number,
): { albedo: HTMLCanvasElement; bump: HTMLCanvasElement; emissiveCanvas: HTMLCanvasElement } {
  const rand = mulberry32(seed);
  const [albedo, ctx] = makeCanvas(size);
  const [bump, bctx] = makeCanvas(size);
  const [emissiveCanvas, ectx] = makeCanvas(size);

  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, size, size);

  // Subtle surface grain
  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1 + rand() * 3;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, y, r, r);
    bctx.fillStyle = rand() > 0.5 ? '#949494' : '#6c6c6c';
    bctx.fillRect(x, y, r, r);
  }

  if (pattern === 'scales' || pattern === 'shark_hide') {
    const step = size / 8;
    for (let row = 0; row < 9; row++) {
      for (let col = 0; col < 9; col++) {
        const cx = col * step + (row % 2 === 0 ? 0 : step * 0.5);
        const cy = row * step;
        ctx.strokeStyle = 'rgba(0,0,0,0.34)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, step * 0.56, 0.1 * Math.PI, 0.9 * Math.PI);
        ctx.stroke();

        ctx.fillStyle = secondary;
        ctx.globalAlpha = pattern === 'shark_hide' ? 0.14 : 0.24;
        ctx.beginPath();
        ctx.arc(cx, cy - 2, step * 0.42, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.fill();
        ctx.globalAlpha = 1;

        bctx.strokeStyle = '#c8c8c8';
        bctx.lineWidth = 2.5;
        bctx.beginPath();
        bctx.arc(cx, cy, step * 0.52, 0.15 * Math.PI, 0.85 * Math.PI);
        bctx.stroke();
      }
    }
    // Glowing aquatic lateral stripe
    ectx.strokeStyle = emissive;
    ectx.lineWidth = Math.max(2, size * 0.018);
    ectx.beginPath();
    ectx.moveTo(0, size * 0.48);
    ectx.lineTo(size, size * 0.48);
    ectx.stroke();
  } else if (pattern === 'cracked_lava') {
    // Jagged basalt plates with glowing magma veins
    ctx.strokeStyle = '#0f0a0a';
    ctx.lineWidth = 4;
    ectx.strokeStyle = emissive;
    ectx.lineWidth = 3;
    bctx.strokeStyle = '#262626';
    bctx.lineWidth = 5;
    for (let i = 0; i < 12; i++) {
      let x = rand() * size;
      let y = rand() * size;
      ctx.beginPath();
      ectx.beginPath();
      bctx.beginPath();
      ctx.moveTo(x, y);
      ectx.moveTo(x, y);
      bctx.moveTo(x, y);
      for (let s = 0; s < 5; s++) {
        x += (rand() - 0.5) * size * 0.36;
        y += (rand() - 0.5) * size * 0.36;
        ctx.lineTo(x, y);
        ectx.lineTo(x, y);
        bctx.lineTo(x, y);
      }
      ctx.stroke();
      ectx.stroke();
      bctx.stroke();
    }
  } else if (pattern === 'carved_stone' || pattern === 'sandstone_glyph') {
    const block = size / 4;
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 3;
    bctx.strokeStyle = '#383838';
    bctx.lineWidth = 4;
    for (let r = 0; r < 4; r++) {
      const y = r * block;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
      bctx.beginPath();
      bctx.moveTo(0, y);
      bctx.lineTo(size, y);
      bctx.stroke();
    }
    // Glowing carved geometric runes
    ectx.strokeStyle = emissive;
    ectx.lineWidth = 3;
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 2;
    for (let k = 0; k < 4; k++) {
      const rx = (k + 0.5) * (size / 4);
      const ry = size * 0.5;
      const r = size * 0.08;
      ectx.strokeRect(rx - r, ry - r, r * 2, r * 2);
      ctx.strokeRect(rx - r, ry - r, r * 2, r * 2);
      ectx.beginPath();
      ectx.moveTo(rx, ry - r * 1.3);
      ectx.lineTo(rx, ry + r * 1.3);
      ectx.stroke();
    }
  } else if (pattern === 'frosted_ice') {
    for (let i = 0; i < 24; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const w = 16 + rand() * (size * 0.25);
      const h = 16 + rand() * (size * 0.25);
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(125,211,252,0.22)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y + h * 0.3);
      ctx.lineTo(x + w * 0.4, y + h);
      ctx.closePath();
      ctx.fill();
      bctx.fillStyle = '#c4c4c4';
      bctx.fillRect(x, y, w * 0.4, 3);
    }
    ectx.strokeStyle = emissive;
    ectx.lineWidth = 2;
    ectx.strokeRect(size * 0.12, size * 0.12, size * 0.76, size * 0.76);
  } else if (pattern === 'riveted_metal') {
    const pad = size * 0.08;
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 3;
    ctx.strokeRect(pad, pad, size - pad * 2, size - pad * 2);
    ctx.strokeRect(size * 0.5, 0, 2, size);
    bctx.strokeStyle = '#303030';
    bctx.lineWidth = 4;
    bctx.strokeRect(pad, pad, size - pad * 2, size - pad * 2);
    // Brass bolts & rivets
    for (let i = 0; i < 6; i++) {
      const p = pad + (i / 5) * (size - pad * 2);
      for (const [rx, ry] of [
        [p, pad + 6],
        [p, size - pad - 6],
      ]) {
        ctx.fillStyle = secondary;
        ctx.beginPath();
        ctx.arc(rx, ry, 4, 0, Math.PI * 2);
        ctx.fill();
        bctx.fillStyle = '#e5e5e5';
        bctx.beginPath();
        bctx.arc(rx, ry, 4, 0, Math.PI * 2);
        bctx.fill();
      }
    }
    ectx.fillStyle = emissive;
    ectx.fillRect(size * 0.42, size * 0.42, size * 0.16, size * 0.16);
  } else if (pattern === 'void_nebula' || pattern === 'celestial_marble') {
    for (let i = 0; i < 45; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 4 + rand() * 20;
      const grad = ctx.createRadialGradient(x, y, 1, x, y, r);
      grad.addColorStop(0, secondary);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = grad;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
    // Star speckles & geometric filigree
    ectx.fillStyle = emissive;
    for (let i = 0; i < 38; i++) {
      const x = rand() * size;
      const y = rand() * size;
      ectx.fillRect(x, y, 2.5, 2.5);
    }
    ectx.strokeStyle = emissive;
    ectx.lineWidth = 2;
    ectx.beginPath();
    ectx.arc(size * 0.5, size * 0.5, size * 0.28, 0, Math.PI * 2);
    ectx.stroke();
  } else if (pattern === 'weathered_bone') {
    ctx.strokeStyle = 'rgba(60,50,40,0.45)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 7; i++) {
      const y = (i + 0.5) * (size / 7);
      ctx.beginPath();
      ctx.moveTo(size * 0.1, y);
      ctx.lineTo(size * 0.9, y);
      ctx.stroke();
      bctx.strokeStyle = '#3c3c3c';
      bctx.lineWidth = 4;
      bctx.beginPath();
      bctx.moveTo(size * 0.1, y);
      bctx.lineTo(size * 0.9, y);
      bctx.stroke();
    }
  } else if (pattern === 'ancient_bark') {
    for (let x = 0; x < size; x += 9) {
      ctx.strokeStyle = rand() > 0.5 ? 'rgba(0,0,0,0.38)' : 'rgba(130,190,110,0.22)';
      ctx.lineWidth = 2 + rand() * 3;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + (rand() - 0.5) * 14, size);
      ctx.stroke();
      bctx.strokeStyle = rand() > 0.5 ? '#353535' : '#bcbcbc';
      bctx.lineWidth = 3;
      bctx.beginPath();
      bctx.moveTo(x, 0);
      bctx.lineTo(x, size);
      bctx.stroke();
    }
  } else {
    // pirate_fabric / coral_shell / mutated_veins
    ctx.strokeStyle = secondary;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 10; i++) {
      const y = (i + 0.5) * (size / 10);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Battle scars
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(size * 0.2, size * 0.2);
    ctx.lineTo(size * 0.7, size * 0.72);
    ctx.stroke();
    if (pattern === 'mutated_veins') {
      ectx.strokeStyle = emissive;
      ectx.lineWidth = 2.5;
      ectx.beginPath();
      ectx.moveTo(size * 0.15, size * 0.85);
      ectx.quadraticCurveTo(size * 0.5, size * 0.3, size * 0.88, size * 0.15);
      ectx.stroke();
    }
  }

  return { albedo, bump, emissiveCanvas };
}

function drawArmorTexture(
  style: BossArmorStyle,
  armorColor: string,
  trimColor: string,
  emissiveColor: string,
  seed: number,
  size: number,
): { albedo: HTMLCanvasElement; bump: HTMLCanvasElement; emissiveCanvas: HTMLCanvasElement } {
  const rand = mulberry32(seed + 911);
  const [albedo, ctx] = makeCanvas(size);
  const [bump, bctx] = makeCanvas(size);
  const [emissiveCanvas, ectx] = makeCanvas(size);

  ctx.fillStyle = armorColor;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, size, size);

  // Brushed metallic sheen gradient
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, 'rgba(255,255,255,0.16)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0.04)');
  grad.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Ornamental gold/trim frame around BROBLOX armor plate
  const m = Math.round(size * 0.08);
  ctx.strokeStyle = trimColor;
  ctx.lineWidth = Math.max(4, size * 0.045);
  ctx.strokeRect(m, m, size - m * 2, size - m * 2);
  bctx.strokeStyle = '#dadada';
  bctx.lineWidth = Math.max(4, size * 0.045);
  bctx.strokeRect(m, m, size - m * 2, size - m * 2);

  // Center emblem / rune crest
  const c = size * 0.5;
  ctx.strokeStyle = trimColor;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(c, size * 0.22);
  ctx.lineTo(size * 0.74, c);
  ctx.lineTo(c, size * 0.78);
  ctx.lineTo(size * 0.26, c);
  ctx.closePath();
  ctx.stroke();

  // Glowing power core or armor rune
  ectx.fillStyle = emissiveColor;
  ectx.beginPath();
  ectx.arc(c, c, size * (style === 'magma_obsidian' || style === 'void_plate' ? 0.14 : 0.09), 0, Math.PI * 2);
  ectx.fill();

  // Battle scratches & edge wear
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 14; i++) {
    const x1 = rand() * size;
    const y1 = rand() * size;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 + (rand() - 0.5) * 42, y1 + (rand() - 0.5) * 42);
    ctx.stroke();
  }

  return { albedo, bump, emissiveCanvas };
}

function drawClothTexture(
  clothColor: string,
  trimColor: string,
  seed: number,
  size: number,
): HTMLCanvasElement {
  const rand = mulberry32(seed + 444);
  const [canvas, ctx] = makeCanvas(size);
  ctx.fillStyle = clothColor;
  ctx.fillRect(0, 0, size, size);

  // Woven fabric cross-hatch
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1;
  for (let i = 0; i < size; i += 6) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Leather belt & brass buckle across lower torso
  ctx.fillStyle = '#2c1b12';
  ctx.fillRect(0, size * 0.72, size, size * 0.14);
  ctx.strokeStyle = trimColor;
  ctx.lineWidth = 4;
  ctx.strokeRect(size * 0.4, size * 0.7, size * 0.2, size * 0.18);

  // Embroidery stripes
  ctx.fillStyle = trimColor;
  ctx.fillRect(0, size * 0.06, size, size * 0.045);
  ctx.fillRect(0, size * 0.92, size, size * 0.04);

  // Stitching dots
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let x = 8; x < size; x += 14) {
    if (rand() > 0.1) ctx.fillRect(x, size * 0.13, 5, 2);
  }
  return canvas;
}

function drawFaceTextures(
  faceStyle: BossFaceStyle,
  primary: string,
  secondary: string,
  eyeColor: string,
  emissive: string,
  seed: number,
  size: number,
): { albedo: HTMLCanvasElement; emissiveCanvas: HTMLCanvasElement } {
  const rand = mulberry32(seed + 777);
  const [albedo, ctx] = makeCanvas(size);
  const [emissiveCanvas, ectx] = makeCanvas(size);

  ctx.fillStyle = faceStyle === 'cursed_skull' ? '#ddd6c7' : primary;
  ctx.fillRect(0, 0, size, size);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, size, size);

  // Subtle shading around face perimeter for sculpted blocky Roblox look
  const edge = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.18, size * 0.5, size * 0.5, size * 0.65);
  edge.addColorStop(0, 'rgba(255,255,255,0.08)');
  edge.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, size, size);

  if (faceStyle === 'cyclops_rune') {
    // Glowing rune monolith visor
    ctx.fillStyle = '#0b131a';
    ctx.fillRect(size * 0.16, size * 0.34, size * 0.68, size * 0.22);
    ctx.fillStyle = eyeColor;
    ctx.fillRect(size * 0.24, size * 0.39, size * 0.52, size * 0.12);
    ectx.fillStyle = emissive;
    ectx.fillRect(size * 0.24, size * 0.39, size * 0.52, size * 0.12);
    // Carved forehead chevron
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(size * 0.28, size * 0.24);
    ctx.lineTo(size * 0.5, size * 0.14);
    ctx.lineTo(size * 0.72, size * 0.24);
    ctx.stroke();
  } else if (faceStyle === 'cursed_skull') {
    // Dark sunken skull eye sockets + glowing emerald/violet pupils
    ctx.fillStyle = '#121218';
    ctx.fillRect(size * 0.18, size * 0.3, size * 0.22, size * 0.22);
    ctx.fillRect(size * 0.6, size * 0.3, size * 0.22, size * 0.22);
    ctx.fillStyle = eyeColor;
    ctx.fillRect(size * 0.25, size * 0.37, size * 0.09, size * 0.09);
    ctx.fillRect(size * 0.66, size * 0.37, size * 0.09, size * 0.09);
    ectx.fillStyle = emissive;
    ectx.fillRect(size * 0.23, size * 0.35, size * 0.12, size * 0.12);
    ectx.fillRect(size * 0.65, size * 0.35, size * 0.12, size * 0.12);
    // Nose cavity
    ctx.fillStyle = '#1a1a22';
    ctx.beginPath();
    ctx.moveTo(size * 0.5, size * 0.52);
    ctx.lineTo(size * 0.44, size * 0.64);
    ctx.lineTo(size * 0.56, size * 0.64);
    ctx.closePath();
    ctx.fill();
    // Grinning blocky skull teeth
    ctx.fillStyle = '#121218';
    ctx.fillRect(size * 0.22, size * 0.7, size * 0.56, size * 0.16);
    ctx.fillStyle = '#e7e1d3';
    for (let t = 0; t < 6; t++) {
      ctx.fillRect(size * (0.24 + t * 0.09), size * 0.72, size * 0.06, size * 0.12);
    }
  } else if (faceStyle === 'mech_optics') {
    ctx.fillStyle = '#111827';
    ctx.fillRect(size * 0.12, size * 0.28, size * 0.76, size * 0.26);
    ctx.fillStyle = eyeColor;
    ctx.fillRect(size * 0.18, size * 0.36, size * 0.24, size * 0.1);
    ctx.fillRect(size * 0.58, size * 0.36, size * 0.24, size * 0.1);
    ectx.fillStyle = emissive;
    ectx.fillRect(size * 0.18, size * 0.36, size * 0.24, size * 0.1);
    ectx.fillRect(size * 0.58, size * 0.36, size * 0.24, size * 0.1);
    // Mechanical grill mouth
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(size * 0.26, size * 0.66, size * 0.48, size * 0.18);
    ctx.fillStyle = secondary;
    for (let i = 0; i < 5; i++) {
      ctx.fillRect(size * (0.3 + i * 0.09), size * 0.68, size * 0.04, size * 0.14);
    }
  } else if (faceStyle === 'void_visage' || faceStyle === 'celestial_mask') {
    // Angular royal mask with piercing glowing eyes & forehead sigil
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 4;
    ctx.strokeRect(size * 0.12, size * 0.12, size * 0.76, size * 0.76);
    ctx.fillStyle = eyeColor;
    ectx.fillStyle = eyeColor;
    // Slanted glowing eyes
    for (const dir of [-1, 1]) {
      const cx = size * (0.5 + dir * 0.2);
      ctx.beginPath();
      ctx.moveTo(cx - dir * 24, size * 0.42);
      ctx.lineTo(cx + dir * 22, size * 0.34);
      ctx.lineTo(cx + dir * 16, size * 0.48);
      ctx.closePath();
      ctx.fill();
      ectx.beginPath();
      ectx.moveTo(cx - dir * 24, size * 0.42);
      ectx.lineTo(cx + dir * 22, size * 0.34);
      ectx.lineTo(cx + dir * 16, size * 0.48);
      ectx.closePath();
      ectx.fill();
    }
    // Forehead diamond crown sigil
    ectx.fillStyle = emissive;
    ectx.beginPath();
    ectx.moveTo(size * 0.5, size * 0.15);
    ectx.lineTo(size * 0.58, size * 0.26);
    ectx.lineTo(size * 0.5, size * 0.35);
    ectx.lineTo(size * 0.42, size * 0.26);
    ectx.closePath();
    ectx.fill();
  } else {
    // Fierce BROBLOX eyes + brow + snarling jagged jaw / beard / scar
    ctx.fillStyle = '#0e0e14';
    ctx.fillRect(size * 0.16, size * 0.3, size * 0.25, size * 0.18);
    ctx.fillRect(size * 0.59, size * 0.3, size * 0.25, size * 0.18);
    ctx.fillStyle = eyeColor;
    ctx.fillRect(size * 0.22, size * 0.34, size * 0.14, size * 0.1);
    ctx.fillRect(size * 0.64, size * 0.34, size * 0.14, size * 0.1);
    ectx.fillStyle = eyeColor;
    ectx.fillRect(size * 0.22, size * 0.34, size * 0.14, size * 0.1);
    ectx.fillRect(size * 0.64, size * 0.34, size * 0.14, size * 0.1);

    // Extra mutant eyes
    if (faceStyle === 'mutant_eyes') {
      ectx.fillStyle = emissive;
      ectx.fillRect(size * 0.44, size * 0.18, size * 0.12, size * 0.09);
      ctx.fillStyle = emissive;
      ctx.fillRect(size * 0.44, size * 0.18, size * 0.12, size * 0.09);
    }

    // Fierce angled brows
    ctx.strokeStyle = '#0a0a0e';
    ctx.lineWidth = Math.max(5, size * 0.045);
    ctx.beginPath();
    ctx.moveTo(size * 0.14, size * 0.24);
    ctx.lineTo(size * 0.44, size * 0.34);
    ctx.moveTo(size * 0.86, size * 0.24);
    ctx.lineTo(size * 0.56, size * 0.34);
    ctx.stroke();

    if (faceStyle === 'royal_beard') {
      ctx.fillStyle = '#1f1814';
      ctx.fillRect(size * 0.14, size * 0.62, size * 0.72, size * 0.32);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(size * 0.32, size * 0.67, size * 0.36, size * 0.07);
    } else {
      // Snarling jagged jaw
      ctx.fillStyle = faceStyle === 'magma_maw' ? '#3a0d05' : '#120c10';
      ctx.fillRect(size * 0.18, size * 0.64, size * 0.64, size * 0.22);
      if (faceStyle === 'magma_maw') {
        ectx.fillStyle = emissive;
        ectx.fillRect(size * 0.22, size * 0.68, size * 0.56, size * 0.14);
      }
      ctx.fillStyle = '#f8fafc';
      for (let t = 0; t < 6; t++) {
        const tx = size * (0.21 + t * 0.1);
        ctx.beginPath();
        ctx.moveTo(tx, size * 0.64);
        ctx.lineTo(tx + size * 0.045, size * 0.76);
        ctx.lineTo(tx + size * 0.09, size * 0.64);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Unique battle scar
    if (rand() > 0.35) {
      ctx.strokeStyle = 'rgba(220,70,70,0.65)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(size * 0.66, size * 0.18);
      ctx.lineTo(size * 0.78, size * 0.56);
      ctx.stroke();
    }
  }

  return { albedo, emissiveCanvas };
}

function drawWeaponTexture(
  bladeColor: string,
  glowColor: string,
  seed: number,
  size: number,
): { albedo: HTMLCanvasElement; emissiveCanvas: HTMLCanvasElement } {
  const rand = mulberry32(seed + 1337);
  const [albedo, ctx] = makeCanvas(size);
  const [emissiveCanvas, ectx] = makeCanvas(size);

  const grad = ctx.createLinearGradient(0, 0, size, 0);
  grad.addColorStop(0, '#1e293b');
  grad.addColorStop(0.5, bladeColor);
  grad.addColorStop(1, '#0f172a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, size, size);

  // Glowing forged center fuller & engraved runes
  ectx.fillStyle = glowColor;
  ectx.fillRect(size * 0.45, size * 0.08, size * 0.1, size * 0.84);
  ectx.fillRect(size * 0.04, 0, size * 0.06, size);
  ectx.fillRect(size * 0.9, 0, size * 0.06, size);

  // Battle nicks
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const y = rand() * size;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size * 0.35, y + (rand() - 0.5) * 18);
    ctx.stroke();
  }

  return { albedo, emissiveCanvas };
}

// LRU Cache so active boss spawns instantly while keeping mobile GPU memory strictly bounded
const materialCache = new Map<number, BossMaterialSet>();
const MAX_CACHED_BOSS_MATERIALS = 5;

export function getOrCreateBossMaterials(
  boss: BossDefinition,
  maxAnisotropy = 4,
  lowMemoryMode = false,
): BossMaterialSet {
  const existing = materialCache.get(boss.id);
  if (existing) {
    // Refresh LRU order
    materialCache.delete(boss.id);
    materialCache.set(boss.id, existing);
    return existing;
  }

  // Evict oldest boss textures when cache exceeds cap
  if (materialCache.size >= MAX_CACHED_BOSS_MATERIALS) {
    const oldestKey = materialCache.keys().next().value;
    if (oldestKey !== undefined) {
      const oldest = materialCache.get(oldestKey);
      oldest?.dispose();
      materialCache.delete(oldestKey);
    }
  }

  const bp = boss.blueprint;
  const pal = bp.palette;
  const mp = bp.materials;
  const texSize = lowMemoryMode ? 128 : 256;
  const textures: THREE.Texture[] = [];

  const bodyDraw = drawBodyTextures(bp.skinPattern, pal.primary, pal.secondary, pal.emissive, boss.id * 31, texSize);
  const bodyAlbedo = toColorTexture(bodyDraw.albedo, maxAnisotropy, 1);
  const bodyBump = toDataTexture(bodyDraw.bump, maxAnisotropy, 1);
  const bodyEmissive = toColorTexture(bodyDraw.emissiveCanvas, maxAnisotropy, 1);
  textures.push(bodyAlbedo, bodyBump, bodyEmissive);

  const armorDraw = drawArmorTexture(bp.armorStyle, pal.armor, pal.secondary, pal.emissive, boss.id * 53, texSize);
  const armorAlbedo = toColorTexture(armorDraw.albedo, maxAnisotropy, 1);
  const armorBump = toDataTexture(armorDraw.bump, maxAnisotropy, 1);
  const armorEmissive = toColorTexture(armorDraw.emissiveCanvas, maxAnisotropy, 1);
  textures.push(armorAlbedo, armorBump, armorEmissive);

  const clothCanvas = drawClothTexture(pal.cloth, pal.secondary, boss.id * 71, texSize);
  const clothAlbedo = toColorTexture(clothCanvas, maxAnisotropy, 1);
  textures.push(clothAlbedo);

  const faceDraw = drawFaceTextures(bp.faceStyle, pal.primary, pal.secondary, pal.eye, pal.emissive, boss.id * 97, texSize);
  const faceAlbedo = toColorTexture(faceDraw.albedo, maxAnisotropy, 1);
  const faceEmissive = toColorTexture(faceDraw.emissiveCanvas, maxAnisotropy, 1);
  textures.push(faceAlbedo, faceEmissive);

  const weaponDraw = drawWeaponTexture(pal.weaponBlade, pal.weaponGlow, boss.id * 113, texSize);
  const weaponAlbedo = toColorTexture(weaponDraw.albedo, maxAnisotropy, 1);
  const weaponEmissive = toColorTexture(weaponDraw.emissiveCanvas, maxAnisotropy, 1);
  textures.push(weaponAlbedo, weaponEmissive);

  const body = new THREE.MeshStandardMaterial({
    map: bodyAlbedo,
    bumpMap: bodyBump,
    bumpScale: 0.08,
    emissive: new THREE.Color(pal.emissive),
    emissiveMap: bodyEmissive,
    emissiveIntensity: mp.emissiveIntensity * 0.75,
    roughness: mp.roughness,
    metalness: mp.metalness,
  });

  const secondary = new THREE.MeshStandardMaterial({
    color: new THREE.Color(pal.secondary),
    roughness: Math.max(0.18, mp.roughness - 0.15),
    metalness: Math.min(0.92, mp.metalness + 0.35),
  });

  const face = new THREE.MeshStandardMaterial({
    map: faceAlbedo,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: faceEmissive,
    emissiveIntensity: 1.35,
    roughness: 0.42,
    metalness: 0.18,
  });

  const armor = new THREE.MeshPhysicalMaterial({
    map: armorAlbedo,
    bumpMap: armorBump,
    bumpScale: 0.1,
    emissive: new THREE.Color(pal.emissive),
    emissiveMap: armorEmissive,
    emissiveIntensity: mp.emissiveIntensity * 0.85,
    roughness: mp.armorRoughness,
    metalness: mp.armorMetalness,
    clearcoat: mp.clearcoat,
    clearcoatRoughness: 0.2,
  });

  const cloth = new THREE.MeshStandardMaterial({
    map: clothAlbedo,
    roughness: 0.84,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });

  const weaponBlade = new THREE.MeshPhysicalMaterial({
    map: weaponAlbedo,
    emissive: new THREE.Color(pal.weaponGlow),
    emissiveMap: weaponEmissive,
    emissiveIntensity: 1.25,
    roughness: 0.18,
    metalness: 0.9,
    clearcoat: 0.65,
  });

  const emissive = new THREE.MeshStandardMaterial({
    color: new THREE.Color(pal.emissive),
    emissive: new THREE.Color(pal.emissive),
    emissiveIntensity: mp.emissiveIntensity * 1.3,
    roughness: 0.2,
    metalness: 0.25,
  });

  const set: BossMaterialSet = {
    bossId: boss.id,
    body,
    secondary,
    face,
    armor,
    cloth,
    weaponBlade,
    emissive,
    textures,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      body.dispose();
      secondary.dispose();
      face.dispose();
      armor.dispose();
      cloth.dispose();
      weaponBlade.dispose();
      emissive.dispose();
    },
  };

  materialCache.set(boss.id, set);
  return set;
}

export function disposeAllBossMaterials(): void {
  for (const set of materialCache.values()) {
    set.dispose();
  }
  materialCache.clear();
}
