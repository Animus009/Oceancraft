import * as THREE from 'three';
import { sampleWaveHeight, sampleWaveSlope } from './ocean';

export type PhysicsPropKind = 'barrel' | 'crate' | 'coconut' | 'plank' | 'shrapnel';

export interface PhysicsBody {
  id: number;
  kind: PhysicsPropKind;
  mesh: THREE.Object3D;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  quat: THREE.Quaternion;
  angVel: THREE.Vector3;
  radius: number;
  mass: number;
  restitution: number;
  friction: number;
  buoyancy: number; // >1 floats high, <1 sinks
  inWater: boolean;
  onRaft: boolean;
  life: number; // <= 0 means persistent
  maxLife: number;
  sleepTimer: number;
}

export interface PhysicsSurfaceQuery {
  getSupportHeight: (x: number, y: number, z: number) => number;
  isOverRaft: (x: number, z: number) => boolean;
  raftPos: THREE.Vector3;
  raftDeltaPos: THREE.Vector3;
  raftDeltaYaw: number;
  raftPitch: number;
  raftRoll: number;
  raftVelX: number;
  raftVelZ: number;
  playerPos: THREE.Vector3;
  playerVel: THREE.Vector3;
  windX: number;
  windZ: number;
  elapsed: number;
  stormFactor: number;
  onSplash?: (pos: THREE.Vector3, strength: number) => void;
  onImpact?: (pos: THREE.Vector3, strength: number, onWood: boolean) => void;
}

// Pre-allocated scratch math helpers — ZERO per-frame GC allocations
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _qStep = new THREE.Quaternion();
const _axis = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

/**
 * Lightweight 3D rigid-body & hydrodynamics physics engine for OCEANCRAFT.
 * Simulates gravity, multi-medium drag, Archimedes wave buoyancy + wave slope torque,
 * raft deck coupling & tilt sliding, body-vs-body elastic collisions, player push/kick impulses,
 * and explosion/weapon shockwaves.
 */
export class PhysicsWorld {
  public readonly bodies: PhysicsBody[] = [];
  private nextId = 1;
  private scene: THREE.Scene;
  private sharedGeos: THREE.BufferGeometry[] = [];
  private sharedMats: THREE.Material[] = [];

  // Shared procedural prop geometries & PBR materials for fast, zero-leak spawning
  private barrelGeo: THREE.CylinderGeometry;
  private barrelBandGeo: THREE.CylinderGeometry;
  private crateGeo: THREE.BoxGeometry;
  private crateTrimGeo: THREE.BoxGeometry;
  private coconutGeo: THREE.SphereGeometry;
  private plankGeo: THREE.BoxGeometry;
  private shrapnelGeo: THREE.DodecahedronGeometry;

  private oakMat: THREE.MeshStandardMaterial;
  private darkWoodMat: THREE.MeshStandardMaterial;
  private ironBandMat: THREE.MeshStandardMaterial;
  private coconutMat: THREE.MeshStandardMaterial;
  private shrapnelMat: THREE.MeshStandardMaterial;

  private readonly maxDynamicBodies = 44;

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    this.barrelGeo = new THREE.CylinderGeometry(0.32, 0.30, 0.78, 10);
    this.barrelBandGeo = new THREE.CylinderGeometry(0.335, 0.335, 0.08, 10);
    this.crateGeo = new THREE.BoxGeometry(0.68, 0.68, 0.68);
    this.crateTrimGeo = new THREE.BoxGeometry(0.72, 0.1, 0.72);
    this.coconutGeo = new THREE.SphereGeometry(0.19, 8, 6);
    this.plankGeo = new THREE.BoxGeometry(1.05, 0.09, 0.24);
    this.shrapnelGeo = new THREE.DodecahedronGeometry(0.14, 0);

    this.oakMat = new THREE.MeshStandardMaterial({ color: 0x9c6b3b, roughness: 0.84, metalness: 0.05 });
    this.darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.88, metalness: 0.04 });
    this.ironBandMat = new THREE.MeshStandardMaterial({ color: 0x3b444f, roughness: 0.42, metalness: 0.78 });
    this.coconutMat = new THREE.MeshStandardMaterial({ color: 0x5c3a1e, roughness: 0.92, metalness: 0.02 });
    this.shrapnelMat = new THREE.MeshStandardMaterial({ color: 0x3d352e, roughness: 0.65, metalness: 0.45 });

    this.sharedGeos.push(
      this.barrelGeo,
      this.barrelBandGeo,
      this.crateGeo,
      this.crateTrimGeo,
      this.coconutGeo,
      this.plankGeo,
      this.shrapnelGeo,
    );
    this.sharedMats.push(this.oakMat, this.darkWoodMat, this.ironBandMat, this.coconutMat, this.shrapnelMat);
  }

  private buildPropMesh(kind: PhysicsPropKind): THREE.Object3D {
    if (kind === 'barrel') {
      const g = new THREE.Group();
      const body = new THREE.Mesh(this.barrelGeo, this.oakMat);
      body.castShadow = true;
      body.receiveShadow = true;
      const bandTop = new THREE.Mesh(this.barrelBandGeo, this.ironBandMat);
      bandTop.position.y = 0.24;
      const bandBot = new THREE.Mesh(this.barrelBandGeo, this.ironBandMat);
      bandBot.position.y = -0.24;
      g.add(body, bandTop, bandBot);
      return g;
    }
    if (kind === 'crate') {
      const g = new THREE.Group();
      const core = new THREE.Mesh(this.crateGeo, this.oakMat);
      core.castShadow = true;
      core.receiveShadow = true;
      const topTrim = new THREE.Mesh(this.crateTrimGeo, this.darkWoodMat);
      topTrim.position.y = 0.28;
      const botTrim = new THREE.Mesh(this.crateTrimGeo, this.darkWoodMat);
      botTrim.position.y = -0.28;
      g.add(core, topTrim, botTrim);
      return g;
    }
    if (kind === 'coconut') {
      const m = new THREE.Mesh(this.coconutGeo, this.coconutMat);
      m.castShadow = true;
      return m;
    }
    if (kind === 'plank') {
      const m = new THREE.Mesh(this.plankGeo, this.darkWoodMat);
      m.castShadow = true;
      return m;
    }
    const m = new THREE.Mesh(this.shrapnelGeo, this.shrapnelMat);
    return m;
  }

  public spawnProp(
    kind: PhysicsPropKind,
    pos: THREE.Vector3,
    vel?: THREE.Vector3,
    angVel?: THREE.Vector3,
    ttl = 0,
  ): PhysicsBody {
    // Enforce cap by recycling oldest temporary body first
    if (this.bodies.length >= this.maxDynamicBodies) {
      const idx = this.bodies.findIndex((b) => b.maxLife > 0);
      if (idx >= 0) {
        this.scene.remove(this.bodies[idx].mesh);
        this.bodies.splice(idx, 1);
      } else {
        this.scene.remove(this.bodies[0].mesh);
        this.bodies.shift();
      }
    }

    const mesh = this.buildPropMesh(kind);
    mesh.position.copy(pos);
    this.scene.add(mesh);

    const spec =
      kind === 'barrel'
        ? { radius: 0.39, mass: 2.2, restitution: 0.38, friction: 0.62, buoyancy: 1.55 }
        : kind === 'crate'
          ? { radius: 0.36, mass: 2.8, restitution: 0.28, friction: 0.72, buoyancy: 1.38 }
          : kind === 'coconut'
            ? { radius: 0.2, mass: 0.55, restitution: 0.56, friction: 0.42, buoyancy: 1.48 }
            : kind === 'plank'
              ? { radius: 0.24, mass: 0.75, restitution: 0.36, friction: 0.6, buoyancy: 1.62 }
              : { radius: 0.16, mass: 1.4, restitution: 0.42, friction: 0.55, buoyancy: 0.45 };

    const body: PhysicsBody = {
      id: this.nextId++,
      kind,
      mesh,
      pos: pos.clone(),
      vel: vel ? vel.clone() : new THREE.Vector3(),
      quat: new THREE.Quaternion(),
      angVel: angVel ? angVel.clone() : new THREE.Vector3(),
      radius: spec.radius,
      mass: spec.mass,
      restitution: spec.restitution,
      friction: spec.friction,
      buoyancy: spec.buoyancy,
      inWater: false,
      onRaft: false,
      life: ttl,
      maxLife: ttl,
      sleepTimer: 0,
    };

    if (kind === 'plank' || kind === 'shrapnel') {
      body.quat.setFromEuler(
        new THREE.Euler(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28),
      );
      mesh.quaternion.copy(body.quat);
    }

    this.bodies.push(body);
    return body;
  }

  /** Spawn tumbling physical wood planks/splinters when a raft tile breaks or tree falls */
  public spawnWoodDebrisBurst(origin: THREE.Vector3, count: number, impulse = 5.2, ttl = 14) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = impulse * (0.45 + Math.random() * 0.75);
      _vA.set(Math.cos(ang) * spd, 2.6 + Math.random() * impulse * 0.65, Math.sin(ang) * spd);
      _vB.set((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9);
      _vC.set(
        origin.x + (Math.random() - 0.5) * 0.7,
        origin.y + 0.25 + Math.random() * 0.45,
        origin.z + (Math.random() - 0.5) * 0.7,
      );
      this.spawnProp('plank', _vC, _vA, _vB, ttl);
    }
  }

  /** Spawn bouncing coconuts when a palm tree is chopped down */
  public spawnFallingCoconuts(origin: THREE.Vector3, count: number) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      _vA.set(Math.cos(ang) * (1.5 + Math.random() * 2.2), 1.8 + Math.random() * 2.2, Math.sin(ang) * (1.5 + Math.random() * 2.2));
      _vB.set((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
      _vC.set(origin.x + Math.cos(ang) * 0.55, origin.y + 3.2 + i * 0.35, origin.z + Math.sin(ang) * 0.55);
      this.spawnProp('coconut', _vC, _vA, _vB, 28);
    }
  }

  /** Apply an outward radial explosion / shockwave impulse to all rigid bodies in range */
  public applyExplosionImpulse(center: THREE.Vector3, radius: number, strength: number) {
    const rSq = radius * radius;
    for (const b of this.bodies) {
      _vA.subVectors(b.pos, center);
      const dSq = _vA.lengthSq();
      if (dSq > rSq) continue;
      const dist = Math.sqrt(dSq) || 0.1;
      const falloff = 1 - dist / radius;
      const j = (strength * falloff) / Math.max(0.4, b.mass);
      _vA.divideScalar(dist);
      b.vel.x += _vA.x * j;
      b.vel.y += Math.max(2.2, (_vA.y + 0.65) * j);
      b.vel.z += _vA.z * j;
      b.angVel.x += (Math.random() - 0.5) * j * 1.4;
      b.angVel.y += (Math.random() - 0.5) * j * 1.2;
      b.angVel.z += (Math.random() - 0.5) * j * 1.4;
      b.sleepTimer = 0;
    }
  }

  /** Apply directional impulse (melee hit, gunshot, or player kick) to bodies near a ray or point */
  public applyDirectionalImpulse(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    range: number,
    hitRadius: number,
    impulseStrength: number,
  ): PhysicsBody | null {
    let best: PhysicsBody | null = null;
    let bestProj = Infinity;
    for (const b of this.bodies) {
      _vA.subVectors(b.pos, origin);
      const proj = _vA.dot(dir);
      if (proj < 0.2 || proj > range) continue;
      _vB.copy(dir).multiplyScalar(proj);
      const perpSq = _vA.sub(_vB).lengthSq();
      const rad = b.radius + hitRadius;
      if (perpSq <= rad * rad && proj < bestProj) {
        bestProj = proj;
        best = b;
      }
    }
    if (best) {
      const invM = 1 / Math.max(0.4, best.mass);
      best.vel.x += dir.x * impulseStrength * invM;
      best.vel.y += Math.max(1.8, (dir.y + 0.38) * impulseStrength * invM);
      best.vel.z += dir.z * impulseStrength * invM;
      best.angVel.x += (Math.random() - 0.5) * impulseStrength * 0.9;
      best.angVel.y += (Math.random() - 0.5) * impulseStrength * 0.8;
      best.angVel.z += (Math.random() - 0.5) * impulseStrength * 0.9;
      best.sleepTimer = 0;
    }
    return best;
  }

  /** Find closest interactive persistent prop (barrel/crate/coconut) within reach of player */
  public findNearbyKickable(pos: THREE.Vector3, maxDist: number): PhysicsBody | null {
    let best: PhysicsBody | null = null;
    let bestD = maxDist;
    for (const b of this.bodies) {
      if (b.kind === 'shrapnel' || b.kind === 'plank') continue;
      const d = b.pos.distanceTo(pos);
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    return best;
  }

  public removeBody(body: PhysicsBody) {
    const idx = this.bodies.indexOf(body);
    if (idx >= 0) {
      this.scene.remove(body.mesh);
      this.bodies.splice(idx, 1);
    }
  }

  public clear() {
    for (const b of this.bodies) {
      this.scene.remove(b.mesh);
    }
    this.bodies.length = 0;
  }

  public update(dt: number, ctx: PhysicsSurfaceQuery) {
    if (this.bodies.length === 0) return;
    const stepDt = Math.min(dt, 0.05);
    const subSteps = stepDt > 0.024 ? 2 : 1;
    const h = stepDt / subSteps;

    const gravity = 20.5;
    const sinDy = Math.sin(ctx.raftDeltaYaw);
    const cosDy = Math.cos(ctx.raftDeltaYaw);

    for (let s = 0; s < subSteps; s++) {
      for (let i = this.bodies.length - 1; i >= 0; i--) {
        const b = this.bodies[i];

        // Expire temporary physics debris smoothly
        if (b.maxLife > 0) {
          b.life -= h;
          if (b.life <= 0) {
            this.scene.remove(b.mesh);
            this.bodies.splice(i, 1);
            continue;
          }
          if (b.life < 1.2) {
            b.mesh.scale.setScalar(Math.max(0.05, b.life / 1.2));
          }
        }

        // Despawn if drifted way too far from player
        const dxP = b.pos.x - ctx.playerPos.x;
        const dzP = b.pos.z - ctx.playerPos.z;
        if (dxP * dxP + dzP * dzP > 115 * 115) {
          this.scene.remove(b.mesh);
          this.bodies.splice(i, 1);
          continue;
        }

        const overRaft = ctx.isOverRaft(b.pos.x, b.pos.z);

        // Carry bodies resting on the moving/rotating raft deck
        if (b.onRaft && overRaft && s === 0) {
          const rx = b.pos.x - ctx.raftPos.x;
          const rz = b.pos.z - ctx.raftPos.z;
          b.pos.x = ctx.raftPos.x + (rx * cosDy + rz * sinDy) + ctx.raftDeltaPos.x;
          b.pos.z = ctx.raftPos.z + (-rx * sinDy + rz * cosDy) + ctx.raftDeltaPos.z;
          if (Math.abs(ctx.raftDeltaYaw) > 0.0001) {
            _qStep.setFromAxisAngle(_up, ctx.raftDeltaYaw);
            b.quat.premultiply(_qStep);
          }
        }

        // 1. Gravity + aerodynamic wind drift
        b.vel.y -= gravity * h;
        const windFactor = (0.14 / Math.max(0.4, b.mass)) * (b.onRaft ? 0.35 : 1.0);
        b.vel.x += ctx.windX * windFactor * h;
        b.vel.z += ctx.windZ * windFactor * h;

        // 2. Ocean Archimedes Buoyancy & Wave Slope Torque
        const waveY = sampleWaveHeight(b.pos.x, b.pos.z, ctx.elapsed, ctx.stormFactor);
        const supportY = ctx.getSupportHeight(b.pos.x, b.pos.y + b.radius + 0.5, b.pos.z);
        const waterExposed = supportY < waveY - 0.12;
        const submergence = (waveY - (b.pos.y - b.radius)) / (b.radius * 2);

        if (waterExposed && submergence > 0) {
          const clampedSub = Math.min(1.4, submergence);
          if (!b.inWater && b.vel.y < -2.4) {
            ctx.onSplash?.(b.pos, Math.min(1, Math.abs(b.vel.y) / 10));
          }
          b.inWater = true;
          b.onRaft = false;

          // Upward Archimedes buoyant acceleration
          b.vel.y += gravity * b.buoyancy * clampedSub * h;

          // Hydrodynamic water drag & gentle ocean current drift
          const linDrag = Math.exp(-3.4 * clampedSub * h);
          const angDrag = Math.exp(-4.2 * clampedSub * h);
          b.vel.multiplyScalar(linDrag);
          b.angVel.multiplyScalar(angDrag);

          const currentStr = 0.55 + ctx.stormFactor * 1.1;
          b.vel.z += currentStr * 0.45 * h;

          // Wave slope righting & rocking torque
          const slope = sampleWaveSlope(b.pos.x, b.pos.z, ctx.elapsed, ctx.stormFactor);
          b.angVel.x += (slope.pitch * 3.2 - b.angVel.x * 1.4) * h;
          b.angVel.z += (slope.roll * 3.2 - b.angVel.z * 1.4) * h;
        } else {
          b.inWater = false;
          // Light air drag
          b.vel.multiplyScalar(Math.exp(-0.22 * h));
          b.angVel.multiplyScalar(Math.exp(-0.35 * h));
        }

        // 3. Integrate linear & angular motion
        b.pos.addScaledVector(b.vel, h);
        const angSpeed = b.angVel.length();
        if (angSpeed > 0.0005) {
          _axis.copy(b.angVel).divideScalar(angSpeed);
          _qStep.setFromAxisAngle(_axis, angSpeed * h);
          b.quat.premultiply(_qStep).normalize();
        }

        // 4. Support Surface Collision (Raft deck, Upper floor, Island terrain, House floors)
        const postSupportY = ctx.getSupportHeight(b.pos.x, b.pos.y + b.radius + 0.45, b.pos.z);
        if (postSupportY > -8 && b.pos.y - b.radius <= postSupportY) {
          const impactVy = -b.vel.y;
          b.pos.y = postSupportY + b.radius;

          if (impactVy > 1.8) {
            b.vel.y = impactVy * b.restitution;
            // Convert tangential velocity into rolling spin on bounce
            b.angVel.z -= b.vel.x * 0.42;
            b.angVel.x += b.vel.z * 0.42;
            ctx.onImpact?.(b.pos, Math.min(1, impactVy / 11), overRaft);
          } else {
            b.vel.y = 0;
          }

          b.onRaft = overRaft;

          // Surface friction + rolling coupling
          const fric = Math.exp(-(b.friction * 9.5) * h);
          b.vel.x *= fric;
          b.vel.z *= fric;
          b.angVel.multiplyScalar(Math.exp(-5.2 * h));

          // Raft tilt gravitational sliding during heavy swells or hard turns!
          if (overRaft) {
            const tiltThresh = 0.065;
            if (Math.abs(ctx.raftRoll) > tiltThresh) {
              b.vel.x -= Math.sin(ctx.raftRoll) * gravity * 0.34 * h;
            }
            if (Math.abs(ctx.raftPitch) > tiltThresh) {
              b.vel.z += Math.sin(ctx.raftPitch) * gravity * 0.34 * h;
            }
          }
        } else {
          b.onRaft = false;
        }

        // Clamp seafloor
        if (b.pos.y < -14) {
          b.pos.y = -14;
          b.vel.y = Math.max(0, b.vel.y * -0.2);
        }

        // 5. Player Body Collision (walk/sprint into crates, barrels, coconuts to push & tumble them!)
        const pFootY = ctx.playerPos.y - 1.35;
        const dyP = b.pos.y - pFootY;
        if (Math.abs(dyP) < 1.25) {
          const px = b.pos.x - ctx.playerPos.x;
          const pz = b.pos.z - ctx.playerPos.z;
          const minSep = b.radius + 0.48;
          const dSq = px * px + pz * pz;
          if (dSq > 0.0001 && dSq < minSep * minSep) {
            const dist = Math.sqrt(dSq);
            const nx = px / dist;
            const nz = pz / dist;
            const overlap = minSep - dist;
            b.pos.x += nx * overlap * 0.95;
            b.pos.z += nz * overlap * 0.95;

            const pSpeedAlong = ctx.playerVel.x * nx + ctx.playerVel.z * nz;
            const pushImpulse = Math.max(1.8, pSpeedAlong * 1.15) / Math.max(0.65, b.mass * 0.65);
            b.vel.x += nx * pushImpulse;
            b.vel.z += nz * pushImpulse;
            b.vel.y = Math.max(b.vel.y, Math.min(2.2, pushImpulse * 0.25));
            b.angVel.z -= nx * pushImpulse * 1.8;
            b.angVel.x += nz * pushImpulse * 1.8;
          }
        }
      }

      // 6. Elastic Body-vs-Body Sphere Impulse Resolution (O(n^2) for <= 44 bodies = tiny!)
      const count = this.bodies.length;
      for (let i = 0; i < count; i++) {
        const a = this.bodies[i];
        for (let j = i + 1; j < count; j++) {
          const b = this.bodies[j];
          _vA.subVectors(b.pos, a.pos);
          const minSep = a.radius + b.radius;
          const dSq = _vA.lengthSq();
          if (dSq <= 0.00001 || dSq >= minSep * minSep) continue;

          const dist = Math.sqrt(dSq);
          _vA.divideScalar(dist); // collision normal from a -> b
          const overlap = minSep - dist;
          const invMa = 1 / a.mass;
          const invMb = 1 / b.mass;
          const invSum = invMa + invMb;

          // Positional correction
          a.pos.addScaledVector(_vA, -overlap * (invMa / invSum));
          b.pos.addScaledVector(_vA, overlap * (invMb / invSum));

          // Relative velocity along normal
          _vB.subVectors(b.vel, a.vel);
          const velAlongNormal = _vB.dot(_vA);
          if (velAlongNormal > 0) continue;

          const e = Math.min(a.restitution, b.restitution);
          const imp = (-(1 + e) * velAlongNormal) / invSum;

          a.vel.addScaledVector(_vA, -imp * invMa);
          b.vel.addScaledVector(_vA, imp * invMb);

          // Spin transfer
          a.angVel.x += _vA.z * imp * 0.45;
          b.angVel.x -= _vA.z * imp * 0.45;
          a.angVel.z -= _vA.x * imp * 0.45;
          b.angVel.z += _vA.x * imp * 0.45;
        }
      }
    }

    // Sync final transforms to Three.js meshes once per frame
    for (const b of this.bodies) {
      b.mesh.position.copy(b.pos);
      b.mesh.quaternion.copy(b.quat);
    }
  }

  public dispose() {
    this.clear();
    for (const g of this.sharedGeos) g.dispose();
    for (const m of this.sharedMats) m.dispose();
    this.sharedGeos.length = 0;
    this.sharedMats.length = 0;
  }
}
