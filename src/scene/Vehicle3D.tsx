import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { PAINT_FINISHES } from '../lib/catalog';
import { PaintFinish, VehicleType } from '../lib/supabase';
import { useSimStore } from '../store/useSimStore';
import { audioTelemetry } from '../audio/audioTelemetry';
import { getProceduralTextures } from './materials';
import { InstalledEquipmentGroup, TrunkBounds } from './EquipmentMeshes3D';

export interface Vehicle3DProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  isRival?: boolean;
  rivalPaint?: string;
  rivalType?: VehicleType;
}

interface VehicleSpec {
  type: VehicleType;
  length: number;
  width: number;
  beltY: number;
  roofY: number;
  clearance: number;
  wheelRadius: number;
  wheelWidth: number;
  frontAxleZ: number;
  rearAxleZ: number;
  hoodFrontZ: number;
  hoodRearZ: number;
  hoodHeightFront: number;
  roofFrontZ: number;
  roofRearZ: number;
  doorFrontZ: number;
  doorRearZ: number;
  trunkFloorY: number;
  trunkHingePos: [number, number, number];
  trunkMode: 'lid' | 'liftgate' | 'tailgate';
  trunkBounds: TrunkBounds;
  hasSpoiler: boolean;
  hasRoofRails: boolean;
}

function getVehicleSpec(rawType: string): VehicleSpec {
  const type: VehicleType =
    rawType === 'hatchback' || rawType === 'suv' || rawType === 'truck' ? rawType : 'sedan';

  switch (type) {
    case 'hatchback':
      return {
        type: 'hatchback',
        length: 4.32,
        width: 1.86,
        beltY: 0.92,
        roofY: 1.50,
        clearance: 0.16,
        wheelRadius: 0.33,
        wheelWidth: 0.24,
        frontAxleZ: -1.32,
        rearAxleZ: 1.32,
        hoodFrontZ: -2.14,
        hoodRearZ: -0.96,
        hoodHeightFront: 0.74,
        roofFrontZ: -0.42,
        roofRearZ: 1.46,
        doorFrontZ: -0.92,
        doorRearZ: 0.24,
        trunkFloorY: 0.50,
        trunkHingePos: [0, 1.48, 1.46],
        trunkMode: 'liftgate',
        trunkBounds: {
          width: 1.26,
          height: 0.70,
          depth: 0.86,
          center: [0, 0.50 + 0.35, 1.56],
        },
        hasSpoiler: true,
        hasRoofRails: false,
      };
    case 'suv':
      return {
        type: 'suv',
        length: 4.86,
        width: 2.02,
        beltY: 1.12,
        roofY: 1.84,
        clearance: 0.24,
        wheelRadius: 0.40,
        wheelWidth: 0.28,
        frontAxleZ: -1.48,
        rearAxleZ: 1.48,
        hoodFrontZ: -2.40,
        hoodRearZ: -1.04,
        hoodHeightFront: 0.98,
        roofFrontZ: -0.54,
        roofRearZ: 2.04,
        doorFrontZ: -0.98,
        doorRearZ: 0.22,
        trunkFloorY: 0.60,
        trunkHingePos: [0, 1.82, 2.04],
        trunkMode: 'liftgate',
        trunkBounds: {
          width: 1.50,
          height: 0.92,
          depth: 1.22,
          center: [0, 0.60 + 0.46, 1.62],
        },
        hasSpoiler: false,
        hasRoofRails: true,
      };
    case 'truck':
      return {
        type: 'truck',
        length: 5.18,
        width: 2.06,
        beltY: 1.16,
        roofY: 1.88,
        clearance: 0.26,
        wheelRadius: 0.42,
        wheelWidth: 0.30,
        frontAxleZ: -1.62,
        rearAxleZ: 1.48,
        hoodFrontZ: -2.56,
        hoodRearZ: -1.10,
        hoodHeightFront: 1.04,
        roofFrontZ: -0.64,
        roofRearZ: 0.74,
        doorFrontZ: -1.06,
        doorRearZ: 0.16,
        trunkFloorY: 0.68,
        trunkHingePos: [0, 0.68, 2.52],
        trunkMode: 'tailgate',
        trunkBounds: {
          width: 1.62,
          height: 0.82,
          depth: 1.44,
          center: [0, 0.68 + 0.41, 1.64],
        },
        hasSpoiler: false,
        hasRoofRails: false,
      };
    case 'sedan':
    default:
      return {
        type: 'sedan',
        length: 4.62,
        width: 1.88,
        beltY: 0.92,
        roofY: 1.44,
        clearance: 0.15,
        wheelRadius: 0.34,
        wheelWidth: 0.24,
        frontAxleZ: -1.40,
        rearAxleZ: 1.40,
        hoodFrontZ: -2.28,
        hoodRearZ: -0.98,
        hoodHeightFront: 0.72,
        roofFrontZ: -0.36,
        roofRearZ: 0.98,
        doorFrontZ: -0.94,
        doorRearZ: 0.24,
        trunkFloorY: 0.46,
        trunkHingePos: [0, 0.95, 1.32],
        trunkMode: 'lid',
        trunkBounds: {
          width: 1.18,
          height: 0.54,
          depth: 0.94,
          center: [0, 0.46 + 0.27, 1.72],
        },
        hasSpoiler: true,
        hasRoofRails: false,
      };
  }
}

/* -------------------------------------------------------------------------- */
/*  INSTANCED 4-WHEEL ASSEMBLY (5 draw calls total for all 4 detailed wheels) */
/* -------------------------------------------------------------------------- */
function InstancedWheels({
  spec,
  accentColor,
}: {
  spec: VehicleSpec;
  accentColor: string;
}) {
  const tex = useMemo(() => getProceduralTextures(), []);
  const tireRef = useRef<THREE.InstancedMesh>(null);
  const rimRef = useRef<THREE.InstancedMesh>(null);
  const spokeRef = useRef<THREE.InstancedMesh>(null);
  const rotorRef = useRef<THREE.InstancedMesh>(null);
  const caliperRef = useRef<THREE.InstancedMesh>(null);

  const halfTrack = spec.width / 2 - spec.wheelWidth * 0.44;
  const r = spec.wheelRadius;
  const w = spec.wheelWidth;

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const wheelCoords: Array<[number, number, number, number]> = [
      [-halfTrack, r, spec.frontAxleZ, -1],
      [halfTrack, r, spec.frontAxleZ, 1],
      [-halfTrack, r, spec.rearAxleZ, -1],
      [halfTrack, r, spec.rearAxleZ, 1],
    ];

    wheelCoords.forEach(([x, y, z, side], i) => {
      // Tire (cylinder axis along X)
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, 0, Math.PI / 2);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      tireRef.current?.setMatrixAt(i, dummy.matrix);

      // Metallic alloy rim barrel
      dummy.position.set(x + side * 0.012, y, z);
      dummy.rotation.set(0, 0, Math.PI / 2);
      dummy.updateMatrix();
      rimRef.current?.setMatrixAt(i, dummy.matrix);

      // Ventilated steel brake rotor slightly inboard
      dummy.position.set(x - side * 0.03, y, z);
      dummy.rotation.set(0, 0, Math.PI / 2);
      dummy.updateMatrix();
      rotorRef.current?.setMatrixAt(i, dummy.matrix);

      // Painted performance brake caliper
      dummy.position.set(x - side * 0.025, y + r * 0.25, z + r * 0.28);
      dummy.rotation.set(0.35, 0, 0);
      dummy.updateMatrix();
      caliperRef.current?.setMatrixAt(i, dummy.matrix);

      // 5 athletic alloy spokes per wheel (20 total)
      for (let s = 0; s < 5; s++) {
        const angle = (s / 5) * Math.PI * 2;
        const idx = i * 5 + s;
        dummy.position.set(
          x + side * (w * 0.46),
          y + Math.sin(angle) * r * 0.34,
          z + Math.cos(angle) * r * 0.34
        );
        dummy.rotation.set(angle, 0, 0);
        dummy.updateMatrix();
        spokeRef.current?.setMatrixAt(idx, dummy.matrix);
      }
    });

    if (tireRef.current) tireRef.current.instanceMatrix.needsUpdate = true;
    if (rimRef.current) rimRef.current.instanceMatrix.needsUpdate = true;
    if (spokeRef.current) spokeRef.current.instanceMatrix.needsUpdate = true;
    if (rotorRef.current) rotorRef.current.instanceMatrix.needsUpdate = true;
    if (caliperRef.current) caliperRef.current.instanceMatrix.needsUpdate = true;
  }, [halfTrack, r, w, spec.frontAxleZ, spec.rearAxleZ]);

  return (
    <group>
      {/* 1. Performance rubber tires with tread bump */}
      <instancedMesh ref={tireRef} args={[undefined, undefined, 4]} castShadow receiveShadow>
        <cylinderGeometry args={[r, r, w, 28]} />
        <meshStandardMaterial
          color="#14161b"
          bumpMap={tex.tireTread}
          bumpScale={0.015}
          roughness={0.82}
          metalness={0.08}
        />
      </instancedMesh>

      {/* 2. Deep-dish alloy rim barrels */}
      <instancedMesh ref={rimRef} args={[undefined, undefined, 4]}>
        <cylinderGeometry args={[r * 0.68, r * 0.68, w * 0.94, 24]} />
        <meshStandardMaterial
          map={tex.brushedMetal}
          color="#d4dce6"
          metalness={0.94}
          roughness={0.18}
        />
      </instancedMesh>

      {/* 3. Multi-spoke machined alloy centers (5 spokes x 4 wheels = 20 instances) */}
      <instancedMesh ref={spokeRef} args={[undefined, undefined, 20]}>
        <boxGeometry args={[0.022, r * 0.12, r * 0.62]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.95} roughness={0.14} />
      </instancedMesh>

      {/* 4. Ventilated brake rotors */}
      <instancedMesh ref={rotorRef} args={[undefined, undefined, 4]}>
        <cylinderGeometry args={[r * 0.48, r * 0.48, 0.032, 20]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.88} roughness={0.34} />
      </instancedMesh>

      {/* 5. Painted performance brake calipers */}
      <instancedMesh ref={caliperRef} args={[undefined, undefined, 4]}>
        <boxGeometry args={[0.07, r * 0.28, r * 0.16]} />
        <meshStandardMaterial
          color={accentColor}
          metalness={0.55}
          roughness={0.28}
        />
      </instancedMesh>
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/*  3D TEMPERED GLASS SHATTER BURST (56 instanced shards with bounce physics) */
/* -------------------------------------------------------------------------- */
const SHARD_COUNT = 56;

interface ShardState {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  spin: THREE.Vector3;
  scale: THREE.Vector3;
}

function GlassShatterBurst({
  active,
  origin,
  width,
  height,
}: {
  active: boolean;
  origin: [number, number, number];
  width: number;
  height: number;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const initializedRef = useRef(false);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const shardGeo = useMemo(() => {
    // Sharp irregular triangular tempered glass shard
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.045);
    shape.lineTo(0.038, -0.028);
    shape.lineTo(-0.032, -0.036);
    shape.closePath();
    return new THREE.ExtrudeGeometry(shape, {
      depth: 0.008,
      bevelEnabled: false,
    });
  }, []);

  useEffect(() => {
    return () => {
      shardGeo.dispose();
    };
  }, [shardGeo]);

  const shards = useMemo<ShardState[]>(() => {
    return Array.from({ length: SHARD_COUNT }, () => ({
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      rot: new THREE.Euler(),
      spin: new THREE.Vector3(),
      scale: new THREE.Vector3(1, 1, 1),
    }));
  }, []);

  useEffect(() => {
    if (!active) {
      initializedRef.current = false;
      return;
    }

    // Seed an explosive outward burst along -Z (forward off windshield) & +Y
    for (let i = 0; i < SHARD_COUNT; i++) {
      const s = shards[i];
      const rx = (Math.random() - 0.5) * width * 0.9;
      const ry = (Math.random() - 0.5) * height * 0.85;
      s.pos.set(origin[0] + rx, origin[1] + ry, origin[2] - 0.05);

      const speed = 2.4 + Math.random() * 4.8;
      s.vel.set(
        rx * 2.2 + (Math.random() - 0.5) * 2.4,
        1.1 + Math.random() * 2.9,
        -speed
      );
      s.rot.set(
        Math.random() * Math.PI,
        Math.random() * Math.PI,
        Math.random() * Math.PI
      );
      s.spin.set(
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14
      );
      const sc = 0.55 + Math.random() * 1.15;
      s.scale.set(sc, sc * (0.7 + Math.random() * 0.6), 1);
    }
    initializedRef.current = true;
  }, [active, origin, width, height, shards]);

  useFrame((_, delta) => {
    if (!active || !initializedRef.current || !meshRef.current) return;
    const dt = Math.min(delta, 0.04);

    for (let i = 0; i < SHARD_COUNT; i++) {
      const s = shards[i];
      s.vel.y -= 9.81 * dt;
      s.pos.addScaledVector(s.vel, dt);

      // Floor bounce & friction skitter at y = 0.015
      if (s.pos.y < 0.015) {
        s.pos.y = 0.015;
        if (Math.abs(s.vel.y) > 0.35) {
          s.vel.y = -s.vel.y * 0.36;
        } else {
          s.vel.y = 0;
        }
        s.vel.x *= 0.82;
        s.vel.z *= 0.82;
        s.spin.multiplyScalar(0.75);
      }

      s.rot.x += s.spin.x * dt;
      s.rot.y += s.spin.y * dt;
      s.rot.z += s.spin.z * dt;

      dummy.position.copy(s.pos);
      dummy.rotation.copy(s.rot);
      dummy.scale.copy(s.scale);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  if (!active) return null;

  return (
    <instancedMesh ref={meshRef} args={[shardGeo, undefined, SHARD_COUNT]} castShadow>
      <meshPhysicalMaterial
        color="#d8f0ff"
        emissive="#38bdf8"
        emissiveIntensity={0.22}
        roughness={0.08}
        metalness={0.18}
        transparent
        opacity={0.86}
        side={THREE.DoubleSide}
      />
    </instancedMesh>
  );
}

/* -------------------------------------------------------------------------- */
/*  SCULPTED EXTRUDED FRONT HOOD & FENDER NOSE GEOMETRY                       */
/* -------------------------------------------------------------------------- */
function useSculptedNoseGeo(spec: VehicleSpec): THREE.ExtrudeGeometry {
  return useMemo(() => {
    // Profile in 2D (x = -z along car length, y = height) extruded across car width
    const shape = new THREE.Shape();
    const zFront = spec.hoodFrontZ;
    const zBack = spec.hoodRearZ;
    const yLow = spec.clearance + 0.06;
    const yNose = spec.hoodHeightFront;
    const yBelt = spec.beltY;

    shape.moveTo(zFront + 0.14, yLow);
    shape.lineTo(zFront + 0.02, yLow + 0.14);
    shape.quadraticCurveTo(zFront, yNose * 0.86, zFront + 0.18, yNose);
    shape.quadraticCurveTo((zFront + zBack) * 0.5, yBelt * 0.96, zBack, yBelt);
    shape.lineTo(zBack, yLow);
    shape.closePath();

    const width = spec.width - 0.12;
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: width,
      bevelEnabled: true,
      bevelThickness: 0.055,
      bevelSize: 0.045,
      bevelSegments: 3,
      curveSegments: 8,
    });
    // Center along Z of extrusion, then rotate +90deg around Y so profile X maps to Z and depth maps to X!
    geo.translate(0, 0, -width / 2);
    // Rotate -90 deg around Y: (x, y, z) -> (-z, y, x). So shape.x (zFront..zBack) maps directly to +Z!
    geo.rotateY(-Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  }, [spec]);
}

/* -------------------------------------------------------------------------- */
/*  PUBLIC: Vehicle3D                                                         */
/* -------------------------------------------------------------------------- */
const _glowColor = new THREE.Color();

export function Vehicle3D({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  isRival = false,
  rivalPaint,
  rivalType,
}: Vehicle3DProps) {
  const activeVehicle = useSimStore((s) => s.activeVehicle);
  const storePaintId = useSimStore((s) => s.paintId);
  const storeTrunkOpen = useSimStore((s) => s.trunkOpen);
  const storeDoorsOpen = useSimStore((s) => s.doorsOpen);
  const storeGlassShattered = useSimStore((s) => s.competitionGlassShattered);
  const storeLedColor = useSimStore((s) => s.ledColor);
  const hasDeadening = useSimStore((s) => s.systemStats.hasDeadening);

  const vehicleType = isRival ? rivalType ?? 'sedan' : activeVehicle.type;
  const paintId = isRival ? rivalPaint ?? 'candy_crimson' : storePaintId;
  const trunkOpen = isRival ? false : storeTrunkOpen;
  const doorsOpen = isRival ? false : storeDoorsOpen;
  const glassShattered = !isRival && storeGlassShattered;

  const spec = useMemo(() => getVehicleSpec(vehicleType), [vehicleType]);
  const tex = useMemo(() => getProceduralTextures(), []);
  const noseGeo = useSculptedNoseGeo(spec);

  useEffect(() => {
    return () => {
      noseGeo.dispose();
    };
  }, [noseGeo]);

  const paint: PaintFinish = useMemo(() => {
    return PAINT_FINISHES.find((p) => p.id === paintId) ?? PAINT_FINISHES[0];
  }, [paintId]);

  // Shared clearcoat automotive paint material (keeps shader compilation lean!)
  const paintMaterial = useMemo(() => {
    return new THREE.MeshPhysicalMaterial({
      color: paint.color,
      metalness: paint.metalness,
      roughness: paint.roughness,
      clearcoat: paint.clearcoat,
      clearcoatRoughness: 0.08,
      reflectivity: 0.95,
    });
  }, [paint]);

  useEffect(() => {
    return () => {
      paintMaterial.dispose();
    };
  }, [paintMaterial]);

  // Animated refs (zero React re-renders during 90Hz useFrame)
  const chassisRef = useRef<THREE.Group>(null);
  const trunkPivotRef = useRef<THREE.Group>(null);
  const leftDoorPivotRef = useRef<THREE.Group>(null);
  const rightDoorPivotRef = useRef<THREE.Group>(null);
  const windshieldRef = useRef<THREE.Mesh>(null);
  const underglowMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const sensorLedMatRef = useRef<THREE.MeshStandardMaterial>(null);

  // Spring state for smooth organic trunk & door animation
  const trunkAngle = useRef(trunkOpen ? 1 : 0);
  const doorAngle = useRef(doorsOpen ? 1 : 0);

  // Windshield geometry calculations (slanted between hoodRearZ/beltY and roofFrontZ/roofY)
  const wsDz = spec.roofFrontZ - spec.hoodRearZ;
  const wsDy = spec.roofY - spec.beltY;
  const wsLen = Math.hypot(wsDz, wsDy);
  const wsTiltX = Math.atan2(wsDz, wsDy); // Positive X-rotation leans top rearward (+Z)
  const wsMidY = (spec.beltY + spec.roofY) * 0.5;
  const wsMidZ = (spec.hoodRearZ + spec.roofFrontZ) * 0.5;
  const wsWidth = spec.width - 0.28;

  // Rear dimensions
  const halfW = spec.width / 2;
  const halfL = spec.length / 2;
  const doorLen = spec.doorRearZ - spec.doorFrontZ;
  const quarterStartZ = spec.doorRearZ;
  const quarterLen = halfL - quarterStartZ - 0.08;
  const quarterMidZ = quarterStartZ + quarterLen / 2;
  const quarterWallThick = (spec.width - spec.trunkBounds.width) * 0.48;
  const quarterH = spec.beltY - spec.clearance - 0.06;

  // Pillar geometry positions (6 pillars in 1 InstancedMesh)
  const pillarMeshRef = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    if (!pillarMeshRef.current) return;
    const dummy = new THREE.Object3D();
    const px = halfW - 0.14;
    const hPillar = spec.roofY - spec.beltY;

    // A-pillars (sloped with windshield)
    const aPillars: Array<[number, number, number, number, number]> = [
      [-px, wsMidY, wsMidZ, wsTiltX, wsLen],
      [px, wsMidY, wsMidZ, wsTiltX, wsLen],
      // B-pillars (vertical behind front doors)
      [-px, spec.beltY + hPillar * 0.5, spec.doorRearZ, 0, hPillar],
      [px, spec.beltY + hPillar * 0.5, spec.doorRearZ, 0, hPillar],
      // C-pillars (sloped forward toward roofRearZ)
      [
        -px,
        spec.beltY + hPillar * 0.5,
        spec.type === 'truck' ? spec.roofRearZ : (spec.roofRearZ + (spec.type === 'sedan' ? 1.32 : spec.roofRearZ + 0.18)) * 0.5,
        spec.type === 'sedan' ? -0.58 : spec.type === 'truck' ? -0.05 : -0.26,
        spec.type === 'sedan' ? hPillar * 1.18 : hPillar * 1.04,
      ],
      [
        px,
        spec.beltY + hPillar * 0.5,
        spec.type === 'truck' ? spec.roofRearZ : (spec.roofRearZ + (spec.type === 'sedan' ? 1.32 : spec.roofRearZ + 0.18)) * 0.5,
        spec.type === 'sedan' ? -0.58 : spec.type === 'truck' ? -0.05 : -0.26,
        spec.type === 'sedan' ? hPillar * 1.18 : hPillar * 1.04,
      ],
    ];

    aPillars.forEach(([x, y, z, rx, len], i) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(rx, 0, 0);
      dummy.scale.set(0.065, len, 0.075);
      dummy.updateMatrix();
      pillarMeshRef.current?.setMatrixAt(i, dummy.matrix);
    });
    pillarMeshRef.current.instanceMatrix.needsUpdate = true;
  }, [halfW, spec, wsMidY, wsMidZ, wsTiltX, wsLen]);

  // Dual chrome exhaust tips (1 InstancedMesh)
  const exhaustRef = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    if (!exhaustRef.current) return;
    const dummy = new THREE.Object3D();
    [-0.52, 0.52].forEach((ex, i) => {
      dummy.position.set(ex, spec.clearance + 0.09, halfL + 0.01);
      dummy.rotation.set(Math.PI / 2, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      exhaustRef.current?.setMatrixAt(i, dummy.matrix);
    });
    exhaustRef.current.instanceMatrix.needsUpdate = true;
  }, [spec.clearance, halfL]);

  // Flared wheel arch trim lips (4 half-arches in 1 InstancedMesh = 1 draw call)
  const archRef = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    if (!archRef.current) return;
    const dummy = new THREE.Object3D();
    const archX = halfW - 0.025;
    const coords: Array<[number, number]> = [
      [-archX, spec.frontAxleZ],
      [archX, spec.frontAxleZ],
      [-archX, spec.rearAxleZ],
      [archX, spec.rearAxleZ],
    ];
    coords.forEach(([x, z], i) => {
      dummy.position.set(x, spec.wheelRadius, z);
      dummy.rotation.set(0, Math.PI / 2, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      archRef.current?.setMatrixAt(i, dummy.matrix);
    });
    archRef.current.instanceMatrix.needsUpdate = true;
  }, [halfW, spec.wheelRadius, spec.frontAxleZ, spec.rearAxleZ]);

  // Dual front bucket seats (1 InstancedMesh)
  const seatsRef = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    if (!seatsRef.current) return;
    const dummy = new THREE.Object3D();
    [-0.44, 0.44].forEach((sx, i) => {
      dummy.position.set(sx, spec.clearance + 0.52, -0.14);
      dummy.rotation.set(0.18, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      seatsRef.current?.setMatrixAt(i, dummy.matrix);
    });
    seatsRef.current.instanceMatrix.needsUpdate = true;
  }, [spec.clearance]);

  // 90Hz physics animation loop: spring hinges, bass chassis rattle, windshield flex, underglow
  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.elapsedTime;

    // 1. Smooth critically-damped lerp for trunk & doors
    const targetTrunk = trunkOpen ? 1 : 0;
    const targetDoors = doorsOpen ? 1 : 0;
    trunkAngle.current += (targetTrunk - trunkAngle.current) * Math.min(1, dt * 6.5);
    doorAngle.current += (targetDoors - doorAngle.current) * Math.min(1, dt * 7.0);

    const bass = isRival ? 0.15 : audioTelemetry.bassEnergy;
    const cone = isRival ? Math.sin(t * 18) : audioTelemetry.conePhase;
    const flex = isRival ? 0 : audioTelemetry.chassisFlex;
    const rattleDamp = hasDeadening ? 0.55 : 1.0;

    // Trunk hinge angle by vehicle type
    if (trunkPivotRef.current) {
      let openRad = -1.16; // sedan decklid swings UP
      if (spec.trunkMode === 'liftgate') openRad = -1.36; // hatch/SUV liftgate swings UP
      if (spec.trunkMode === 'tailgate') openRad = 1.50; // truck tailgate drops DOWN

      const closedRattle = !trunkOpen && !isRival ? cone * bass * 0.018 * rattleDamp : 0;
      trunkPivotRef.current.rotation.x = trunkAngle.current * openRad + closedRattle;
    }

    // Front left/right doors swing outward
    if (leftDoorPivotRef.current) {
      leftDoorPivotRef.current.rotation.y = -doorAngle.current * 1.04;
    }
    if (rightDoorPivotRef.current) {
      rightDoorPivotRef.current.rotation.y = doorAngle.current * 1.04;
    }

    // 2. Bass-driven chassis vibration & panel shake (wheels stay planted on y=0!)
    if (chassisRef.current && !isRival) {
      const vib = bass * (0.45 + flex * 0.95) * rattleDamp;
      chassisRef.current.position.y =
        Math.sin(t * 62) * vib * 0.0045 + cone * vib * 0.0038;
      chassisRef.current.rotation.z = cone * vib * 0.0032;
      chassisRef.current.rotation.x = Math.sin(t * 44) * vib * 0.0018;
    }

    // 3. Visible windshield glass flex under heavy SPL
    if (windshieldRef.current && !isRival) {
      const wsFlex = cone * bass * (0.35 + flex * 1.1) * (glassShattered ? 0.004 : 0.022);
      windshieldRef.current.position.z = wsMidZ - wsFlex * Math.cos(wsTiltX);
      windshieldRef.current.position.y = wsMidY + wsFlex * Math.sin(wsTiltX);
    }

    // 4. Reactive neon underglow strip
    if (underglowMatRef.current) {
      const hex = isRival ? paint.accent : storeLedColor || paint.accent;
      _glowColor.set(hex);
      underglowMatRef.current.color.copy(_glowColor);
      underglowMatRef.current.emissive.copy(_glowColor);
      const pulse = isRival
        ? 1.8 + Math.sin(t * 3.2) * 0.4
        : 1.4 + bass * 4.6 + Math.sin(t * 2.5) * 0.2;
      underglowMatRef.current.emissiveIntensity = pulse;
    }

    // 5. Term-Lab SPL windshield sensor LED (green idle -> bright red when metering bass)
    if (sensorLedMatRef.current) {
      const metering = !isRival && (audioTelemetry.active || bass > 0.25);
      sensorLedMatRef.current.color.set(metering ? '#ef4444' : '#22c55e');
      sensorLedMatRef.current.emissive.set(metering ? '#ff1e38' : '#16a34a');
      sensorLedMatRef.current.emissiveIntensity = metering ? 2.5 + bass * 2.5 : 1.4;
    }
  });

  // Trunk lid/liftgate/tailgate geometry dimensions
  const trunkLidLen = halfL - spec.trunkHingePos[2];
  const trunkLiftHeight = spec.roofY - spec.beltY + 0.24;

  return (
    <group position={position} rotation={rotation}>
      {/* Planted 4-wheel assembly (does not jitter vertically, sits cleanly on y=0) */}
      <InstancedWheels spec={spec} accentColor={paint.accent} />

      {/* Main spring-mounted chassis & body shell (vibrates with bass energy) */}
      <group ref={chassisRef}>
        {/* 1. Lower floor pan / rocker chassis */}
        <mesh position={[0, spec.clearance + 0.08, 0]} castShadow receiveShadow>
          <boxGeometry args={[spec.width - 0.14, 0.16, spec.length - 0.24]} />
          <meshStandardMaterial color="#101319" roughness={0.78} metalness={0.32} />
        </mesh>

        {/* 2. Sculpted beveled front hood & fender nose */}
        <mesh geometry={noseGeo} material={paintMaterial} castShadow receiveShadow />

        {/* 2b. Flared carbon wheel arch fender lips (1 InstancedMesh = 1 draw call) */}
        <instancedMesh ref={archRef} args={[undefined, undefined, 4]}>
          <torusGeometry args={[spec.wheelRadius + 0.055, 0.042, 10, 20, Math.PI]} />
          <meshStandardMaterial color="#11141b" roughness={0.42} metalness={0.45} />
        </instancedMesh>

        {/* 3. Flared Left & Right Rear Quarter Panels (framing open trunk bay!) */}
        <mesh
          position={[-(halfW - quarterWallThick / 2), spec.clearance + 0.08 + quarterH / 2, quarterMidZ]}
          material={paintMaterial}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[quarterWallThick, quarterH, quarterLen]} />
        </mesh>
        <mesh
          position={[halfW - quarterWallThick / 2, spec.clearance + 0.08 + quarterH / 2, quarterMidZ]}
          material={paintMaterial}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[quarterWallThick, quarterH, quarterLen]} />
        </mesh>

        {/* 4. Rear Bumper Valence (below trunk lip) */}
        <mesh
          position={[0, spec.clearance + (spec.trunkFloorY - spec.clearance) * 0.55, halfL - 0.09]}
          material={paintMaterial}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[spec.width - 0.04, spec.trunkFloorY - spec.clearance + 0.12, 0.18]} />
        </mesh>

        {/* 5. Sculpted Roof Panel */}
        <mesh
          position={[0, spec.roofY, (spec.roofFrontZ + spec.roofRearZ) * 0.5]}
          material={paintMaterial}
          castShadow
          receiveShadow
        >
          <boxGeometry
            args={[spec.width - 0.24, 0.075, spec.roofRearZ - spec.roofFrontZ]}
          />
        </mesh>

        {/* Optional SUV roof rails */}
        {spec.hasRoofRails && (
          <>
            <mesh position={[-(halfW - 0.22), spec.roofY + 0.07, (spec.roofFrontZ + spec.roofRearZ) * 0.5]}>
              <boxGeometry args={[0.045, 0.05, spec.roofRearZ - spec.roofFrontZ - 0.25]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.22} />
            </mesh>
            <mesh position={[halfW - 0.22, spec.roofY + 0.07, (spec.roofFrontZ + spec.roofRearZ) * 0.5]}>
              <boxGeometry args={[0.045, 0.05, spec.roofRearZ - spec.roofFrontZ - 0.25]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.22} />
            </mesh>
          </>
        )}

        {/* 6. A/B/C Pillars (1 InstancedMesh = 1 draw call) */}
        <instancedMesh ref={pillarMeshRef} args={[undefined, undefined, 6]} castShadow>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#0f1218" roughness={0.28} metalness={0.55} />
        </instancedMesh>

        {/* 7. Front Grille + Carbon Lower Splitter */}
        <mesh position={[0, spec.clearance + 0.28, -halfL + 0.03]}>
          <boxGeometry args={[spec.width * 0.62, 0.28, 0.07]} />
          <meshStandardMaterial
            color="#0b0d12"
            bumpMap={tex.carbonBump}
            bumpScale={0.006}
            roughness={0.45}
            metalness={0.5}
          />
        </mesh>
        <mesh position={[0, spec.clearance + 0.05, -halfL + 0.04]}>
          <boxGeometry args={[spec.width - 0.1, 0.05, 0.16]} />
          <meshStandardMaterial color="#111318" roughness={0.38} metalness={0.42} />
        </mesh>

        {/* 8. Rear Carbon Diffuser + Dual Chrome Exhaust Tips */}
        <mesh position={[0, spec.clearance + 0.1, halfL - 0.02]}>
          <boxGeometry args={[spec.width * 0.78, 0.14, 0.12]} />
          <meshStandardMaterial
            color="#11141c"
            bumpMap={tex.carbonBump}
            bumpScale={0.005}
            roughness={0.42}
            metalness={0.45}
          />
        </mesh>
        <instancedMesh ref={exhaustRef} args={[undefined, undefined, 2]}>
          <cylinderGeometry args={[0.055, 0.055, 0.14, 16]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.96} roughness={0.12} />
        </instancedMesh>

        {/* 9. Bright Emissive LED DRL Headlights */}
        {[-halfW * 0.68, halfW * 0.68].map((hx, idx) => (
          <mesh key={idx} position={[hx, spec.hoodHeightFront - 0.07, -halfL + 0.04]}>
            <boxGeometry args={[0.38, 0.09, 0.08]} />
            <meshStandardMaterial
              color="#f8fafc"
              emissive="#e0f2fe"
              emissiveIntensity={3.6}
              roughness={0.1}
            />
          </mesh>
        ))}

        {/* 10. Full-Width Glowing LED Rear Tail-Light Bar */}
        <mesh position={[0, spec.beltY - 0.12, halfL - 0.01]}>
          <boxGeometry args={[spec.width - 0.18, 0.085, 0.05]} />
          <meshStandardMaterial
            color="#ff1e38"
            emissive="#ff1028"
            emissiveIntensity={3.0}
            roughness={0.12}
          />
        </mesh>

        {/* 11. Bass-Reactive Neon Underglow Frame */}
        <mesh position={[0, spec.clearance - 0.01, 0]}>
          <boxGeometry args={[spec.width - 0.36, 0.024, spec.length - 0.72]} />
          <meshStandardMaterial
            ref={underglowMatRef}
            color={paint.accent}
            emissive={paint.accent}
            emissiveIntensity={2.0}
            roughness={0.2}
          />
        </mesh>

        {/* 12. Hinged Left (Driver) Front Door + Side Mirror */}
        <group
          ref={leftDoorPivotRef}
          position={[-halfW + 0.04, 0, spec.doorFrontZ]}
        >
          <mesh
            position={[0, spec.clearance + 0.08 + quarterH / 2, doorLen / 2]}
            material={paintMaterial}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[0.09, quarterH, doorLen - 0.02]} />
          </mesh>
          {/* Side mirror */}
          <mesh
            position={[-0.12, spec.beltY + 0.08, 0.16]}
            material={paintMaterial}
            castShadow
          >
            <boxGeometry args={[0.18, 0.09, 0.11]} />
          </mesh>
          {/* Door tinted side glass */}
          <mesh position={[0.02, (spec.beltY + spec.roofY) * 0.5, doorLen * 0.54]}>
            <boxGeometry args={[0.018, spec.roofY - spec.beltY - 0.08, doorLen * 0.78]} />
            <meshPhysicalMaterial
              color="#0b1524"
              transparent
              opacity={0.48}
              roughness={0.08}
              metalness={0.2}
              clearcoat={1}
            />
          </mesh>
        </group>

        {/* 13. Hinged Right (Passenger) Front Door + Side Mirror */}
        <group
          ref={rightDoorPivotRef}
          position={[halfW - 0.04, 0, spec.doorFrontZ]}
        >
          <mesh
            position={[0, spec.clearance + 0.08 + quarterH / 2, doorLen / 2]}
            material={paintMaterial}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[0.09, quarterH, doorLen - 0.02]} />
          </mesh>
          <mesh
            position={[0.12, spec.beltY + 0.08, 0.16]}
            material={paintMaterial}
            castShadow
          >
            <boxGeometry args={[0.18, 0.09, 0.11]} />
          </mesh>
          <mesh position={[-0.02, (spec.beltY + spec.roofY) * 0.5, doorLen * 0.54]}>
            <boxGeometry args={[0.018, spec.roofY - spec.beltY - 0.08, doorLen * 0.78]} />
            <meshPhysicalMaterial
              color="#0b1524"
              transparent
              opacity={0.48}
              roughness={0.08}
              metalness={0.2}
              clearcoat={1}
            />
          </mesh>
        </group>

        {/* 14. Hinged Trunk Lid / Liftgate / Tailgate */}
        <group ref={trunkPivotRef} position={spec.trunkHingePos}>
          {spec.trunkMode === 'lid' && (
            <>
              <mesh
                position={[0, 0.02, trunkLidLen / 2]}
                material={paintMaterial}
                castShadow
                receiveShadow
              >
                <boxGeometry args={[spec.trunkBounds.width + 0.06, 0.07, trunkLidLen]} />
              </mesh>
              {spec.hasSpoiler && (
                <mesh position={[0, 0.11, trunkLidLen - 0.12]} castShadow>
                  <boxGeometry args={[spec.width - 0.24, 0.045, 0.18]} />
                  <meshStandardMaterial
                    color="#11141c"
                    bumpMap={tex.carbonBump}
                    bumpScale={0.005}
                    roughness={0.3}
                    metalness={0.5}
                  />
                </mesh>
              )}
            </>
          )}

          {spec.trunkMode === 'liftgate' && (
            <>
              <mesh
                position={[0, -trunkLiftHeight * 0.48, trunkLidLen * 0.55]}
                rotation={[-0.24, 0, 0]}
                material={paintMaterial}
                castShadow
              >
                <boxGeometry args={[spec.trunkBounds.width + 0.08, trunkLiftHeight, 0.075]} />
              </mesh>
              {/* Rear liftgate window pane */}
              <mesh
                position={[0, -trunkLiftHeight * 0.25, trunkLidLen * 0.55 + 0.032]}
                rotation={[-0.24, 0, 0]}
              >
                <planeGeometry args={[spec.trunkBounds.width * 0.86, trunkLiftHeight * 0.44]} />
                <meshPhysicalMaterial
                  color="#0a1220"
                  transparent
                  opacity={0.62}
                  roughness={0.08}
                  clearcoat={1}
                />
              </mesh>
              {spec.hasSpoiler && (
                <mesh position={[0, 0.03, 0.12]} castShadow>
                  <boxGeometry args={[spec.width - 0.34, 0.05, 0.22]} />
                  <meshStandardMaterial color="#11141c" roughness={0.3} metalness={0.5} />
                </mesh>
              )}
            </>
          )}

          {spec.trunkMode === 'tailgate' && (
            <mesh
              position={[0, (spec.beltY - spec.trunkFloorY) * 0.5, 0]}
              material={paintMaterial}
              castShadow
              receiveShadow
            >
              <boxGeometry
                args={[spec.trunkBounds.width + 0.08, spec.beltY - spec.trunkFloorY + 0.04, 0.09]}
              />
            </mesh>
          )}
        </group>

        {/* 15. Front Windshield (physics-driven flex + Glass Breaker spiderweb swap!) */}
        <mesh
          ref={windshieldRef}
          position={[0, wsMidY, wsMidZ]}
          rotation={[wsTiltX, 0, 0]}
        >
          <planeGeometry args={[wsWidth, wsLen]} />
          {glassShattered ? (
            <meshPhysicalMaterial
              map={tex.crackedGlass}
              color="#e0f2fe"
              emissive="#7dd3fc"
              emissiveIntensity={0.28}
              transparent
              opacity={0.86}
              roughness={0.28}
              metalness={0.18}
              side={THREE.DoubleSide}
            />
          ) : (
            <meshPhysicalMaterial
              color="#0e1c2e"
              transparent
              opacity={0.42}
              roughness={0.06}
              metalness={0.15}
              clearcoat={1.0}
              reflectivity={0.95}
              side={THREE.DoubleSide}
            />
          )}
        </mesh>

        {/* Rear slanted glass on Sedan / Rear quarter side windows on Hatchback & SUV */}
        {spec.type === 'sedan' && (
          <mesh
            position={[0, (spec.beltY + spec.roofY) * 0.5, (spec.roofRearZ + 1.32) * 0.5]}
            rotation={[-0.64, 0, 0]}
          >
            <planeGeometry args={[wsWidth * 0.94, wsLen * 0.84]} />
            <meshPhysicalMaterial
              color="#0b1524"
              transparent
              opacity={0.52}
              roughness={0.08}
              clearcoat={1}
              side={THREE.DoubleSide}
            />
          </mesh>
        )}
        {(spec.type === 'hatchback' || spec.type === 'suv') && (
          <>
            {[-halfW + 0.12, halfW - 0.12].map((gx, i) => (
              <mesh
                key={i}
                position={[
                  gx,
                  (spec.beltY + spec.roofY) * 0.5,
                  (spec.doorRearZ + spec.roofRearZ) * 0.5,
                ]}
              >
                <boxGeometry
                  args={[0.02, spec.roofY - spec.beltY - 0.1, spec.roofRearZ - spec.doorRearZ - 0.14]}
                />
                <meshPhysicalMaterial
                  color="#0a1320"
                  transparent
                  opacity={0.55}
                  roughness={0.08}
                  clearcoat={1}
                />
              </mesh>
            ))}
          </>
        )}

        {/* 16. Carpeted Trunk Interior Bay + Bulkhead + Equipment Group (Player Car) */}
        <mesh
          position={[spec.trunkBounds.center[0], spec.trunkFloorY, spec.trunkBounds.center[2]]}
          receiveShadow
        >
          <boxGeometry args={[spec.trunkBounds.width + 0.08, 0.04, spec.trunkBounds.depth + 0.14]} />
          <meshStandardMaterial
            map={tex.carpetMap}
            color="#1c2029"
            roughness={0.94}
            metalness={0.04}
          />
        </mesh>

        {/* Front bulkhead / rear seat back wall separating cabin & trunk */}
        <mesh
          position={[
            0,
            spec.trunkFloorY + spec.trunkBounds.height * 0.45,
            spec.trunkBounds.center[2] - spec.trunkBounds.depth * 0.5 - 0.06,
          ]}
          receiveShadow
        >
          <boxGeometry args={[spec.trunkBounds.width + 0.06, spec.trunkBounds.height * 0.9, 0.09]} />
          <meshStandardMaterial
            map={tex.carpetMap}
            color="#181b23"
            roughness={0.92}
          />
        </mesh>

        {/* Detailed Cabin Interior + Term-Lab Windshield SPL Sensor (Player Car) */}
        {!isRival && (
          <group>
            {/* Dark sculpted dashboard + center console */}
            <mesh position={[0, spec.beltY - 0.12, spec.hoodRearZ + 0.24]}>
              <boxGeometry args={[spec.width - 0.32, 0.26, 0.44]} />
              <meshStandardMaterial color="#141821" roughness={0.68} metalness={0.18} />
            </mesh>

            {/* Driver-side (-X) sport steering wheel */}
            <mesh
              position={[-0.44, spec.beltY - 0.02, spec.hoodRearZ + 0.52]}
              rotation={[0.32, 0, 0]}
            >
              <torusGeometry args={[0.16, 0.022, 10, 24]} />
              <meshStandardMaterial color="#1e2430" roughness={0.42} metalness={0.35} />
            </mesh>

            {/* Dual front bucket seats (1 InstancedMesh = 1 draw call) */}
            <instancedMesh ref={seatsRef} args={[undefined, undefined, 2]}>
              <boxGeometry args={[0.48, 0.68, 0.22]} />
              <meshStandardMaterial color="#181c26" roughness={0.82} metalness={0.1} />
            </instancedMesh>

            {/* Term-Lab Style Windshield SPL Sensor suction-cupped inside Passenger (+X) Windshield */}
            <group position={[wsWidth * 0.34, wsMidY - 0.08, wsMidZ + 0.07]}>
              {/* Black rubber suction cup */}
              <mesh rotation={[wsTiltX - Math.PI / 2, 0, 0]} position={[0, 0.02, -0.02]}>
                <cylinderGeometry args={[0.042, 0.032, 0.02, 14]} />
                <meshStandardMaterial color="#0f1116" roughness={0.75} />
              </mesh>
              {/* Brushed aluminum Term-Lab sensor housing */}
              <mesh position={[0, -0.02, 0.015]}>
                <boxGeometry args={[0.095, 0.055, 0.048]} />
                <meshStandardMaterial
                  map={tex.brushedMetal}
                  color="#cbd5e1"
                  metalness={0.9}
                  roughness={0.22}
                />
              </mesh>
              {/* Glowing Term-Lab status LED */}
              <mesh position={[0.026, -0.02, 0.042]}>
                <sphereGeometry args={[0.0085, 10, 10]} />
                <meshStandardMaterial
                  ref={sensorLedMatRef}
                  color="#22c55e"
                  emissive="#16a34a"
                  emissiveIntensity={1.6}
                />
              </mesh>
            </group>

            {/* Installed Audio Equipment inside the carpeted 3D trunk bay */}
            <InstalledEquipmentGroup
              vehicle={activeVehicle}
              trunkBounds={spec.trunkBounds}
            />
          </group>
        )}
      </group>

      {/* 3D Glass Breaker Shatter Shard Burst (independent world-space gravity/floor bounce) */}
      <GlassShatterBurst
        active={glassShattered}
        origin={[0, wsMidY, wsMidZ]}
        width={wsWidth}
        height={wsLen}
      />
    </group>
  );
}
