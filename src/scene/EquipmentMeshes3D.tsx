import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, ThreeEvent, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Equipment, InstalledEquipmentWithDetails, Vehicle } from '../lib/supabase';
import { resolveCategoryName } from '../lib/catalog';
import { useSimStore } from '../store/useSimStore';
import { audioTelemetry } from '../audio/audioTelemetry';
import { getProceduralTextures } from './materials';

export interface TrunkBounds {
  width: number;
  height: number;
  depth: number;
  center: [number, number, number];
}

// Reusable temp color to avoid per-frame allocations in useFrame
const _tmpColor = new THREE.Color();

/* -------------------------------------------------------------------------- */
/*  1. SUBWOOFER ENCLOSURE (carpeted MDF, slot port, cast ring, carbon cone)  */
/* -------------------------------------------------------------------------- */
function SubwooferMesh({ equipment }: { equipment: Equipment }) {
  const tex = useMemo(() => getProceduralTextures(), []);
  const w = Math.max(0.24, equipment.size_width * 0.01);
  const h = Math.max(0.24, equipment.size_height * 0.01);
  const d = Math.max(0.24, equipment.size_depth * 0.01);
  const isDual = Boolean(equipment.specs?.dual);
  const xmaxM = ((equipment.specs?.xmax_mm as number | undefined) ?? 24) * 0.001;
  const enclosureType = useSimStore((s) => s.enclosureType);

  const coneGroupLeft = useRef<THREE.Group>(null);
  const coneGroupRight = useRef<THREE.Group>(null);
  const surroundLeft = useRef<THREE.Mesh>(null);
  const surroundRight = useRef<THREE.Mesh>(null);

  const portW = enclosureType === 'sealed' ? 0 : Math.min(0.065, w * 0.11);
  const driverAreaW = w - portW * 1.35;
  const maxR = isDual
    ? Math.min(driverAreaW * 0.23, h * 0.39)
    : Math.min(driverAreaW * 0.41, h * 0.41);
  const coneR = Math.max(0.08, maxR);
  const xOffsetBase = portW > 0 ? -portW * 0.55 : 0;
  const driverPositions: number[] = isDual
    ? [xOffsetBase - driverAreaW * 0.24, xOffsetBase + driverAreaW * 0.24]
    : [xOffsetBase];

  const frontZ = d / 2;

  useFrame(() => {
    const excursion = audioTelemetry.conePhase * audioTelemetry.bassEnergy * xmaxM * 1.15;
    if (coneGroupLeft.current) {
      coneGroupLeft.current.position.z = frontZ + excursion;
    }
    if (coneGroupRight.current) {
      coneGroupRight.current.position.z = frontZ + excursion;
    }
    const sScale = 1 + Math.abs(excursion) * 1.4;
    if (surroundLeft.current) {
      surroundLeft.current.scale.set(1, 1, sScale);
    }
    if (surroundRight.current) {
      surroundRight.current.scale.set(1, 1, sScale);
    }
  });

  return (
    <group position={[0, h / 2, 0]}>
      {/* Main carpeted MDF enclosure body */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial
          map={tex.carpetMap}
          color="#242832"
          roughness={0.92}
          metalness={0.05}
        />
      </mesh>

      {/* Recessed matte-black front baffle plate */}
      <mesh position={[0, 0, frontZ - 0.004]} castShadow receiveShadow>
        <boxGeometry args={[w * 0.94, h * 0.92, 0.014]} />
        <meshStandardMaterial color="#12141a" roughness={0.62} metalness={0.22} />
      </mesh>

      {/* Brushed aluminum slot port (ported & bandpass enclosures) */}
      {portW > 0 && (
        <group position={[w / 2 - portW * 0.85, 0, frontZ + 0.002]}>
          {/* Port brushed trim frame */}
          <mesh>
            <boxGeometry args={[portW + 0.012, h * 0.84, 0.012]} />
            <meshStandardMaterial
              map={tex.brushedMetal}
              color="#94a3b8"
              metalness={0.85}
              roughness={0.26}
            />
          </mesh>
          {/* Deep dark port opening */}
          <mesh position={[0, 0, 0.004]}>
            <boxGeometry args={[portW * 0.72, h * 0.76, 0.01]} />
            <meshStandardMaterial color="#050608" roughness={0.95} metalness={0.05} />
          </mesh>
        </group>
      )}

      {/* Bandpass top plexiglass window accent */}
      {enclosureType === 'bandpass' && (
        <mesh position={[0, h / 2 + 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[w * 0.68, d * 0.56]} />
          <meshPhysicalMaterial
            color="#38bdf8"
            transparent
            opacity={0.32}
            roughness={0.08}
            metalness={0.1}
            clearcoat={1}
          />
        </mesh>
      )}

      {/* Subwoofer driver assembly (1 or 2 cones) */}
      {driverPositions.map((dx, idx) => (
        <group key={idx} position={[dx, 0, 0]}>
          {/* Cast aluminum basket mounting ring */}
          <mesh position={[0, 0, frontZ + 0.007]} castShadow>
            <torusGeometry args={[coneR * 1.03, coneR * 0.085, 12, 32]} />
            <meshStandardMaterial
              map={tex.brushedMetal}
              color="#cbd5e1"
              metalness={0.9}
              roughness={0.22}
            />
          </mesh>

          {/* High-roll stitched foam/rubber surround */}
          <mesh
            ref={idx === 0 ? surroundLeft : surroundRight}
            position={[0, 0, frontZ + 0.009]}
          >
            <torusGeometry args={[coneR * 0.88, coneR * 0.11, 14, 32]} />
            <meshStandardMaterial color="#111318" roughness={0.48} metalness={0.12} />
          </mesh>

          {/* Moving cone + dust cap assembly oscillating on Z */}
          <group ref={idx === 0 ? coneGroupLeft : coneGroupRight} position={[0, 0, frontZ]}>
            {/* Recessed woven carbon-fiber cone */}
            <mesh
              position={[0, 0, -coneR * 0.08]}
              rotation={[Math.PI / 2, 0, 0]}
              castShadow
            >
              <cylinderGeometry
                args={[coneR * 0.84, coneR * 0.28, coneR * 0.28, 28, 1, true]}
              />
              <meshStandardMaterial
                color={equipment.specs?.cone === 'kevlar' ? '#3a3420' : '#1b1f27'}
                bumpMap={tex.carbonBump}
                bumpScale={0.008}
                roughness={0.36}
                metalness={0.35}
                side={THREE.DoubleSide}
              />
            </mesh>

            {/* Carbon-fiber inverted/domed dust cap */}
            <mesh position={[0, 0, 0.002]} scale={[1, 1, 0.38]}>
              <sphereGeometry args={[coneR * 0.34, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
              <meshStandardMaterial
                color="#141820"
                bumpMap={tex.carbonBump}
                bumpScale={0.005}
                roughness={0.22}
                metalness={0.5}
              />
            </mesh>

            {/* Glowing cyan/red accent badge ring around dust cap */}
            <mesh position={[0, 0, 0.009]}>
              <ringGeometry args={[coneR * 0.28, coneR * 0.33, 28]} />
              <meshStandardMaterial
                color="#0ea5e9"
                emissive="#0284c7"
                emissiveIntensity={0.8}
                roughness={0.25}
                metalness={0.6}
              />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/*  2. CLASS-D AMPLIFIER (brushed heatsink, plexi window, copper toroids, LED)*/
/* -------------------------------------------------------------------------- */
function AmplifierMesh({ equipment }: { equipment: Equipment }) {
  const tex = useMemo(() => getProceduralTextures(), []);
  const w = Math.max(0.22, equipment.size_width * 0.01);
  const h = Math.max(0.06, equipment.size_height * 0.01);
  const d = Math.max(0.16, equipment.size_depth * 0.01);

  const clipLedMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const pwrLedMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const boardGlowRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(() => {
    const isClipping = audioTelemetry.bassEnergy > 0.85;
    if (clipLedMatRef.current) {
      clipLedMatRef.current.emissiveIntensity = isClipping ? 3.5 : 0.08;
      clipLedMatRef.current.color.set(isClipping ? '#ff2a3c' : '#3a1116');
    }
    if (pwrLedMatRef.current) {
      pwrLedMatRef.current.emissiveIntensity = 1.6 + audioTelemetry.bassEnergy * 1.4;
    }
    if (boardGlowRef.current) {
      boardGlowRef.current.emissiveIntensity = 0.35 + audioTelemetry.bassEnergy * 0.8;
    }
  });

  const finCount = 6;

  return (
    <group position={[0, h / 2, 0]}>
      {/* Main brushed anodized aluminum chassis */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[w, h * 0.82, d]} />
        <meshStandardMaterial
          map={tex.brushedMetal}
          color="#2c3340"
          metalness={0.86}
          roughness={0.28}
        />
      </mesh>

      {/* Heatsink fin ridges on left & right wings */}
      {Array.from({ length: finCount }).map((_, i) => {
        const zPos = -d * 0.42 + (i / (finCount - 1)) * d * 0.84;
        return (
          <mesh key={i} position={[0, h * 0.43, zPos]} castShadow>
            <boxGeometry args={[w * 0.98, h * 0.16, d * 0.055]} />
            <meshStandardMaterial
              map={tex.brushedMetal}
              color="#64748b"
              metalness={0.9}
              roughness={0.22}
            />
          </mesh>
        );
      })}

      {/* Recessed PCB chamber + glowing copper toroids & caps */}
      <mesh position={[0, h * 0.35, 0]}>
        <boxGeometry args={[w * 0.56, h * 0.14, d * 0.72]} />
        <meshStandardMaterial
          ref={boardGlowRef}
          color="#0a1622"
          emissive="#0ea5e9"
          emissiveIntensity={0.4}
          roughness={0.4}
          metalness={0.3}
        />
      </mesh>

      {/* Dual copper power supply toroids visible inside window */}
      {[-w * 0.13, w * 0.13].map((tx, idx) => (
        <mesh
          key={idx}
          position={[tx, h * 0.43, -d * 0.06]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <torusGeometry args={[Math.min(w * 0.08, d * 0.18), 0.012, 10, 20]} />
          <meshStandardMaterial
            color="#d97706"
            emissive="#b45309"
            emissiveIntensity={0.35}
            metalness={0.92}
            roughness={0.22}
          />
        </mesh>
      ))}

      {/* Dark smoked plexi center window */}
      <mesh position={[0, h * 0.49, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[w * 0.58, d * 0.74]} />
        <meshPhysicalMaterial
          color="#0b1320"
          transparent
          opacity={0.55}
          roughness={0.08}
          metalness={0.15}
          clearcoat={1.0}
        />
      </mesh>

      {/* Gold-plated 0-gauge terminal block along front edge */}
      {[-0.22, -0.08, 0.08, 0.22].map((frac, idx) => (
        <mesh key={idx} position={[w * frac, 0, d / 2 + 0.008]}>
          <boxGeometry args={[w * 0.09, h * 0.45, 0.018]} />
          <meshStandardMaterial color="#f59e0b" metalness={0.95} roughness={0.18} />
        </mesh>
      ))}

      {/* Live POWER (cyan) LED */}
      <mesh position={[-w * 0.37, h * 0.48, d * 0.34]}>
        <sphereGeometry args={[0.008, 10, 10]} />
        <meshStandardMaterial
          ref={pwrLedMatRef}
          color="#22d3ee"
          emissive="#06b6d4"
          emissiveIntensity={2.0}
        />
      </mesh>

      {/* Live CLIP (red) LED — lights when bassEnergy > 0.85 */}
      <mesh position={[-w * 0.31, h * 0.48, d * 0.34]}>
        <sphereGeometry args={[0.008, 10, 10]} />
        <meshStandardMaterial
          ref={clipLedMatRef}
          color="#3a1116"
          emissive="#ef4444"
          emissiveIntensity={0.08}
        />
      </mesh>
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/*  3. PRO-AUDIO SPEAKER / CHUCHERO ARRAY (midrange cones + titanium bullets) */
/* -------------------------------------------------------------------------- */
function SpeakerMesh({ equipment }: { equipment: Equipment }) {
  const tex = useMemo(() => getProceduralTextures(), []);
  const w = Math.max(0.24, equipment.size_width * 0.01);
  const h = Math.max(0.14, equipment.size_height * 0.01);
  const d = Math.max(0.12, equipment.size_depth * 0.01);
  const drivers = Math.min(4, Math.max(2, (equipment.specs?.drivers as number | undefined) ?? 2));
  const frontZ = d / 2;

  const conesRef = useRef<THREE.Group>(null);
  useFrame(() => {
    if (conesRef.current) {
      conesRef.current.position.z =
        frontZ + audioTelemetry.conePhase * audioTelemetry.midEnergy * 0.006;
    }
  });

  const coneRadius = Math.min(w / (drivers * 2.4), h * 0.34);

  return (
    <group position={[0, h / 2, 0]}>
      {/* Carpeted pro-audio box */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial map={tex.carpetMap} color="#1f232c" roughness={0.9} metalness={0.08} />
      </mesh>

      {/* Gloss black acoustic front baffle */}
      <mesh position={[0, 0, frontZ - 0.003]}>
        <boxGeometry args={[w * 0.94, h * 0.88, 0.012]} />
        <meshStandardMaterial color="#0f1116" roughness={0.35} metalness={0.28} />
      </mesh>

      {/* Midrange cones */}
      <group ref={conesRef} position={[0, -h * 0.06, frontZ]}>
        {Array.from({ length: drivers }).map((_, i) => {
          const x = -w * 0.36 + (drivers === 1 ? 0.36 * w : (i / (drivers - 1)) * w * 0.72);
          return (
            <group key={i} position={[x, 0, 0]}>
              <mesh position={[0, 0, 0.006]}>
                <torusGeometry args={[coneRadius, coneRadius * 0.14, 10, 24]} />
                <meshStandardMaterial color="#181a20" roughness={0.45} metalness={0.25} />
              </mesh>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[coneRadius * 0.9, coneRadius * 0.28, 0.025, 22, 1, true]} />
                <meshStandardMaterial
                  color="#262b36"
                  bumpMap={tex.carbonBump}
                  bumpScale={0.004}
                  roughness={0.45}
                  side={THREE.DoubleSide}
                />
              </mesh>
              {/* Aluminum bullet phase plug */}
              <mesh position={[0, 0, 0.005]} rotation={[Math.PI / 2, 0, 0]}>
                <coneGeometry args={[coneRadius * 0.24, 0.022, 16]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.94} roughness={0.14} />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* Titanium super-bullet horn tweeters across upper baffle */}
      {[-w * 0.24, w * 0.24].map((tx, idx) => (
        <group key={idx} position={[tx, h * 0.29, frontZ + 0.005]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[h * 0.14, h * 0.07, 0.016, 18]} />
            <meshStandardMaterial
              map={tex.brushedMetal}
              color="#e2e8f0"
              metalness={0.95}
              roughness={0.15}
            />
          </mesh>
          <mesh position={[0, 0, 0.008]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[h * 0.06, 0.016, 14]} />
            <meshStandardMaterial color="#38bdf8" metalness={0.85} roughness={0.18} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/*  4. AGM / LTO BATTERY PACK (copper busbars + emissive voltage strip)       */
/* -------------------------------------------------------------------------- */
function BatteryMesh({ equipment }: { equipment: Equipment }) {
  const w = Math.max(0.2, equipment.size_width * 0.01);
  const h = Math.max(0.16, equipment.size_height * 0.01);
  const d = Math.max(0.15, equipment.size_depth * 0.01);
  const isLto = equipment.specs?.chemistry === 'LTO';

  const voltStripRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(() => {
    if (voltStripRef.current) {
      const healthy = audioTelemetry.liveVoltage >= 12.6;
      voltStripRef.current.emissive.set(healthy ? '#22d3ee' : '#f97316');
      voltStripRef.current.emissiveIntensity = 1.4 + audioTelemetry.bassEnergy * 0.6;
    }
  });

  return (
    <group position={[0, h / 2, 0]}>
      {/* Main industrial ABS cell enclosure */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[w, h * 0.88, d]} />
        <meshStandardMaterial color="#161920" roughness={0.52} metalness={0.22} />
      </mesh>

      {/* Top colored deck lid */}
      <mesh position={[0, h * 0.44, 0]} castShadow>
        <boxGeometry args={[w * 1.02, h * 0.14, d * 1.02]} />
        <meshStandardMaterial
          color={isLto ? '#0284c7' : '#b91c1c'}
          roughness={0.32}
          metalness={0.4}
        />
      </mesh>

      {/* Positive (Red) & Negative (Black) copper busbars + bolts */}
      <group position={[-w * 0.28, h * 0.54, 0]}>
        <mesh>
          <boxGeometry args={[w * 0.16, 0.014, d * 0.68]} />
          <meshStandardMaterial color="#d97706" metalness={0.94} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.014, d * 0.2]}>
          <cylinderGeometry args={[0.012, 0.012, 0.022, 12]} />
          <meshStandardMaterial color="#ef4444" roughness={0.35} metalness={0.3} />
        </mesh>
      </group>

      <group position={[w * 0.28, h * 0.54, 0]}>
        <mesh>
          <boxGeometry args={[w * 0.16, 0.014, d * 0.68]} />
          <meshStandardMaterial color="#d97706" metalness={0.94} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.014, d * 0.2]}>
          <cylinderGeometry args={[0.012, 0.012, 0.022, 12]} />
          <meshStandardMaterial color="#1f2937" roughness={0.35} metalness={0.5} />
        </mesh>
      </group>

      {/* Emissive digital voltage readout strip */}
      <mesh position={[0, h * 0.18, d / 2 + 0.003]}>
        <planeGeometry args={[w * 0.58, h * 0.16]} />
        <meshStandardMaterial
          ref={voltStripRef}
          color="#0e7490"
          emissive="#22d3ee"
          emissiveIntensity={1.6}
          roughness={0.2}
        />
      </mesh>
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/*  5. CAPACITOR / SUPERCAP BANK (brushed chrome + digital cyan voltage ring) */
/* -------------------------------------------------------------------------- */
function CapacitorMesh({ equipment }: { equipment: Equipment }) {
  const tex = useMemo(() => getProceduralTextures(), []);
  const w = Math.max(0.12, equipment.size_width * 0.01);
  const h = Math.max(0.14, equipment.size_height * 0.01);
  const d = Math.max(0.12, equipment.size_depth * 0.01);
  const isBank = ((equipment.specs?.farads as number | undefined) ?? 10) >= 100;

  const ringMatRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(({ clock }) => {
    if (ringMatRef.current) {
      const pulse = 1.6 + Math.sin(clock.elapsedTime * 5) * 0.35 + audioTelemetry.bassEnergy * 1.2;
      ringMatRef.current.emissiveIntensity = pulse;
    }
  });

  if (isBank) {
    // 500F SuperCap Bank module
    return (
      <group position={[0, h / 2, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[w, h * 0.85, d]} />
          <meshStandardMaterial
            map={tex.brushedMetal}
            color="#334155"
            metalness={0.86}
            roughness={0.25}
          />
        </mesh>
        {/* 6 cylindrical supercap cells protruding on top */}
        {[-0.32, 0, 0.32].map((fx, ix) =>
          [-0.22, 0.22].map((fz, iz) => (
            <mesh key={`${ix}-${iz}`} position={[w * fx, h * 0.44, d * fz]} castShadow>
              <cylinderGeometry args={[w * 0.11, w * 0.11, h * 0.25, 16]} />
              <meshStandardMaterial
                map={tex.brushedMetal}
                color="#cbd5e1"
                metalness={0.94}
                roughness={0.16}
              />
            </mesh>
          ))
        )}
        {/* Glowing cyan digital voltage display bar */}
        <mesh position={[0, 0.01, d / 2 + 0.004]}>
          <planeGeometry args={[w * 0.65, h * 0.28]} />
          <meshStandardMaterial
            ref={ringMatRef}
            color="#22d3ee"
            emissive="#06b6d4"
            emissiveIntensity={2.0}
          />
        </mesh>
      </group>
    );
  }

  // Tall brushed chrome 10-Farad cylinder capacitor
  const r = Math.min(w, d) * 0.46;
  return (
    <group position={[0, h / 2, 0]}>
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[r, r, h * 0.9, 24]} />
        <meshStandardMaterial
          map={tex.brushedMetal}
          color="#e2e8f0"
          metalness={0.95}
          roughness={0.16}
        />
      </mesh>
      {/* Top black acrylic bezel */}
      <mesh position={[0, h * 0.46, 0]}>
        <cylinderGeometry args={[r * 0.96, r * 1.02, h * 0.1, 24]} />
        <meshStandardMaterial color="#0f172a" roughness={0.25} metalness={0.5} />
      </mesh>
      {/* Glowing cyan digital voltage display ring */}
      <mesh position={[0, h * 0.44, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[r * 1.01, 0.006, 10, 28]} />
        <meshStandardMaterial
          ref={ringMatRef}
          color="#22d3ee"
          emissive="#06b6d4"
          emissiveIntensity={2.2}
        />
      </mesh>
      {/* Dual chrome power posts */}
      {[-r * 0.4, r * 0.4].map((px, i) => (
        <mesh key={i} position={[px, h * 0.53, 0]}>
          <cylinderGeometry args={[0.008, 0.008, 0.025, 10]} />
          <meshStandardMaterial color="#f59e0b" metalness={0.95} roughness={0.18} />
        </mesh>
      ))}
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/*  6. SOUND DEADENING (diamond-embossed silver butyl foil mat)               */
/* -------------------------------------------------------------------------- */
function SoundDeadeningMesh({ equipment }: { equipment: Equipment }) {
  const tex = useMemo(() => getProceduralTextures(), []);
  const w = Math.max(0.28, equipment.size_width * 0.01);
  const h = Math.max(0.014, Math.min(0.035, equipment.size_height * 0.01));
  const d = Math.max(0.24, equipment.size_depth * 0.01);

  return (
    <group position={[0, h / 2, 0]}>
      {/* Black butyl acoustic backing */}
      <mesh position={[0, -h * 0.18, 0]} receiveShadow>
        <boxGeometry args={[w, h * 0.55, d]} />
        <meshStandardMaterial color="#111318" roughness={0.85} metalness={0.1} />
      </mesh>
      {/* Embossed aluminum diamond-pattern top foil */}
      <mesh position={[0, h * 0.2, 0]} receiveShadow>
        <boxGeometry args={[w * 0.98, h * 0.45, d * 0.98]} />
        <meshStandardMaterial
          color="#dbe4ee"
          bumpMap={tex.foilBump}
          bumpScale={0.012}
          metalness={0.9}
          roughness={0.24}
        />
      </mesh>
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/*  7. AUDIO-REACTIVE LED DIFFUSER BAR                                        */
/* -------------------------------------------------------------------------- */
function LedLightingMesh({ equipment }: { equipment: Equipment }) {
  const tex = useMemo(() => getProceduralTextures(), []);
  const w = Math.max(0.24, equipment.size_width * 0.01);
  const h = Math.max(0.03, equipment.size_height * 0.01);
  const d = Math.max(0.06, equipment.size_depth * 0.01);

  const glowMatRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(({ clock }) => {
    if (!glowMatRef.current) return;
    const hex = useSimStore.getState().ledColor || '#00f0ff';
    _tmpColor.set(hex);
    glowMatRef.current.color.copy(_tmpColor);
    glowMatRef.current.emissive.copy(_tmpColor);
    const beat = 1.6 + audioTelemetry.bassEnergy * 4.5 + Math.sin(clock.elapsedTime * 3) * 0.25;
    glowMatRef.current.emissiveIntensity = beat;
  });

  return (
    <group position={[0, h / 2, 0]}>
      {/* Brushed aluminum extrusion channel */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[w, h * 0.65, d]} />
        <meshStandardMaterial
          map={tex.brushedMetal}
          color="#334155"
          metalness={0.88}
          roughness={0.24}
        />
      </mesh>
      {/* Glowing frosted RGB diffuser bar */}
      <mesh position={[0, h * 0.36, 0]}>
        <boxGeometry args={[w * 0.92, h * 0.38, d * 0.62]} />
        <meshStandardMaterial
          ref={glowMatRef}
          color="#00f0ff"
          emissive="#00f0ff"
          emissiveIntensity={2.4}
          roughness={0.18}
        />
      </mesh>
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/*  8. COMPETITION DSP HEAD UNIT (anodized chassis + glowing multi-band EQ)   */
/* -------------------------------------------------------------------------- */
function HeadUnitMesh({ equipment }: { equipment: Equipment }) {
  const tex = useMemo(() => getProceduralTextures(), []);
  const w = Math.max(0.2, equipment.size_width * 0.01);
  const h = Math.max(0.055, equipment.size_height * 0.01);
  const d = Math.max(0.14, equipment.size_depth * 0.01);

  const barRefs = useRef<Array<THREE.Mesh | null>>([]);
  const barCount = 8;

  useFrame(({ clock }) => {
    for (let i = 0; i < barCount; i++) {
      const m = barRefs.current[i];
      if (!m) continue;
      const bandVal = audioTelemetry.bands[i * 3] ?? 0;
      const idleWave = 0.25 + Math.sin(clock.elapsedTime * 3.5 + i * 0.7) * 0.14;
      const scaleY = Math.max(0.15, Math.min(1.0, bandVal > 0.05 ? bandVal : idleWave));
      m.scale.y = scaleY;
    }
  });

  return (
    <group position={[0, h / 2, 0]}>
      {/* Anodized CNC aluminum DSP housing */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial
          map={tex.brushedMetal}
          color="#1e2430"
          metalness={0.85}
          roughness={0.26}
        />
      </mesh>

      {/* Dark OLED display bezel */}
      <mesh position={[0, h * 0.51, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[w * 0.78, d * 0.62]} />
        <meshStandardMaterial color="#050810" roughness={0.15} metalness={0.4} />
      </mesh>

      {/* Live multi-band EQ analyzer bars on top screen */}
      <group position={[0, h * 0.525, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        {Array.from({ length: barCount }).map((_, i) => {
          const x = -w * 0.3 + (i / (barCount - 1)) * w * 0.6;
          return (
            <mesh
              key={i}
              ref={(el) => {
                barRefs.current[i] = el;
              }}
              position={[x, 0, 0]}
            >
              <planeGeometry args={[w * 0.055, d * 0.46]} />
              <meshStandardMaterial
                color={i < 3 ? '#22d3ee' : i < 6 ? '#38bdf8' : '#a855f7'}
                emissive={i < 3 ? '#06b6d4' : i < 6 ? '#0284c7' : '#9333ea'}
                emissiveIntensity={2.2}
              />
            </mesh>
          );
        })}
      </group>

      {/* Gold RCA preamp output jacks along front edge */}
      {[-0.3, -0.18, -0.06, 0.06, 0.18, 0.3].map((fx, idx) => (
        <mesh key={idx} position={[w * fx, 0, d / 2 + 0.006]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.006, 0.006, 0.012, 10]} />
          <meshStandardMaterial color="#eab308" metalness={0.95} roughness={0.18} />
        </mesh>
      ))}
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/*  PUBLIC: EquipmentModel3D                                                  */
/* -------------------------------------------------------------------------- */
export function EquipmentModel3D({
  equipment,
  isSelected = false,
  isRecent = false,
}: {
  equipment: Equipment;
  isSelected?: boolean;
  isRecent?: boolean;
}) {
  const category = resolveCategoryName(equipment);
  const w = Math.max(0.14, equipment.size_width * 0.01);
  const d = Math.max(0.12, equipment.size_depth * 0.01);

  const ringMatRef = useRef<THREE.MeshBasicMaterial>(null);

  useFrame(({ clock }) => {
    if (ringMatRef.current && (isSelected || isRecent)) {
      ringMatRef.current.opacity = 0.55 + Math.sin(clock.elapsedTime * 6) * 0.25;
    }
  });

  const renderModel = () => {
    switch (category) {
      case 'subwoofer':
        return <SubwooferMesh equipment={equipment} />;
      case 'amplifier':
        return <AmplifierMesh equipment={equipment} />;
      case 'speaker':
        return <SpeakerMesh equipment={equipment} />;
      case 'battery':
        return <BatteryMesh equipment={equipment} />;
      case 'capacitor':
        return <CapacitorMesh equipment={equipment} />;
      case 'sound_deadening':
        return <SoundDeadeningMesh equipment={equipment} />;
      case 'led_lighting':
        return <LedLightingMesh equipment={equipment} />;
      case 'head_unit':
      default:
        return <HeadUnitMesh equipment={equipment} />;
    }
  };

  return (
    <group>
      {renderModel()}
      {(isSelected || isRecent) && (
        <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry
            args={[
              Math.hypot(w, d) * 0.52,
              Math.hypot(w, d) * 0.58,
              32,
            ]}
          />
          <meshBasicMaterial
            ref={ringMatRef}
            color={isRecent ? '#4ade80' : '#22d3ee'}
            transparent
            opacity={0.75}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/*  INTERNAL: Animated wrapper for each installed trunk item                  */
/* -------------------------------------------------------------------------- */
function InstalledItemWrapper({
  item,
  localPos,
  isSelected,
  isRecent,
  onSelect,
}: {
  item: InstalledEquipmentWithDetails;
  localPos: [number, number, number];
  isSelected: boolean;
  isRecent: boolean;
  onSelect: (id: string) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const groupRef = useRef<THREE.Group>(null);
  const dropProgress = useRef(isRecent ? 0 : 1);

  useEffect(() => {
    if (isRecent) {
      dropProgress.current = 0;
    }
  }, [isRecent]);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    if (dropProgress.current < 1) {
      dropProgress.current = Math.min(1, dropProgress.current + delta * 2.4);
      const t = dropProgress.current;
      // Elastic ease-out bounce
      const ease =
        t === 1
          ? 1
          : 1 - Math.pow(2, -10 * t) * Math.cos((t * 10 - 0.75) * ((2 * Math.PI) / 3));
      const s = Math.max(0.05, ease);
      groupRef.current.scale.set(s, s, s);
      groupRef.current.position.y = localPos[1] + (1 - Math.min(1, t * 1.4)) * 0.35;
    } else {
      groupRef.current.scale.set(1, 1, 1);
      groupRef.current.position.y = localPos[1];
    }
  });

  const footR = Math.hypot(item.equipment.size_width, item.equipment.size_depth) * 0.0052;

  return (
    <group
      ref={groupRef}
      position={localPos}
      rotation={[0, (item.rotation * Math.PI) / 180, 0]}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        onSelect(item.id);
      }}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      <EquipmentModel3D
        equipment={item.equipment}
        isSelected={isSelected}
        isRecent={isRecent}
      />
      {hovered && !isSelected && (
        <mesh position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[footR * 0.94, footR * 1.06, 28]} />
          <meshBasicMaterial
            color="#f8fafc"
            transparent
            opacity={0.55}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/*  PUBLIC: InstalledEquipmentGroup                                           */
/* -------------------------------------------------------------------------- */
export function InstalledEquipmentGroup({
  vehicle,
  trunkBounds,
}: {
  vehicle: Vehicle;
  trunkBounds: TrunkBounds;
}) {
  const installedEquipment = useSimStore((s) => s.installedEquipment);
  const selectedEquipmentId = useSimStore((s) => s.selectedEquipmentId);
  const recentlyInstalledId = useSimStore((s) => s.recentlyInstalledId);
  const trunkOpen = useSimStore((s) => s.trunkOpen);
  const selectEquipment = useSimStore((s) => s.selectEquipment);
  const moveEquipment = useSimStore((s) => s.moveEquipment);

  const floorY = trunkBounds.center[1] - trunkBounds.height / 2;

  // Build crisp 5cm snap grid hologram lines once per vehicle/bounds
  const gridGeometry = useMemo(() => {
    const positions: number[] = [];
    const stepX = (5 / Math.max(1, vehicle.trunk_width)) * trunkBounds.width;
    const stepZ = (5 / Math.max(1, vehicle.trunk_depth)) * trunkBounds.depth;
    const halfW = trunkBounds.width / 2;
    const halfD = trunkBounds.depth / 2;

    for (let x = -halfW; x <= halfW + 0.001; x += Math.max(0.03, stepX)) {
      positions.push(x, 0, -halfD, x, 0, halfD);
    }
    for (let z = -halfD; z <= halfD + 0.001; z += Math.max(0.03, stepZ)) {
      positions.push(-halfW, 0, z, halfW, 0, z);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    return geo;
  }, [vehicle.trunk_width, vehicle.trunk_depth, trunkBounds.width, trunkBounds.depth]);

  useEffect(() => {
    return () => {
      gridGeometry.dispose();
    };
  }, [gridGeometry]);

  const handleFloorClick = (e: ThreeEvent<MouseEvent>) => {
    if (!trunkOpen || !selectedEquipmentId) return;
    e.stopPropagation();

    // Convert world hit point into this group's local floor plane coordinates
    const localPoint = e.object.worldToLocal(e.point.clone());
    // Plane is rotated [-PI/2, 0, 0]: local.x = X, local.y = -Z
    const normX = localPoint.x / trunkBounds.width + 0.5;
    const normZ = -localPoint.y / trunkBounds.depth + 0.5;

    const xCm = normX * vehicle.trunk_width;
    const zCm = normZ * vehicle.trunk_depth;
    moveEquipment(selectedEquipmentId, xCm, zCm);
  };

  return (
    <group>
      {/* Interactive trunk floor click-to-reposition target + 5cm snap hologram grid */}
      {trunkOpen && (
        <group position={[trunkBounds.center[0], floorY + 0.004, trunkBounds.center[2]]}>
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            onClick={handleFloorClick}
            onPointerOver={() => {
              if (selectedEquipmentId) document.body.style.cursor = 'crosshair';
            }}
            onPointerOut={() => {
              document.body.style.cursor = 'auto';
            }}
          >
            <planeGeometry args={[trunkBounds.width, trunkBounds.depth]} />
            <meshBasicMaterial
              color="#06b6d4"
              transparent
              opacity={selectedEquipmentId ? 0.08 : 0.0}
              depthWrite={false}
            />
          </mesh>

          <lineSegments geometry={gridGeometry} position={[0, 0.002, 0]}>
            <lineBasicMaterial
              color={selectedEquipmentId ? '#22d3ee' : '#38bdf8'}
              transparent
              opacity={selectedEquipmentId ? 0.36 : 0.12}
              depthWrite={false}
            />
          </lineSegments>
        </group>
      )}

      {/* Render every installed equipment piece in trunk coordinates */}
      {installedEquipment.map((item) => {
        const normX = item.position_x / Math.max(1, vehicle.trunk_width) - 0.5;
        const normZ = item.position_z / Math.max(1, vehicle.trunk_depth) - 0.5;
        const localX = trunkBounds.center[0] + normX * trunkBounds.width;
        const localZ = trunkBounds.center[2] + normZ * trunkBounds.depth;

        const baseHalfH = item.equipment.size_height / 2;
        const stackOffsetCm = Math.max(0, item.position_y - baseHalfH - 2);
        const localY = floorY + 0.004 + stackOffsetCm * 0.01;

        return (
          <InstalledItemWrapper
            key={item.id}
            item={item}
            localPos={[localX, localY, localZ]}
            isSelected={selectedEquipmentId === item.id}
            isRecent={recentlyInstalledId === item.id}
            onSelect={selectEquipment}
          />
        );
      })}
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/*  PUBLIC: EquipmentPreviewCanvas (Shop 3D Rotating Turntable Inspector)     */
/* -------------------------------------------------------------------------- */
function RotatingPreviewStage({ equipment }: { equipment: Equipment }) {
  const stageRef = useRef<THREE.Group>(null);

  const maxDim = Math.max(
    equipment.size_width * 0.01,
    equipment.size_height * 0.01,
    equipment.size_depth * 0.01,
    0.25
  );
  const fitScale = 0.88 / maxDim;
  const heightM = equipment.size_height * 0.01 * fitScale;

  useFrame((_, delta) => {
    if (stageRef.current) {
      stageRef.current.rotation.y += delta * 0.55;
    }
  });

  return (
    <group ref={stageRef} position={[0, -heightM * 0.45, 0]}>
      {/* Sleek brushed metallic turntable disc */}
      <mesh position={[0, -0.022, 0]} receiveShadow>
        <cylinderGeometry args={[0.62, 0.66, 0.04, 36]} />
        <meshStandardMaterial color="#151b26" metalness={0.85} roughness={0.28} />
      </mesh>
      {/* Glowing cyan turntable halo ring */}
      <mesh position={[0, 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.56, 0.595, 48]} />
        <meshBasicMaterial color="#22d3ee" transparent opacity={0.85} side={THREE.DoubleSide} />
      </mesh>

      <group scale={[fitScale, fitScale, fitScale]}>
        <EquipmentModel3D equipment={equipment} />
      </group>
    </group>
  );
}

export function EquipmentPreviewCanvas({ equipment }: { equipment: Equipment }) {
  return (
    <div className="relative w-full h-full min-h-[180px] rounded-xl overflow-hidden bg-gradient-to-b from-slate-900/90 to-slate-950/95 border border-cyan-500/20">
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [1.05, 0.72, 1.28], fov: 38 }}
        gl={{ antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping }}
      >
        <ambientLight intensity={1.15} />
        <hemisphereLight args={['#e2e8f0', '#1e293b', 1.35]} />
        <directionalLight position={[2.8, 3.6, 3.2]} intensity={2.6} color="#ffffff" />
        <directionalLight position={[-2.6, 2.0, 2.4]} intensity={1.5} color="#7dd3fc" />
        <pointLight position={[0, 1.1, 1.8]} intensity={1.8} color="#fde68a" />

        <RotatingPreviewStage equipment={equipment} />

        <OrbitControls
          enablePan={false}
          enableDamping
          dampingFactor={0.08}
          minDistance={0.9}
          maxDistance={2.5}
          maxPolarAngle={Math.PI * 0.48}
        />
      </Canvas>
    </div>
  );
}
