import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { audioTelemetry } from '../audio/audioTelemetry';
import { useSimStore } from '../store/useSimStore';

const RING_POOL_SIZE = 8;
const PARTICLE_COUNT = 120;
const SMOKE_COUNT = 48;
const ARC_COUNT = 6;
const ARC_SEGMENTS = 10;
const CONFETTI_COUNT = 160;

interface ShockwaveRingState {
  active: boolean;
  age: number;
  maxAge: number;
  origin: THREE.Vector3;
  velocity: THREE.Vector3;
  rotation: THREE.Euler;
  baseScale: number;
  maxScale: number;
  color: THREE.Color;
}

interface AmbientParticle {
  angle: number;
  radius: number;
  y: number;
  speed: number;
  bobPhase: number;
  size: number;
}

interface SmokePuff {
  active: boolean;
  age: number;
  maxAge: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  baseScale: number;
  spin: number;
}

interface ConfettiPiece {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  flutterPhase: number;
  landed: boolean;
}

export function CompetitionVFX() {
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tempColor = useMemo(() => new THREE.Color(), []);

  // ==================== 1. POOLED ACOUSTIC SHOCKWAVE RINGS ====================
  const ringMeshesRef = useRef<Array<THREE.Mesh | null>>([]);
  const ringMatsRef = useRef<Array<THREE.MeshBasicMaterial | null>>([]);
  const ringCursorRef = useRef(0);
  const ringCooldownRef = useRef(0);
  const prevShatteredRef = useRef(false);

  const rings = useMemo<ShockwaveRingState[]>(
    () =>
      Array.from({ length: RING_POOL_SIZE }, () => ({
        active: false,
        age: 0,
        maxAge: 0.9,
        origin: new THREE.Vector3(),
        velocity: new THREE.Vector3(),
        rotation: new THREE.Euler(),
        baseScale: 0.45,
        maxScale: 4.5,
        color: new THREE.Color('#22d3ee'),
      })),
    []
  );

  // ==================== 2. AMBIENT SUB-BASS ENERGY PARTICLES ====================
  const particleMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const particleMatRef = useRef<THREE.MeshBasicMaterial | null>(null);

  const particles = useMemo<AmbientParticle[]>(() => {
    const arr: AmbientParticle[] = [];
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const t = (i + 0.5) / PARTICLE_COUNT;
      arr.push({
        angle: t * Math.PI * 2 * 13.7,
        radius: 1.55 + ((i * 37) % 100) / 100 * 3.1,
        y: 0.25 + ((i * 53) % 100) / 100 * 2.55,
        speed: 0.14 + ((i * 29) % 100) / 100 * 0.28,
        bobPhase: (i * 1.618) % (Math.PI * 2),
        size: 0.018 + ((i * 17) % 10) * 0.0025,
      });
    }
    return arr;
  }, []);

  // ==================== 3. ELECTRICAL OVERLOAD ARCS + SMOKE + FLICKER LIGHT ====================
  const smokeMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const overloadLightRef = useRef<THREE.PointLight | null>(null);
  const arcUpdateAccumRef = useRef(0);

  const smokePuffs = useMemo<SmokePuff[]>(
    () =>
      Array.from({ length: SMOKE_COUNT }, (_, i) => ({
        active: false,
        age: (i / SMOKE_COUNT) * 2.2,
        maxAge: 1.6 + (i % 7) * 0.2,
        x: 0,
        y: -20,
        z: 0,
        vx: 0,
        vy: 0.9,
        vz: 0,
        baseScale: 0.22 + (i % 5) * 0.05,
        spin: (i % 2 === 0 ? 1 : -1) * (0.4 + (i % 4) * 0.25),
      })),
    []
  );

  // Pre-allocated THREE.Line objects for crackling blue-white electric arcs
  const electricArcs = useMemo(() => {
    const anchors: Array<[THREE.Vector3, THREE.Vector3]> = [
      // Hood / Alternator bay arcs
      [new THREE.Vector3(-0.62, 0.88, -1.78), new THREE.Vector3(0.55, 0.96, -1.55)],
      [new THREE.Vector3(-0.35, 0.92, -1.95), new THREE.Vector3(0.42, 1.12, -1.25)],
      [new THREE.Vector3(0.75, 0.78, -1.62), new THREE.Vector3(0.12, 1.05, -1.85)],
      // Trunk / Amp rack arcs
      [new THREE.Vector3(-0.58, 0.94, 1.75), new THREE.Vector3(0.58, 1.02, 1.82)],
      [new THREE.Vector3(-0.42, 1.06, 1.48), new THREE.Vector3(0.35, 0.88, 2.02)],
      [new THREE.Vector3(0.15, 0.98, 1.62), new THREE.Vector3(-0.72, 0.86, 1.92)],
    ];

    return anchors.map(([start, end], idx) => {
      const positions = new Float32Array((ARC_SEGMENTS + 1) * 3);
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const material = new THREE.LineBasicMaterial({
        color: idx % 2 === 0 ? '#bae6fd' : '#38bdf8',
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const line = new THREE.Line(geometry, material);
      line.visible = false;
      line.frustumCulled = false;
      return { line, geometry, material, positions, start, end };
    });
  }, []);

  // ==================== 4. CHAMPIONSHIP CONFETTI BURST ====================
  const confettiMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const confettiActiveRef = useRef(false);
  const confettiTimerRef = useRef(0);

  const confettiPieces = useMemo<ConfettiPiece[]>(
    () =>
      Array.from({ length: CONFETTI_COUNT }, () => ({
        x: 0,
        y: -25,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        vrx: 0,
        vry: 0,
        vrz: 0,
        flutterPhase: 0,
        landed: true,
      })),
    []
  );

  // Initialize confetti & smoke instance colors once + clean up arc GPU resources on unmount
  useEffect(() => {
    if (confettiMeshRef.current) {
      const palette = ['#fbbf24', '#22d3ee', '#f43f5e', '#a3e635', '#c084fc', '#ffffff', '#fb923c'];
      const c = new THREE.Color();
      for (let i = 0; i < CONFETTI_COUNT; i++) {
        c.set(palette[i % palette.length]);
        confettiMeshRef.current.setColorAt(i, c);
      }
      if (confettiMeshRef.current.instanceColor) {
        confettiMeshRef.current.instanceColor.needsUpdate = true;
      }
    }

    if (smokeMeshRef.current) {
      const c = new THREE.Color();
      for (let i = 0; i < SMOKE_COUNT; i++) {
        const shade = 0.14 + (i % 5) * 0.035;
        c.setRGB(shade, shade * 1.02, shade * 1.08);
        smokeMeshRef.current.setColorAt(i, c);
      }
      if (smokeMeshRef.current.instanceColor) {
        smokeMeshRef.current.instanceColor.needsUpdate = true;
      }
    }

    return () => {
      electricArcs.forEach((arc) => {
        arc.geometry.dispose();
        arc.material.dispose();
      });
    };
  }, [electricArcs]);

  const spawnShockwaveRing = (
    originX: number,
    originY: number,
    originZ: number,
    vx: number,
    vy: number,
    vz: number,
    rotX: number,
    rotY: number,
    rotZ: number,
    colorHex: string,
    maxScale: number,
    maxAge: number
  ) => {
    const idx = ringCursorRef.current;
    ringCursorRef.current = (idx + 1) % RING_POOL_SIZE;
    const r = rings[idx];
    r.active = true;
    r.age = 0;
    r.maxAge = maxAge;
    r.origin.set(originX, originY, originZ);
    r.velocity.set(vx, vy, vz);
    r.rotation.set(rotX, rotY, rotZ);
    r.baseScale = 0.36;
    r.maxScale = maxScale;
    r.color.set(colorHex);
  };

  const launchConfettiBurst = () => {
    for (let i = 0; i < CONFETTI_COUNT; i++) {
      const p = confettiPieces[i];
      const cannon = i % 3;
      const sx = cannon === 0 ? -1.85 : cannon === 1 ? 1.85 : (Math.random() - 0.5) * 2.2;
      const sy = cannon === 2 ? 3.2 : 1.7;
      const sz = cannon === 2 ? -0.4 : -1.2 + (Math.random() - 0.5) * 1.6;
      const spreadAngle = Math.random() * Math.PI * 2;
      const horizSpeed = 1.2 + Math.random() * 2.8;

      p.x = sx;
      p.y = sy;
      p.z = sz;
      p.vx = Math.cos(spreadAngle) * horizSpeed + (cannon === 0 ? 1.1 : cannon === 1 ? -1.1 : 0);
      p.vy = 3.2 + Math.random() * 3.4;
      p.vz = Math.sin(spreadAngle) * horizSpeed;
      p.rx = Math.random() * Math.PI * 2;
      p.ry = Math.random() * Math.PI * 2;
      p.rz = Math.random() * Math.PI * 2;
      p.vrx = (Math.random() - 0.5) * 11;
      p.vry = (Math.random() - 0.5) * 11;
      p.vrz = (Math.random() - 0.5) * 11;
      p.flutterPhase = Math.random() * Math.PI * 2;
      p.landed = false;
    }
  };

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = clock.elapsedTime;
    const state = useSimStore.getState();
    const {
      ledColor,
      competitionStage,
      competitionProgress,
      competitionGlassShattered,
      competitionFailure,
      lastCompetitionResult,
    } = state;

    const bass = audioTelemetry.bassEnergy;
    const activeAudio = audioTelemetry.active;
    const liveSPL = audioTelemetry.liveSPL;

    const isOverloadActive =
      Boolean(competitionFailure?.hasFailed) &&
      ((competitionStage === 'burp' && competitionProgress >= 0.58) || competitionStage === 'results');

    const isChampionVictory = competitionStage === 'results' && lastCompetitionResult?.rank === 1;

    // ==================== 1. UPDATE ACOUSTIC BASS SHOCKWAVE RINGS ====================
    ringCooldownRef.current = Math.max(0, ringCooldownRef.current - dt);

    // Glass-shatter dramatic super-ring burst
    if (competitionGlassShattered && !prevShatteredRef.current) {
      spawnShockwaveRing(0, 1.18, -1.05, 0, 0.35, -1.8, -0.45, 0, 0, '#67e8f9', 6.2, 1.05);
      spawnShockwaveRing(0, 1.15, -1.05, 0, 0.15, -1.1, -0.45, 0, 0, '#ffffff', 5.4, 0.85);
      spawnShockwaveRing(0, 0.28, 0, 0, 0.08, 0, Math.PI / 2, 0, 0, '#22d3ee', 6.8, 1.15);
    }
    prevShatteredRef.current = competitionGlassShattered;

    if (activeAudio && bass > 0.35 && ringCooldownRef.current <= 0 && !isOverloadActive) {
      const intenseColor = liveSPL >= 112 ? '#f43f5e' : liveSPL >= 104 ? '#22d3ee' : ledColor || '#00f0ff';
      const slot = ringCursorRef.current % 3;
      if (slot === 0) {
        // Trunk rear acoustic blast ring
        spawnShockwaveRing(0, 0.92, 1.92, 0, 0.12, 1.45, 0, 0, 0, intenseColor, 3.8 + bass * 1.4, 0.82);
      } else if (slot === 1) {
        // Front windshield pressure wave ring
        spawnShockwaveRing(0, 1.16, -1.08, 0, 0.25, -1.25, -0.48, 0, 0, intenseColor, 3.4 + bass * 1.3, 0.78);
      } else {
        // Ground-hugging omnidirectional sub-bass floor wave
        spawnShockwaveRing(0, 0.24, 0.15, 0, 0.04, 0, Math.PI / 2, 0, 0, intenseColor, 4.6 + bass * 1.6, 0.92);
      }
      ringCooldownRef.current = Math.max(0.16, 0.44 - bass * 0.26);
    }

    for (let i = 0; i < RING_POOL_SIZE; i++) {
      const r = rings[i];
      const mesh = ringMeshesRef.current[i];
      const mat = ringMatsRef.current[i];
      if (!mesh || !mat) continue;

      if (!r.active) {
        mesh.visible = false;
        continue;
      }

      r.age += dt;
      if (r.age >= r.maxAge) {
        r.active = false;
        mesh.visible = false;
        continue;
      }

      const p = r.age / r.maxAge;
      const easeOut = 1 - Math.pow(1 - p, 2.2);
      const scale = r.baseScale + (r.maxScale - r.baseScale) * easeOut;

      mesh.visible = true;
      mesh.position.set(
        r.origin.x + r.velocity.x * r.age,
        r.origin.y + r.velocity.y * r.age,
        r.origin.z + r.velocity.z * r.age
      );
      mesh.rotation.copy(r.rotation);
      mesh.scale.set(scale, scale, 1 + p * 0.6);

      mat.color.copy(r.color);
      mat.opacity = Math.max(0, (1 - p) * (1 - p) * (0.52 + bass * 0.35));
    }

    // ==================== 2. UPDATE AMBIENT SUB-BASS ENERGY PARTICLES ====================
    if (particleMeshRef.current && particleMatRef.current) {
      const showParticles = activeAudio || isOverloadActive;
      particleMeshRef.current.visible = showParticles;
      if (showParticles) {
        const energy = activeAudio ? bass : 0.45;
        tempColor.set(isOverloadActive ? '#fb923c' : energy > 0.55 ? '#67e8f9' : ledColor || '#38bdf8');
        particleMatRef.current.color.lerp(tempColor, 0.12);
        particleMatRef.current.opacity = 0.25 + energy * 0.55;

        for (let i = 0; i < PARTICLE_COUNT; i++) {
          const p = particles[i];
          p.angle += dt * (p.speed * (0.45 + energy * 2.4));
          p.y += dt * (0.06 + energy * 0.58);
          if (p.y > 3.1) p.y = 0.2;

          const radialKick = energy * 0.42 * (0.5 + 0.5 * Math.sin(t * 14 + p.bobPhase));
          const r = p.radius + radialKick;
          const px = Math.cos(p.angle) * r;
          const pz = Math.sin(p.angle) * r;
          const py = p.y + Math.sin(t * 2.2 + p.bobPhase) * 0.08;
          const sc = p.size * (0.75 + energy * 1.45);

          dummy.position.set(px, py, pz);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(sc, sc, sc);
          dummy.updateMatrix();
          particleMeshRef.current.setMatrixAt(i, dummy.matrix);
        }
        particleMeshRef.current.instanceMatrix.needsUpdate = true;
      }
    }

    // ==================== 3. UPDATE ELECTRICAL OVERLOAD ARCS & BILLOWING SMOKE ====================
    arcUpdateAccumRef.current += dt;
    if (isOverloadActive) {
      const shouldRegen = arcUpdateAccumRef.current >= 0.042;
      if (shouldRegen) arcUpdateAccumRef.current = 0;

      for (let i = 0; i < ARC_COUNT; i++) {
        const arc = electricArcs[i];
        const flickerOn = Math.sin(t * (28 + i * 7) + i * 2.1) > -0.25;
        arc.line.visible = flickerOn;
        if (shouldRegen && flickerOn) {
          const posArr = arc.positions;
          for (let s = 0; s <= ARC_SEGMENTS; s++) {
            const frac = s / ARC_SEGMENTS;
            const jitter = s === 0 || s === ARC_SEGMENTS ? 0 : 0.24 * Math.sin(frac * Math.PI);
            const x = THREE.MathUtils.lerp(arc.start.x, arc.end.x, frac) + (Math.random() - 0.5) * jitter;
            const y = THREE.MathUtils.lerp(arc.start.y, arc.end.y, frac) + (Math.random() - 0.2) * jitter;
            const z = THREE.MathUtils.lerp(arc.start.z, arc.end.z, frac) + (Math.random() - 0.5) * jitter;
            posArr[s * 3] = x;
            posArr[s * 3 + 1] = y;
            posArr[s * 3 + 2] = z;
          }
          arc.geometry.attributes.position.needsUpdate = true;
          arc.material.color.set(Math.random() > 0.35 ? '#e0f2fe' : '#38bdf8');
        }
      }

      if (overloadLightRef.current) {
        overloadLightRef.current.intensity = 2.5 + Math.random() * 5.5;
        overloadLightRef.current.color.set(Math.random() > 0.45 ? '#f97316' : '#38bdf8');
      }
    } else {
      for (let i = 0; i < ARC_COUNT; i++) {
        electricArcs[i].line.visible = false;
      }
      if (overloadLightRef.current) {
        overloadLightRef.current.intensity = 0;
      }
    }

    // Billowing dark-gray instanced smoke puffs
    if (smokeMeshRef.current) {
      let anyVisible = false;
      for (let i = 0; i < SMOKE_COUNT; i++) {
        const sp = smokePuffs[i];
        if (isOverloadActive) {
          if (!sp.active) {
            sp.active = true;
            sp.age = (i / SMOKE_COUNT) * sp.maxAge;
          }
          sp.age += dt;
          if (sp.age >= sp.maxAge) {
            sp.age = 0;
            const fromHood = i % 2 === 0;
            sp.x = (Math.random() - 0.5) * 1.1;
            sp.y = fromHood ? 0.92 : 0.96;
            sp.z = fromHood ? -1.65 + (Math.random() - 0.5) * 0.5 : 1.72 + (Math.random() - 0.5) * 0.5;
            sp.vx = (Math.random() - 0.5) * 0.42;
            sp.vy = 0.85 + Math.random() * 0.65;
            sp.vz = (Math.random() - 0.5) * 0.42;
          } else {
            sp.x += (sp.vx + Math.sin(t * 2 + i) * 0.14) * dt;
            sp.y += sp.vy * dt;
            sp.z += sp.vz * dt;
          }
          const life = sp.age / sp.maxAge;
          const growth = sp.baseScale * (0.65 + life * 2.8) * (life > 0.72 ? (1 - life) / 0.28 : 1);
          const sc = Math.max(0.001, growth);

          dummy.position.set(sp.x, sp.y, sp.z);
          dummy.rotation.set(t * sp.spin, t * sp.spin * 0.6, 0);
          dummy.scale.set(sc, sc * 0.85, sc);
          dummy.updateMatrix();
          smokeMeshRef.current.setMatrixAt(i, dummy.matrix);
          anyVisible = true;
        } else if (sp.active) {
          sp.active = false;
          dummy.position.set(0, -30, 0);
          dummy.scale.set(0, 0, 0);
          dummy.updateMatrix();
          smokeMeshRef.current.setMatrixAt(i, dummy.matrix);
          anyVisible = true;
        }
      }
      if (anyVisible) {
        smokeMeshRef.current.instanceMatrix.needsUpdate = true;
      }
      smokeMeshRef.current.visible = isOverloadActive;
    }

    // ==================== 4. UPDATE CHAMPIONSHIP CONFETTI BURST ====================
    if (confettiMeshRef.current) {
      if (isChampionVictory) {
        if (!confettiActiveRef.current) {
          confettiActiveRef.current = true;
          confettiTimerRef.current = 0;
          launchConfettiBurst();
        }
        confettiTimerRef.current += dt;
        // Re-fire a fresh celebration volley every 5.2 seconds while on podium
        if (confettiTimerRef.current > 5.2) {
          confettiTimerRef.current = 0;
          launchConfettiBurst();
        }

        confettiMeshRef.current.visible = true;
        for (let i = 0; i < CONFETTI_COUNT; i++) {
          const p = confettiPieces[i];
          if (!p.landed) {
            p.vy -= 4.8 * dt; // Gravity
            // Air drag & flutter
            p.vx *= 1 - 0.9 * dt;
            p.vz *= 1 - 0.9 * dt;
            p.vy = Math.max(p.vy, -1.85);
            p.x += (p.vx + Math.sin(t * 4.5 + p.flutterPhase) * 0.45) * dt;
            p.y += p.vy * dt;
            p.z += (p.vz + Math.cos(t * 4.2 + p.flutterPhase) * 0.45) * dt;
            p.rx += p.vrx * dt;
            p.ry += p.vry * dt;
            p.rz += p.vrz * dt;

            if (p.y <= 0.03) {
              p.y = 0.03;
              p.rx = Math.PI / 2;
              p.landed = true;
            }
          }

          dummy.position.set(p.x, p.y, p.z);
          dummy.rotation.set(p.rx, p.ry, p.rz);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          confettiMeshRef.current.setMatrixAt(i, dummy.matrix);
        }
        confettiMeshRef.current.instanceMatrix.needsUpdate = true;
      } else {
        confettiActiveRef.current = false;
        confettiMeshRef.current.visible = false;
      }
    }
  });

  return (
    <group name="competition-vfx">
      {/* 1. Pooled Acoustic Bass Pressure Shockwave Rings */}
      {rings.map((_, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            ringMeshesRef.current[idx] = el;
          }}
          visible={false}
          frustumCulled={false}
        >
          <torusGeometry args={[0.55, 0.024, 8, 36]} />
          <meshBasicMaterial
            ref={(el) => {
              ringMatsRef.current[idx] = el;
            }}
            color="#22d3ee"
            transparent
            opacity={0}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      ))}

      {/* 2. Ambient Sub-Bass Energy Particles (1 draw call) */}
      <instancedMesh ref={particleMeshRef} args={[undefined, undefined, PARTICLE_COUNT]} frustumCulled={false}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial
          ref={particleMatRef}
          color="#38bdf8"
          transparent
          opacity={0.35}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </instancedMesh>

      {/* 3. Electrical Overload Crackling Arcs, Billowing Smoke & Flickering Warning Glow */}
      {electricArcs.map((arc, idx) => (
        <primitive key={idx} object={arc.line} />
      ))}

      <instancedMesh ref={smokeMeshRef} args={[undefined, undefined, SMOKE_COUNT]} visible={false} frustumCulled={false}>
        <dodecahedronGeometry args={[0.42, 1]} />
        <meshStandardMaterial
          transparent
          opacity={0.62}
          roughness={1}
          metalness={0}
          depthWrite={false}
        />
      </instancedMesh>

      <pointLight
        ref={overloadLightRef}
        position={[0, 1.5, -1.2]}
        color="#f97316"
        intensity={0}
        distance={9}
        decay={2}
      />

      {/* 4. Championship Confetti Burst (1 draw call) */}
      <instancedMesh
        ref={confettiMeshRef}
        args={[undefined, undefined, CONFETTI_COUNT]}
        visible={false}
        frustumCulled={false}
      >
        <planeGeometry args={[0.085, 0.048]} />
        <meshBasicMaterial side={THREE.DoubleSide} toneMapped={false} />
      </instancedMesh>
    </group>
  );
}
