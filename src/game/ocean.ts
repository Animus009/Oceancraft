import * as THREE from 'three';
import type { WeatherType } from './types';

/**
 * Exact synchronized Gerstner-style wave height function shared between CPU buoyancy
 * (raft, floating barrels, player swimming, sharks, ships) and GPU ocean vertex shader.
 */
export function sampleWaveHeight(x: number, z: number, time: number, stormFactor = 0): number {
  const ampScale = 1 + stormFactor * 1.45;
  const w1 = Math.sin(x * 0.095 + z * 0.055 + time * 1.25) * 0.34;
  const w2 = Math.sin(x * -0.065 + z * 0.125 + time * 1.65) * 0.22;
  const w3 = Math.cos(x * 0.17 - z * 0.14 + time * 2.15) * 0.11;
  return (w1 + w2 + w3) * ampScale;
}

export function sampleWaveSlope(
  x: number,
  z: number,
  time: number,
  stormFactor = 0,
): { pitch: number; roll: number } {
  const eps = 1.6;
  const hL = sampleWaveHeight(x - eps, z, time, stormFactor);
  const hR = sampleWaveHeight(x + eps, z, time, stormFactor);
  const hB = sampleWaveHeight(x, z - eps, time, stormFactor);
  const hF = sampleWaveHeight(x, z + eps, time, stormFactor);
  return {
    roll: Math.atan2(hL - hR, eps * 2) * 0.55,
    pitch: Math.atan2(hF - hB, eps * 2) * 0.55,
  };
}

export interface OceanEnvironment {
  oceanMesh: THREE.Mesh;
  oceanMaterial: THREE.ShaderMaterial;
  skyMesh: THREE.Mesh;
  skyMaterial: THREE.ShaderMaterial;
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  sunDisc: THREE.Mesh;
  cloudsGroup: THREE.Group;
  rainPoints: THREE.Object3D;
  starsPoints: THREE.Points;
  update: (
    time: number,
    dt: number,
    timeOfDay: number,
    weather: WeatherType,
    centerPos: THREE.Vector3,
    isUnderwater: boolean,
    scene: THREE.Scene,
    onThunder?: () => void,
    windAngle?: number,
    windKnots?: number,
  ) => number; // returns current stormFactor
  getLightningFlash: () => number;
  dispose: () => void;
}

function createSoftParticleTexture(size = 128, warm = false): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const half = size * 0.5;
  const g = ctx.createRadialGradient(half, half, 0, half, half, half);
  if (warm) {
    g.addColorStop(0, 'rgba(255, 248, 212, 1.0)');
    g.addColorStop(0.35, 'rgba(255, 224, 150, 0.55)');
    g.addColorStop(1, 'rgba(255, 210, 120, 0.0)');
  } else {
    g.addColorStop(0, 'rgba(240, 248, 255, 0.85)');
    g.addColorStop(0.45, 'rgba(218, 234, 246, 0.36)');
    g.addColorStop(1, 'rgba(200, 225, 242, 0.0)');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const OCEAN_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uStorm;
  uniform vec2 uCenter;

  varying vec3 vWorldPos;
  varying float vWaveY;
  varying vec3 vNormal;

  float waveH(vec2 p, float t, float amp) {
    float w1 = sin(p.x * 0.095 + p.y * 0.055 + t * 1.25) * 0.34;
    float w2 = sin(p.x * -0.065 + p.y * 0.125 + t * 1.65) * 0.22;
    float w3 = cos(p.x * 0.17 - p.y * 0.14 + t * 2.15) * 0.11;
    float micro = sin(p.x * 0.42 + p.y * 0.36 + t * 3.1) * 0.045;
    return (w1 + w2 + w3 + micro) * amp;
  }

  void main() {
    float amp = 1.0 + uStorm * 1.45;
    vec3 localPos = position;
    vec2 wp = localPos.xz + uCenter;
    float h = waveH(wp, uTime, amp);
    localPos.y = h;

    float eps = 0.7;
    float hX = waveH(wp + vec2(eps, 0.0), uTime, amp);
    float hZ = waveH(wp + vec2(0.0, eps), uTime, amp);
    vec3 n = normalize(vec3(h - hX, eps, h - hZ));

    vNormal = n;
    vWaveY = h;
    vec4 worldPosition = modelMatrix * vec4(localPos, 1.0);
    vWorldPos = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const OCEAN_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uStorm;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uDeepColor;
  uniform vec3 uShallowColor;
  uniform vec3 uSkyHorizon;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec3 vWorldPos;
  varying float vWaveY;
  varying vec3 vNormal;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  void main() {
    vec3 V = normalize(cameraPosition - vWorldPos);
    // 2-octave capillary ripple normal perturbation (crisp shimmer, 33% fewer noise ops)
    vec2 uv1 = vWorldPos.xz * 0.24 + vec2(uTime * 0.28, uTime * 0.16);
    vec2 uv2 = vWorldPos.xz * 0.68 - vec2(uTime * 0.25, uTime * -0.36);
    float r1 = vnoise(uv1) - 0.5;
    float r2 = vnoise(uv2) - 0.5;
    vec3 N = normalize(vNormal + vec3(r1 * 0.25 + r2 * 0.16, 0.0, r2 * 0.25 - r1 * 0.15));

    float ndotv = max(dot(N, V), 0.0);
    float fresnel = 0.02 + 0.98 * pow(1.0 - ndotv, 4.4);

    float crest = smoothstep(-0.35, 0.55, vWaveY);
    vec3 waterBase = mix(uDeepColor, uShallowColor, crest * 0.52 + (1.0 - ndotv) * 0.14);

    float sunWrap = max(dot(N, uSunDir) * 0.5 + 0.5, 0.0);
    waterBase *= (0.7 + 0.4 * sunWrap);
    float sss = pow(max(dot(V, -uSunDir + N * 0.45), 0.0), 3.4) * smoothstep(-0.05, 0.55, vWaveY + 0.18);
    waterBase += vec3(0.06, 0.48, 0.54) * sss * 0.62;

    vec3 color = mix(waterBase, uSkyHorizon * 1.02, clamp(fresnel * 0.84, 0.0, 0.88));

    vec3 H = normalize(uSunDir + V);
    float specBroad = pow(max(dot(N, H), 0.0), 72.0) * 0.42;
    float specSharp = pow(max(dot(N, H), 0.0), 420.0) * 2.15;
    color += uSunColor * (specBroad + specSharp);

    float foamNoise = vnoise(vWorldPos.xz * 0.82 + vec2(uTime * 0.48, uTime * 0.22));
    float foamMask = smoothstep(0.34 - uStorm * 0.17, 0.68 - uStorm * 0.14, vWaveY + foamNoise * 0.30);
    color = mix(color, vec3(0.94, 0.98, 1.0), foamMask * (0.48 + uStorm * 0.42));

    float dist = length(cameraPosition - vWorldPos);
    float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
    color = mix(color, uFogColor, clamp(fogFactor, 0.0, 1.0));

    gl_FragColor = vec4(color, 0.96);
  }
`;

const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform vec3 uTopColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uTime;
  uniform float uStorm;
  varying vec3 vDir;

  float shash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }
  float snoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(shash(i), shash(i + vec2(1.0, 0.0)), f.x),
      mix(shash(i + vec2(0.0, 1.0)), shash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  void main() {
    vec3 dir = normalize(vDir);
    float h = clamp(dir.y, 0.0, 1.0);
    vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.48));
    float horizonHaze = exp(-h * 9.5) * 0.18;
    col = mix(col, uHorizonColor * 1.12, horizonHaze);

    if (dir.y > 0.04) {
      vec2 skyUv = dir.xz / (dir.y + 0.16) * 1.4 + vec2(uTime * 0.008, uTime * 0.003);
      float c1 = snoise(skyUv * 2.2);
      float c2 = snoise(skyUv * 5.4 + vec2(3.1, -1.7));
      float cirrus = smoothstep(0.56, 0.88, c1 * 0.65 + c2 * 0.35) * smoothstep(0.04, 0.25, dir.y) * (1.0 - uStorm * 0.6);
      col = mix(col, mix(uHorizonColor, vec3(1.0), 0.72), cirrus * 0.36);
    }

    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    col += uSunColor * pow(sunDot, 7.0) * 0.24;
    col += uSunColor * pow(sunDot, 160.0) * 0.95;
    gl_FragColor = vec4(col, 1.0);
  }
`;

const SUN_RAY_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SUN_RAY_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    // Soft lateral beam edges + gentle vertical falloff toward ocean surface
    float horiz = sin(vUv.x * 3.14159265);
    horiz = pow(max(horiz, 0.0), 2.2);
    float vert = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.18, vUv.y);
    float shimmer = 0.78 + 0.22 * sin(vUv.x * 16.0 + uTime * 0.75 + vUv.y * 4.0);
    float alpha = horiz * vert * shimmer * uIntensity;
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

export function createOceanEnvironment(scene: THREE.Scene, isSoftwareGl: boolean): OceanEnvironment {
  // 1. Ocean plane — balanced vertex resolution for high FPS & smooth waves
  const oceanSegs = isSoftwareGl ? 44 : 76;
  const oceanGeo = new THREE.PlaneGeometry(520, 520, oceanSegs, oceanSegs);
  oceanGeo.rotateX(-Math.PI / 2);

  const oceanMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uStorm: { value: 0 },
      uCenter: { value: new THREE.Vector2(0, 0) },
      uSunDir: { value: new THREE.Vector3(0.5, 0.7, -0.4).normalize() },
      uSunColor: { value: new THREE.Color(0xfff4d6) },
      uDeepColor: { value: new THREE.Color(0x064875) },
      uShallowColor: { value: new THREE.Color(0x0f8fa8) },
      uSkyHorizon: { value: new THREE.Color(0x8fd6f2) },
      uFogColor: { value: new THREE.Color(0x9bdbf5) },
      uFogDensity: { value: 0.0038 },
    },
    vertexShader: OCEAN_VERT,
    fragmentShader: OCEAN_FRAG,
    transparent: true,
    side: THREE.DoubleSide,
  });

  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMaterial);
  oceanMesh.frustumCulled = false;
  oceanMesh.renderOrder = 1;
  scene.add(oceanMesh);

  // 2. Sky dome
  const skyGeo = new THREE.SphereGeometry(420, 20, 14);
  const skyMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTopColor: { value: new THREE.Color(0x1f82db) },
      uHorizonColor: { value: new THREE.Color(0xa6e1fa) },
      uSunDir: { value: new THREE.Vector3(0.5, 0.7, -0.4).normalize() },
      uSunColor: { value: new THREE.Color(0xfff4cf) },
      uTime: { value: 0 },
      uStorm: { value: 0 },
    },
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMaterial);
  skyMesh.frustumCulled = false;
  scene.add(skyMesh);

  // 3. Sun & Night Moon discs
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(12, 14, 10),
    new THREE.MeshBasicMaterial({ color: 0xfff8d9, fog: false }),
  );
  scene.add(sunDisc);

  const moonDisc = new THREE.Mesh(
    new THREE.SphereGeometry(9, 12, 8),
    new THREE.MeshBasicMaterial({ color: 0xdbeafe, fog: false }),
  );
  scene.add(moonDisc);

  // 4. Lightweight volumetric cumulus clouds (detail 1 icosahedra = 80% fewer tris)
  const cloudsGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.98,
    metalness: 0.0,
    emissive: 0x2c3e52,
    emissiveIntensity: 0.16,
    transparent: true,
    opacity: 0.9,
  });
  const cloudGeo = new THREE.IcosahedronGeometry(1, 1);
  for (let i = 0; i < 16; i++) {
    const cg = new THREE.Group();
    const angle = (i / 16) * Math.PI * 2;
    const dist = 105 + ((i * 43) % 165);
    cg.position.set(Math.cos(angle) * dist, 58 + ((i * 19) % 26), Math.sin(angle) * dist);
    const puffs = 3 + (i % 3);
    for (let p = 0; p < puffs; p++) {
      const m = new THREE.Mesh(cloudGeo, cloudMat);
      const sx = 9.5 + ((i + p) % 4) * 3.8;
      const sy = 3.4 + (p % 2) * 2.2;
      const sz = 7.8 + ((i * p) % 4) * 3.0;
      m.scale.set(sx, sy, sz);
      m.position.set((p - puffs * 0.5) * 6.4, (p % 2) * 1.8, ((p * 5) % 7) - 3);
      cg.add(m);
    }
    cg.userData = { speed: 0.65 + (i % 5) * 0.22 };
    cloudsGroup.add(cg);
  }
  scene.add(cloudsGroup);

  // 4b. Soaring coastal seagulls
  const gullsGroup = new THREE.Group();
  const gullBodyGeo = new THREE.ConeGeometry(0.11, 0.68, 5);
  gullBodyGeo.rotateX(Math.PI / 2);
  const gullWingGeo = new THREE.BoxGeometry(0.68, 0.03, 0.22);
  gullWingGeo.translate(0.34, 0, 0);
  const gullMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 });
  const gullTipMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 });
  interface GullActor {
    group: THREE.Group;
    wingL: THREE.Object3D;
    wingR: THREE.Object3D;
    orbitR: number;
    orbitSpeed: number;
    baseY: number;
    phase: number;
  }
  const gulls: GullActor[] = [];
  for (let i = 0; i < 5; i++) {
    const gg = new THREE.Group();
    const body = new THREE.Mesh(gullBodyGeo, gullMat);
    gg.add(body);
    const wingL = new THREE.Group();
    const wlm = new THREE.Mesh(gullWingGeo, i % 2 === 0 ? gullMat : gullTipMat);
    wlm.scale.x = -1;
    wingL.add(wlm);
    const wingR = new THREE.Group();
    const wrm = new THREE.Mesh(gullWingGeo, gullMat);
    wingR.add(wrm);
    gg.add(wingL, wingR);
    gullsGroup.add(gg);
    gulls.push({
      group: gg,
      wingL,
      wingR,
      orbitR: 22 + i * 9,
      orbitSpeed: 0.16 + (i % 3) * 0.05,
      baseY: 16 + (i % 4) * 5.5,
      phase: i * 1.15,
    });
  }
  scene.add(gullsGroup);

  // 5. Starfield for night sky
  const starCount = 340;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(0.12 + Math.random() * 0.88);
    const r = 360;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xe6f0ff,
    size: 2.2,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0,
    fog: false,
  });
  const starsPoints = new THREE.Points(starGeo, starMat);
  scene.add(starsPoints);

  // 6a. Dynamic Weather VFX — Wind-Driven Rain Streaks (LineSegments for sharp streaking rain)
  const rainCount = isSoftwareGl ? 220 : 520;
  const rainBase = new Float32Array(rainCount * 3);
  const rainLinePos = new Float32Array(rainCount * 6);
  for (let i = 0; i < rainCount; i++) {
    const rx = (Math.random() - 0.5) * 56;
    const ry = Math.random() * 28;
    const rz = (Math.random() - 0.5) * 56;
    rainBase[i * 3] = rx;
    rainBase[i * 3 + 1] = ry;
    rainBase[i * 3 + 2] = rz;
    rainLinePos[i * 6] = rx;
    rainLinePos[i * 6 + 1] = ry;
    rainLinePos[i * 6 + 2] = rz;
    rainLinePos[i * 6 + 3] = rx - 0.18;
    rainLinePos[i * 6 + 4] = ry + 1.05;
    rainLinePos[i * 6 + 5] = rz;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainLinePos, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xcbe8f8,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const rainPoints = new THREE.LineSegments(rainGeo, rainMat);
  rainPoints.visible = false;
  rainPoints.frustumCulled = false;
  scene.add(rainPoints);

  // 6b. Dynamic Weather VFX — Storm Sea-Spray Mist & Heavy Fog Drifting Wisps
  const softMistTex = createSoftParticleTexture(128, false);
  const warmMoteTex = createSoftParticleTexture(64, true);

  const fogWispCount = isSoftwareGl ? 55 : 105;
  const fogPos = new Float32Array(fogWispCount * 3);
  const fogPhases = new Float32Array(fogWispCount);
  for (let i = 0; i < fogWispCount; i++) {
    fogPos[i * 3] = (Math.random() - 0.5) * 90;
    fogPos[i * 3 + 1] = 1.2 + Math.random() * 14.5;
    fogPos[i * 3 + 2] = (Math.random() - 0.5) * 90;
    fogPhases[i] = Math.random() * Math.PI * 2;
  }
  const fogGeo = new THREE.BufferGeometry();
  fogGeo.setAttribute('position', new THREE.BufferAttribute(fogPos, 3));
  const fogMat = new THREE.PointsMaterial({
    map: softMistTex,
    color: 0xdbeaf4,
    size: 16.5,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const fogPoints = new THREE.Points(fogGeo, fogMat);
  fogPoints.visible = false;
  fogPoints.frustumCulled = false;
  fogPoints.renderOrder = 3;
  scene.add(fogPoints);

  const sprayCount = isSoftwareGl ? 70 : 140;
  const sprayPos = new Float32Array(sprayCount * 3);
  for (let i = 0; i < sprayCount; i++) {
    sprayPos[i * 3] = (Math.random() - 0.5) * 58;
    sprayPos[i * 3 + 1] = 0.25 + Math.random() * 5.2;
    sprayPos[i * 3 + 2] = (Math.random() - 0.5) * 58;
  }
  const sprayGeo = new THREE.BufferGeometry();
  sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPos, 3));
  const sprayMat = new THREE.PointsMaterial({
    map: softMistTex,
    color: 0xe6f6ff,
    size: 2.8,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const sprayPoints = new THREE.Points(sprayGeo, sprayMat);
  sprayPoints.visible = false;
  sprayPoints.frustumCulled = false;
  sprayPoints.renderOrder = 2;
  scene.add(sprayPoints);

  // 6c. Dynamic Weather VFX — Forked 3D Storm Lightning Bolt (Main Trunk + 2 Branches)
  const lightningGroup = new THREE.Group();
  const boltVerts = new Float32Array(12 * 3);
  const boltGeo = new THREE.BufferGeometry();
  boltGeo.setAttribute('position', new THREE.BufferAttribute(boltVerts, 3));
  const boltMat = new THREE.LineBasicMaterial({
    color: 0xf0f9ff,
    transparent: true,
    opacity: 0,
    fog: false,
  });
  const lightningBolt = new THREE.Line(boltGeo, boltMat);
  lightningBolt.frustumCulled = false;

  const branchAVerts = new Float32Array(6 * 3);
  const branchAGeo = new THREE.BufferGeometry();
  branchAGeo.setAttribute('position', new THREE.BufferAttribute(branchAVerts, 3));
  const boltBranchA = new THREE.Line(branchAGeo, boltMat);
  boltBranchA.frustumCulled = false;

  const branchBVerts = new Float32Array(6 * 3);
  const branchBGeo = new THREE.BufferGeometry();
  branchBGeo.setAttribute('position', new THREE.BufferAttribute(branchBVerts, 3));
  const boltBranchB = new THREE.Line(branchBGeo, boltMat);
  boltBranchB.frustumCulled = false;

  lightningGroup.add(lightningBolt, boltBranchA, boltBranchB);
  lightningGroup.visible = false;
  scene.add(lightningGroup);

  const randomizeLightningBolt = (cx: number, cz: number) => {
    const ang = Math.random() * Math.PI * 2;
    const dist = 68 + Math.random() * 92;
    let bx = cx + Math.cos(ang) * dist;
    let bz = cz + Math.sin(ang) * dist;
    const pos = boltGeo.attributes.position.array as Float32Array;
    for (let i = 0; i < 12; i++) {
      const t = i / 11;
      pos[i * 3] = bx;
      pos[i * 3 + 1] = 78 * (1 - t);
      pos[i * 3 + 2] = bz;
      bx += (Math.random() - 0.5) * 9.5;
      bz += (Math.random() - 0.5) * 9.5;
    }
    boltGeo.attributes.position.needsUpdate = true;

    // Fork branch A off segment 3
    const aArr = branchAGeo.attributes.position.array as Float32Array;
    let ax = pos[3 * 3];
    let ay = pos[3 * 3 + 1];
    let az = pos[3 * 3 + 2];
    const dirA = (Math.random() > 0.5 ? 1 : -1) * (4.2 + Math.random() * 3);
    for (let i = 0; i < 6; i++) {
      aArr[i * 3] = ax;
      aArr[i * 3 + 1] = ay;
      aArr[i * 3 + 2] = az;
      ax += dirA + (Math.random() - 0.5) * 3.5;
      ay -= 6.8;
      az += (Math.random() - 0.5) * 5.2;
    }
    branchAGeo.attributes.position.needsUpdate = true;

    // Fork branch B off segment 5
    const bArr = branchBGeo.attributes.position.array as Float32Array;
    let b2x = pos[5 * 3];
    let b2y = pos[5 * 3 + 1];
    let b2z = pos[5 * 3 + 2];
    const dirB = -dirA * 0.85;
    for (let i = 0; i < 6; i++) {
      bArr[i * 3] = b2x;
      bArr[i * 3 + 1] = b2y;
      bArr[i * 3 + 2] = b2z;
      b2x += dirB + (Math.random() - 0.5) * 3.5;
      b2y -= 5.8;
      b2z += (Math.random() - 0.5) * 5.2;
    }
    branchBGeo.attributes.position.needsUpdate = true;
  };

  // 6c-2. Dynamic Weather VFX — Polar Snowflakes ('snow')
  const snowCount = isSoftwareGl ? 170 : 380;
  const snowPos = new Float32Array(snowCount * 3);
  const snowPhases = new Float32Array(snowCount);
  for (let i = 0; i < snowCount; i++) {
    snowPos[i * 3] = (Math.random() - 0.5) * 62;
    snowPos[i * 3 + 1] = Math.random() * 26;
    snowPos[i * 3 + 2] = (Math.random() - 0.5) * 62;
    snowPhases[i] = Math.random() * Math.PI * 2;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowMat = new THREE.PointsMaterial({
    map: softMistTex,
    color: 0xf4fbff,
    size: 0.42,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  });
  const snowPoints = new THREE.Points(snowGeo, snowMat);
  snowPoints.visible = false;
  snowPoints.frustumCulled = false;
  snowPoints.renderOrder = 3;
  scene.add(snowPoints);

  // 6c-3. Dynamic Weather VFX — High-Speed Gale Wind Ribbons ('windy' & 'storm')
  const windRibbonCount = isSoftwareGl ? 36 : 76;
  const windBase = new Float32Array(windRibbonCount * 3);
  const windLinePos = new Float32Array(windRibbonCount * 6);
  for (let i = 0; i < windRibbonCount; i++) {
    const wx = (Math.random() - 0.5) * 64;
    const wy = 1.2 + Math.random() * 14;
    const wz = (Math.random() - 0.5) * 64;
    windBase[i * 3] = wx;
    windBase[i * 3 + 1] = wy;
    windBase[i * 3 + 2] = wz;
    windLinePos[i * 6] = wx;
    windLinePos[i * 6 + 1] = wy;
    windLinePos[i * 6 + 2] = wz;
    windLinePos[i * 6 + 3] = wx - 3.6;
    windLinePos[i * 6 + 4] = wy;
    windLinePos[i * 6 + 5] = wz;
  }
  const windGeo = new THREE.BufferGeometry();
  windGeo.setAttribute('position', new THREE.BufferAttribute(windLinePos, 3));
  const windMat = new THREE.LineBasicMaterial({
    color: 0xe6f8ff,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const windLines = new THREE.LineSegments(windGeo, windMat);
  windLines.visible = false;
  windLines.frustumCulled = false;
  windLines.renderOrder = 3;
  scene.add(windLines);

  // 6d. Dynamic Weather VFX — Volumetric Golden Sun Rays (God Rays) & Floating Sun Motes
  const sunRaysGroup = new THREE.Group();
  const sunRayGeo = new THREE.PlaneGeometry(18, 92);
  const sunRayMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0xffe7a8) },
      uIntensity: { value: 0 },
      uTime: { value: 0 },
    },
    vertexShader: SUN_RAY_VERT,
    fragmentShader: SUN_RAY_FRAG,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const rayOffsets = [
    { x: -34, z: -26, w: 1.15, rotY: 0.25 },
    { x: -12, z: -38, w: 1.35, rotY: -0.35 },
    { x: 18, z: -32, w: 1.0, rotY: 0.52 },
    { x: 36, z: -14, w: 1.25, rotY: -0.65 },
    { x: -24, z: 20, w: 0.95, rotY: 0.9 },
    { x: 22, z: 26, w: 1.1, rotY: -0.95 },
  ];
  for (const ro of rayOffsets) {
    const shaft = new THREE.Mesh(sunRayGeo, sunRayMat);
    shaft.position.set(ro.x, 34, ro.z);
    shaft.scale.set(ro.w, 1, 1);
    shaft.rotation.y = ro.rotY;
    shaft.frustumCulled = false;
    shaft.renderOrder = 3;
    sunRaysGroup.add(shaft);
  }
  sunRaysGroup.visible = false;
  scene.add(sunRaysGroup);

  const moteCount = isSoftwareGl ? 50 : 100;
  const motePos = new Float32Array(moteCount * 3);
  const motePhases = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (Math.random() - 0.5) * 44;
    motePos[i * 3 + 1] = 1.0 + Math.random() * 14.0;
    motePos[i * 3 + 2] = (Math.random() - 0.5) * 44;
    motePhases[i] = Math.random() * Math.PI * 2;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    map: warmMoteTex,
    color: 0xffe9a8,
    size: 0.65,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sunMotesPoints = new THREE.Points(moteGeo, moteMat);
  sunMotesPoints.visible = false;
  sunMotesPoints.frustumCulled = false;
  sunMotesPoints.renderOrder = 3;
  scene.add(sunMotesPoints);

  // 7. Balanced warm/cool outdoor lighting rig (1024 shadow map = 4x faster GPU shadow pass)
  const sunLight = new THREE.DirectionalLight(0xfff1d0, 2.2);
  sunLight.position.set(55, 85, -45);
  sunLight.castShadow = !isSoftwareGl;
  sunLight.shadow.mapSize.width = 1024;
  sunLight.shadow.mapSize.height = 1024;
  sunLight.shadow.camera.near = 6;
  sunLight.shadow.camera.far = 168;
  const sd = 34;
  sunLight.shadow.camera.left = -sd;
  sunLight.shadow.camera.right = sd;
  sunLight.shadow.camera.top = sd;
  sunLight.shadow.camera.bottom = -sd;
  sunLight.shadow.bias = -0.0006;
  sunLight.shadow.normalBias = 0.03;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const hemiLight = new THREE.HemisphereLight(0x8ed6f7, 0x165b73, 0.85);
  scene.add(hemiLight);

  const rimLight = new THREE.DirectionalLight(0x7fd8f5, 0.45);
  rimLight.position.set(-40, 28, 50);
  scene.add(rimLight);

  scene.fog = new THREE.FogExp2(0x9bdbf5, 0.0038);

  // Pre-allocated colors & vectors (ZERO per-frame GC allocations!)
  const _dayTop = new THREE.Color(0x1b7cd6);
  const _dayHor = new THREE.Color(0x9ee0fb);
  const _sunsetTop = new THREE.Color(0x3a4a7a);
  const _sunsetHor = new THREE.Color(0xf49d5d);
  const _nightTop = new THREE.Color(0x061024);
  const _nightHor = new THREE.Color(0x102542);
  const _stormTop = new THREE.Color(0x243342);
  const _stormHor = new THREE.Color(0x4b6070);
  const _snowTop = new THREE.Color(0x7392ad);
  const _snowHor = new THREE.Color(0xd2e6f2);
  const _heatTop = new THREE.Color(0x2d8be6);
  const _heatHor = new THREE.Color(0xf8cf8b);
  const _heatSun = new THREE.Color(0xffe194);
  const _fogHorTint = new THREE.Color(0xc5dae6);
  const _underwaterFog = new THREE.Color(0x085970);
  const _flashTop = new THREE.Color(0xdbeafe);
  const _flashHor = new THREE.Color(0xf0f9ff);
  const _sunsetSun = new THREE.Color(0xff9b54);
  const _nightSun = new THREE.Color(0x7ca2d6);
  const _whiteCol = new THREE.Color(0xffffff);
  const _topCol = new THREE.Color();
  const _horCol = new THREE.Color();
  const _sunCol = new THREE.Color();
  const _sunDir = new THREE.Vector3();

  let currentStorm = 0;
  let currentFogWisp = 0;
  let currentSunRays = 0;
  let currentSnow = 0;
  let currentHeat = 0;
  let lightningTimer = 5.5;
  let lightningFlash = 0;

  return {
    oceanMesh,
    oceanMaterial,
    skyMesh,
    skyMaterial,
    sunLight,
    hemiLight,
    rimLight,
    sunDisc,
    cloudsGroup,
    rainPoints,
    starsPoints,
    update(time, dt, timeOfDay, weather, centerPos, isUnderwater, sc, onThunder, windAngle = 0.28, windKnots = 9) {
      const targetStorm =
        weather === 'storm'
          ? 1.0
          : weather === 'windy'
            ? 0.65
            : weather === 'rain'
              ? 0.52
              : weather === 'snow'
                ? 0.42
                : weather === 'fog'
                  ? 0.22
                  : 0.0;
      currentStorm = THREE.MathUtils.damp(currentStorm, targetStorm, 1.8, dt);
      currentSnow = THREE.MathUtils.damp(currentSnow, weather === 'snow' ? 1.0 : 0.0, 1.8, dt);
      currentHeat = THREE.MathUtils.damp(currentHeat, weather === 'heatwave' ? 1.0 : 0.0, 1.8, dt);

      const windDirX = Math.cos(windAngle);
      const windDirZ = Math.sin(windAngle);
      const windScale = Math.max(0.5, windKnots / 10);

      // Live storm lightning flashes + forked 3D sky bolt + thunder callback
      if (weather === 'storm') {
        lightningTimer -= dt;
        if (lightningTimer <= 0) {
          lightningTimer = 4.8 + Math.random() * 7.5;
          lightningFlash = 1.0;
          randomizeLightningBolt(centerPos.x, centerPos.z);
          onThunder?.();
        }
      }
      if (lightningFlash > 0) {
        lightningFlash = Math.max(0, lightningFlash - dt * 4.2);
      }

      // Sun arc across sky: timeOfDay 0..1 (0.25 = sunrise, 0.5 = noon, 0.75 = sunset, 0/1 = midnight)
      const sunAngle = (timeOfDay - 0.25) * Math.PI * 2;
      const sunElev = Math.sin(sunAngle);
      const sunAzim = Math.cos(sunAngle);
      _sunDir.set(sunAzim * 0.78, Math.max(-0.45, sunElev), -0.45).normalize();

      const dayWeight = THREE.MathUtils.smoothstep(sunElev, -0.08, 0.32);
      const sunsetWeight = Math.max(0, 1 - Math.abs(sunElev - 0.06) / 0.26) * (1 - currentStorm * 0.65);

      _topCol.copy(_nightTop).lerp(_dayTop, dayWeight).lerp(_sunsetTop, sunsetWeight * 0.65);
      _horCol.copy(_nightHor).lerp(_dayHor, dayWeight).lerp(_sunsetHor, sunsetWeight * 0.85);

      if (currentStorm > 0.01 && currentSnow < 0.5) {
        const stormTintWeight = weather === 'windy' ? currentStorm * 0.36 : currentStorm * 0.78;
        _topCol.lerp(_stormTop, stormTintWeight);
        _horCol.lerp(_stormHor, stormTintWeight);
      }
      if (currentSnow > 0.01) {
        _topCol.lerp(_snowTop, currentSnow * 0.75 * Math.max(0.35, dayWeight));
        _horCol.lerp(_snowHor, currentSnow * 0.82 * Math.max(0.35, dayWeight));
      }
      if (currentHeat > 0.01) {
        _topCol.lerp(_heatTop, currentHeat * 0.45 * dayWeight);
        _horCol.lerp(_heatHor, currentHeat * 0.58 * dayWeight);
      }
      if (weather === 'fog') {
        _horCol.lerp(_fogHorTint, 0.48 * Math.max(0.3, dayWeight));
      }
      if (lightningFlash > 0.02) {
        _topCol.lerp(_flashTop, lightningFlash * 0.74);
        _horCol.lerp(_flashHor, lightningFlash * 0.7);
      }

      _sunCol
        .setHex(0xfff4d4)
        .lerp(_heatSun, currentHeat * 0.75 * dayWeight)
        .lerp(_sunsetSun, sunsetWeight)
        .lerp(_nightSun, 1 - dayWeight);

      // Follow camera/player horizontally
      const snapX = Math.floor(centerPos.x / 4) * 4;
      const snapZ = Math.floor(centerPos.z / 4) * 4;
      oceanMesh.position.set(snapX, 0, snapZ);
      skyMesh.position.set(centerPos.x, 0, centerPos.z);
      starsPoints.position.set(centerPos.x, 0, centerPos.z);
      cloudsGroup.position.set(centerPos.x, 0, centerPos.z);

      for (const c of cloudsGroup.children) {
        const cloudSpd = (c.userData.speed || 0.8) * (1 + windScale * 0.95);
        c.position.x += windDirX * cloudSpd * dt;
        c.position.z += windDirZ * cloudSpd * dt;
        if (c.position.x > 260) c.position.x = -260;
        if (c.position.x < -260) c.position.x = 260;
        if (c.position.z > 260) c.position.z = -260;
        if (c.position.z < -260) c.position.z = 260;
      }

      // Animate soaring tropical seagulls (hide during heavy storms, snow, or underwater)
      gullsGroup.visible = !isUnderwater && currentStorm < 0.75 && currentSnow < 0.45;
      if (gullsGroup.visible) {
        for (const gull of gulls) {
          const a = time * gull.orbitSpeed + gull.phase;
          const gx = centerPos.x + Math.cos(a) * gull.orbitR;
          const gz = centerPos.z + Math.sin(a) * gull.orbitR;
          const gy = gull.baseY + Math.sin(time * 0.8 + gull.phase) * 2.2;
          gull.group.position.set(gx, gy, gz);
          gull.group.rotation.y = -a;
          const flap = Math.sin(time * 6.5 + gull.phase * 3) * 0.42;
          gull.wingL.rotation.z = -flap;
          gull.wingR.rotation.z = flap;
        }
      }

      sunDisc.position.copy(centerPos).addScaledVector(_sunDir, 330);
      sunDisc.visible = sunElev > -0.15 && weather !== 'storm' && weather !== 'fog';
      const sunDiscScale = 1 + currentHeat * 0.35;
      sunDisc.scale.setScalar(sunDiscScale);

      moonDisc.position.copy(centerPos).addScaledVector(_sunDir, -330);
      moonDisc.position.y = Math.max(32, -_sunDir.y * 330);
      moonDisc.visible = sunElev < 0.05 && currentStorm < 0.7;

      sunLight.position.set(
        centerPos.x + _sunDir.x * 78,
        Math.max(12, Math.abs(_sunDir.y) * 86),
        centerPos.z + _sunDir.z * 78,
      );
      sunLight.target.position.set(centerPos.x, 0, centerPos.z);
      sunLight.target.updateMatrixWorld();
      sunLight.color.copy(_sunCol);
      sunLight.intensity =
        (0.35 + dayWeight * (1.95 + currentHeat * 0.42)) * (1 - currentStorm * 0.38) + lightningFlash * 2.8;

      hemiLight.color.copy(_horCol);
      hemiLight.intensity =
        (0.32 + dayWeight * 0.62 + currentSnow * 0.14) * (1 - currentStorm * 0.18) + lightningFlash * 0.9;

      starMat.opacity = Math.max(0, (1 - dayWeight) * (1 - currentStorm) * (1 - currentSnow * 0.8) * 0.88);
      cloudMat.color
        .copy(_horCol)
        .lerp(_whiteCol, dayWeight * (1 - currentStorm * 0.55 + currentSnow * 0.35));

      const fogDensity = isUnderwater
        ? 0.042
        : weather === 'fog'
          ? 0.0165
          : weather === 'snow'
            ? 0.0098
            : weather === 'storm'
              ? 0.0088
              : weather === 'rain'
                ? 0.0058
                : weather === 'heatwave'
                  ? 0.0044
                  : weather === 'windy'
                    ? 0.0042
                    : 0.0032;

      const fogColor = isUnderwater ? _underwaterFog : _horCol;
      if (sc.fog instanceof THREE.FogExp2) {
        sc.fog.color.copy(fogColor);
        sc.fog.density = fogDensity;
      }
      sc.background = fogColor;

      // Update shader uniforms
      oceanMaterial.uniforms.uTime.value = time;
      oceanMaterial.uniforms.uStorm.value = currentStorm;
      oceanMaterial.uniforms.uCenter.value.set(snapX, snapZ);
      oceanMaterial.uniforms.uSunDir.value.copy(_sunDir);
      oceanMaterial.uniforms.uSunColor.value.copy(_sunCol);
      oceanMaterial.uniforms.uSkyHorizon.value.copy(_horCol);
      oceanMaterial.uniforms.uFogColor.value.copy(fogColor);
      oceanMaterial.uniforms.uFogDensity.value = fogDensity;
      if (currentSnow > 0.45) {
        oceanMaterial.uniforms.uDeepColor.value.setHex(dayWeight > 0.3 ? 0x0c3452 : 0x06192c);
        oceanMaterial.uniforms.uShallowColor.value.setHex(dayWeight > 0.3 ? 0x2d7b9e : 0x10364c);
      } else if (currentHeat > 0.45) {
        oceanMaterial.uniforms.uDeepColor.value.setHex(dayWeight > 0.3 ? 0x034d7a : 0x031a30);
        oceanMaterial.uniforms.uShallowColor.value.setHex(dayWeight > 0.3 ? 0x14a8ba : 0x09354a);
      } else {
        oceanMaterial.uniforms.uDeepColor.value.setHex(dayWeight > 0.3 ? 0x043d66 : 0x031a30);
        oceanMaterial.uniforms.uShallowColor.value.setHex(dayWeight > 0.3 ? 0x0e8da6 : 0x09354a);
      }

      skyMaterial.uniforms.uTopColor.value.copy(_topCol);
      skyMaterial.uniforms.uHorizonColor.value.copy(_horCol);
      skyMaterial.uniforms.uSunDir.value.copy(_sunDir);
      skyMaterial.uniforms.uSunColor.value.copy(_sunCol);
      skyMaterial.uniforms.uTime.value = time;
      skyMaterial.uniforms.uStorm.value = currentStorm;

      // ---- DYNAMIC WEATHER PARTICLE VFX ----
      // 1) Wind-driven rain streaks ('rain' & 'storm')
      const raining = weather === 'rain' || weather === 'storm';
      rainPoints.visible = raining && !isUnderwater;
      if (rainPoints.visible) {
        rainPoints.position.set(centerPos.x, 0, centerPos.z);
        const speedY = weather === 'storm' ? 35 : 23;
        const windSpeed = weather === 'storm' ? 9.5 * Math.max(1, windScale * 0.65) : 2.6 * windScale;
        const wxVel = windDirX * windSpeed;
        const wzVel = windDirZ * windSpeed;
        const streakLen = weather === 'storm' ? 1.65 : 1.05;
        const slantScale = weather === 'storm' ? 0.048 : 0.036;
        rainMat.opacity = weather === 'storm' ? 0.7 : 0.46;
        const arr = rainGeo.attributes.position.array as Float32Array;
        for (let i = 0; i < rainCount; i++) {
          const b3 = i * 3;
          let rx = rainBase[b3] + wxVel * dt;
          let ry = rainBase[b3 + 1] - speedY * dt;
          let rz = rainBase[b3 + 2] + wzVel * dt;
          if (ry < 0) {
            ry = 24 + Math.random() * 6;
            rx = (Math.random() - 0.5) * 56;
            rz = (Math.random() - 0.5) * 56;
          } else {
            if (rx > 28) rx -= 56;
            else if (rx < -28) rx += 56;
            if (rz > 28) rz -= 56;
            else if (rz < -28) rz += 56;
          }
          rainBase[b3] = rx;
          rainBase[b3 + 1] = ry;
          rainBase[b3 + 2] = rz;
          const l6 = i * 6;
          arr[l6] = rx;
          arr[l6 + 1] = ry;
          arr[l6 + 2] = rz;
          arr[l6 + 3] = rx - wxVel * slantScale;
          arr[l6 + 4] = ry + streakLen;
          arr[l6 + 5] = rz - wzVel * slantScale;
        }
        rainGeo.attributes.position.needsUpdate = true;
      }

      // 2) Low-altitude sea-spray ('rain', 'storm', 'windy')
      const hasSpray = raining || weather === 'windy';
      sprayPoints.visible = hasSpray && !isUnderwater;
      if (sprayPoints.visible) {
        sprayPoints.position.set(centerPos.x, 0, centerPos.z);
        sprayMat.opacity = weather === 'storm' ? 0.54 : weather === 'windy' ? 0.4 : 0.25;
        const spArr = sprayGeo.attributes.position.array as Float32Array;
        const spSpeed = weather === 'storm' ? 14.5 : weather === 'windy' ? 12.2 : 5.4;
        const spX = windDirX * spSpeed;
        const spZ = windDirZ * spSpeed;
        for (let i = 0; i < sprayCount; i++) {
          const idx = i * 3;
          spArr[idx] += spX * dt;
          spArr[idx + 1] += Math.sin(time * 3.2 + i) * 0.65 * dt;
          spArr[idx + 2] += spZ * dt;
          if (spArr[idx] > 29) spArr[idx] -= 58;
          else if (spArr[idx] < -29) spArr[idx] += 58;
          if (spArr[idx + 2] > 29) spArr[idx + 2] -= 58;
          else if (spArr[idx + 2] < -29) spArr[idx + 2] += 58;
        }
        sprayGeo.attributes.position.needsUpdate = true;
      }

      // 3) Forked 3D Storm Lightning Bolts
      lightningGroup.visible = weather === 'storm' && !isUnderwater && lightningFlash > 0.16;
      if (lightningGroup.visible) {
        boltMat.opacity = Math.min(1, lightningFlash * 1.35);
      }

      // 4) Swirling 3D Polar Snowflakes ('snow')
      snowPoints.visible = currentSnow > 0.05 && !isUnderwater;
      if (snowPoints.visible) {
        snowPoints.position.set(centerPos.x, 0, centerPos.z);
        snowMat.opacity = currentSnow * 0.9;
        const snArr = snowGeo.attributes.position.array as Float32Array;
        const snWindX = windDirX * (3.8 * windScale);
        const snWindZ = windDirZ * (3.8 * windScale);
        for (let i = 0; i < snowCount; i++) {
          const idx = i * 3;
          const ph = snowPhases[i];
          snArr[idx] += (snWindX + Math.sin(time * 1.9 + ph) * 1.1) * dt;
          snArr[idx + 1] -= (3.2 + (i % 4) * 0.45) * dt;
          snArr[idx + 2] += (snWindZ + Math.cos(time * 1.6 + ph) * 1.1) * dt;
          if (snArr[idx + 1] < 0.2) {
            snArr[idx + 1] = 24 + Math.random() * 4;
            snArr[idx] = (Math.random() - 0.5) * 62;
            snArr[idx + 2] = (Math.random() - 0.5) * 62;
          } else {
            if (snArr[idx] > 31) snArr[idx] -= 62;
            else if (snArr[idx] < -31) snArr[idx] += 62;
            if (snArr[idx + 2] > 31) snArr[idx + 2] -= 62;
            else if (snArr[idx + 2] < -31) snArr[idx + 2] += 62;
          }
        }
        snowGeo.attributes.position.needsUpdate = true;
      }

      // 5) High-Speed Gale Wind Streaks ('windy' & 'storm')
      const windyFx = weather === 'windy' || weather === 'storm';
      windLines.visible = windyFx && !isUnderwater;
      if (windLines.visible) {
        windLines.position.set(centerPos.x, 0, centerPos.z);
        windMat.opacity = weather === 'windy' ? 0.44 : 0.34;
        const wSpd = weather === 'windy' ? 28 : 24;
        const wLen = weather === 'windy' ? 4.4 : 3.6;
        const wArr = windGeo.attributes.position.array as Float32Array;
        for (let i = 0; i < windRibbonCount; i++) {
          const b3 = i * 3;
          let wx = windBase[b3] + windDirX * wSpd * dt;
          let wy = windBase[b3 + 1] + Math.sin(time * 4 + i) * 0.45 * dt;
          let wz = windBase[b3 + 2] + windDirZ * wSpd * dt;
          if (wx > 32) wx -= 64;
          else if (wx < -32) wx += 64;
          if (wz > 32) wz -= 64;
          else if (wz < -32) wz += 64;
          windBase[b3] = wx;
          windBase[b3 + 1] = wy;
          windBase[b3 + 2] = wz;
          const l6 = i * 6;
          wArr[l6] = wx;
          wArr[l6 + 1] = wy;
          wArr[l6 + 2] = wz;
          wArr[l6 + 3] = wx - windDirX * wLen;
          wArr[l6 + 4] = wy - 0.12;
          wArr[l6 + 5] = wz - windDirZ * wLen;
        }
        windGeo.attributes.position.needsUpdate = true;
      }

      // 6) Heavy Fog & Polar Mist Drifting Volumetric Wisps
      const targetFogWisp = isUnderwater
        ? 0
        : weather === 'fog'
          ? 1.0
          : weather === 'snow'
            ? 0.48
            : weather === 'storm'
              ? 0.34
              : 0;
      currentFogWisp = THREE.MathUtils.damp(currentFogWisp, targetFogWisp, 1.4, dt);
      fogPoints.visible = currentFogWisp > 0.02;
      if (fogPoints.visible) {
        fogPoints.position.set(centerPos.x, 0, centerPos.z);
        fogMat.opacity = currentFogWisp * 0.45;
        fogMat.color.copy(_horCol).lerp(_whiteCol, 0.35);
        const fArr = fogGeo.attributes.position.array as Float32Array;
        const drift = weather === 'storm' ? 6.2 : weather === 'snow' ? 3.4 : 2.2;
        for (let i = 0; i < fogWispCount; i++) {
          const idx = i * 3;
          fArr[idx] += windDirX * drift * dt;
          fArr[idx + 1] += Math.sin(time * 0.55 + fogPhases[i]) * 0.28 * dt;
          fArr[idx + 2] += windDirZ * drift * dt;
          if (fArr[idx] > 45) fArr[idx] -= 90;
          else if (fArr[idx] < -45) fArr[idx] += 90;
          if (fArr[idx + 2] > 45) fArr[idx + 2] -= 90;
          else if (fArr[idx + 2] < -45) fArr[idx + 2] += 90;
        }
        fogGeo.attributes.position.needsUpdate = true;
      }

      // 7) Intense Sun Rays (Volumetric God-Ray Shafts + Golden Heat/Sun Motes)
      const targetSunRays =
        !isUnderwater && (weather === 'clear' || weather === 'heatwave') && dayWeight > 0.25 && sunElev > 0.06
          ? Math.min(1.4, dayWeight * (weather === 'heatwave' ? 1.45 : 1.1))
          : 0;
      currentSunRays = THREE.MathUtils.damp(currentSunRays, targetSunRays, 1.6, dt);
      sunRaysGroup.visible = currentSunRays > 0.02;
      if (sunRaysGroup.visible) {
        sunRaysGroup.position.set(centerPos.x, 0, centerPos.z);
        sunRaysGroup.rotation.z = -_sunDir.x * 0.48;
        sunRaysGroup.rotation.x = _sunDir.z * 0.42;
        sunRayMat.uniforms.uTime.value = time;
        sunRayMat.uniforms.uIntensity.value = currentSunRays * (0.14 + sunsetWeight * 0.07 + currentHeat * 0.08);
        sunRayMat.uniforms.uColor.value.copy(_sunCol);
      }

      sunMotesPoints.visible = currentSunRays > 0.04;
      if (sunMotesPoints.visible) {
        sunMotesPoints.position.set(centerPos.x, 0, centerPos.z);
        moteMat.opacity = Math.min(0.85, currentSunRays * (0.58 + currentHeat * 0.25));
        moteMat.color.copy(_sunCol);
        const mArr = moteGeo.attributes.position.array as Float32Array;
        const riseRate = currentHeat > 0.3 ? 1.15 : 0.26;
        for (let i = 0; i < moteCount; i++) {
          const idx = i * 3;
          mArr[idx] += Math.sin(time * 0.45 + motePhases[i]) * 0.42 * dt;
          mArr[idx + 1] += (Math.cos(time * 0.65 + motePhases[i]) * 0.26 + riseRate * currentHeat) * dt;
          mArr[idx + 2] += Math.cos(time * 0.38 + motePhases[i]) * 0.35 * dt;
          if (mArr[idx + 1] > 16) mArr[idx + 1] = 0.8;
        }
        moteGeo.attributes.position.needsUpdate = true;
      }

      return currentStorm;
    },
    getLightningFlash() {
      return lightningFlash;
    },
    dispose() {
      oceanGeo.dispose();
      oceanMaterial.dispose();
      skyGeo.dispose();
      skyMaterial.dispose();
      sunDisc.geometry.dispose();
      (sunDisc.material as THREE.Material).dispose();
      moonDisc.geometry.dispose();
      (moonDisc.material as THREE.Material).dispose();
      cloudGeo.dispose();
      cloudMat.dispose();
      gullBodyGeo.dispose();
      gullWingGeo.dispose();
      gullMat.dispose();
      gullTipMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      rainGeo.dispose();
      rainMat.dispose();
      snowGeo.dispose();
      snowMat.dispose();
      windGeo.dispose();
      windMat.dispose();
      softMistTex.dispose();
      warmMoteTex.dispose();
      fogGeo.dispose();
      fogMat.dispose();
      sprayGeo.dispose();
      sprayMat.dispose();
      boltGeo.dispose();
      branchAGeo.dispose();
      branchBGeo.dispose();
      boltMat.dispose();
      sunRayGeo.dispose();
      sunRayMat.dispose();
      moteGeo.dispose();
      moteMat.dispose();
    },
  };
}

