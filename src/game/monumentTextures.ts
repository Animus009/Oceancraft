import * as THREE from 'three';
import type { OceanMonumentKind } from './types';

export interface MonumentPBRMaterialSet {
  wall: THREE.MeshStandardMaterial;
  trim: THREE.MeshStandardMaterial;
  floor: THREE.MeshStandardMaterial;
  pillar: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  banner: THREE.MeshStandardMaterial;
  glow: THREE.MeshBasicMaterial;
  textures: THREE.Texture[];
}

function makeCanvas(size = 512): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function makePrng(seed: number): () => number {
  let s = (seed | 0) || 1;
  if (s < 0) s = -s;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function heightToNormalCanvas(heightCanvas: HTMLCanvasElement, strength = 3.2): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d')!.getImageData(0, 0, w, h).data;
  const [out, outCtx] = makeCanvas(w);
  const dst = outCtx.createImageData(w, h);
  const d = dst.data;

  const sample = (x: number, y: number) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * w + x) * 4;
      d[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  outCtx.putImageData(dst, 0, 0);
  return out;
}

function toTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(16, Math.max(4, anisotropy));
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

interface MasonryStyle {
  seed: number;
  basePalette: [string, string, string, string];
  mortarHex: string;
  highlightHex: string;
  veinHex?: string;
  mossHex?: string;
  emissiveHex?: string;
  rows: number;
  cols: number;
  pattern: 'ashlar' | 'fortress' | 'basalt' | 'ice' | 'sunstone' | 'gothic';
  normalStrength: number;
  baseRoughnessByte: number;
}

function createMonumentMasonryPBR(
  style: MasonryStyle,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
} {
  const S = 512;
  const [c, ctx] = makeCanvas(S);
  const [h, hctx] = makeCanvas(S);
  const [r, rctx] = makeCanvas(S);
  const hasEmissive = Boolean(style.emissiveHex);
  const [e, ectx] = hasEmissive ? makeCanvas(S) : [null, null];

  const rand = makePrng(style.seed);

  // Fill mortar / base backgrounds
  ctx.fillStyle = style.mortarHex;
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#202020';
  hctx.fillRect(0, 0, S, S);
  rctx.fillStyle = `rgb(${style.baseRoughnessByte},${style.baseRoughnessByte},${style.baseRoughnessByte})`;
  rctx.fillRect(0, 0, S, S);
  if (ectx) {
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, S, S);
  }

  const rowH = S / style.rows;
  const colW = S / style.cols;
  const mortar = style.pattern === 'basalt' ? 6 : style.pattern === 'ice' ? 4 : 5;

  // 1. Stone / Ice / Brick courses with beveled edges, mineral grain & weathering
  for (let row = 0; row < style.rows; row++) {
    const y0 = row * rowH;
    const offset = (row % 2) * (colW * 0.5);
    for (let col = -1; col <= style.cols; col++) {
      const x0 = col * colW + offset;
      const bx = x0 + mortar * 0.5;
      const by = y0 + mortar * 0.5;
      const bw = colW - mortar;
      const bh = rowH - mortar;

      const baseHex = style.basePalette[Math.floor(rand() * style.basePalette.length)];
      const nextHex = style.basePalette[Math.floor(rand() * style.basePalette.length)];
      const grad = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
      grad.addColorStop(0, baseHex);
      grad.addColorStop(1, nextHex);
      ctx.fillStyle = grad;
      ctx.fillRect(bx, by, bw, bh);

      // Raised block face height + beveled top/left sunlit edge
      const blockH = 148 + Math.floor(rand() * 52);
      hctx.fillStyle = `rgb(${blockH},${blockH},${blockH})`;
      hctx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);

      ctx.fillStyle = style.highlightHex;
      ctx.globalAlpha = style.pattern === 'ice' ? 0.34 : 0.16;
      ctx.fillRect(bx, by, bw, 4);
      ctx.fillRect(bx, by, 3, bh);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(bx, by + bh - 4, bw, 4);
      ctx.fillRect(bx + bw - 3, by, 3, bh);
      ctx.globalAlpha = 1;

      const blockR = Math.max(40, Math.min(245, style.baseRoughnessByte + Math.floor((rand() - 0.5) * 44)));
      rctx.fillStyle = `rgb(${blockR},${blockR},${blockR})`;
      rctx.fillRect(bx, by, bw, bh);

      // Pattern-specific carved architectural reliefs inside blocks
      if (style.pattern === 'ashlar') {
        // Carved prismarine inner border frame + sea-rune glyph on accent blocks
        ctx.strokeStyle = 'rgba(114, 239, 221, 0.22)';
        ctx.lineWidth = 2;
        ctx.strokeRect(bx + 7, by + 7, bw - 14, bh - 14);
        hctx.strokeStyle = '#606060';
        hctx.lineWidth = 2;
        hctx.strokeRect(bx + 7, by + 7, bw - 14, bh - 14);
        if (ectx && (row + col) % 3 === 0) {
          ectx.strokeStyle = style.emissiveHex!;
          ectx.lineWidth = 2.5;
          ectx.strokeRect(bx + 10, by + 10, bw - 20, bh - 20);
        }
      } else if (style.pattern === 'fortress') {
        // Riveted iron corner plates & weathered cannon-scorch streaks
        if ((row + col) % 4 === 0) {
          ctx.fillStyle = 'rgba(28,22,18,0.34)';
          ctx.fillRect(bx + 4, by + 4, bw - 8, 6);
          for (const rx of [bx + 12, bx + bw - 12]) {
            ctx.fillStyle = '#383f47';
            ctx.beginPath();
            ctx.arc(rx, by + bh * 0.5, 4.5, 0, Math.PI * 2);
            ctx.fill();
            hctx.fillStyle = '#f0f0f0';
            hctx.beginPath();
            hctx.arc(rx, by + bh * 0.5, 4.5, 0, Math.PI * 2);
            hctx.fill();
          }
        }
      } else if (style.pattern === 'sunstone') {
        // Classical Mediterranean incised border & golden sun-ray inlay every 2nd course
        ctx.strokeStyle = 'rgba(244, 192, 99, 0.36)';
        ctx.lineWidth = 2;
        ctx.strokeRect(bx + 6, by + 6, bw - 12, bh - 12);
        if (row % 2 === 0 && (col & 1) === 0) {
          const cx = bx + bw * 0.5;
          const cy = by + bh * 0.5;
          ctx.strokeStyle = 'rgba(255, 214, 102, 0.55)';
          ctx.beginPath();
          ctx.arc(cx, cy, Math.min(bw, bh) * 0.22, 0, Math.PI * 2);
          ctx.stroke();
          if (ectx) {
            ectx.strokeStyle = style.emissiveHex!;
            ectx.lineWidth = 2;
            ectx.beginPath();
            ectx.arc(cx, cy, Math.min(bw, bh) * 0.22, 0, Math.PI * 2);
            ectx.stroke();
          }
        }
      } else if (style.pattern === 'gothic') {
        // Pointed gothic lancet arch tracery carved into tall stone courses
        const cx = bx + bw * 0.5;
        ctx.strokeStyle = 'rgba(168, 85, 247, 0.35)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(bx + 8, by + bh - 6);
        ctx.lineTo(bx + 8, by + bh * 0.42);
        ctx.quadraticCurveTo(bx + 8, by + 8, cx, by + 6);
        ctx.quadraticCurveTo(bx + bw - 8, by + 8, bx + bw - 8, by + bh * 0.42);
        ctx.lineTo(bx + bw - 8, by + bh - 6);
        ctx.stroke();

        hctx.strokeStyle = '#505050';
        hctx.lineWidth = 3;
        hctx.stroke();
        if (ectx && (row + col) % 2 === 0) {
          ectx.strokeStyle = style.emissiveHex!;
          ectx.lineWidth = 2;
          ectx.beginPath();
          ectx.moveTo(cx, by + 12);
          ectx.lineTo(cx, by + bh - 12);
          ectx.stroke();
        }
      } else if (style.pattern === 'ice') {
        // Crystalline diagonal refraction facets inside glacial blocks
        ctx.fillStyle = 'rgba(218, 246, 255, 0.24)';
        ctx.beginPath();
        ctx.moveTo(bx + 2, by + 2);
        ctx.lineTo(bx + bw * 0.65, by + 2);
        ctx.lineTo(bx + bw * 0.28, by + bh - 2);
        ctx.lineTo(bx + 2, by + bh - 2);
        ctx.closePath();
        ctx.fill();
        if (ectx && (row + col) % 3 === 0) {
          ectx.strokeStyle = style.emissiveHex!;
          ectx.lineWidth = 1.8;
          ectx.beginPath();
          ectx.moveTo(bx + bw * 0.2, by + bh * 0.5);
          ectx.lineTo(bx + bw * 0.8, by + bh * 0.5);
          ectx.moveTo(bx + bw * 0.5, by + bh * 0.2);
          ectx.lineTo(bx + bw * 0.5, by + bh * 0.8);
          ectx.stroke();
        }
      }
    }
  }

  // 2. Fine stone mineral speckle, chiseling pits & surface micro-relief
  for (let i = 0; i < 2400; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const rad = 1 + rand() * 3.8;
    const bright = rand() > 0.5;
    ctx.fillStyle = bright ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.11)';
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();

    const hv = bright ? 175 : 88;
    hctx.fillStyle = `rgba(${hv},${hv},${hv},0.28)`;
    hctx.beginPath();
    hctx.arc(x, y, rad * 0.85, 0, Math.PI * 2);
    hctx.fill();
  }

  // 3. Cracks, glowing magma / coral veins, or sea-moss weathering
  const crackCount = style.pattern === 'basalt' ? 28 : 18;
  for (let k = 0; k < crackCount; k++) {
    let cx = rand() * S;
    let cy = rand() * S;
    const glowingVein = Boolean(style.veinHex && (style.pattern === 'basalt' || k % 3 === 0));
    ctx.strokeStyle = glowingVein ? style.veinHex! : 'rgba(12,14,18,0.45)';
    ctx.lineWidth = glowingVein ? 2.6 : 1.5;
    hctx.strokeStyle = '#121212';
    hctx.lineWidth = 3;

    ctx.beginPath();
    hctx.beginPath();
    if (ectx && glowingVein) {
      ectx.strokeStyle = style.emissiveHex!;
      ectx.lineWidth = 2.8;
      ectx.beginPath();
      ectx.moveTo(cx, cy);
    }
    ctx.moveTo(cx, cy);
    hctx.moveTo(cx, cy);
    for (let step = 0; step < 6; step++) {
      cx += (rand() - 0.5) * 62;
      cy += (rand() - 0.5) * 62;
      ctx.lineTo(cx, cy);
      hctx.lineTo(cx, cy);
      if (ectx && glowingVein) ectx.lineTo(cx, cy);
    }
    ctx.stroke();
    hctx.stroke();
    if (ectx && glowingVein) ectx.stroke();
  }

  if (style.mossHex) {
    for (let m = 0; m < 44; m++) {
      const mx = rand() * S;
      const my = rand() * S;
      const mr = 8 + rand() * 22;
      ctx.fillStyle = style.mossHex;
      ctx.globalAlpha = 0.24 + rand() * 0.2;
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
      rctx.fillStyle = '#e8e8e8';
      rctx.beginPath();
      rctx.arc(mx, my, mr, 0, Math.PI * 2);
      rctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  return {
    map: toTexture(c, true, repeatX, repeatY, anisotropy),
    normalMap: toTexture(heightToNormalCanvas(h, style.normalStrength), false, repeatX, repeatY, anisotropy),
    roughnessMap: toTexture(r, false, repeatX, repeatY, anisotropy),
    emissiveMap: e ? toTexture(e, true, repeatX, repeatY, anisotropy) : undefined,
  };
}

function createMonumentFloorMosaicPBR(
  primaryHex: string,
  secondaryHex: string,
  inlayHex: string,
  seed: number,
  roughByte: number,
  anisotropy: number,
): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const S = 512;
  const [c, ctx] = makeCanvas(S);
  const [h, hctx] = makeCanvas(S);
  const [r, rctx] = makeCanvas(S);
  const [e, ectx] = makeCanvas(S);
  const rand = makePrng(seed + 711);

  ctx.fillStyle = secondaryHex;
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#303030';
  hctx.fillRect(0, 0, S, S);
  rctx.fillStyle = `rgb(${roughByte},${roughByte},${roughByte})`;
  rctx.fillRect(0, 0, S, S);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, S, S);

  const tiles = 4;
  const tw = S / tiles;
  for (let ty = 0; ty < tiles; ty++) {
    for (let tx = 0; tx < tiles; tx++) {
      const x0 = tx * tw + 4;
      const y0 = ty * tw + 4;
      const w = tw - 8;
      const checker = (tx + ty) % 2 === 0;
      ctx.fillStyle = checker ? primaryHex : secondaryHex;
      ctx.fillRect(x0, y0, w, w);

      // Subtle inner mosaic frame
      ctx.strokeStyle = inlayHex;
      ctx.globalAlpha = checker ? 0.45 : 0.25;
      ctx.lineWidth = 3;
      ctx.strokeRect(x0 + 10, y0 + 10, w - 20, w - 20);
      ctx.globalAlpha = 1;

      hctx.fillStyle = checker ? '#b8b8b8' : '#a4a4a4';
      hctx.fillRect(x0 + 2, y0 + 2, w - 4, w - 4);
      hctx.strokeStyle = '#525252';
      hctx.lineWidth = 3;
      hctx.strokeRect(x0 + 10, y0 + 10, w - 20, w - 20);

      // Center geometric diamond medallion
      const cx = x0 + w * 0.5;
      const cy = y0 + w * 0.5;
      const dr = w * 0.16;
      ctx.fillStyle = inlayHex;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.moveTo(cx, cy - dr);
      ctx.lineTo(cx + dr, cy);
      ctx.lineTo(cx, cy + dr);
      ctx.lineTo(cx - dr, cy);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;

      if (checker) {
        ectx.strokeStyle = inlayHex;
        ectx.lineWidth = 2.5;
        ectx.beginPath();
        ectx.moveTo(cx, cy - dr);
        ectx.lineTo(cx + dr, cy);
        ectx.lineTo(cx, cy + dr);
        ectx.lineTo(cx - dr, cy);
        ectx.closePath();
        ectx.stroke();
      }
    }
  }

  // Stone grain speckles across flagstones
  for (let i = 0; i < 1600; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const rad = 1 + rand() * 3.2;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    map: toTexture(c, true, 5, 5, anisotropy),
    normalMap: toTexture(heightToNormalCanvas(h, 3.0), false, 5, 5, anisotropy),
    roughnessMap: toTexture(r, false, 5, 5, anisotropy),
    emissiveMap: toTexture(e, true, 5, 5, anisotropy),
  };
}

function createFlutedPillarPBR(
  baseHex: string,
  grooveHex: string,
  bandHex: string,
  anisotropy: number,
): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } {
  const S = 512;
  const [c, ctx] = makeCanvas(S);
  const [h, hctx] = makeCanvas(S);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#909090';
  hctx.fillRect(0, 0, S, S);

  // Vertical architectural fluting grooves
  const flutes = 16;
  const fw = S / flutes;
  for (let i = 0; i < flutes; i++) {
    const x = i * fw;
    const fg = ctx.createLinearGradient(x, 0, x + fw, 0);
    fg.addColorStop(0, grooveHex);
    fg.addColorStop(0.25, baseHex);
    fg.addColorStop(0.55, 'rgba(255,255,255,0.12)');
    fg.addColorStop(0.85, baseHex);
    fg.addColorStop(1, grooveHex);
    ctx.fillStyle = fg;
    ctx.fillRect(x, 0, fw, S);

    const hg = hctx.createLinearGradient(x, 0, x + fw, 0);
    hg.addColorStop(0, '#2c2c2c');
    hg.addColorStop(0.5, '#d8d8d8');
    hg.addColorStop(1, '#2c2c2c');
    hctx.fillStyle = hg;
    hctx.fillRect(x, 0, fw, S);
  }

  // Carved horizontal collar bands with ornate relief rings
  for (const by of [36, 240, 444]) {
    ctx.fillStyle = bandHex;
    ctx.fillRect(0, by, S, 26);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0, by, S, 4);
    ctx.fillRect(0, by + 22, S, 4);

    hctx.fillStyle = '#f2f2f2';
    hctx.fillRect(0, by + 3, S, 20);
  }

  return {
    map: toTexture(c, true, 1, 2, anisotropy),
    normalMap: toTexture(heightToNormalCanvas(h, 3.4), false, 1, 2, anisotropy),
  };
}

function createMonumentBannerTexture(kind: OceanMonumentKind, bgHex: string, emblemHex: string, anisotropy: number): THREE.CanvasTexture {
  const S = 256;
  const [c, ctx] = makeCanvas(S);

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, S, S);

  // Woven tapestry threads
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1;
  for (let i = 0; i < S; i += 6) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, S); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(S, i); ctx.stroke();
  }

  // Ornate border
  ctx.strokeStyle = emblemHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, S - 28, S - 28);

  // Monument heraldic crest in center
  ctx.fillStyle = emblemHex;
  ctx.strokeStyle = emblemHex;
  ctx.lineWidth = 8;
  ctx.save();
  ctx.translate(128, 128);
  if (kind === 'pirate_fortress') {
    // Crossed cutlasses & skull crest
    ctx.beginPath();
    ctx.moveTo(-54, -50); ctx.lineTo(54, 50);
    ctx.moveTo(54, -50); ctx.lineTo(-54, 50);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -10, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-18, 14, 36, 20);
    ctx.fillStyle = bgHex;
    ctx.beginPath();
    ctx.arc(-12, -12, 8, 0, Math.PI * 2);
    ctx.arc(12, -12, 8, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'sky_lighthouse') {
    // Radiant 8-pointed Sun Emblem
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 38, Math.sin(a) * 38);
      ctx.lineTo(Math.cos(a) * 74, Math.sin(a) * 74);
      ctx.stroke();
    }
  } else if (kind === 'sunken_citadel') {
    // Ancient Trident Sigil
    ctx.beginPath();
    ctx.moveTo(0, 70); ctx.lineTo(0, -68);
    ctx.moveTo(-40, -18); ctx.lineTo(-40, -56);
    ctx.moveTo(40, -18); ctx.lineTo(40, -56);
    ctx.moveTo(-40, -18); ctx.quadraticCurveTo(0, 6, 40, -18);
    ctx.stroke();
  } else if (kind === 'obsidian_sanctum') {
    // Volcanic Flame Diamond
    ctx.beginPath();
    ctx.moveTo(0, -72); ctx.lineTo(46, 0); ctx.lineTo(0, 72); ctx.lineTo(-46, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -40); ctx.lineTo(22, 10); ctx.lineTo(0, 44); ctx.lineTo(-22, 10);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'glacier_vault') {
    // 6-branch Nordic Frost Star
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 68, Math.sin(a) * 68);
      ctx.stroke();
    }
  } else {
    // Abyssal Cathedral Gothic Rose Sigil
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 40, Math.sin(a) * 40, 12, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();

  return toTexture(c, true, 1, 1, anisotropy);
}

const monumentMatCache = new Map<OceanMonumentKind, MonumentPBRMaterialSet>();

const KIND_STYLES: Record<
  OceanMonumentKind,
  {
    wall: MasonryStyle;
    trimHex: string;
    trimGroove: string;
    floorPrimary: string;
    floorSecondary: string;
    floorInlay: string;
    pillarBase: string;
    pillarGroove: string;
    pillarBand: string;
    accentHex: number;
    glowHex: number;
    bannerBg: string;
    bannerEmblem: string;
    wallRough: number;
    wallMetal: number;
    floorRough: number;
  }
> = {
  sunken_citadel: {
    wall: {
      seed: 1011,
      basePalette: ['#235a64', '#2a6b75', '#1d4c57', '#2f7882'],
      mortarHex: '#0f2b33',
      highlightHex: '#89f0e4',
      mossHex: '#2c6b45',
      emissiveHex: '#2ec4b6',
      rows: 6,
      cols: 4,
      pattern: 'ashlar',
      normalStrength: 3.4,
      baseRoughnessByte: 175,
    },
    trimHex: '#173842',
    trimGroove: '#0b2026',
    floorPrimary: '#2f6f7a',
    floorSecondary: '#1c4752',
    floorInlay: '#5ce1d6',
    pillarBase: '#27616c',
    pillarGroove: '#112e36',
    pillarBand: '#4adbc8',
    accentHex: 0x2ec4b6,
    glowHex: 0x72efdd,
    bannerBg: '#10343e',
    bannerEmblem: '#72efdd',
    wallRough: 0.72,
    wallMetal: 0.14,
    floorRough: 0.62,
  },
  pirate_fortress: {
    wall: {
      seed: 2022,
      basePalette: ['#6c5844', '#5c4937', '#78634d', '#504031'],
      mortarHex: '#271e17',
      highlightHex: '#cbb396',
      mossHex: '#3f5732',
      rows: 8,
      cols: 5,
      pattern: 'fortress',
      normalStrength: 3.8,
      baseRoughnessByte: 205,
    },
    trimHex: '#3a2b1f',
    trimGroove: '#1e150e',
    floorPrimary: '#5e442c',
    floorSecondary: '#473320',
    floorInlay: '#d4a359',
    pillarBase: '#4c3a2c',
    pillarGroove: '#231912',
    pillarBand: '#7a5230',
    accentHex: 0xd9483b,
    glowHex: 0xff9f1c,
    bannerBg: '#6e161b',
    bannerEmblem: '#f4e4c1',
    wallRough: 0.84,
    wallMetal: 0.16,
    floorRough: 0.78,
  },
  obsidian_sanctum: {
    wall: {
      seed: 3033,
      basePalette: ['#231b24', '#2c212b', '#1b151d', '#33242b'],
      mortarHex: '#0d090e',
      highlightHex: '#6c5064',
      veinHex: '#ff5a1f',
      emissiveHex: '#ff6d00',
      rows: 6,
      cols: 5,
      pattern: 'basalt',
      normalStrength: 4.2,
      baseRoughnessByte: 155,
    },
    trimHex: '#341e22',
    trimGroove: '#150b0e',
    floorPrimary: '#2a2026',
    floorSecondary: '#1a1418',
    floorInlay: '#ff6b1a',
    pillarBase: '#271d24',
    pillarGroove: '#100a0f',
    pillarBand: '#ff5a1f',
    accentHex: 0xff5a1f,
    glowHex: 0xffb703,
    bannerBg: '#261114',
    bannerEmblem: '#ffb703',
    wallRough: 0.62,
    wallMetal: 0.24,
    floorRough: 0.58,
  },
  glacier_vault: {
    wall: {
      seed: 4044,
      basePalette: ['#5c8eb0', '#6fa4c6', '#4a7a9c', '#7fb6d6'],
      mortarHex: '#23425c',
      highlightHex: '#e6f8ff',
      emissiveHex: '#90e0ef',
      rows: 5,
      cols: 4,
      pattern: 'ice',
      normalStrength: 2.8,
      baseRoughnessByte: 95,
    },
    trimHex: '#2b4d69',
    trimGroove: '#162c40',
    floorPrimary: '#7ab2d4',
    floorSecondary: '#4d7ea1',
    floorInlay: '#caf0f8',
    pillarBase: '#588cb0',
    pillarGroove: '#264966',
    pillarBand: '#a9e4f5',
    accentHex: 0x74c7ec,
    glowHex: 0xcaf0f8,
    bannerBg: '#1b3d59',
    bannerEmblem: '#caf0f8',
    wallRough: 0.3,
    wallMetal: 0.16,
    floorRough: 0.24,
  },
  sky_lighthouse: {
    wall: {
      seed: 5055,
      basePalette: ['#d5c4a7', '#c7b494', '#dfd0b6', '#bba685'],
      mortarHex: '#7d694c',
      highlightHex: '#fff8e8',
      emissiveHex: '#f4c063',
      rows: 6,
      cols: 4,
      pattern: 'sunstone',
      normalStrength: 3.1,
      baseRoughnessByte: 170,
    },
    trimHex: '#8d7453',
    trimGroove: '#52412b',
    floorPrimary: '#e2d4bc',
    floorSecondary: '#b89f78',
    floorInlay: '#f4c063',
    pillarBase: '#d9cab0',
    pillarGroove: '#8a7555',
    pillarBand: '#e9b949',
    accentHex: 0xf4c063,
    glowHex: 0xfff3b0,
    bannerBg: '#1b4965',
    bannerEmblem: '#ffd166',
    wallRough: 0.66,
    wallMetal: 0.2,
    floorRough: 0.48,
  },
  abyssal_cathedral: {
    wall: {
      seed: 6066,
      basePalette: ['#34284f', '#2a2042', '#3f305e', '#231a38'],
      mortarHex: '#130e21',
      highlightHex: '#8f72bd',
      veinHex: '#5eead4',
      emissiveHex: '#a855f7',
      rows: 5,
      cols: 4,
      pattern: 'gothic',
      normalStrength: 3.6,
      baseRoughnessByte: 180,
    },
    trimHex: '#1d1633',
    trimGroove: '#0e0a1c',
    floorPrimary: '#362a54',
    floorSecondary: '#221a38',
    floorInlay: '#5eead4',
    pillarBase: '#2f244a',
    pillarGroove: '#150f26',
    pillarBand: '#a855f7',
    accentHex: 0xa855f7,
    glowHex: 0x5eead4,
    bannerBg: '#1e1233',
    bannerEmblem: '#5eead4',
    wallRough: 0.72,
    wallMetal: 0.18,
    floorRough: 0.6,
  },
};

export function getMonumentPBRMaterials(kind: OceanMonumentKind, anisotropy = 8): MonumentPBRMaterialSet {
  const cached = monumentMatCache.get(kind);
  if (cached) return cached;

  const cfg = KIND_STYLES[kind];
  const textures: THREE.Texture[] = [];

  // Headless Node verification fallback (no DOM Canvas)
  if (typeof document === 'undefined') {
    const fallback: MonumentPBRMaterialSet = {
      wall: new THREE.MeshStandardMaterial({ color: cfg.wall.basePalette[0], roughness: cfg.wallRough, metalness: cfg.wallMetal }),
      trim: new THREE.MeshStandardMaterial({ color: cfg.trimHex, roughness: 0.65, metalness: 0.22 }),
      floor: new THREE.MeshStandardMaterial({ color: cfg.floorPrimary, roughness: cfg.floorRough, metalness: 0.12 }),
      pillar: new THREE.MeshStandardMaterial({ color: cfg.pillarBase, roughness: 0.58, metalness: 0.2 }),
      accent: new THREE.MeshStandardMaterial({
        color: cfg.accentHex,
        roughness: 0.34,
        metalness: 0.45,
        emissive: new THREE.Color(cfg.accentHex),
        emissiveIntensity: 0.24,
      }),
      banner: new THREE.MeshStandardMaterial({ color: cfg.bannerBg, roughness: 0.85, side: THREE.DoubleSide }),
      glow: new THREE.MeshBasicMaterial({ color: cfg.glowHex }),
      textures,
    };
    monumentMatCache.set(kind, fallback);
    return fallback;
  }

  const wallPbr = createMonumentMasonryPBR(cfg.wall, 3, 2, anisotropy);
  textures.push(wallPbr.map, wallPbr.normalMap, wallPbr.roughnessMap);
  if (wallPbr.emissiveMap) textures.push(wallPbr.emissiveMap);

  const trimPbr = createMonumentMasonryPBR(
    {
      ...cfg.wall,
      seed: cfg.wall.seed + 99,
      basePalette: [cfg.trimHex, cfg.trimGroove, cfg.trimHex, cfg.pillarBase],
      rows: 4,
      cols: 6,
      emissiveHex: undefined,
      veinHex: undefined,
    },
    3,
    1,
    anisotropy,
  );
  textures.push(trimPbr.map, trimPbr.normalMap, trimPbr.roughnessMap);

  const floorPbr = createMonumentFloorMosaicPBR(
    cfg.floorPrimary,
    cfg.floorSecondary,
    cfg.floorInlay,
    cfg.wall.seed,
    Math.round(cfg.floorRough * 255),
    anisotropy,
  );
  textures.push(floorPbr.map, floorPbr.normalMap, floorPbr.roughnessMap, floorPbr.emissiveMap);

  const pillarPbr = createFlutedPillarPBR(cfg.pillarBase, cfg.pillarGroove, cfg.pillarBand, anisotropy);
  textures.push(pillarPbr.map, pillarPbr.normalMap);

  const bannerTex = createMonumentBannerTexture(kind, cfg.bannerBg, cfg.bannerEmblem, anisotropy);
  textures.push(bannerTex);

  const wall = new THREE.MeshStandardMaterial({
    map: wallPbr.map,
    normalMap: wallPbr.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: wallPbr.roughnessMap,
    roughness: cfg.wallRough,
    metalness: cfg.wallMetal,
    ...(wallPbr.emissiveMap
      ? {
          emissive: new THREE.Color(cfg.wall.emissiveHex!),
          emissiveMap: wallPbr.emissiveMap,
          emissiveIntensity: kind === 'obsidian_sanctum' ? 0.95 : 0.42,
        }
      : {}),
  });

  const trim = new THREE.MeshStandardMaterial({
    map: trimPbr.map,
    normalMap: trimPbr.normalMap,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: trimPbr.roughnessMap,
    roughness: 0.64,
    metalness: kind === 'pirate_fortress' || kind === 'sky_lighthouse' ? 0.36 : 0.18,
  });

  const floor = new THREE.MeshStandardMaterial({
    map: floorPbr.map,
    normalMap: floorPbr.normalMap,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: floorPbr.roughnessMap,
    roughness: cfg.floorRough,
    metalness: kind === 'glacier_vault' ? 0.18 : 0.1,
    emissive: new THREE.Color(cfg.floorInlay),
    emissiveMap: floorPbr.emissiveMap,
    emissiveIntensity: kind === 'obsidian_sanctum' ? 0.68 : 0.3,
  });

  const pillar = new THREE.MeshStandardMaterial({
    map: pillarPbr.map,
    normalMap: pillarPbr.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughness: kind === 'glacier_vault' ? 0.28 : 0.56,
    metalness: kind === 'sky_lighthouse' ? 0.32 : 0.22,
  });

  const accent = new THREE.MeshStandardMaterial({
    map: pillarPbr.map,
    normalMap: pillarPbr.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    color: cfg.accentHex,
    roughness: 0.3,
    metalness: 0.58,
    emissive: new THREE.Color(cfg.accentHex),
    emissiveIntensity: 0.32,
  });

  const banner = new THREE.MeshStandardMaterial({
    map: bannerTex,
    roughness: 0.85,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  const glow = new THREE.MeshBasicMaterial({
    color: cfg.glowHex,
  });

  const set: MonumentPBRMaterialSet = {
    wall,
    trim,
    floor,
    pillar,
    accent,
    banner,
    glow,
    textures,
  };
  monumentMatCache.set(kind, set);
  return set;
}
