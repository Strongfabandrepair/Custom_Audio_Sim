import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { audioTelemetry } from '../audio/audioTelemetry';
import { useSimStore } from '../store/useSimStore';

interface GarageTextures {
  floorColor: THREE.CanvasTexture;
  floorRoughness: THREE.CanvasTexture;
  acousticFoam: THREE.CanvasTexture;
  neonSign: THREE.CanvasTexture;
  blueprintPoster: THREE.CanvasTexture;
  garageDoor: THREE.CanvasTexture;
}

function createGarageTextures(): GarageTextures {
  // 1. Polished dark epoxy concrete floor with subtle micro-flakes & tile joints
  const floorCanvas = document.createElement('canvas');
  floorCanvas.width = 512;
  floorCanvas.height = 512;
  const fCtx = floorCanvas.getContext('2d')!;
  fCtx.fillStyle = '#141922';
  fCtx.fillRect(0, 0, 512, 512);

  // Subtle epoxy mottled tonal variation
  for (let i = 0; i < 420; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 24634.6345) % 1;
    const px = Math.abs(x) * 512;
    const py = Math.abs(y) * 512;
    const r = 10 + (i % 26);
    fCtx.fillStyle = i % 2 === 0 ? 'rgba(30, 41, 59, 0.16)' : 'rgba(10, 14, 22, 0.18)';
    fCtx.beginPath();
    fCtx.arc(px, py, r, 0, Math.PI * 2);
    fCtx.fill();
  }
  // Fine epoxy decorative metallic/quartz chips
  for (let i = 0; i < 1800; i++) {
    const px = ((i * 73) % 512) + ((i * 17) % 5);
    const py = ((i * 139) % 512) + ((i * 11) % 5);
    const bright = i % 7 === 0 ? '#64748b' : i % 3 === 0 ? '#334155' : '#0f172a';
    fCtx.fillStyle = bright;
    fCtx.fillRect(px, py, 2, 2);
  }
  // Concrete expansion seams
  fCtx.strokeStyle = 'rgba(6, 10, 18, 0.72)';
  fCtx.lineWidth = 3;
  fCtx.beginPath();
  fCtx.moveTo(0, 256);
  fCtx.lineTo(512, 256);
  fCtx.moveTo(256, 0);
  fCtx.lineTo(256, 512);
  fCtx.stroke();

  const floorColor = new THREE.CanvasTexture(floorCanvas);
  floorColor.colorSpace = THREE.SRGBColorSpace;
  floorColor.wrapS = THREE.RepeatWrapping;
  floorColor.wrapT = THREE.RepeatWrapping;
  floorColor.repeat.set(5, 4.5);
  floorColor.anisotropy = 4;

  // 2. Floor roughness map (smooth glossy epoxy with slightly rougher expansion seams & micro-scuffs)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 256;
  roughCanvas.height = 256;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.fillStyle = '#484848'; // ~0.28 base roughness
  rCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 240; i++) {
    const px = (i * 59) % 256;
    const py = (i * 107) % 256;
    const rad = 8 + (i % 18);
    rCtx.fillStyle = i % 2 === 0 ? 'rgba(110,110,110,0.22)' : 'rgba(35,35,35,0.22)';
    rCtx.beginPath();
    rCtx.arc(px, py, rad, 0, Math.PI * 2);
    rCtx.fill();
  }
  rCtx.strokeStyle = '#c8c8c8';
  rCtx.lineWidth = 3;
  rCtx.beginPath();
  rCtx.moveTo(0, 128);
  rCtx.lineTo(256, 128);
  rCtx.moveTo(128, 0);
  rCtx.lineTo(128, 256);
  rCtx.stroke();

  const floorRoughness = new THREE.CanvasTexture(roughCanvas);
  floorRoughness.wrapS = THREE.RepeatWrapping;
  floorRoughness.wrapT = THREE.RepeatWrapping;
  floorRoughness.repeat.set(5, 4.5);

  // 3. Acoustic charcoal studio wedge foam texture
  const foamCanvas = document.createElement('canvas');
  foamCanvas.width = 256;
  foamCanvas.height = 256;
  const aCtx = foamCanvas.getContext('2d')!;
  aCtx.fillStyle = '#181c24';
  aCtx.fillRect(0, 0, 256, 256);
  const cell = 32;
  for (let gx = 0; gx < 8; gx++) {
    for (let gy = 0; gy < 8; gy++) {
      const horizontal = (gx + gy) % 2 === 0;
      for (let s = 0; s < 4; s++) {
        const grad = horizontal
          ? aCtx.createLinearGradient(gx * cell, gy * cell + s * 8, gx * cell, gy * cell + (s + 1) * 8)
          : aCtx.createLinearGradient(gx * cell + s * 8, gy * cell, gx * cell + (s + 1) * 8, gy * cell);
        grad.addColorStop(0, '#0f131a');
        grad.addColorStop(0.5, '#2b3240');
        grad.addColorStop(1, '#10141c');
        aCtx.fillStyle = grad;
        if (horizontal) {
          aCtx.fillRect(gx * cell + 1, gy * cell + s * 8, cell - 2, 8);
        } else {
          aCtx.fillRect(gx * cell + s * 8, gy * cell + 1, 8, cell - 2);
        }
      }
    }
  }
  const acousticFoam = new THREE.CanvasTexture(foamCanvas);
  acousticFoam.colorSpace = THREE.SRGBColorSpace;
  acousticFoam.wrapS = THREE.RepeatWrapping;
  acousticFoam.wrapT = THREE.RepeatWrapping;
  acousticFoam.repeat.set(4, 2);

  // 4. "BASS MASTER CUSTOMS" Glowing Neon Wall Sign
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 1024;
  signCanvas.height = 256;
  const sCtx = signCanvas.getContext('2d')!;
  sCtx.fillStyle = '#090d16';
  sCtx.fillRect(0, 0, 1024, 256);

  // Subtle metallic scanlines
  sCtx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let y = 0; y < 256; y += 6) {
    sCtx.fillRect(0, y, 1024, 2);
  }

  // Outer glowing border
  sCtx.strokeStyle = '#22d3ee';
  sCtx.lineWidth = 6;
  sCtx.shadowColor = '#06b6d4';
  sCtx.shadowBlur = 24;
  sCtx.strokeRect(18, 18, 988, 220);

  // Corner amber accents
  sCtx.strokeStyle = '#f59e0b';
  sCtx.shadowColor = '#f59e0b';
  sCtx.shadowBlur = 18;
  sCtx.lineWidth = 5;
  sCtx.beginPath();
  sCtx.moveTo(36, 54);
  sCtx.lineTo(36, 36);
  sCtx.lineTo(86, 36);
  sCtx.moveTo(988, 54);
  sCtx.lineTo(988, 36);
  sCtx.lineTo(938, 36);
  sCtx.moveTo(36, 202);
  sCtx.lineTo(36, 220);
  sCtx.lineTo(86, 220);
  sCtx.moveTo(988, 202);
  sCtx.lineTo(988, 220);
  sCtx.lineTo(938, 220);
  sCtx.stroke();

  // Main neon title
  sCtx.textAlign = 'center';
  sCtx.textBaseline = 'middle';
  sCtx.font = '900 84px "Segoe UI", system-ui, sans-serif';
  sCtx.shadowColor = '#06b6d4';
  sCtx.shadowBlur = 32;
  sCtx.fillStyle = '#e0f2fe';
  sCtx.fillText('BASS MASTER', 512, 98);

  // Sub-banner "CUSTOMS"
  sCtx.font = '800 44px "Segoe UI", system-ui, sans-serif';
  sCtx.shadowColor = '#f59e0b';
  sCtx.shadowBlur = 24;
  sCtx.fillStyle = '#fde68a';
  sCtx.fillText('—  CUSTOMS  —', 512, 166);

  // Micro spec line
  sCtx.shadowBlur = 8;
  sCtx.shadowColor = '#22d3ee';
  sCtx.font = '600 18px monospace';
  sCtx.fillStyle = '#67e8f9';
  sCtx.fillText('PRO SPL FABRICATION  •  4TH-ORDER ENCLOSURES  •  HIGH-CURRENT 12V', 512, 212);

  const neonSign = new THREE.CanvasTexture(signCanvas);
  neonSign.colorSpace = THREE.SRGBColorSpace;
  neonSign.anisotropy = 4;

  // 5. Acoustic Enclosure Blueprint Poster
  const bpCanvas = document.createElement('canvas');
  bpCanvas.width = 512;
  bpCanvas.height = 320;
  const bCtx = bpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#071426';
  bCtx.fillRect(0, 0, 512, 320);

  // Blueprint grid
  bCtx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
  bCtx.lineWidth = 1;
  for (let x = 0; x <= 512; x += 24) {
    bCtx.beginPath();
    bCtx.moveTo(x, 0);
    bCtx.lineTo(x, 320);
    bCtx.stroke();
  }
  for (let y = 0; y <= 320; y += 24) {
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.lineTo(512, y);
    bCtx.stroke();
  }
  bCtx.strokeStyle = '#38bdf8';
  bCtx.lineWidth = 2.5;
  bCtx.strokeRect(14, 14, 484, 292);

  bCtx.fillStyle = '#7dd3fc';
  bCtx.font = '700 18px monospace';
  bCtx.fillText('4TH-ORDER BANDPASS SPEC // 34-44Hz PEAK', 28, 42);

  // Draw schematic box cutaway
  bCtx.strokeStyle = '#38bdf8';
  bCtx.lineWidth = 3;
  bCtx.strokeRect(42, 74, 210, 160);
  bCtx.beginPath();
  bCtx.moveTo(148, 74);
  bCtx.lineTo(148, 234);
  bCtx.stroke();
  // Port duct
  bCtx.strokeStyle = '#f59e0b';
  bCtx.strokeRect(190, 96, 62, 46);
  // Woofer cone schematic
  bCtx.strokeStyle = '#22d3ee';
  bCtx.beginPath();
  bCtx.arc(148, 154, 42, 0, Math.PI * 2);
  bCtx.stroke();
  bCtx.beginPath();
  bCtx.arc(148, 154, 15, 0, Math.PI * 2);
  bCtx.stroke();

  // Frequency response curve on right
  bCtx.strokeStyle = '#94a3b8';
  bCtx.lineWidth = 1.5;
  bCtx.strokeRect(280, 74, 194, 160);
  bCtx.strokeStyle = '#22d3ee';
  bCtx.lineWidth = 3;
  bCtx.beginPath();
  bCtx.moveTo(286, 214);
  bCtx.bezierCurveTo(320, 210, 352, 92, 384, 96);
  bCtx.bezierCurveTo(418, 100, 434, 186, 468, 206);
  bCtx.stroke();

  bCtx.fillStyle = '#cbd5e1';
  bCtx.font = '600 13px monospace';
  bCtx.fillText('0-GAUGE OFC BUS  |  14.4V TARGET  |  115+ dB CLASS', 28, 282);

  const blueprintPoster = new THREE.CanvasTexture(bpCanvas);
  blueprintPoster.colorSpace = THREE.SRGBColorSpace;

  // 6. Corrugated Sectional Bay Garage Door texture
  const doorCanvas = document.createElement('canvas');
  doorCanvas.width = 256;
  doorCanvas.height = 256;
  const dCtx = doorCanvas.getContext('2d')!;
  dCtx.fillStyle = '#1e2530';
  dCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    dCtx.fillStyle = '#27303f';
    dCtx.fillRect(0, y + 2, 256, 26);
    dCtx.fillStyle = '#0f141c';
    dCtx.fillRect(0, y, 256, 3);
    dCtx.fillStyle = 'rgba(255,255,255,0.05)';
    dCtx.fillRect(0, y + 4, 256, 2);
  }
  const garageDoor = new THREE.CanvasTexture(doorCanvas);
  garageDoor.colorSpace = THREE.SRGBColorSpace;
  garageDoor.wrapS = THREE.RepeatWrapping;
  garageDoor.wrapT = THREE.RepeatWrapping;
  garageDoor.repeat.set(3, 2);

  return {
    floorColor,
    floorRoughness,
    acousticFoam,
    neonSign,
    blueprintPoster,
    garageDoor,
  };
}

export function GarageEnvironment3D() {
  const textures = useMemo(() => createGarageTextures(), []);

  useEffect(() => {
    return () => {
      Object.values(textures).forEach((tex) => tex.dispose());
    };
  }, [textures]);

  const turntableGlowRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const leftStripRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const rightStripRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const neonBackingLightRef = useRef<THREE.PointLight | null>(null);
  const tempColor = useMemo(() => new THREE.Color(), []);

  useFrame(({ clock }) => {
    const bass = audioTelemetry.bassEnergy;
    const active = audioTelemetry.active;
    const ledHex = useSimStore.getState().ledColor || '#00f0ff';
    const pulse = active ? 1.4 + bass * 2.8 : 1.05 + Math.sin(clock.elapsedTime * 1.6) * 0.15;

    if (turntableGlowRef.current) {
      tempColor.set(active ? ledHex : '#06b6d4');
      turntableGlowRef.current.color.lerp(tempColor, 0.14);
      turntableGlowRef.current.emissive.lerp(tempColor, 0.14);
      turntableGlowRef.current.emissiveIntensity = pulse;
    }
    if (leftStripRef.current) {
      leftStripRef.current.emissiveIntensity = 1.6 + bass * 2.1;
    }
    if (rightStripRef.current) {
      rightStripRef.current.emissiveIntensity = 1.4 + bass * 1.8;
    }
    if (neonBackingLightRef.current) {
      neonBackingLightRef.current.intensity = 2.2 + bass * 1.8;
    }
  });

  // Acoustic foam panel wall positions
  const foamPanels = useMemo(() => {
    const items: Array<{ pos: [number, number, number]; rotY: number }> = [];
    // Left wall panels
    for (let i = 0; i < 4; i++) {
      items.push({ pos: [-6.92, 2.55, -3.6 + i * 2.4], rotY: Math.PI / 2 });
    }
    // Right wall panels
    for (let i = 0; i < 4; i++) {
      items.push({ pos: [6.92, 2.55, -3.6 + i * 2.4], rotY: -Math.PI / 2 });
    }
    return items;
  }, []);

  // Suspended overhead linear LED fixtures
  const ceilingFixtures = useMemo<[number, number, number][]>(
    () => [
      [-2.6, 4.48, -2.4],
      [2.6, 4.48, -2.4],
      [-2.6, 4.48, 0.2],
      [2.6, 4.48, 0.2],
      [-2.6, 4.48, 2.8],
      [2.6, 4.48, 2.8],
    ],
    []
  );

  // 0-gauge copper power wire spools on right wall
  const wireSpools = useMemo(
    () => [
      { z: 1.55, color: '#dc2626', label: '0GA RED' },
      { z: 2.05, color: '#2563eb', label: '0GA BLUE' },
      { z: 2.55, color: '#d97706', label: '0GA OFC COPPER' },
      { z: 3.05, color: '#1e293b', label: '0GA GND BLACK' },
    ],
    []
  );

  return (
    <group name="garage-environment">
      {/* Background & depth fog (unmounted automatically in Quest AR passthrough) */}
      <color attach="background" args={['#090d14']} />
      <fog attach="fog" args={['#090d14', 11, 23]} />

      {/* Offline Procedural Studio IBL for mirror-sharp automotive clearcoat reflections */}
      <Environment resolution={256} frames={1}>
        {/* Primary overhead linear softboxes */}
        <Lightformer
          form="rect"
          intensity={3.2}
          color="#e2f1ff"
          scale={[2.4, 8.5, 1]}
          position={[-2.4, 4.9, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={3.2}
          color="#e2f1ff"
          scale={[2.4, 8.5, 1]}
          position={[2.4, 4.9, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        {/* Center cool overhead fill strip */}
        <Lightformer
          form="rect"
          intensity={1.6}
          color="#bae6fd"
          scale={[1.4, 6.5, 1]}
          position={[0, 5.0, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        {/* Cyan rim softbox on left wall */}
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#22d3ee"
          scale={[9, 1.2, 1]}
          position={[-6.8, 2.1, 0]}
          rotation={[0, Math.PI / 2, 0]}
        />
        {/* Warm amber shop accent on right wall */}
        <Lightformer
          form="rect"
          intensity={2.0}
          color="#fbbf24"
          scale={[9, 1.2, 1]}
          position={[6.8, 2.1, 0]}
          rotation={[0, -Math.PI / 2, 0]}
        />
        {/* Front neon sign reflection bounce */}
        <Lightformer
          form="rect"
          intensity={1.8}
          color="#38bdf8"
          scale={[6.5, 1.5, 1]}
          position={[0, 3.2, -5.8]}
          rotation={[0, 0, 0]}
        />
        {/* Dark studio floor bounce */}
        <Lightformer
          form="rect"
          intensity={0.45}
          color="#1e293b"
          scale={[16, 16, 1]}
          position={[0, -2, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
      </Environment>

      {/* Accent Garage Lighting (pairs cleanly with SceneCanvas key light, zero extra shadow pass for 90Hz Quest 3) */}
      <directionalLight position={[-5.2, 4.2, -3.0]} intensity={0.35} color="#38bdf8" />
      <pointLight ref={neonBackingLightRef} position={[0, 3.2, -4.7]} color="#22d3ee" intensity={2.2} distance={10} decay={2} />
      <pointLight position={[4.8, 2.6, -1.6]} color="#fbbf24" intensity={1.7} distance={9} decay={2} />

      {/* ==================== POLISHED EPOXY CONCRETE FLOOR ==================== */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[14, 12]} />
        <meshStandardMaterial
          map={textures.floorColor}
          roughnessMap={textures.floorRoughness}
          roughness={0.28}
          metalness={0.28}
        />
      </mesh>

      {/* Crisp Painted Yellow Safety Bay Perimeter Lines (4.5m x 6.4m) */}
      <group position={[0, 0.003, 0]}>
        {/* Front & Rear Yellow Lines */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -3.2]}>
          <planeGeometry args={[4.6, 0.09]} />
          <meshStandardMaterial color="#eab308" roughness={0.5} metalness={0.05} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 3.2]}>
          <planeGeometry args={[4.6, 0.09]} />
          <meshStandardMaterial color="#eab308" roughness={0.5} metalness={0.05} />
        </mesh>
        {/* Left & Right Yellow Lines */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-2.25, 0, 0]}>
          <planeGeometry args={[0.09, 6.49]} />
          <meshStandardMaterial color="#eab308" roughness={0.5} metalness={0.05} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[2.25, 0, 0]}>
          <planeGeometry args={[0.09, 6.49]} />
          <meshStandardMaterial color="#eab308" roughness={0.5} metalness={0.05} />
        </mesh>
        {/* Subtle Inner Dashed Guide Strips */}
        {[-2.0, 0, 2.0].map((zOff) => (
          <group key={zOff}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-2.42, 0, zOff]}>
              <planeGeometry args={[0.04, 0.55]} />
              <meshStandardMaterial color="#ca8a04" roughness={0.55} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[2.42, 0, zOff]}>
              <planeGeometry args={[0.04, 0.55]} />
              <meshStandardMaterial color="#ca8a04" roughness={0.55} />
            </mesh>
          </group>
        ))}
      </group>

      {/* ==================== HYDRAULIC SCISSOR LIFT / EXHIBITION TURNTABLE PAD ==================== */}
      {/* Flush deck at y=0.002 so vehicle tires rest cleanly at y=0 without clipping */}
      <group position={[0, 0, 0]}>
        {/* Recessed Brushed Dark-Steel Center Platform */}
        <mesh position={[0, 0.002, 0]} receiveShadow>
          <cylinderGeometry args={[2.72, 2.76, 0.004, 48]} />
          <meshStandardMaterial color="#18202c" metalness={0.72} roughness={0.32} />
        </mesh>
        {/* Low-Profile Hydraulic Scissor-Lift Tread Rails (flush under vehicle track) */}
        <mesh position={[-0.78, 0.004, 0]} receiveShadow>
          <boxGeometry args={[0.56, 0.006, 3.85]} />
          <meshStandardMaterial color="#253041" metalness={0.75} roughness={0.42} />
        </mesh>
        <mesh position={[0.78, 0.004, 0]} receiveShadow>
          <boxGeometry args={[0.56, 0.006, 3.85]} />
          <meshStandardMaterial color="#253041" metalness={0.75} roughness={0.42} />
        </mesh>
        {/* Scissor Lift Hydraulic Crossbar Accent */}
        <mesh position={[0, 0.004, 0]} receiveShadow>
          <boxGeometry args={[1.5, 0.006, 0.34]} />
          <meshStandardMaterial color="#b45309" metalness={0.5} roughness={0.4} />
        </mesh>
        {/* Beveled Outer Brushed-Steel Turntable Rim */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} receiveShadow>
          <ringGeometry args={[2.71, 2.94, 48]} />
          <meshStandardMaterial color="#334155" metalness={0.82} roughness={0.28} />
        </mesh>
        {/* Audio-Reactive Glowing Cyan LED Perimeter Halo Ring */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.016, 0]}>
          <ringGeometry args={[2.76, 2.83, 48]} />
          <meshStandardMaterial
            ref={turntableGlowRef}
            color="#06b6d4"
            emissive="#06b6d4"
            emissiveIntensity={1.2}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* ==================== INDUSTRIAL GARAGE SHELL (14m x 12m x 5.2m) ==================== */}
      {/* Front Feature Wall (z = -6) */}
      <mesh position={[0, 2.6, -6]} receiveShadow>
        <boxGeometry args={[14, 5.2, 0.16]} />
        <meshStandardMaterial color="#141923" roughness={0.82} metalness={0.18} />
      </mesh>
      {/* Lower Dark Wainscot Trim (Front) */}
      <mesh position={[0, 0.55, -5.9]}>
        <boxGeometry args={[13.9, 1.1, 0.05]} />
        <meshStandardMaterial color="#0e131b" roughness={0.6} metalness={0.35} />
      </mesh>

      {/* Left Wall (x = -7) */}
      <mesh position={[-7, 2.6, 0]} receiveShadow>
        <boxGeometry args={[0.16, 5.2, 12]} />
        <meshStandardMaterial color="#131822" roughness={0.82} metalness={0.18} />
      </mesh>

      {/* Right Wall (x = +7) */}
      <mesh position={[7, 2.6, 0]} receiveShadow>
        <boxGeometry args={[0.16, 5.2, 12]} />
        <meshStandardMaterial color="#131822" roughness={0.82} metalness={0.18} />
      </mesh>

      {/* Rear Wall + Roll-Up Industrial Garage Bay Door (z = +6) */}
      <group position={[0, 0, 6]}>
        {/* Outer wall framing */}
        <mesh position={[-5.0, 2.6, 0]}>
          <boxGeometry args={[4.0, 5.2, 0.16]} />
          <meshStandardMaterial color="#131822" roughness={0.82} metalness={0.18} />
        </mesh>
        <mesh position={[5.0, 2.6, 0]}>
          <boxGeometry args={[4.0, 5.2, 0.16]} />
          <meshStandardMaterial color="#131822" roughness={0.82} metalness={0.18} />
        </mesh>
        <mesh position={[0, 4.45, 0]}>
          <boxGeometry args={[6.2, 1.5, 0.16]} />
          <meshStandardMaterial color="#131822" roughness={0.82} metalness={0.18} />
        </mesh>
        {/* Corrugated Sectional Bay Door */}
        <mesh position={[0, 1.85, 0.04]}>
          <boxGeometry args={[6.0, 3.7, 0.08]} />
          <meshStandardMaterial map={textures.garageDoor} roughness={0.52} metalness={0.55} />
        </mesh>
        {/* Frosted Clerestory Door Windows */}
        {[-2.1, -0.7, 0.7, 2.1].map((wx) => (
          <mesh key={wx} position={[wx, 2.85, -0.02]}>
            <planeGeometry args={[1.1, 0.42]} />
            <meshStandardMaterial
              color="#93c5fd"
              emissive="#3b82f6"
              emissiveIntensity={0.45}
              roughness={0.2}
            />
          </mesh>
        ))}
      </group>

      {/* Ceiling Deck & Structural Steel I-Beam Rafters */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 5.2, 0]}>
        <planeGeometry args={[14, 12]} />
        <meshStandardMaterial color="#0b0f17" roughness={0.9} metalness={0.2} />
      </mesh>
      {[-4.2, -1.4, 1.4, 4.2].map((zBeam) => (
        <mesh key={zBeam} position={[0, 5.02, zBeam]}>
          <boxGeometry args={[13.9, 0.22, 0.18]} />
          <meshStandardMaterial color="#1e293b" metalness={0.72} roughness={0.38} />
        </mesh>
      ))}
      {/* Vertical Steel Wall Columns */}
      {[-4.2, 0, 4.2].map((zCol) => (
        <group key={zCol}>
          <mesh position={[-6.86, 2.6, zCol]}>
            <boxGeometry args={[0.18, 5.2, 0.2]} />
            <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.4} />
          </mesh>
          <mesh position={[6.86, 2.6, zCol]}>
            <boxGeometry args={[0.18, 5.2, 0.2]} />
            <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.4} />
          </mesh>
        </group>
      ))}

      {/* ==================== ACOUSTIC CHARCOAL FOAM PANELS & ACCENT LED STRIPS ==================== */}
      {foamPanels.map((p, idx) => (
        <mesh key={idx} position={p.pos} rotation={[0, p.rotY, 0]}>
          <boxGeometry args={[1.9, 1.65, 0.08]} />
          <meshStandardMaterial map={textures.acousticFoam} roughness={0.94} metalness={0.04} />
        </mesh>
      ))}

      {/* Left Wall Glowing Cyan LED Strip */}
      <mesh position={[-6.89, 3.65, 0]}>
        <boxGeometry args={[0.04, 0.055, 10.8]} />
        <meshStandardMaterial
          ref={leftStripRef}
          color="#22d3ee"
          emissive="#06b6d4"
          emissiveIntensity={1.8}
          toneMapped={false}
        />
      </mesh>
      {/* Right Wall Glowing Amber LED Strip */}
      <mesh position={[6.89, 3.65, 0]}>
        <boxGeometry args={[0.04, 0.055, 10.8]} />
        <meshStandardMaterial
          ref={rightStripRef}
          color="#fbbf24"
          emissive="#f59e0b"
          emissiveIntensity={1.6}
          toneMapped={false}
        />
      </mesh>
      {/* Front Wall Horizontal Accent Strip */}
      <mesh position={[0, 1.15, -5.88]}>
        <boxGeometry args={[13.2, 0.045, 0.04]} />
        <meshStandardMaterial color="#22d3ee" emissive="#06b6d4" emissiveIntensity={1.4} toneMapped={false} />
      </mesh>

      {/* ==================== OVERHEAD SUSPENDED LINEAR LED SHOP FIXTURES ==================== */}
      {ceilingFixtures.map((pos, idx) => (
        <group key={idx} position={pos}>
          {/* Housing */}
          <mesh>
            <boxGeometry args={[0.18, 0.06, 2.0]} />
            <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.3} />
          </mesh>
          {/* Emissive LED Diffuser */}
          <mesh position={[0, -0.035, 0]}>
            <boxGeometry args={[0.13, 0.015, 1.92]} />
            <meshStandardMaterial color="#f8fafc" emissive="#e0f2fe" emissiveIntensity={2.6} toneMapped={false} />
          </mesh>
          {/* Steel Suspension Rods */}
          <mesh position={[0, 0.35, -0.75]}>
            <cylinderGeometry args={[0.008, 0.008, 0.68, 6]} />
            <meshStandardMaterial color="#475569" metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.35, 0.75]}>
            <cylinderGeometry args={[0.008, 0.008, 0.68, 6]} />
            <meshStandardMaterial color="#475569" metalness={0.8} roughness={0.3} />
          </mesh>
        </group>
      ))}

      {/* ==================== "BASS MASTER CUSTOMS" NEON WALL SIGN ==================== */}
      <group position={[0, 3.25, -5.86]}>
        {/* Brushed Dark Backing Plate */}
        <mesh>
          <boxGeometry args={[5.4, 1.38, 0.08]} />
          <meshStandardMaterial color="#0b101a" metalness={0.65} roughness={0.35} />
        </mesh>
        {/* Glowing Neon Sign Canvas Face */}
        <mesh position={[0, 0, 0.045]}>
          <planeGeometry args={[5.24, 1.26]} />
          <meshStandardMaterial
            map={textures.neonSign}
            emissiveMap={textures.neonSign}
            emissive="#ffffff"
            emissiveIntensity={1.65}
            roughness={0.25}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Acoustic Blueprint Framed Poster (Front-Left Wall) */}
      <group position={[-4.5, 2.25, -5.88]}>
        <mesh>
          <boxGeometry args={[1.95, 1.25, 0.05]} />
          <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0, 0.03]}>
          <planeGeometry args={[1.84, 1.14]} />
          <meshStandardMaterial
            map={textures.blueprintPoster}
            emissiveMap={textures.blueprintPoster}
            emissive="#38bdf8"
            emissiveIntensity={0.45}
            roughness={0.3}
          />
        </mesh>
      </group>

      {/* ==================== RED ROLLING MECHANIC TOOL CABINET & WORKBENCH (RIGHT WALL) ==================== */}
      <group position={[5.95, 0, -2.2]} rotation={[0, -Math.PI / 2, 0]}>
        {/* Red Rolling Tool Cabinet */}
        <group position={[-1.35, 0, 0]}>
          {/* Main Red Body */}
          <mesh position={[0, 0.54, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.18, 0.92, 0.58]} />
            <meshStandardMaterial color="#b91c1c" metalness={0.55} roughness={0.28} />
          </mesh>
          {/* Stainless Top Work Mat */}
          <mesh position={[0, 1.015, 0]}>
            <boxGeometry args={[1.2, 0.03, 0.6]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.24} />
          </mesh>
          {/* Chrome Drawer Pull Strips (5 drawers) */}
          {[0.24, 0.4, 0.56, 0.72, 0.88].map((dy) => (
            <mesh key={dy} position={[0, dy, 0.3]}>
              <boxGeometry args={[1.02, 0.028, 0.025]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.18} />
            </mesh>
          ))}
          {/* Caster Wheels */}
          {[
            [-0.48, 0.04, -0.2],
            [0.48, 0.04, -0.2],
            [-0.48, 0.04, 0.2],
            [0.48, 0.04, 0.2],
          ].map((wp, i) => (
            <mesh key={i} position={wp as [number, number, number]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.04, 0.04, 0.035, 10]} />
              <meshStandardMaterial color="#0f172a" roughness={0.85} />
            </mesh>
          ))}
        </group>

        {/* Heavy-Duty Pro Audio Workbench */}
        <group position={[0.65, 0, 0]}>
          {/* Butcher-Block Timber Top */}
          <mesh position={[0, 0.92, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.1, 0.07, 0.76]} />
            <meshStandardMaterial color="#784824" roughness={0.62} metalness={0.05} />
          </mesh>
          {/* Steel Legs & Lower Shelf */}
          {[
            [-0.95, 0.45, -0.3],
            [0.95, 0.45, -0.3],
            [-0.95, 0.45, 0.3],
            [0.95, 0.45, 0.3],
          ].map((lp, i) => (
            <mesh key={i} position={lp as [number, number, number]}>
              <boxGeometry args={[0.07, 0.9, 0.07]} />
              <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.4} />
            </mesh>
          ))}
          <mesh position={[0, 0.22, 0]}>
            <boxGeometry args={[1.92, 0.04, 0.64]} />
            <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.45} />
          </mesh>
          {/* Oscilloscope / Bench DSP Analyzer */}
          <group position={[-0.45, 1.08, -0.1]}>
            <mesh>
              <boxGeometry args={[0.38, 0.24, 0.22]} />
              <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.4} />
            </mesh>
            <mesh position={[-0.04, 0.01, 0.115]}>
              <planeGeometry args={[0.24, 0.15]} />
              <meshStandardMaterial color="#06b6d4" emissive="#22d3ee" emissiveIntensity={1.6} toneMapped={false} />
            </mesh>
          </group>
          {/* Spare Monoblock Amp Chassis on Bench */}
          <mesh position={[0.35, 1.0, 0.02]}>
            <boxGeometry args={[0.52, 0.08, 0.28]} />
            <meshStandardMaterial color="#334155" metalness={0.85} roughness={0.28} />
          </mesh>
          <mesh position={[0.35, 1.045, 0.02]}>
            <boxGeometry args={[0.26, 0.01, 0.12]} />
            <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.8} />
          </mesh>
        </group>
      </group>

      {/* ==================== WALL-MOUNTED SUBWOOFER & AMP DISPLAY RACK (LEFT WALL) ==================== */}
      <group position={[-6.48, 0, -1.2]} rotation={[0, Math.PI / 2, 0]}>
        {/* Display Rack Frame */}
        <mesh position={[0, 1.35, -0.22]}>
          <boxGeometry args={[3.4, 2.5, 0.08]} />
          <meshStandardMaterial color="#101622" metalness={0.5} roughness={0.5} />
        </mesh>
        {/* 2 Heavy Shelves + Under-Shelf Cyan LED Strips */}
        {[0.88, 1.72].map((sy, idx) => (
          <group key={idx} position={[0, sy, 0.06]}>
            <mesh castShadow>
              <boxGeometry args={[3.28, 0.06, 0.56]} />
              <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.35} />
            </mesh>
            <mesh position={[0, -0.036, 0.22]}>
              <boxGeometry args={[3.15, 0.015, 0.02]} />
              <meshStandardMaterial color="#22d3ee" emissive="#06b6d4" emissiveIntensity={1.6} toneMapped={false} />
            </mesh>
          </group>
        ))}

        {/* 3 Showcase Competition Subwoofers on Upper Shelf */}
        {[-1.05, 0, 1.05].map((sx, idx) => (
          <group key={idx} position={[sx, 2.02, 0.08]}>
            {/* Cast Aluminum Ring + Basket */}
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.24, 0.15, 0.22, 20]} />
              <meshStandardMaterial color="#334155" metalness={0.85} roughness={0.28} />
            </mesh>
            {/* Rubber Surround & Carbon Cone */}
            <mesh position={[0, 0, 0.115]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.2, 0.032, 10, 24]} />
              <meshStandardMaterial color="#0f172a" roughness={0.75} />
            </mesh>
            <mesh position={[0, 0, 0.095]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.18, 0.06, 0.06, 20]} />
              <meshStandardMaterial color="#1e2430" metalness={0.45} roughness={0.35} />
            </mesh>
            {/* Center Dust Cap */}
            <mesh position={[0, 0, 0.12]}>
              <sphereGeometry args={[0.065, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <meshStandardMaterial
                color={idx === 1 ? '#f59e0b' : '#06b6d4'}
                metalness={0.7}
                roughness={0.22}
              />
            </mesh>
          </group>
        ))}

        {/* 2 Angled Monoblock Amplifiers on Lower Shelf */}
        {[-0.85, 0.85].map((ax, idx) => (
          <group key={idx} position={[ax, 1.12, 0.06]} rotation={[-0.35, 0, 0]}>
            <mesh>
              <boxGeometry args={[0.82, 0.1, 0.34]} />
              <meshStandardMaterial color={idx === 0 ? '#1e293b' : '#27272a'} metalness={0.88} roughness={0.24} />
            </mesh>
            {/* Plexi Glow Strip */}
            <mesh position={[0, 0.055, 0]}>
              <planeGeometry args={[0.48, 0.12]} />
              <meshStandardMaterial
                color={idx === 0 ? '#22d3ee' : '#fb7185'}
                emissive={idx === 0 ? '#06b6d4' : '#f43f5e'}
                emissiveIntensity={1.5}
                toneMapped={false}
              />
            </mesh>
          </group>
        ))}
      </group>

      {/* ==================== HANGING 0-GAUGE COPPER POWER WIRE SPOOLS (RIGHT WALL) ==================== */}
      <group position={[6.68, 1.75, 0]}>
        {/* Vertical Mounting Brackets */}
        <mesh position={[0, 0, 1.25]}>
          <boxGeometry args={[0.42, 0.12, 0.06]} />
          <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0, 3.35]}>
          <boxGeometry args={[0.42, 0.12, 0.06]} />
          <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.35} />
        </mesh>
        {/* Horizontal Steel Spindle */}
        <mesh position={[-0.1, 0, 2.3]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.022, 0.022, 2.15, 10]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.22} />
        </mesh>
        {/* 4 Heavy 0-Gauge Spools */}
        {wireSpools.map((sp) => (
          <group key={sp.label} position={[-0.1, 0, sp.z]}>
            {/* Spool Flanges */}
            <mesh position={[0, 0, -0.16]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.24, 0.24, 0.022, 18]} />
              <meshStandardMaterial color="#0f172a" roughness={0.6} metalness={0.2} />
            </mesh>
            <mesh position={[0, 0, 0.16]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.24, 0.24, 0.022, 18]} />
              <meshStandardMaterial color="#0f172a" roughness={0.6} metalness={0.2} />
            </mesh>
            {/* Wound 0-Gauge Cable Core */}
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.195, 0.195, 0.3, 18]} />
              <meshStandardMaterial color={sp.color} roughness={0.38} metalness={0.35} />
            </mesh>
          </group>
        ))}
      </group>

      {/* ==================== SHOP AIR COMPRESSOR (FAR FRONT-RIGHT CORNER) ==================== */}
      <group position={[5.85, 0, -5.05]}>
        <mesh position={[0, 0.65, 0]} castShadow>
          <cylinderGeometry args={[0.26, 0.26, 1.15, 16]} />
          <meshStandardMaterial color="#0284c7" metalness={0.55} roughness={0.32} />
        </mesh>
        <mesh position={[0, 1.32, 0]}>
          <boxGeometry args={[0.36, 0.22, 0.28]} />
          <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.35} />
        </mesh>
      </group>
    </group>
  );
}
