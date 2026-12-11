import * as THREE from 'three';
import { RAFT_THEME_MAP } from './data';
import type { RaftThemeId } from './types';

export interface ProceduralMaterialBank {
  raftPlank: THREE.MeshStandardMaterial;
  darkWood: THREE.MeshStandardMaterial;
  paintedTrim: THREE.MeshStandardMaterial;
  ironDeck: THREE.MeshStandardMaterial;
  flagBanner: THREE.MeshStandardMaterial;
  hammockFabric: THREE.MeshStandardMaterial;
  pirateHull: THREE.MeshStandardMaterial;
  barrelWood: THREE.MeshStandardMaterial;
  rope: THREE.MeshStandardMaterial;
  iron: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  sailCloth: THREE.MeshStandardMaterial;
  pirateSail: THREE.MeshStandardMaterial;
  sand: THREE.MeshStandardMaterial;
  grass: THREE.MeshStandardMaterial;
  rock: THREE.MeshStandardMaterial;
  volcanicRock: THREE.MeshStandardMaterial;
  snow: THREE.MeshStandardMaterial;
  palmBark: THREE.MeshStandardMaterial;
  palmLeaf: THREE.MeshStandardMaterial;
  fernLeaf: THREE.MeshStandardMaterial;
  grassBlade: THREE.MeshStandardMaterial;
  bushLeaf: THREE.MeshStandardMaterial;
  kelpLeaf: THREE.MeshStandardMaterial;
  islandTerrain: THREE.MeshStandardMaterial;
  soil: THREE.MeshStandardMaterial;
  crateWood: THREE.MeshStandardMaterial;
  roofShingle: THREE.MeshStandardMaterial;
  stoneBrick: THREE.MeshStandardMaterial;
  verdigrisCopper: THREE.MeshStandardMaterial;
  blueprintPaper: THREE.MeshStandardMaterial;
  freshWater: THREE.MeshStandardMaterial;
  coconutHusk: THREE.MeshStandardMaterial;
  splinterWood: THREE.MeshStandardMaterial;
  turtleShell: THREE.MeshStandardMaterial;
  crabShell: THREE.MeshStandardMaterial;
  sharkSkinMap: THREE.CanvasTexture;
  sharkSkinNormal: THREE.CanvasTexture;
  animalFurMap: THREE.CanvasTexture;
  animalFurNormal: THREE.CanvasTexture;
  clothWeaveMap: THREE.CanvasTexture;
  clothWeaveNormal: THREE.CanvasTexture;
  leather: THREE.MeshStandardMaterial;
  skinNormal: THREE.CanvasTexture;
  getFaceTexture: (skinHex: string, isPirate?: boolean, hairHex?: string) => THREE.CanvasTexture;
  textures: THREE.Texture[];
  applyRaftTheme: (themeId: RaftThemeId) => void;
  dispose: () => void;
}

function makeCanvas(size = 512): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
  clampEdge = false,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = clampEdge ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clampEdge ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(16, anisotropy);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a crisp tangent-space RGB Normal Map from a grayscale height canvas using a Sobel filter.
 */
function heightCanvasToNormalCanvas(heightCanvas: HTMLCanvasElement, strength = 2.6): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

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

function createWoodPlanksPBR(
  palette: [string, string, string],
  grainHex: string,
  seamHex: string,
  planks = 5,
  anisotropy = 8,
): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const S = 512;
  const [c, ctx] = makeCanvas(S);
  const [h, hctx] = makeCanvas(S);
  const [r, rctx] = makeCanvas(S);

  hctx.fillStyle = '#9a9a9a';
  hctx.fillRect(0, 0, S, S);
  rctx.fillStyle = '#b8b8b8';
  rctx.fillRect(0, 0, S, S);

  let seed = planks * 977 + palette[0].charCodeAt(1) * 53;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const plankH = S / planks;
  for (let i = 0; i < planks; i++) {
    const y0 = i * plankH;
    // Rich per-plank warm/cool tint variation
    const grad = ctx.createLinearGradient(0, y0, S, y0 + plankH);
    grad.addColorStop(0, palette[i % palette.length]);
    grad.addColorStop(0.55, palette[(i + 1) % palette.length]);
    grad.addColorStop(1, palette[(i + 2) % palette.length]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, y0, S, plankH);

    // Subtle damp salt-weathered variation in roughness
    rctx.fillStyle = `rgb(${165 + Math.floor(rand() * 35)},${165 + Math.floor(rand() * 35)},${165 + Math.floor(rand() * 35)})`;
    rctx.fillRect(0, y0, S, plankH);

    // Organic knot whorls (1-2 per plank)
    const knots = 1 + (i % 2);
    const knotCoords: Array<[number, number, number]> = [];
    for (let k = 0; k < knots; k++) {
      const kx = 64 + rand() * (S - 128);
      const ky = y0 + 18 + rand() * (plankH - 36);
      const kr = 8 + rand() * 9;
      knotCoords.push([kx, ky, kr]);

      for (let ring = 4; ring >= 1; ring--) {
        ctx.strokeStyle = grainHex;
        ctx.globalAlpha = 0.28 + (4 - ring) * 0.1;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(kx, ky, kr * (ring * 0.55), kr * (ring * 0.24), 0, 0, Math.PI * 2);
        ctx.stroke();

        hctx.strokeStyle = ring === 1 ? '#555555' : '#858585';
        hctx.lineWidth = 2;
        hctx.beginPath();
        hctx.ellipse(kx, ky, kr * (ring * 0.5), kr * (ring * 0.22), 0, 0, Math.PI * 2);
        hctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // Fine flowing wood grain fibers bending around knots
    for (let g = 0; g < 54; g++) {
      const gyBase = y0 + 4 + ((g + rand() * 0.6) / 54) * (plankH - 8);
      ctx.strokeStyle = g % 5 === 0 ? 'rgba(255,244,216,0.16)' : grainHex;
      ctx.globalAlpha = g % 5 === 0 ? 0.2 : 0.12 + rand() * 0.16;
      ctx.lineWidth = 1 + (g % 3 === 0 ? 1.2 : 0.6);

      hctx.strokeStyle = g % 2 === 0 ? '#787878' : '#b2b2b2';
      hctx.globalAlpha = 0.28;
      hctx.lineWidth = 1.2;

      ctx.beginPath();
      hctx.beginPath();
      for (let x = 0; x <= S; x += 16) {
        let dy = Math.sin(x * 0.025 + i * 1.9 + g * 0.4) * 2.2;
        for (const [kx, ky, kr] of knotCoords) {
          const distX = x - kx;
          const distY = gyBase - ky;
          const d2 = distX * distX + distY * distY * 4;
          if (d2 < kr * kr * 12) {
            dy += Math.sign(distY || 1) * Math.exp(-d2 / (kr * kr * 4)) * kr * 0.48;
          }
        }
        const py = Math.max(y0 + 3, Math.min(y0 + plankH - 3, gyBase + dy));
        if (x === 0) {
          ctx.moveTo(x, py);
          hctx.moveTo(x, py);
        } else {
          ctx.lineTo(x, py);
          hctx.lineTo(x, py);
        }
      }
      ctx.stroke();
      hctx.stroke();
    }
    ctx.globalAlpha = 1;
    hctx.globalAlpha = 1;

    // Beveled horizontal plank groove + sunlit top lip
    ctx.fillStyle = seamHex;
    ctx.fillRect(0, y0, S, 5);
    ctx.fillStyle = 'rgba(255,246,222,0.22)';
    ctx.fillRect(0, y0 + 5, S, 3);
    ctx.fillStyle = 'rgba(24,12,4,0.25)';
    ctx.fillRect(0, y0 + plankH - 3, S, 3);

    hctx.fillStyle = '#181818';
    hctx.fillRect(0, y0, S, 5);
    hctx.fillStyle = '#d0d0d0';
    hctx.fillRect(0, y0 + 5, S, 3);
    rctx.fillStyle = '#efefef';
    rctx.fillRect(0, y0, S, 6);

    // Cross-butt joint + recessed forged iron nail heads
    const jointX = Math.floor(68 + ((i * 173 + 95) % (S - 136)));
    ctx.fillStyle = seamHex;
    ctx.fillRect(jointX, y0, 4, plankH);
    hctx.fillStyle = '#202020';
    hctx.fillRect(jointX, y0, 4, plankH);

    for (const nx of [jointX - 14, jointX + 18]) {
      for (const ny of [y0 + plankH * 0.28, y0 + plankH * 0.72]) {
        // Nail shadow recess
        ctx.fillStyle = 'rgba(28,16,8,0.5)';
        ctx.beginPath();
        ctx.arc(nx, ny, 5.2, 0, Math.PI * 2);
        ctx.fill();
        // Forged iron nail head
        ctx.fillStyle = '#474c54';
        ctx.beginPath();
        ctx.arc(nx, ny, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#8b96a3';
        ctx.beginPath();
        ctx.arc(nx - 1, ny - 1, 1.4, 0, Math.PI * 2);
        ctx.fill();

        hctx.fillStyle = '#303030';
        hctx.beginPath();
        hctx.arc(nx, ny, 4.5, 0, Math.PI * 2);
        hctx.fill();
        rctx.fillStyle = '#555555';
        rctx.beginPath();
        rctx.arc(nx, ny, 4, 0, Math.PI * 2);
        rctx.fill();
      }
    }
  }

  const normalCanvas = heightCanvasToNormalCanvas(h, 3.2);
  return {
    map: finalizeTexture(c, true, anisotropy),
    normalMap: finalizeTexture(normalCanvas, false, anisotropy),
    roughnessMap: finalizeTexture(r, false, anisotropy),
  };
}

function createLayeredTerrainDetailPBR(
  baseRgb: [number, number, number],
  varRgb: [number, number, number],
  pattern: 'sand' | 'grass' | 'rock' | 'soil' | 'terrain_detail',
  anisotropy: number,
  repeat = 1,
): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const S = 512;
  const [c, ctx] = makeCanvas(S);
  const [h, hctx] = makeCanvas(S);
  const [r, rctx] = makeCanvas(S);

  ctx.fillStyle = `rgb(${baseRgb[0]},${baseRgb[1]},${baseRgb[2]})`;
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, S, S);
  rctx.fillStyle = pattern === 'rock' ? '#c8c8c8' : '#e0e0e0';
  rctx.fillRect(0, 0, S, S);

  let s = baseRgb[0] * 37 + baseRgb[1] * 19 + pattern.length * 101;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  if (pattern === 'sand') {
    // Wind-carved coastal sand dunes & soft undulating ripples
    for (let y = 0; y < S; y += 2) {
      for (let x = 0; x < S; x += 8) {
        const wave = Math.sin(y * 0.13 + Math.sin(x * 0.03) * 1.4) * 0.5 + 0.5;
        const v = Math.round(102 + wave * 54);
        hctx.fillStyle = `rgb(${v},${v},${v})`;
        hctx.fillRect(x, y, 8, 2);
        ctx.fillStyle = wave > 0.52 ? 'rgba(255,248,224,0.12)' : 'rgba(148,118,74,0.11)';
        ctx.fillRect(x, y, 8, 2);
      }
    }
    // Tiny bleached coastal coral chips & sea pebbles
    for (let p = 0; p < 180; p++) {
      const px = rand() * S;
      const py = rand() * S;
      const pr = 1.2 + rand() * 2.6;
      ctx.fillStyle = p % 3 === 0 ? 'rgba(255,246,232,0.75)' : p % 3 === 1 ? 'rgba(180,145,104,0.6)' : 'rgba(218,170,136,0.55)';
      ctx.beginPath();
      ctx.ellipse(px, py, pr * 1.3, pr * 0.85, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
      hctx.fillStyle = '#d8d8d8';
      hctx.beginPath();
      hctx.arc(px, py, pr, 0, Math.PI * 2);
      hctx.fill();
    }
  } else if (pattern === 'terrain_detail') {
    // Rich organic island ground marbling (strata + mossy pockets + fine mineral speckle)
    for (let b = 0; b < 85; b++) {
      const bx = rand() * S;
      const by = rand() * S;
      const br = 18 + rand() * 44;
      const warm = b % 2 === 0;
      const g = ctx.createRadialGradient(bx, by, 2, bx, by, br);
      g.addColorStop(0, warm ? 'rgba(255,250,238,0.16)' : 'rgba(194,200,186,0.16)');
      g.addColorStop(1, 'rgba(235,235,232,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();

      const hg = hctx.createRadialGradient(bx, by, 2, bx, by, br);
      hg.addColorStop(0, warm ? 'rgba(168,168,168,0.35)' : 'rgba(92,92,92,0.35)');
      hg.addColorStop(1, 'rgba(128,128,128,0)');
      hctx.fillStyle = hg;
      hctx.beginPath();
      hctx.arc(bx, by, br, 0, Math.PI * 2);
      hctx.fill();
    }
  } else if (pattern === 'rock') {
    // Stratified geological bedding layers for coastal cliffs & boulders
    for (let y = 0; y < S; y += 6) {
      const band = Math.sin(y * 0.08 + Math.cos(y * 0.025) * 2.2) * 0.5 + 0.5;
      ctx.fillStyle = band > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(16,20,24,0.1)';
      ctx.fillRect(0, y, S, 6);
      const hv = Math.round(105 + band * 48);
      hctx.fillStyle = `rgba(${hv},${hv},${hv},0.35)`;
      hctx.fillRect(0, y, S, 6);
    }
  }

  const count = pattern === 'rock' ? 2200 : 3200;
  for (let i = 0; i < count; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const rad = pattern === 'rock' ? 2.5 + rand() * 14 : 1.4 + rand() * 5.8;
    const t = rand() * 2 - 1;
    const cr = Math.max(0, Math.min(255, Math.round(baseRgb[0] + t * varRgb[0])));
    const cg = Math.max(0, Math.min(255, Math.round(baseRgb[1] + t * varRgb[1])));
    const cb = Math.max(0, Math.min(255, Math.round(baseRgb[2] + t * varRgb[2])));
    ctx.fillStyle = `rgba(${cr},${cg},${cb},${pattern === 'terrain_detail' ? 0.28 : 0.4})`;

    if (pattern === 'grass') {
      // Multi-tone lush grass blades + subtle clover tufts
      ctx.strokeStyle = `rgba(${cr},${cg},${cb},0.62)`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + (rand() - 0.5) * 4, y - 4, x + (rand() - 0.5) * 8, y - 7 - rand() * 8);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    const bv = Math.max(20, Math.min(242, Math.round(128 + t * (pattern === 'rock' ? 88 : 58))));
    hctx.fillStyle = `rgba(${bv},${bv},${bv},0.38)`;
    hctx.beginPath();
    hctx.arc(x, y, rad * 0.85, 0, Math.PI * 2);
    hctx.fill();
  }

  if (pattern === 'grass') {
    // Subtle sunlit moss patches & tiny wild island clover flecks
    for (let m = 0; m < 45; m++) {
      const mx = rand() * S;
      const my = rand() * S;
      const mr = 6 + rand() * 14;
      ctx.fillStyle = m % 4 === 0 ? 'rgba(138, 198, 72, 0.22)' : 'rgba(54, 118, 42, 0.22)';
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (pattern === 'rock') {
    // Deep angular stone fractures + mossy cliff crevices
    for (let k = 0; k < 32; k++) {
      let cx = rand() * S;
      let cy = rand() * S;
      const isMossy = k % 5 === 0 && baseRgb[0] > 70;
      ctx.strokeStyle = isMossy ? 'rgba(62,102,46,0.42)' : 'rgba(16,18,22,0.48)';
      ctx.lineWidth = 1.6 + rand() * 2.4;
      hctx.strokeStyle = '#151515';
      hctx.lineWidth = 2.6;
      rctx.strokeStyle = '#f2f2f2';
      rctx.lineWidth = 2.4;
      ctx.beginPath();
      hctx.beginPath();
      rctx.beginPath();
      ctx.moveTo(cx, cy);
      hctx.moveTo(cx, cy);
      rctx.moveTo(cx, cy);
      for (let step = 0; step < 7; step++) {
        cx += (rand() - 0.5) * 58;
        cy += (rand() - 0.5) * 58;
        ctx.lineTo(cx, cy);
        hctx.lineTo(cx, cy);
        rctx.lineTo(cx, cy);
      }
      ctx.stroke();
      hctx.stroke();
      rctx.stroke();
    }
  } else if (pattern === 'terrain_detail') {
    // Fine natural pebble/root micro-relief for sharp close-up island ground
    for (let k = 0; k < 420; k++) {
      const kx = rand() * S;
      const ky = rand() * S;
      const kr = 1.2 + rand() * 3.2;
      ctx.fillStyle = k % 2 === 0 ? 'rgba(185,180,168,0.28)' : 'rgba(255,252,244,0.26)';
      ctx.beginPath();
      ctx.arc(kx, ky, kr, 0, Math.PI * 2);
      ctx.fill();
      hctx.fillStyle = k % 2 === 0 ? '#5c5c5c' : '#c8c8c8';
      hctx.beginPath();
      hctx.arc(kx, ky, kr, 0, Math.PI * 2);
      hctx.fill();
    }
  }

  const normalCanvas = heightCanvasToNormalCanvas(h, pattern === 'rock' ? 4.8 : pattern === 'terrain_detail' ? 3.4 : 2.8);
  return {
    map: finalizeTexture(c, true, anisotropy, repeat, repeat),
    normalMap: finalizeTexture(normalCanvas, false, anisotropy, repeat, repeat),
    roughnessMap: finalizeTexture(r, false, anisotropy, repeat, repeat),
  };
}

/**
 * Generates a neutral white woven maritime linen/canvas fabric PBR set so any
 * character shirt, coat, or trouser color tints cleanly with crisp cloth threads & seams.
 */
function createClothWeavePBR(
  anisotropy: number,
): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } {
  const S = 256;
  const [c, ctx] = makeCanvas(S);
  const [h, hctx] = makeCanvas(S);

  ctx.fillStyle = '#eceae4';
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, S, S);

  // Fine basket-weave warp & weft threads
  const step = 4;
  for (let y = 0; y < S; y += step) {
    for (let x = 0; x < S; x += step) {
      const even = ((x / step + y / step) & 1) === 0;
      ctx.fillStyle = even ? 'rgba(255,255,255,0.22)' : 'rgba(155,152,146,0.22)';
      ctx.fillRect(x, y, step - 1, step - 1);
      hctx.fillStyle = even ? '#a8a8a8' : '#646464';
      hctx.fillRect(x, y, step - 1, step - 1);
    }
  }

  // Subtle folded fabric creases & hem stitch seams
  for (let i = 0; i < 6; i++) {
    const gy = 20 + i * 40;
    const grad = ctx.createLinearGradient(0, gy - 8, 0, gy + 8);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.5, 'rgba(0,0,0,0.08)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, gy - 8, S, 16);
  }
  ctx.strokeStyle = 'rgba(70,64,56,0.28)';
  ctx.setLineDash([6, 4]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 20);
  ctx.lineTo(S, 20);
  ctx.moveTo(0, S - 20);
  ctx.lineTo(S, S - 20);
  ctx.stroke();
  ctx.setLineDash([]);

  return {
    map: finalizeTexture(c, true, anisotropy, 2, 2),
    normalMap: finalizeTexture(heightCanvasToNormalCanvas(h, 2.2), false, anisotropy, 2, 2),
  };
}

/**
 * Generates weathered maritime stitched leather PBR maps for boots, belts, hats & vests.
 */
function createLeatherPBR(
  anisotropy: number,
): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const S = 256;
  const [c, ctx] = makeCanvas(S);
  const [h, hctx] = makeCanvas(S);
  const [r, rctx] = makeCanvas(S);

  ctx.fillStyle = '#4a3121';
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, S, S);
  rctx.fillStyle = '#9c9c9c';
  rctx.fillRect(0, 0, S, S);

  let s = 4419;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 1400; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const rad = 1.5 + rand() * 4.5;
    const light = rand() > 0.5;
    ctx.fillStyle = light ? 'rgba(112,78,52,0.26)' : 'rgba(32,18,10,0.28)';
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
    hctx.fillStyle = light ? '#a6a6a6' : '#585858';
    hctx.beginPath();
    hctx.arc(x, y, rad * 0.8, 0, Math.PI * 2);
    hctx.fill();
  }
  // Double leather saddle stitching along border
  ctx.strokeStyle = '#c8a675';
  ctx.setLineDash([5, 4]);
  ctx.lineWidth = 1.6;
  ctx.strokeRect(10, 10, S - 20, S - 20);
  ctx.setLineDash([]);

  return {
    map: finalizeTexture(c, true, anisotropy, 1, 1),
    normalMap: finalizeTexture(heightCanvasToNormalCanvas(h, 2.4), false, anisotropy, 1, 1),
    roughnessMap: finalizeTexture(r, false, anisotropy, 1, 1),
  };
}

/**
 * Subtle organic skin pore / micro-grain normal map for realistic sunlit characters.
 */
function createSkinNormalMap(anisotropy: number): THREE.CanvasTexture {
  const S = 128;
  const [h, hctx] = makeCanvas(S);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, S, S);
  let s = 9187;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 900; i++) {
    const v = 112 + Math.floor(rand() * 32);
    hctx.fillStyle = `rgb(${v},${v},${v})`;
    hctx.fillRect(rand() * S, rand() * S, 2, 2);
  }
  return finalizeTexture(heightCanvasToNormalCanvas(h, 0.9), false, anisotropy, 2, 2);
}

/**
 * Paints an expressive, sunlit maritime character face (eyes with irises & specular catchlights,
 * brows, shaded nose, mouth, optional pirate eyepatch/scar or sailor beard/stubble).
 */
function createPaintedFaceTexture(
  skinHex: string,
  isPirate: boolean,
  hairHex: string,
  anisotropy: number,
): THREE.CanvasTexture {
  const S = 256;
  const [c, ctx] = makeCanvas(S);

  // Base warm skin with soft cheekbone & jawline shading
  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, S, S);

  const cheekGrad = ctx.createRadialGradient(S * 0.5, S * 0.44, 14, S * 0.5, S * 0.5, S * 0.65);
  cheekGrad.addColorStop(0, 'rgba(255,244,232,0.16)');
  cheekGrad.addColorStop(0.7, 'rgba(0,0,0,0)');
  cheekGrad.addColorStop(1, 'rgba(42,20,10,0.22)');
  ctx.fillStyle = cheekGrad;
  ctx.fillRect(0, 0, S, S);

  // Subtle rosy sun-kissed cheeks
  for (const cx of [S * 0.25, S * 0.75]) {
    const rg = ctx.createRadialGradient(cx, S * 0.6, 2, cx, S * 0.6, 28);
    rg.addColorStop(0, 'rgba(218,108,88,0.2)');
    rg.addColorStop(1, 'rgba(218,108,88,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(cx, S * 0.6, 28, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hairline fringe across top of forehead
  ctx.fillStyle = hairHex;
  ctx.fillRect(0, 0, S, 26);
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.arc(16 + i * 32, 26, 18, 0, Math.PI);
    ctx.fill();
  }

  // Expressive eyebrows
  ctx.strokeStyle = hairHex;
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(52, isPirate ? 86 : 92);
  ctx.quadraticCurveTo(80, isPirate ? 96 : 82, 108, isPirate ? 98 : 92);
  ctx.moveTo(148, isPirate ? 98 : 92);
  ctx.quadraticCurveTo(176, isPirate ? 96 : 82, 204, isPirate ? 86 : 92);
  ctx.stroke();

  // Crisp shaded eyes (sclera + iris + pupil + bright specular catchlight)
  const drawEye = (ex: number, ey: number) => {
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 22, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(28,18,14,0.65)';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = isPirate ? '#5a3a22' : '#256078';
    ctx.beginPath();
    ctx.arc(ex, ey, 11.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#111418';
    ctx.beginPath();
    ctx.arc(ex, ey, 6.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 4, ey - 4, 3.2, 0, Math.PI * 2);
    ctx.fill();
  };

  drawEye(82, 118);
  if (!isPirate) {
    drawEye(174, 118);
  } else {
    // Pirate leather eyepatch + diagonal strap + battle scar
    ctx.strokeStyle = '#1d1616';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(118, 22);
    ctx.lineTo(252, 146);
    ctx.stroke();

    ctx.fillStyle = '#231b1b';
    ctx.beginPath();
    ctx.ellipse(174, 118, 28, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6b4c35';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Cheek scar
    ctx.strokeStyle = 'rgba(148,46,42,0.72)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(64, 146);
    ctx.lineTo(94, 178);
    ctx.stroke();
  }

  // Sculpted nose bridge & shadow
  ctx.fillStyle = 'rgba(72,38,18,0.22)';
  ctx.beginPath();
  ctx.moveTo(128, 116);
  ctx.lineTo(138, 158);
  ctx.lineTo(118, 158);
  ctx.closePath();
  ctx.fill();

  // Pirate rugged beard / sailor warm smile
  if (isPirate) {
    ctx.fillStyle = hairHex;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(42, 176);
    ctx.quadraticCurveTo(128, 168, 214, 176);
    ctx.lineTo(214, 256);
    ctx.lineTo(42, 256);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    // Grinning pirate teeth
    ctx.fillStyle = '#f5eedc';
    ctx.beginPath();
    ctx.roundRect(96, 190, 64, 16, 6);
    ctx.fill();
    ctx.strokeStyle = '#2b1d14';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  } else {
    // Warm friendly sailor expression
    ctx.strokeStyle = 'rgba(98,42,32,0.82)';
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(96, 194);
    ctx.quadraticCurveTo(128, 212, 160, 194);
    ctx.stroke();
  }

  return finalizeTexture(c, true, anisotropy, 1, 1, true);
}

/**
 * Generates an alpha-cut, finely veined tropical palm frond texture.
 */
function createPalmFrondTexture(anisotropy: number): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } {
  const S = 512;
  const [c, ctx] = makeCanvas(S);
  const [h, hctx] = makeCanvas(S);
  ctx.clearRect(0, 0, S, S);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, S, S);

  // Central woody midrib (rachis)
  const ribGrad = ctx.createLinearGradient(0, S / 2, S, S / 2);
  ribGrad.addColorStop(0, '#7c9a32');
  ribGrad.addColorStop(0.5, '#69a82e');
  ribGrad.addColorStop(1, '#4b8f29');
  ctx.fillStyle = ribGrad;
  ctx.beginPath();
  ctx.moveTo(0, S / 2 - 12);
  ctx.lineTo(S - 18, S / 2 - 3);
  ctx.lineTo(S - 18, S / 2 + 3);
  ctx.lineTo(0, S / 2 + 12);
  ctx.closePath();
  ctx.fill();

  hctx.fillStyle = '#e5e5e5';
  hctx.fillRect(0, S / 2 - 6, S - 18, 12);

  // 22 pairs of serrated feathery leaflets
  const pairs = 22;
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1);
    const baseX = 24 + t * (S - 54);
    const envelope = Math.sin(t * Math.PI * 0.92 + 0.14);
    const leafLen = 65 + envelope * 175;
    const leafW = 14 + envelope * 10;

    for (const side of [-1, 1]) {
      const tipX = baseX + 52 + (1 - t) * 28;
      const tipY = S / 2 + side * leafLen;
      const midX = baseX + 26;
      const midY = S / 2 + side * (leafLen * 0.55);

      const lg = ctx.createLinearGradient(baseX, S / 2, tipX, tipY);
      lg.addColorStop(0, '#3e8c26');
      lg.addColorStop(0.55, i % 3 === 0 ? '#5bb634' : '#4fa82e');
      lg.addColorStop(1, '#82cc3f');
      ctx.fillStyle = lg;

      ctx.beginPath();
      ctx.moveTo(baseX, S / 2 + side * 4);
      ctx.quadraticCurveTo(midX - leafW * 0.4, midY, tipX, tipY);
      ctx.quadraticCurveTo(midX + leafW * 0.75, midY - side * 8, baseX + leafW * 0.9, S / 2 + side * 4);
      ctx.closePath();
      ctx.fill();

      // Leaflet center vein
      ctx.strokeStyle = 'rgba(182, 232, 110, 0.5)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(baseX + 4, S / 2 + side * 5);
      ctx.quadraticCurveTo(midX, midY, tipX, tipY);
      ctx.stroke();

      hctx.fillStyle = '#b4b4b4';
      hctx.beginPath();
      hctx.moveTo(baseX, S / 2 + side * 4);
      hctx.quadraticCurveTo(midX - leafW * 0.4, midY, tipX, tipY);
      hctx.quadraticCurveTo(midX + leafW * 0.75, midY - side * 8, baseX + leafW * 0.9, S / 2 + side * 4);
      hctx.closePath();
      hctx.fill();
    }
  }

  return {
    map: finalizeTexture(c, true, anisotropy, 1, 1, true),
    normalMap: finalizeTexture(heightCanvasToNormalCanvas(h, 2.2), false, anisotropy, 1, 1, true),
  };
}

/**
 * Generates an alpha-cut tuft of lush island grass blades or swaying underwater kelp.
 */
function createBladeTuftTexture(isKelp: boolean, anisotropy: number): THREE.CanvasTexture {
  const S = 256;
  const [c, ctx] = makeCanvas(S);
  ctx.clearRect(0, 0, S, S);

  const blades = isKelp ? 7 : 13;
  for (let i = 0; i < blades; i++) {
    const t = i / (blades - 1);
    const bx = 24 + t * (S - 48);
    const height = isKelp ? 175 + ((i * 29) % 68) : 130 + ((i * 41) % 105);
    const lean = (t - 0.5) * (isKelp ? 42 : 76) + Math.sin(i * 2.1) * 14;
    const width = isKelp ? 18 : 13;

    const grad = ctx.createLinearGradient(bx, S, bx + lean, S - height);
    if (isKelp) {
      grad.addColorStop(0, '#134f46');
      grad.addColorStop(0.55, '#1d7a64');
      grad.addColorStop(1, '#36a87d');
    } else {
      grad.addColorStop(0, '#2a5f1e');
      grad.addColorStop(0.5, '#4c9e30');
      grad.addColorStop(1, '#8ed14b');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(bx - width / 2, S);
    ctx.quadraticCurveTo(bx + lean * 0.35 - width * 0.25, S - height * 0.55, bx + lean, S - height);
    ctx.quadraticCurveTo(bx + lean * 0.35 + width * 0.4, S - height * 0.55, bx + width / 2, S);
    ctx.closePath();
    ctx.fill();
  }

  return finalizeTexture(c, true, anisotropy, 1, 1, true);
}

function createBarrelPBR(anisotropy: number): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const S = 512;
  const [c, ctx] = makeCanvas(S);
  const [h, hctx] = makeCanvas(S);
  const [r, rctx] = makeCanvas(S);

  ctx.fillStyle = '#8b5b31';
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#888888';
  hctx.fillRect(0, 0, S, S);
  rctx.fillStyle = '#c8c8c8';
  rctx.fillRect(0, 0, S, S);

  const staves = 12;
  const sw = S / staves;
  for (let i = 0; i < staves; i++) {
    const x = i * sw;
    ctx.fillStyle = i % 2 === 0 ? '#936236' : '#80512a';
    ctx.fillRect(x, 0, sw, S);
    // Vertical stave grain
    for (let g = 0; g < 12; g++) {
      ctx.fillStyle = 'rgba(56,30,10,0.16)';
      ctx.fillRect(x + 3 + (g * 3.2) % (sw - 6), 0, 1.5, S);
    }
    ctx.fillStyle = '#3b210d';
    ctx.fillRect(x, 0, 3, S);
    hctx.fillStyle = '#252525';
    hctx.fillRect(x, 0, 3, S);
  }

  // Riveted rusted iron bands
  for (const hy of [68, 178, 314, 424]) {
    const bg = ctx.createLinearGradient(0, hy, 0, hy + 28);
    bg.addColorStop(0, '#5a6069');
    bg.addColorStop(0.5, '#353940');
    bg.addColorStop(1, '#6e4933');
    ctx.fillStyle = bg;
    ctx.fillRect(0, hy, S, 28);
    hctx.fillStyle = '#e8e8e8';
    hctx.fillRect(0, hy, S, 28);
    rctx.fillStyle = '#5c5c5c';
    rctx.fillRect(0, hy, S, 28);

    for (let rx = 24; rx < S; rx += 64) {
      ctx.fillStyle = '#7e8791';
      ctx.beginPath();
      ctx.arc(rx, hy + 14, 4.5, 0, Math.PI * 2);
      ctx.fill();
      hctx.fillStyle = '#ffffff';
      hctx.beginPath();
      hctx.arc(rx, hy + 14, 5, 0, Math.PI * 2);
      hctx.fill();
    }
  }

  return {
    map: finalizeTexture(c, true, anisotropy),
    normalMap: finalizeTexture(heightCanvasToNormalCanvas(h, 3.0), false, anisotropy),
    roughnessMap: finalizeTexture(r, false, anisotropy),
  };
}

function createSailPBR(pirate: boolean, anisotropy: number): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } {
  const S = 512;
  const [c, ctx] = makeCanvas(S);
  const [h, hctx] = makeCanvas(S);

  ctx.fillStyle = pirate ? '#231f26' : '#f0e4c8';
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, S, S);

  // Canvas weave crosshatch
  ctx.strokeStyle = pirate ? 'rgba(255,255,255,0.045)' : 'rgba(130,98,60,0.1)';
  hctx.strokeStyle = '#969696';
  ctx.lineWidth = 1;
  for (let i = 0; i < S; i += 8) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(S, i);
    ctx.moveTo(i, 0);
    ctx.lineTo(i, S);
    ctx.stroke();

    if (i % 64 === 0) {
      hctx.beginPath();
      hctx.moveTo(0, i);
      hctx.lineTo(S, i);
      hctx.stroke();
    }
  }

  if (!pirate) {
    ctx.fillStyle = '#246b94';
    ctx.fillRect(0, 184, S, 88);
    ctx.fillStyle = '#d4a359';
    ctx.fillRect(0, 174, S, 10);
    ctx.fillRect(0, 272, S, 10);
    // Crisp golden compass rose emblem
    ctx.fillStyle = '#fbf3de';
    ctx.beginPath();
    ctx.moveTo(256, 190);
    ctx.lineTo(270, 218);
    ctx.lineTo(298, 228);
    ctx.lineTo(270, 238);
    ctx.lineTo(256, 266);
    ctx.lineTo(242, 238);
    ctx.lineTo(214, 228);
    ctx.lineTo(242, 218);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#8b1e24';
    ctx.fillRect(0, 28, S, 22);
    ctx.fillRect(0, 462, S, 22);
    ctx.strokeStyle = '#ece3d0';
    ctx.lineWidth = 20;
    ctx.beginPath();
    ctx.moveTo(156, 356);
    ctx.lineTo(356, 184);
    ctx.moveTo(356, 356);
    ctx.lineTo(156, 184);
    ctx.stroke();
    ctx.fillStyle = '#ece3d0';
    ctx.beginPath();
    ctx.arc(256, 236, 60, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(224, 276, 64, 38);
    ctx.fillStyle = '#231f26';
    ctx.beginPath();
    ctx.arc(232, 232, 14, 0, Math.PI * 2);
    ctx.arc(280, 232, 14, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    map: finalizeTexture(c, true, anisotropy),
    normalMap: finalizeTexture(heightCanvasToNormalCanvas(h, 1.8), false, anisotropy),
  };
}

function createPalmBarkPBR(anisotropy: number): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } {
  const S = 512;
  const [c, ctx] = makeCanvas(S);
  const [h, hctx] = makeCanvas(S);

  ctx.fillStyle = '#735235';
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, S, S);

  // Overlapping diamond-ringed palm trunk scars
  for (let y = 0; y < S; y += 26) {
    ctx.fillStyle = '#472f1b';
    ctx.fillRect(0, y, S, 6);
    ctx.fillStyle = '#8d6947';
    ctx.fillRect(0, y + 6, S, 8);
    hctx.fillStyle = '#2c2c2c';
    hctx.fillRect(0, y, S, 7);
    hctx.fillStyle = '#d4d4d4';
    hctx.fillRect(0, y + 7, S, 9);

    for (let x = 0; x < S; x += 28) {
      ctx.strokeStyle = 'rgba(42,24,10,0.34)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 14, y + 26);
      ctx.stroke();
    }
  }

  return {
    map: finalizeTexture(c, true, anisotropy, 1, 3),
    normalMap: finalizeTexture(heightCanvasToNormalCanvas(h, 3.6), false, anisotropy, 1, 3),
  };
}

function createRopePBR(anisotropy: number): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } {
  const S = 256;
  const [c, ctx] = makeCanvas(S);
  const [h, hctx] = makeCanvas(S);
  ctx.fillStyle = '#c4a068';
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, S, S);

  for (let i = -S; i < S * 2; i += 20) {
    ctx.strokeStyle = '#8f6b38';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + S, S);
    ctx.stroke();

    ctx.strokeStyle = '#e0c28f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(i + 7, 0);
    ctx.lineTo(i + 7 + S, S);
    ctx.stroke();

    hctx.strokeStyle = '#2e2e2e';
    hctx.lineWidth = 6;
    hctx.beginPath();
    hctx.moveTo(i, 0);
    hctx.lineTo(i + S, S);
    hctx.stroke();
    hctx.strokeStyle = '#dedede';
    hctx.lineWidth = 6;
    hctx.beginPath();
    hctx.moveTo(i + 8, 0);
    hctx.lineTo(i + 8 + S, S);
    hctx.stroke();
  }
  return {
    map: finalizeTexture(c, true, anisotropy, 2, 2),
    normalMap: finalizeTexture(heightCanvasToNormalCanvas(h, 3.0), false, anisotropy, 2, 2),
  };
}

function createHammeredMetalPBR(baseHex: string, anisotropy: number): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } {
  const S = 256;
  const [c, ctx] = makeCanvas(S);
  const [h, hctx] = makeCanvas(S);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#888888';
  hctx.fillRect(0, 0, S, S);

  let s = baseHex.charCodeAt(2) * 193;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  for (let i = 0; i < 420; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const r = 4 + rand() * 14;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const v = Math.round(108 + rand() * 44);
    hctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    hctx.beginPath();
    hctx.arc(x, y, r, 0, Math.PI * 2);
    hctx.fill();
  }
  return {
    map: finalizeTexture(c, true, anisotropy),
    normalMap: finalizeTexture(heightCanvasToNormalCanvas(h, 1.8), false, anisotropy),
  };
}

function createStripedSailPBR(
  baseHex: string,
  stripeHex: string,
  anisotropy: number,
): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(512);
  const [h, hctx] = makeCanvas(512);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);
  hctx.fillStyle = 'rgb(128,128,128)';
  hctx.fillRect(0, 0, 512, 512);

  // Bold maritime horizontal stripes
  ctx.fillStyle = stripeHex;
  for (let y = 56; y < 480; y += 116) {
    ctx.fillRect(0, y, 512, 46);
  }
  // Golden compass rose emblem in center
  ctx.save();
  ctx.translate(256, 256);
  ctx.strokeStyle = 'rgba(244, 192, 99, 0.88)';
  ctx.fillStyle = 'rgba(244, 192, 99, 0.85)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, 74, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = i % 2 === 0 ? 64 : 38;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.lineWidth = i % 2 === 0 ? 7 : 4;
    ctx.stroke();
  }
  ctx.restore();

  // Woven canvas cloth grid + stitched seams
  ctx.strokeStyle = 'rgba(0,0,0,0.08)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 512; i += 8) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
  }
  for (let y = 128; y < 512; y += 128) {
    ctx.strokeStyle = 'rgba(30,20,10,0.28)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
    hctx.fillStyle = 'rgb(84,84,84)';
    hctx.fillRect(0, y - 2, 512, 4);
  }

  return {
    map: finalizeTexture(c, true, anisotropy),
    normalMap: finalizeTexture(heightCanvasToNormalCanvas(h, 2.0), false, anisotropy),
  };
}

function createRivetedIronDeckPBR(anisotropy: number): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(512);
  const [h, hctx] = makeCanvas(512);
  const [r, rctx] = makeCanvas(512);

  ctx.fillStyle = '#47525e';
  ctx.fillRect(0, 0, 512, 512);
  hctx.fillStyle = 'rgb(125,125,125)';
  hctx.fillRect(0, 0, 512, 512);
  rctx.fillStyle = 'rgb(105,105,105)';
  rctx.fillRect(0, 0, 512, 512);

  // Quartered steel plates with seam grooves & corner bolts
  const tile = 256;
  for (let gx = 0; gx < 2; gx++) {
    for (let gy = 0; gy < 2; gy++) {
      const ox = gx * tile;
      const oy = gy * tile;
      ctx.fillStyle = (gx + gy) % 2 === 0 ? '#505c6a' : '#434e5b';
      ctx.fillRect(ox + 4, oy + 4, tile - 8, tile - 8);
      ctx.strokeStyle = '#252c35';
      ctx.lineWidth = 5;
      ctx.strokeRect(ox + 3, oy + 3, tile - 6, tile - 6);
      hctx.strokeStyle = 'rgb(50,50,50)';
      hctx.lineWidth = 5;
      hctx.strokeRect(ox + 3, oy + 3, tile - 6, tile - 6);

      // Diamond tread bumps
      ctx.fillStyle = '#627080';
      hctx.fillStyle = 'rgb(190,190,190)';
      for (let x = 28; x < tile - 20; x += 32) {
        for (let y = 28; y < tile - 20; y += 32) {
          ctx.fillRect(ox + x - 5, oy + y - 2, 10, 4);
          hctx.fillRect(ox + x - 5, oy + y - 2, 10, 4);
        }
      }
      // Corner rivets
      for (const [rx, ry] of [[18, 18], [tile - 18, 18], [18, tile - 18], [tile - 18, tile - 18]]) {
        ctx.fillStyle = '#d4a359';
        ctx.beginPath(); ctx.arc(ox + rx, oy + ry, 7, 0, Math.PI * 2); ctx.fill();
        hctx.fillStyle = 'rgb(245,245,245)';
        hctx.beginPath(); hctx.arc(ox + rx, oy + ry, 7, 0, Math.PI * 2); hctx.fill();
      }
    }
  }

  return {
    map: finalizeTexture(c, true, anisotropy),
    normalMap: finalizeTexture(heightCanvasToNormalCanvas(h, 2.8), false, anisotropy),
    roughnessMap: finalizeTexture(r, false, anisotropy),
  };
}

function createPaintedTrimPBR(trimHex: string, anisotropy: number): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(256);
  const [h, hctx] = makeCanvas(256);
  ctx.fillStyle = trimHex;
  ctx.fillRect(0, 0, 256, 256);
  hctx.fillStyle = 'rgb(128,128,128)';
  hctx.fillRect(0, 0, 256, 256);

  // Painted brushed wood grain + subtle gold border piping
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 2;
  for (let y = 10; y < 256; y += 16) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y + Math.sin(y) * 2); ctx.stroke();
    hctx.fillStyle = 'rgb(108,108,108)';
    hctx.fillRect(0, y, 256, 2);
  }
  ctx.fillStyle = 'rgba(255, 224, 130, 0.45)';
  ctx.fillRect(0, 0, 256, 14);
  ctx.fillRect(0, 242, 256, 14);

  return {
    map: finalizeTexture(c, true, anisotropy),
    normalMap: finalizeTexture(heightCanvasToNormalCanvas(h, 1.8), false, anisotropy),
  };
}

/**
 * Overlapping weathered cedar maritime roof shingles with deep shadow lips & subtle coastal moss.
 */
function createRoofShinglePBR(anisotropy: number): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const S = 512;
  const [c, ctx] = makeCanvas(S);
  const [h, hctx] = makeCanvas(S);
  const [r, rctx] = makeCanvas(S);

  ctx.fillStyle = '#5c3c28';
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#7c7c7c';
  hctx.fillRect(0, 0, S, S);
  rctx.fillStyle = '#cfcfcf';
  rctx.fillRect(0, 0, S, S);

  let s = 3319;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  const rows = 8;
  const cols = 6;
  const rowH = S / rows;
  const colW = S / cols;
  const tones = ['#7d4b2d', '#6e4228', '#8a5534', '#633a24', '#75482e'];

  for (let row = 0; row < rows; row++) {
    const y0 = row * rowH;
    const offset = (row % 2) * (colW * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x0 = col * colW + offset;
      const baseHex = tones[Math.floor(rand() * tones.length)];
      const grad = ctx.createLinearGradient(0, y0, 0, y0 + rowH);
      grad.addColorStop(0, '#3a2214');
      grad.addColorStop(0.18, baseHex);
      grad.addColorStop(0.92, baseHex);
      grad.addColorStop(1, '#26150c');
      ctx.fillStyle = grad;
      ctx.fillRect(x0 + 2, y0, colW - 4, rowH);

      // Fine vertical cedar shake grain
      for (let g = 0; g < 10; g++) {
        const gx = x0 + 5 + rand() * (colW - 10);
        ctx.fillStyle = g % 3 === 0 ? 'rgba(255,226,184,0.1)' : 'rgba(28,14,6,0.2)';
        ctx.fillRect(gx, y0 + 2, 1.8, rowH - 5);
      }

      // Occasional sea-spray lichen / moss fleck on shingle corners
      if (rand() < 0.24) {
        ctx.fillStyle = 'rgba(74, 118, 56, 0.34)';
        ctx.beginPath();
        ctx.arc(x0 + 8 + rand() * (colW - 16), y0 + rowH * (0.25 + rand() * 0.55), 4 + rand() * 8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Height ramp so each shingle visibly overlaps the row below
      const hGrad = hctx.createLinearGradient(0, y0, 0, y0 + rowH);
      hGrad.addColorStop(0, '#323232');
      hGrad.addColorStop(0.18, '#888888');
      hGrad.addColorStop(0.94, '#dcdcdc');
      hGrad.addColorStop(1, '#181818');
      hctx.fillStyle = hGrad;
      hctx.fillRect(x0 + 2, y0, colW - 4, rowH);

      // Vertical gap between adjacent shingles
      ctx.fillStyle = '#24140a';
      ctx.fillRect(x0, y0, 3, rowH);
      hctx.fillStyle = '#1c1c1c';
      hctx.fillRect(x0, y0, 3, rowH);
      rctx.fillStyle = `rgb(${180 + Math.floor(rand() * 48)},${180 + Math.floor(rand() * 48)},${180 + Math.floor(rand() * 48)})`;
      rctx.fillRect(x0 + 2, y0, colW - 4, rowH - 3);
    }
  }

  return {
    map: finalizeTexture(c, true, anisotropy, 1.5, 1.5),
    normalMap: finalizeTexture(heightCanvasToNormalCanvas(h, 3.8), false, anisotropy, 1.5, 1.5),
    roughnessMap: finalizeTexture(r, false, anisotropy, 1.5, 1.5),
  };
}

/**
 * Hand-dressed ancient temple & coastal harbor ashlar stone masonry with recessed mossy mortar courses.
 */
function createStoneBrickPBR(anisotropy: number): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const S = 512;
  const [c, ctx] = makeCanvas(S);
  const [h, hctx] = makeCanvas(S);
  const [r, rctx] = makeCanvas(S);

  // Recessed mortar background
  ctx.fillStyle = '#4c524b';
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#222222';
  hctx.fillRect(0, 0, S, S);
  rctx.fillStyle = '#f0f0f0';
  rctx.fillRect(0, 0, S, S);

  let s = 7411;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  const rows = 6;
  const rowH = S / rows;
  const cols = 4;
  const colW = S / cols;
  const stoneTones: Array<[number, number, number]> = [
    [138, 142, 136],
    [126, 130, 126],
    [148, 146, 134],
    [118, 124, 122],
  ];

  for (let row = 0; row < rows; row++) {
    const y0 = row * rowH;
    const offset = (row % 2) * (colW * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x0 = col * colW + offset;
      const tone = stoneTones[Math.floor(rand() * stoneTones.length)];
      const j = Math.round((rand() - 0.5) * 14);
      ctx.fillStyle = `rgb(${tone[0] + j},${tone[1] + j},${tone[2] + j})`;
      ctx.fillRect(x0 + 4, y0 + 4, colW - 8, rowH - 8);

      // Sunlit chisel bevel along top/left, shadow along bottom/right
      ctx.fillStyle = 'rgba(255,252,240,0.18)';
      ctx.fillRect(x0 + 4, y0 + 4, colW - 8, 4);
      ctx.fillStyle = 'rgba(20,24,26,0.24)';
      ctx.fillRect(x0 + 4, y0 + rowH - 8, colW - 8, 4);

      hctx.fillStyle = `rgb(${178 + Math.floor(rand() * 34)},${178 + Math.floor(rand() * 34)},${178 + Math.floor(rand() * 34)})`;
      hctx.fillRect(x0 + 5, y0 + 5, colW - 10, rowH - 10);

      rctx.fillStyle = `rgb(${172 + Math.floor(rand() * 38)},${172 + Math.floor(rand() * 38)},${172 + Math.floor(rand() * 38)})`;
      rctx.fillRect(x0 + 5, y0 + 5, colW - 10, rowH - 10);

      // Fine mineral pitting & cracks
      for (let p = 0; p < 28; p++) {
        const px = x0 + 7 + rand() * (colW - 14);
        const py = y0 + 7 + rand() * (rowH - 14);
        const pr = 1.2 + rand() * 3.5;
        ctx.fillStyle = p % 2 === 0 ? 'rgba(36,40,42,0.22)' : 'rgba(235,238,230,0.16)';
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
        hctx.fillStyle = p % 2 === 0 ? '#747474' : '#d6d6d6';
        hctx.beginPath();
        hctx.arc(px, py, pr, 0, Math.PI * 2);
        hctx.fill();
      }

      // Coastal moss creeping into mortar joints
      if (rand() < 0.35) {
        ctx.fillStyle = 'rgba(66, 114, 54, 0.38)';
        ctx.beginPath();
        ctx.ellipse(x0 + colW * rand(), y0 + 3, 12 + rand() * 14, 4 + rand() * 4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  return {
    map: finalizeTexture(c, true, anisotropy, 2, 2),
    normalMap: finalizeTexture(heightCanvasToNormalCanvas(h, 4.2), false, anisotropy, 2, 2),
    roughnessMap: finalizeTexture(r, false, anisotropy, 2, 2),
  };
}

/**
 * Oxidized sea-green verdigris copper with brushed warm bronze peaks and salt-spray roughness.
 */
function createVerdigrisCopperPBR(anisotropy: number): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const S = 256;
  const [c, ctx] = makeCanvas(S);
  const [h, hctx] = makeCanvas(S);
  const [r, rctx] = makeCanvas(S);

  ctx.fillStyle = '#3b8c7d';
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#888888';
  hctx.fillRect(0, 0, S, S);
  rctx.fillStyle = '#929292';
  rctx.fillRect(0, 0, S, S);

  let s = 5171;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  // Mottled patina pools (turquoise oxide + warm hammered copper patches)
  for (let i = 0; i < 240; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const rad = 5 + rand() * 22;
    const isBronze = i % 3 === 0;
    ctx.fillStyle = isBronze ? 'rgba(176, 114, 68, 0.34)' : i % 2 === 0 ? 'rgba(92, 184, 162, 0.28)' : 'rgba(34, 92, 86, 0.3)';
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();

    // Bronze peaks are shinier (darker roughness), oxide crust is rougher
    rctx.fillStyle = isBronze ? 'rgba(62,62,62,0.45)' : 'rgba(196,196,196,0.4)';
    rctx.beginPath();
    rctx.arc(x, y, rad * 0.9, 0, Math.PI * 2);
    rctx.fill();

    const hv = isBronze ? 156 : 104;
    hctx.fillStyle = `rgba(${hv},${hv},${hv},0.35)`;
    hctx.beginPath();
    hctx.arc(x, y, rad * 0.8, 0, Math.PI * 2);
    hctx.fill();
  }

  // Riveted horizontal panel seams
  for (const sy of [64, 192]) {
    ctx.fillStyle = 'rgba(20,44,40,0.48)';
    ctx.fillRect(0, sy, S, 3);
    hctx.fillStyle = '#303030';
    hctx.fillRect(0, sy, S, 3);
    for (let rx = 16; rx < S; rx += 32) {
      ctx.fillStyle = '#c88c52';
      ctx.beginPath();
      ctx.arc(rx, sy + 10, 3.2, 0, Math.PI * 2);
      ctx.fill();
      hctx.fillStyle = '#f2f2f2';
      hctx.beginPath();
      hctx.arc(rx, sy + 10, 3.6, 0, Math.PI * 2);
      hctx.fill();
    }
  }

  return {
    map: finalizeTexture(c, true, anisotropy),
    normalMap: finalizeTexture(heightCanvasToNormalCanvas(h, 2.2), false, anisotropy),
    roughnessMap: finalizeTexture(r, false, anisotropy),
  };
}

/**
 * Nautical drafting blueprint parchment for crafting workbenches (white technical raft schematic + grid).
 */
function createBlueprintPaperPBR(anisotropy: number): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } {
  const S = 256;
  const [c, ctx] = makeCanvas(S);
  const [h, hctx] = makeCanvas(S);

  ctx.fillStyle = '#1a4b7c';
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, S, S);

  // Blueprint drafting grid
  ctx.strokeStyle = 'rgba(182, 232, 255, 0.24)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= S; i += 16) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, S); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(S, i); ctx.stroke();
  }

  // Border frame + raft hull technical schematic
  ctx.strokeStyle = 'rgba(232, 248, 255, 0.88)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(14, 14, S - 28, S - 28);
  ctx.strokeRect(42, 62, 108, 108);
  ctx.beginPath();
  ctx.moveTo(42, 116); ctx.lineTo(150, 116);
  ctx.moveTo(96, 62); ctx.lineTo(96, 170);
  // Compass rose schematic on right
  ctx.arc(196, 116, 30, 0, Math.PI * 2);
  ctx.moveTo(196, 78); ctx.lineTo(196, 154);
  ctx.moveTo(158, 116); ctx.lineTo(234, 116);
  ctx.stroke();

  // Fold crease lines in height map
  hctx.strokeStyle = '#5a5a5a';
  hctx.lineWidth = 3;
  hctx.beginPath();
  hctx.moveTo(S / 2, 0); hctx.lineTo(S / 2, S);
  hctx.moveTo(0, S / 2); hctx.lineTo(S, S / 2);
  hctx.stroke();

  return {
    map: finalizeTexture(c, true, anisotropy, 1, 1, true),
    normalMap: finalizeTexture(heightCanvasToNormalCanvas(h, 1.5), false, anisotropy, 1, 1, true),
  };
}

/**
 * Shimmering freshwater caustic ripple texture for purifier basins & rainwater collectors.
 */
function createFreshWaterPBR(anisotropy: number): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } {
  const S = 256;
  const [c, ctx] = makeCanvas(S);
  const [h, hctx] = makeCanvas(S);

  const bg = ctx.createRadialGradient(S / 2, S / 2, 12, S / 2, S / 2, S * 0.6);
  bg.addColorStop(0, '#5ce1f6');
  bg.addColorStop(0.65, '#25a5d4');
  bg.addColorStop(1, '#156d9c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, S, S);

  // Concentric water ripples + caustic shimmer arcs
  for (let r = 18; r < S * 0.52; r += 22) {
    ctx.strokeStyle = 'rgba(215, 250, 255, 0.36)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, r, 0, Math.PI * 2);
    ctx.stroke();

    hctx.strokeStyle = '#c8c8c8';
    hctx.lineWidth = 3;
    hctx.beginPath();
    hctx.arc(S / 2, S / 2, r, 0, Math.PI * 2);
    hctx.stroke();
  }

  return {
    map: finalizeTexture(c, true, anisotropy),
    normalMap: finalizeTexture(heightCanvasToNormalCanvas(h, 2.2), false, anisotropy),
  };
}

/**
 * Woven maritime flag pennant cloth (neutral-tinted so theme colors tint cleanly with stitched gold borders).
 */
function createFlagBannerPBR(anisotropy: number): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } {
  const S = 256;
  const [c, ctx] = makeCanvas(S);
  const [h, hctx] = makeCanvas(S);

  ctx.fillStyle = '#f2f0ec';
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, S, S);

  // Woven sailcloth grain + horizontal wind folds
  for (let i = 0; i < S; i += 6) {
    ctx.fillStyle = i % 12 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, i, S, 3);
    ctx.fillRect(i, 0, 2, S);
  }
  for (let x = 0; x < S; x += 2) {
    const wave = Math.sin(x * 0.08) * 28 + 128;
    hctx.fillStyle = `rgb(${Math.round(wave)},${Math.round(wave)},${Math.round(wave)})`;
    hctx.fillRect(x, 0, 2, S);
  }
  // Stitched light trim stripes top & bottom + emblem diamond
  ctx.fillStyle = 'rgba(255,244,210,0.82)';
  ctx.fillRect(0, 14, S, 10);
  ctx.fillRect(0, S - 24, S, 10);
  ctx.beginPath();
  ctx.moveTo(S * 0.45, S * 0.28);
  ctx.lineTo(S * 0.62, S * 0.5);
  ctx.lineTo(S * 0.45, S * 0.72);
  ctx.lineTo(S * 0.28, S * 0.5);
  ctx.closePath();
  ctx.fill();

  return {
    map: finalizeTexture(c, true, anisotropy, 1, 1, true),
    normalMap: finalizeTexture(heightCanvasToNormalCanvas(h, 2.0), false, anisotropy, 1, 1, true),
  };
}

/**
 * Coarse fibrous coconut husk coir texture.
 */
function createCoconutHuskPBR(anisotropy: number): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } {
  const S = 256;
  const [c, ctx] = makeCanvas(S);
  const [h, hctx] = makeCanvas(S);
  ctx.fillStyle = '#633c1e';
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, S, S);

  let s = 2293;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 420; i++) {
    const x = rand() * S;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(148, 102, 58, 0.45)' : 'rgba(42, 22, 8, 0.42)';
    ctx.lineWidth = 1.2 + rand() * 1.6;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.quadraticCurveTo(x + (rand() - 0.5) * 18, S * 0.5, x + (rand() - 0.5) * 12, S);
    ctx.stroke();

    hctx.strokeStyle = i % 2 === 0 ? '#b8b8b8' : '#4a4a4a';
    hctx.lineWidth = 1.5;
    hctx.beginPath();
    hctx.moveTo(x, 0);
    hctx.lineTo(x + (rand() - 0.5) * 10, S);
    hctx.stroke();
  }
  return {
    map: finalizeTexture(c, true, anisotropy),
    normalMap: finalizeTexture(heightCanvasToNormalCanvas(h, 2.8), false, anisotropy),
  };
}

/**
 * Pelagic shark dermal denticle hide (neutral white-grey base so primaryColor tints both reef sharks & bosses!).
 */
function createSharkSkinPBR(anisotropy: number): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } {
  const S = 256;
  const [c, ctx] = makeCanvas(S);
  const [h, hctx] = makeCanvas(S);

  const grad = ctx.createLinearGradient(0, 0, 0, S);
  grad.addColorStop(0, '#c8d2d9');
  grad.addColorStop(0.55, '#dde5ea');
  grad.addColorStop(1, '#f5f8fa');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, S, S);

  let s = 6101;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  // Fine overlapping dermal denticles + subtle counter-shading mottling
  for (let i = 0; i < 1400; i++) {
    const x = rand() * S;
    const y = rand() * S;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(65,82,96,0.12)';
    ctx.fillRect(x, y, 3, 2);
    const hv = i % 2 === 0 ? 154 : 104;
    hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hctx.fillRect(x, y, 2.5, 2.5);
  }
  // 5 dark gill slits & subtle battle scars
  ctx.strokeStyle = 'rgba(28,38,48,0.68)';
  ctx.lineWidth = 3;
  hctx.strokeStyle = '#242424';
  hctx.lineWidth = 3.5;
  for (let g = 0; g < 5; g++) {
    const gx = 92 + g * 12;
    ctx.beginPath(); ctx.moveTo(gx, 108); ctx.lineTo(gx - 3, 146); ctx.stroke();
    hctx.beginPath(); hctx.moveTo(gx, 108); hctx.lineTo(gx - 3, 146); hctx.stroke();
  }
  ctx.strokeStyle = 'rgba(248,252,255,0.52)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(36, 72); ctx.lineTo(74, 88);
  ctx.moveTo(174, 62); ctx.lineTo(212, 74);
  ctx.stroke();

  return {
    map: finalizeTexture(c, true, anisotropy),
    normalMap: finalizeTexture(heightCanvasToNormalCanvas(h, 2.4), false, anisotropy),
  };
}

/**
 * Hexagonal olive-gold sea turtle carapace scutes with deep organic plate seams.
 */
function createTurtleShellPBR(anisotropy: number): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } {
  const S = 256;
  const [c, ctx] = makeCanvas(S);
  const [h, hctx] = makeCanvas(S);
  ctx.fillStyle = '#264d3b';
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#303030';
  hctx.fillRect(0, 0, S, S);

  const hexR = 28;
  const dx = hexR * 1.68;
  const dy = hexR * 1.48;
  for (let row = -1; row < 8; row++) {
    for (let col = -1; col < 7; col++) {
      const cx = col * dx + (row % 2) * (dx * 0.5);
      const cy = row * dy;
      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, hexR);
      g.addColorStop(0, '#c8a352');
      g.addColorStop(0.55, '#3b7a57');
      g.addColorStop(1, '#1b3c2d');
      ctx.fillStyle = g;
      hctx.fillStyle = '#d4d4d4';
      for (const target of [ctx, hctx]) {
        target.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
          const px = cx + Math.cos(a) * (hexR - 3);
          const py = cy + Math.sin(a) * (hexR - 3);
          if (k === 0) target.moveTo(px, py);
          else target.lineTo(px, py);
        }
        target.closePath();
        target.fill();
      }
      ctx.strokeStyle = '#182b20';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }
  return {
    map: finalizeTexture(c, true, anisotropy),
    normalMap: finalizeTexture(heightCanvasToNormalCanvas(h, 3.4), false, anisotropy),
  };
}

/**
 * Mottled crimson coastal crab shell chitin with sun-speckled highlights.
 */
function createCrabShellPBR(anisotropy: number): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } {
  const S = 256;
  const [c, ctx] = makeCanvas(S);
  const [h, hctx] = makeCanvas(S);
  ctx.fillStyle = '#d9383a';
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, S, S);

  let s = 8821;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 650; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const rad = 2 + rand() * 7;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 168, 92, 0.32)' : i % 2 === 0 ? 'rgba(138, 18, 26, 0.34)' : 'rgba(255, 224, 196, 0.22)';
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
    const hv = i % 2 === 0 ? 156 : 108;
    hctx.fillStyle = `rgba(${hv},${hv},${hv},0.45)`;
    hctx.beginPath();
    hctx.arc(x, y, rad * 0.75, 0, Math.PI * 2);
    hctx.fill();
  }
  return {
    map: finalizeTexture(c, true, anisotropy),
    normalMap: finalizeTexture(heightCanvasToNormalCanvas(h, 2.2), false, anisotropy),
  };
}

/**
 * Neutral directional hair-strand fur texture (tints cleanly for island boars & coastal goats).
 */
function createAnimalFurPBR(anisotropy: number): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } {
  const S = 256;
  const [c, ctx] = makeCanvas(S);
  const [h, hctx] = makeCanvas(S);
  ctx.fillStyle = '#e6e2dc';
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, S, S);

  let s = 3917;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 1600; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const len = 8 + rand() * 14;
    const light = i % 2 === 0;
    ctx.strokeStyle = light ? 'rgba(255,252,248,0.45)' : 'rgba(128,122,116,0.38)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 4, y + len);
    ctx.stroke();

    hctx.strokeStyle = light ? '#c4c4c4' : '#4e4e4e';
    hctx.lineWidth = 1.4;
    hctx.beginPath();
    hctx.moveTo(x, y);
    hctx.lineTo(x, y + len);
    hctx.stroke();
  }
  return {
    map: finalizeTexture(c, true, anisotropy, 2, 2),
    normalMap: finalizeTexture(heightCanvasToNormalCanvas(h, 2.6), false, anisotropy, 2, 2),
  };
}

/**
 * Sparkling wind-drifted polar snowfield texture (replaces reused sand texture on snowy islands).
 */
function createSnowfieldPBR(anisotropy: number): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } {
  const S = 256;
  const [c, ctx] = makeCanvas(S);
  const [h, hctx] = makeCanvas(S);
  ctx.fillStyle = '#e8f5ff';
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#848484';
  hctx.fillRect(0, 0, S, S);

  // Soft wind-carved snowdrifts
  for (let y = 0; y < S; y += 3) {
    const wave = Math.sin(y * 0.09) * 0.5 + 0.5;
    ctx.fillStyle = wave > 0.5 ? 'rgba(255,255,255,0.28)' : 'rgba(164,204,232,0.22)';
    ctx.fillRect(0, y, S, 3);
    const hv = Math.round(108 + wave * 42);
    hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hctx.fillRect(0, y, S, 3);
  }
  let s = 1291;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 650; i++) {
    const x = rand() * S;
    const y = rand() * S;
    ctx.fillStyle = i % 3 === 0 ? '#ffffff' : 'rgba(186,222,248,0.45)';
    ctx.fillRect(x, y, 2, 2);
  }
  return {
    map: finalizeTexture(c, true, anisotropy, 4, 4),
    normalMap: finalizeTexture(heightCanvasToNormalCanvas(h, 1.8), false, anisotropy, 4, 4),
  };
}

/**
 * Dark wet splintered wood grain for shark-bite damage gashes.
 */
function createSplinterWoodPBR(anisotropy: number): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } {
  const S = 256;
  const [c, ctx] = makeCanvas(S);
  const [h, hctx] = makeCanvas(S);
  ctx.fillStyle = '#2d190c';
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#606060';
  hctx.fillRect(0, 0, S, S);

  let s = 4913;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 180; i++) {
    const y = rand() * S;
    ctx.fillStyle = i % 3 === 0 ? '#5c361a' : '#180c05';
    ctx.fillRect(0, y, S, 1.5 + rand() * 3.5);
    hctx.fillStyle = i % 3 === 0 ? '#d8d8d8' : '#1e1e1e';
    hctx.fillRect(0, y, S, 2.5);
  }
  return {
    map: finalizeTexture(c, true, anisotropy),
    normalMap: finalizeTexture(heightCanvasToNormalCanvas(h, 3.6), false, anisotropy),
  };
}

export function createMaterialBank(renderer: THREE.WebGLRenderer): ProceduralMaterialBank {
  const aniso = renderer.capabilities.getMaxAnisotropy();
  const textures: THREE.Texture[] = [];
  const track = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  const raftPbr = createWoodPlanksPBR(['#d29b58', '#c68d4a', '#ba8241'], '#7a491d', '#44260d', 5, aniso);
  track(raftPbr.map); track(raftPbr.normalMap); track(raftPbr.roughnessMap);

  const darkPbr = createWoodPlanksPBR(['#7e512b', '#6d4421', '#5f3a1b'], '#3d210b', '#221105', 4, aniso);
  track(darkPbr.map); track(darkPbr.normalMap); track(darkPbr.roughnessMap);

  const cratePbr = createWoodPlanksPBR(['#ba8647', '#ab763b', '#9e6b34'], '#633c17', '#351c08', 3, aniso);
  track(cratePbr.map); track(cratePbr.normalMap); track(cratePbr.roughnessMap);

  const barrelPbr = createBarrelPBR(aniso);
  track(barrelPbr.map); track(barrelPbr.normalMap); track(barrelPbr.roughnessMap);

  const sandPbr = createLayeredTerrainDetailPBR([236, 214, 156], [20, 18, 14], 'sand', aniso, 6);
  track(sandPbr.map); track(sandPbr.normalMap); track(sandPbr.roughnessMap);

  const grassPbr = createLayeredTerrainDetailPBR([82, 156, 58], [26, 36, 18], 'grass', aniso, 6);
  track(grassPbr.map); track(grassPbr.normalMap); track(grassPbr.roughnessMap);

  const rockPbr = createLayeredTerrainDetailPBR([116, 122, 126], [34, 34, 32], 'rock', aniso, 3);
  track(rockPbr.map); track(rockPbr.normalMap); track(rockPbr.roughnessMap);

  const volcPbr = createLayeredTerrainDetailPBR([54, 46, 48], [26, 16, 14], 'rock', aniso, 3);
  track(volcPbr.map); track(volcPbr.normalMap); track(volcPbr.roughnessMap);

  const terrainDetailPbr = createLayeredTerrainDetailPBR([235, 235, 232], [22, 22, 20], 'terrain_detail', aniso, 8);
  track(terrainDetailPbr.map); track(terrainDetailPbr.normalMap); track(terrainDetailPbr.roughnessMap);

  const soilPbr = createLayeredTerrainDetailPBR([92, 60, 34], [24, 18, 12], 'soil', aniso, 2);
  track(soilPbr.map); track(soilPbr.normalMap); track(soilPbr.roughnessMap);

  const palmBarkPbr = createPalmBarkPBR(aniso);
  track(palmBarkPbr.map); track(palmBarkPbr.normalMap);

  const palmFrondPbr = createPalmFrondTexture(aniso);
  track(palmFrondPbr.map); track(palmFrondPbr.normalMap);

  const grassTuftTex = track(createBladeTuftTexture(false, aniso));
  const kelpTuftTex = track(createBladeTuftTexture(true, aniso));

  const sailPbr = createSailPBR(false, aniso);
  track(sailPbr.map); track(sailPbr.normalMap);

  const pirateSailPbr = createSailPBR(true, aniso);
  track(pirateSailPbr.map); track(pirateSailPbr.normalMap);

  const ropePbr = createRopePBR(aniso);
  track(ropePbr.map); track(ropePbr.normalMap);

  const ironPbr = createHammeredMetalPBR('#525b66', aniso);
  track(ironPbr.map); track(ironPbr.normalMap);

  const brassPbr = createHammeredMetalPBR('#d6a54b', aniso);
  track(brassPbr.map); track(brassPbr.normalMap);

  const raftPlank = new THREE.MeshStandardMaterial({
    map: raftPbr.map,
    normalMap: raftPbr.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: raftPbr.roughnessMap,
    roughness: 0.85,
    metalness: 0.05,
  });

  const darkWood = new THREE.MeshStandardMaterial({
    map: darkPbr.map,
    normalMap: darkPbr.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: darkPbr.roughnessMap,
    roughness: 0.88,
    metalness: 0.05,
  });

  const crateWood = new THREE.MeshStandardMaterial({
    map: cratePbr.map,
    normalMap: cratePbr.normalMap,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap: cratePbr.roughnessMap,
    roughness: 0.82,
    metalness: 0.05,
  });

  const barrelWood = new THREE.MeshStandardMaterial({
    map: barrelPbr.map,
    normalMap: barrelPbr.normalMap,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: barrelPbr.roughnessMap,
    roughness: 0.78,
    metalness: 0.18,
  });

  const rope = new THREE.MeshStandardMaterial({
    map: ropePbr.map,
    normalMap: ropePbr.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughness: 0.94,
    metalness: 0.0,
  });

  const iron = new THREE.MeshStandardMaterial({
    map: ironPbr.map,
    normalMap: ironPbr.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.34,
    metalness: 0.88,
  });

  const brass = new THREE.MeshStandardMaterial({
    map: brassPbr.map,
    normalMap: brassPbr.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.24,
    metalness: 0.92,
  });

  const sailCloth = new THREE.MeshStandardMaterial({
    map: sailPbr.map,
    normalMap: sailPbr.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.86,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const pirateSail = new THREE.MeshStandardMaterial({
    map: pirateSailPbr.map,
    normalMap: pirateSailPbr.normalMap,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughness: 0.88,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const sand = new THREE.MeshStandardMaterial({
    map: sandPbr.map,
    normalMap: sandPbr.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.9,
    metalness: 0.02,
  });

  const grass = new THREE.MeshStandardMaterial({
    map: grassPbr.map,
    normalMap: grassPbr.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.88,
    metalness: 0.02,
  });

  const rock = new THREE.MeshStandardMaterial({
    map: rockPbr.map,
    normalMap: rockPbr.normalMap,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: rockPbr.roughnessMap,
    roughness: 0.88,
    metalness: 0.08,
    flatShading: true,
  });

  const volcanicRock = new THREE.MeshStandardMaterial({
    map: volcPbr.map,
    normalMap: volcPbr.normalMap,
    normalScale: new THREE.Vector2(1.3, 1.3),
    roughnessMap: volcPbr.roughnessMap,
    roughness: 0.85,
    metalness: 0.14,
    flatShading: true,
  });

  const snowPbr = createSnowfieldPBR(aniso);
  track(snowPbr.map); track(snowPbr.normalMap);

  const snow = new THREE.MeshStandardMaterial({
    map: snowPbr.map,
    normalMap: snowPbr.normalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 0.58,
    metalness: 0.08,
  });

  const palmBark = new THREE.MeshStandardMaterial({
    map: palmBarkPbr.map,
    normalMap: palmBarkPbr.normalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughness: 0.92,
    metalness: 0.02,
  });

  const palmLeaf = new THREE.MeshStandardMaterial({
    map: palmFrondPbr.map,
    normalMap: palmFrondPbr.normalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    alphaTest: 0.42,
    roughness: 0.56,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const fernLeaf = new THREE.MeshStandardMaterial({
    map: palmFrondPbr.map,
    normalMap: palmFrondPbr.normalMap,
    color: 0x9ce878,
    alphaTest: 0.42,
    roughness: 0.62,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const grassBlade = new THREE.MeshStandardMaterial({
    map: grassTuftTex,
    alphaTest: 0.42,
    roughness: 0.72,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const bushLeaf = new THREE.MeshStandardMaterial({
    map: grassPbr.map,
    normalMap: grassPbr.normalMap,
    color: 0x5ab840,
    roughness: 0.74,
    metalness: 0.02,
  });

  const kelpLeaf = new THREE.MeshStandardMaterial({
    map: kelpTuftTex,
    alphaTest: 0.35,
    roughness: 0.58,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  const islandTerrain = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: terrainDetailPbr.map,
    normalMap: terrainDetailPbr.normalMap,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughness: 0.9,
    metalness: 0.02,
  });

  const soil = new THREE.MeshStandardMaterial({
    map: soilPbr.map,
    normalMap: soilPbr.normalMap,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughness: 0.95,
    metalness: 0.0,
  });

  const defaultTheme = RAFT_THEME_MAP.teak;
  const paintedTrimPbr = createPaintedTrimPBR(defaultTheme.trimHex, aniso);
  track(paintedTrimPbr.map); track(paintedTrimPbr.normalMap);

  const ironDeckPbr = createRivetedIronDeckPBR(aniso);
  track(ironDeckPbr.map); track(ironDeckPbr.normalMap); track(ironDeckPbr.roughnessMap);

  const stripedSailPbr = createStripedSailPBR(defaultTheme.sailHex, defaultTheme.sailStripeHex, aniso);
  track(stripedSailPbr.map); track(stripedSailPbr.normalMap);

  const pirateHullPbr = createWoodPlanksPBR(['#2a1d1b', '#221716', '#331d1b'], '#140c0b', '#0b0606', 6, aniso);
  track(pirateHullPbr.map); track(pirateHullPbr.normalMap); track(pirateHullPbr.roughnessMap);

  // Swap initial sailCloth to use our crisp striped compass-rose sail texture
  sailCloth.map = stripedSailPbr.map;
  sailCloth.normalMap = stripedSailPbr.normalMap;
  sailCloth.needsUpdate = true;

  const paintedTrim = new THREE.MeshStandardMaterial({
    map: paintedTrimPbr.map,
    normalMap: paintedTrimPbr.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.62,
    metalness: 0.14,
  });

  const ironDeck = new THREE.MeshStandardMaterial({
    map: ironDeckPbr.map,
    normalMap: ironDeckPbr.normalMap,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: ironDeckPbr.roughnessMap,
    roughness: 0.42,
    metalness: 0.78,
  });

  const flagBannerPbr = createFlagBannerPBR(aniso);
  track(flagBannerPbr.map); track(flagBannerPbr.normalMap);

  const flagBanner = new THREE.MeshStandardMaterial({
    map: flagBannerPbr.map,
    normalMap: flagBannerPbr.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    color: new THREE.Color(defaultTheme.trimHex),
    roughness: 0.78,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  const hammockFabric = new THREE.MeshStandardMaterial({
    map: stripedSailPbr.map,
    roughness: 0.85,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const pirateHull = new THREE.MeshStandardMaterial({
    map: pirateHullPbr.map,
    normalMap: pirateHullPbr.normalMap,
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughnessMap: pirateHullPbr.roughnessMap,
    roughness: 0.82,
    metalness: 0.12,
  });

  // Cache per-theme textures so switching raft color themes is instant & zero-leak
  const themeCache = new Map<
    RaftThemeId,
    {
      plank: { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture };
      trim: { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture };
      sail: { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture };
      trimHex: string;
    }
  >();
  themeCache.set('teak', {
    plank: raftPbr,
    trim: paintedTrimPbr,
    sail: stripedSailPbr,
    trimHex: defaultTheme.trimHex,
  });

  const applyRaftTheme = (themeId: RaftThemeId) => {
    const def = RAFT_THEME_MAP[themeId] ?? RAFT_THEME_MAP.teak;
    let entry = themeCache.get(def.id);
    if (!entry) {
      const plank = createWoodPlanksPBR([...def.plankColors], def.grainHex, def.seamHex, 5, aniso);
      track(plank.map); track(plank.normalMap); track(plank.roughnessMap);
      const trim = createPaintedTrimPBR(def.trimHex, aniso);
      track(trim.map); track(trim.normalMap);
      const sail = createStripedSailPBR(def.sailHex, def.sailStripeHex, aniso);
      track(sail.map); track(sail.normalMap);
      entry = { plank, trim, sail, trimHex: def.trimHex };
      themeCache.set(def.id, entry);
    }

    raftPlank.map = entry.plank.map;
    raftPlank.normalMap = entry.plank.normalMap;
    raftPlank.roughnessMap = entry.plank.roughnessMap;
    raftPlank.needsUpdate = true;

    paintedTrim.map = entry.trim.map;
    paintedTrim.normalMap = entry.trim.normalMap;
    paintedTrim.needsUpdate = true;

    sailCloth.map = entry.sail.map;
    sailCloth.normalMap = entry.sail.normalMap;
    sailCloth.needsUpdate = true;

    hammockFabric.map = entry.sail.map;
    hammockFabric.needsUpdate = true;

    flagBanner.color.set(entry.trimHex);
    flagBanner.needsUpdate = true;
  };

  const clothWeavePbr = createClothWeavePBR(aniso);
  track(clothWeavePbr.map); track(clothWeavePbr.normalMap);

  const leatherPbr = createLeatherPBR(aniso);
  track(leatherPbr.map); track(leatherPbr.normalMap); track(leatherPbr.roughnessMap);

  const skinNormal = track(createSkinNormalMap(aniso));

  const leather = new THREE.MeshStandardMaterial({
    map: leatherPbr.map,
    normalMap: leatherPbr.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: leatherPbr.roughnessMap,
    roughness: 0.72,
    metalness: 0.08,
  });

  const faceCache = new Map<string, THREE.CanvasTexture>();
  const getFaceTexture = (skinHex: string, isPirate = false, hairHex = '#2c1e16') => {
    const key = `${skinHex}|${isPirate ? 1 : 0}|${hairHex}`;
    let tex = faceCache.get(key);
    if (!tex) {
      tex = createPaintedFaceTexture(skinHex, isPirate, hairHex, aniso);
      track(tex);
      faceCache.set(key, tex);
    }
    return tex;
  };

  const roofShinglePbr = createRoofShinglePBR(aniso);
  track(roofShinglePbr.map); track(roofShinglePbr.normalMap); track(roofShinglePbr.roughnessMap);

  const stoneBrickPbr = createStoneBrickPBR(aniso);
  track(stoneBrickPbr.map); track(stoneBrickPbr.normalMap); track(stoneBrickPbr.roughnessMap);

  const verdigrisCopperPbr = createVerdigrisCopperPBR(aniso);
  track(verdigrisCopperPbr.map); track(verdigrisCopperPbr.normalMap); track(verdigrisCopperPbr.roughnessMap);

  const blueprintPbr = createBlueprintPaperPBR(aniso);
  track(blueprintPbr.map); track(blueprintPbr.normalMap);

  const freshWaterPbr = createFreshWaterPBR(aniso);
  track(freshWaterPbr.map); track(freshWaterPbr.normalMap);

  const coconutHuskPbr = createCoconutHuskPBR(aniso);
  track(coconutHuskPbr.map); track(coconutHuskPbr.normalMap);

  const splinterWoodPbr = createSplinterWoodPBR(aniso);
  track(splinterWoodPbr.map); track(splinterWoodPbr.normalMap);

  const sharkSkinPbr = createSharkSkinPBR(aniso);
  track(sharkSkinPbr.map); track(sharkSkinPbr.normalMap);

  const turtleShellPbr = createTurtleShellPBR(aniso);
  track(turtleShellPbr.map); track(turtleShellPbr.normalMap);

  const crabShellPbr = createCrabShellPBR(aniso);
  track(crabShellPbr.map); track(crabShellPbr.normalMap);

  const animalFurPbr = createAnimalFurPBR(aniso);
  track(animalFurPbr.map); track(animalFurPbr.normalMap);

  const roofShingle = new THREE.MeshStandardMaterial({
    map: roofShinglePbr.map,
    normalMap: roofShinglePbr.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: roofShinglePbr.roughnessMap,
    roughness: 0.88,
    metalness: 0.04,
  });

  const stoneBrick = new THREE.MeshStandardMaterial({
    map: stoneBrickPbr.map,
    normalMap: stoneBrickPbr.normalMap,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: stoneBrickPbr.roughnessMap,
    roughness: 0.86,
    metalness: 0.06,
  });

  const verdigrisCopper = new THREE.MeshStandardMaterial({
    map: verdigrisCopperPbr.map,
    normalMap: verdigrisCopperPbr.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: verdigrisCopperPbr.roughnessMap,
    roughness: 0.46,
    metalness: 0.72,
  });

  const blueprintPaper = new THREE.MeshStandardMaterial({
    map: blueprintPbr.map,
    normalMap: blueprintPbr.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.82,
    metalness: 0.02,
  });

  const freshWater = new THREE.MeshStandardMaterial({
    map: freshWaterPbr.map,
    normalMap: freshWaterPbr.normalMap,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.08,
    metalness: 0.22,
  });

  const coconutHusk = new THREE.MeshStandardMaterial({
    map: coconutHuskPbr.map,
    normalMap: coconutHuskPbr.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughness: 0.9,
    metalness: 0.02,
  });

  const splinterWood = new THREE.MeshStandardMaterial({
    map: splinterWoodPbr.map,
    normalMap: splinterWoodPbr.normalMap,
    normalScale: new THREE.Vector2(1.3, 1.3),
    roughness: 0.92,
    metalness: 0.02,
  });

  const turtleShell = new THREE.MeshStandardMaterial({
    map: turtleShellPbr.map,
    normalMap: turtleShellPbr.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughness: 0.48,
    metalness: 0.1,
  });

  const crabShell = new THREE.MeshStandardMaterial({
    map: crabShellPbr.map,
    normalMap: crabShellPbr.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.36,
    metalness: 0.16,
  });

  const allMaterials = [
    raftPlank, darkWood, paintedTrim, ironDeck, flagBanner, hammockFabric, pirateHull,
    crateWood, barrelWood, rope, iron, brass,
    sailCloth, pirateSail, sand, grass, rock, volcanicRock, snow,
    palmBark, palmLeaf, fernLeaf, grassBlade, bushLeaf, kelpLeaf,
    islandTerrain, soil, leather,
    roofShingle, stoneBrick, verdigrisCopper, blueprintPaper, freshWater,
    coconutHusk, splinterWood, turtleShell, crabShell,
  ];

  return {
    raftPlank,
    darkWood,
    paintedTrim,
    ironDeck,
    flagBanner,
    hammockFabric,
    pirateHull,
    barrelWood,
    rope,
    iron,
    brass,
    sailCloth,
    pirateSail,
    sand,
    grass,
    rock,
    volcanicRock,
    snow,
    palmBark,
    palmLeaf,
    fernLeaf,
    grassBlade,
    bushLeaf,
    kelpLeaf,
    islandTerrain,
    soil,
    crateWood,
    roofShingle,
    stoneBrick,
    verdigrisCopper,
    blueprintPaper,
    freshWater,
    coconutHusk,
    splinterWood,
    turtleShell,
    crabShell,
    sharkSkinMap: sharkSkinPbr.map,
    sharkSkinNormal: sharkSkinPbr.normalMap,
    animalFurMap: animalFurPbr.map,
    animalFurNormal: animalFurPbr.normalMap,
    clothWeaveMap: clothWeavePbr.map,
    clothWeaveNormal: clothWeavePbr.normalMap,
    leather,
    skinNormal,
    getFaceTexture,
    textures,
    applyRaftTheme,
    dispose: () => {
      for (const m of allMaterials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
