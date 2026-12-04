import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { audioTelemetry } from '../audio/audioTelemetry';
import { useSimStore } from '../store/useSimStore';
import { Vehicle3D } from './Vehicle3D';

interface ArenaStaticTextures {
  asphalt: THREE.CanvasTexture;
  skyDome: THREE.CanvasTexture;
  beamAlpha: THREE.CanvasTexture;
  laptopScreen: THREE.CanvasTexture;
  boothBanner: THREE.CanvasTexture;
}

function createArenaStaticTextures(): ArenaStaticTextures {
  // 1. Dark Competition Asphalt (512x512 repeated)
  const aCanvas = document.createElement('canvas');
  aCanvas.width = 512;
  aCanvas.height = 512;
  const aCtx = aCanvas.getContext('2d')!;
  aCtx.fillStyle = '#12151d';
  aCtx.fillRect(0, 0, 512, 512);

  // Aggregate mineral grain
  for (let i = 0; i < 6500; i++) {
    const x = (i * 97 + (i % 13) * 31) % 512;
    const y = (i * 193 + (i % 17) * 23) % 512;
    const v = 16 + (i % 28);
    aCtx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    aCtx.fillRect(x, y, 2, 2);
  }
  // Subtle dark tar crack lines
  aCtx.strokeStyle = 'rgba(5, 7, 12, 0.55)';
  aCtx.lineWidth = 2;
  aCtx.beginPath();
  aCtx.moveTo(0, 140);
  aCtx.lineTo(190, 148);
  aCtx.lineTo(340, 136);
  aCtx.lineTo(512, 144);
  aCtx.stroke();

  const asphalt = new THREE.CanvasTexture(aCanvas);
  asphalt.colorSpace = THREE.SRGBColorSpace;
  asphalt.wrapS = THREE.RepeatWrapping;
  asphalt.wrapT = THREE.RepeatWrapping;
  asphalt.repeat.set(9, 9);
  asphalt.anisotropy = 4;

  // 2. Twilight Night Stadium Sky Dome (512x256)
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 512;
  skyCanvas.height = 256;
  const sCtx = skyCanvas.getContext('2d')!;
  const grad = sCtx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#02040a');
  grad.addColorStop(0.45, '#070e20');
  grad.addColorStop(0.75, '#111d3a');
  grad.addColorStop(0.92, '#1a274a');
  grad.addColorStop(1.0, '#0b1020');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 512, 256);

  // Subtle stars in upper hemisphere
  for (let i = 0; i < 220; i++) {
    const sx = (i * 173 + 29) % 512;
    const sy = (i * 71 + 11) % 135;
    const alpha = 0.25 + ((i * 37) % 75) / 100;
    const size = i % 9 === 0 ? 2 : 1;
    sCtx.fillStyle = `rgba(210, 230, 255, ${alpha.toFixed(2)})`;
    sCtx.fillRect(sx, sy, size, size);
  }
  // Distant stadium horizon glow patches
  for (let i = 0; i < 4; i++) {
    const gx = 64 + i * 128;
    const rg = sCtx.createRadialGradient(gx, 200, 4, gx, 200, 68);
    rg.addColorStop(0, 'rgba(56, 189, 248, 0.24)');
    rg.addColorStop(1, 'rgba(56, 189, 248, 0)');
    sCtx.fillStyle = rg;
    sCtx.fillRect(gx - 70, 130, 140, 110);
  }

  const skyDome = new THREE.CanvasTexture(skyCanvas);
  skyDome.colorSpace = THREE.SRGBColorSpace;

  // 3. Soft Volumetric Light Beam Falloff Texture (64x256)
  const bCanvas = document.createElement('canvas');
  bCanvas.width = 64;
  bCanvas.height = 256;
  const bCtx = bCanvas.getContext('2d')!;
  const bGrad = bCtx.createLinearGradient(0, 0, 0, 256);
  bGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.85)');
  bGrad.addColorStop(0.25, 'rgba(255, 255, 255, 0.42)');
  bGrad.addColorStop(0.75, 'rgba(255, 255, 255, 0.09)');
  bGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  bCtx.fillStyle = bGrad;
  bCtx.fillRect(0, 0, 64, 256);
  const beamAlpha = new THREE.CanvasTexture(bCanvas);

  // 4. Judge's Term-Lab Laptop Screen Texture
  const lCanvas = document.createElement('canvas');
  lCanvas.width = 256;
  lCanvas.height = 160;
  const lCtx = lCanvas.getContext('2d')!;
  lCtx.fillStyle = '#040b14';
  lCtx.fillRect(0, 0, 256, 160);
  lCtx.fillStyle = '#0f2942';
  lCtx.fillRect(0, 0, 256, 26);
  lCtx.fillStyle = '#38bdf8';
  lCtx.font = 'bold 13px monospace';
  lCtx.fillText('TERM-LAB PRO // LANE 1', 10, 17);
  lCtx.fillStyle = '#22c55e';
  lCtx.font = 'bold 34px monospace';
  lCtx.fillText('SPL READY', 26, 78);
  // Mini RTA bars
  for (let i = 0; i < 16; i++) {
    const h = 14 + ((i * 19) % 44);
    lCtx.fillStyle = i > 11 ? '#ef4444' : i > 7 ? '#f59e0b' : '#06b6d4';
    lCtx.fillRect(14 + i * 14, 148 - h, 10, h);
  }
  const laptopScreen = new THREE.CanvasTexture(lCanvas);
  laptopScreen.colorSpace = THREE.SRGBColorSpace;

  // 5. Judge Booth Canopy Valance Banner
  const bnCanvas = document.createElement('canvas');
  bnCanvas.width = 512;
  bnCanvas.height = 96;
  const bnCtx = bnCanvas.getContext('2d')!;
  bnCtx.fillStyle = '#0c1b33';
  bnCtx.fillRect(0, 0, 512, 96);
  bnCtx.fillStyle = '#f59e0b';
  bnCtx.fillRect(0, 0, 512, 8);
  bnCtx.fillRect(0, 88, 512, 8);
  bnCtx.fillStyle = '#f8fafc';
  bnCtx.textAlign = 'center';
  bnCtx.textBaseline = 'middle';
  bnCtx.font = '900 32px "Segoe UI", system-ui, sans-serif';
  bnCtx.fillText('OFFICIAL SPL METERING', 256, 48);
  const boothBanner = new THREE.CanvasTexture(bnCanvas);
  boothBanner.colorSpace = THREE.SRGBColorSpace;

  return { asphalt, skyDome, beamAlpha, laptopScreen, boothBanner };
}

// 7-segment bitmask for crisp stadium LED numerals (bits: a,b,c,d,e,f,g)
const SEGMENTS: Record<string, number> = {
  '0': 0b1111110,
  '1': 0b0110000,
  '2': 0b1101101,
  '3': 0b1111001,
  '4': 0b0110011,
  '5': 0b1011011,
  '6': 0b1011111,
  '7': 0b1110000,
  '8': 0b1111111,
  '9': 0b1111011,
  '-': 0b0000001,
};

function drawSevenSegmentDigit(
  ctx: CanvasRenderingContext2D,
  char: string,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  dimColor: string
) {
  const mask = SEGMENTS[char] ?? 0;
  const t = Math.max(4, Math.floor(w * 0.17));
  const halfH = h / 2;

  const rects: Array<[number, number, number, number, number]> = [
    [x + t, y, w - t * 2, t, 6], // a (top)
    [x + w - t, y + t, t, halfH - t * 1.5, 5], // b (top-right)
    [x + w - t, y + halfH + t * 0.5, t, halfH - t * 1.5, 4], // c (bottom-right)
    [x + t, y + h - t, w - t * 2, t, 3], // d (bottom)
    [x, y + halfH + t * 0.5, t, halfH - t * 1.5, 2], // e (bottom-left)
    [x, y + t, t, halfH - t * 1.5, 1], // f (top-left)
    [x + t, y + halfH - t / 2, w - t * 2, t, 0], // g (middle)
  ];

  for (const [rx, ry, rw, rh, bit] of rects) {
    const on = (mask & (1 << bit)) !== 0;
    ctx.fillStyle = on ? color : dimColor;
    ctx.fillRect(rx, ry, rw, rh);
  }
}

function drawSevenSegmentNumber(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  digitW: number,
  digitH: number,
  gap: number,
  color: string,
  dimColor: string
) {
  let cursorX = x;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '.') {
      ctx.fillStyle = color;
      ctx.fillRect(cursorX + 2, y + digitH - 11, 10, 10);
      cursorX += 16;
    } else if (ch === ' ') {
      cursorX += digitW + gap;
    } else {
      drawSevenSegmentDigit(ctx, ch, cursorX, y, digitW, digitH, color, dimColor);
      cursorX += digitW + gap;
    }
  }
}

interface CrowdMemberData {
  x: number;
  z: number;
  rotY: number;
  scale: number;
  phase: number;
  speed: number;
  hasGlowstick: boolean;
  shirtColor: THREE.Color;
  headColor: THREE.Color;
  glowColor: THREE.Color;
}

const CROWD_COUNT = 200;

export function CompetitionArena3D() {
  const textures = useMemo(() => createArenaStaticTextures(), []);

  // Dynamic Jumbotron CanvasTexture (640x240)
  const jumbotron = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 240;
    const ctx = canvas.getContext('2d')!;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    return { canvas, ctx, texture };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(textures).forEach((t) => t.dispose());
      jumbotron.texture.dispose();
    };
  }, [textures, jumbotron]);

  // Refs for animated spotlight heads, cones, tree lights, and dynamic stage point light
  const spotHeadRefs = useRef<Array<THREE.Group | null>>([]);
  const spotConeMatRefs = useRef<Array<THREE.MeshBasicMaterial | null>>([]);
  const stagePointLightRef = useRef<THREE.PointLight | null>(null);
  const leftUnderglowRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const rightUnderglowRef = useRef<THREE.MeshBasicMaterial | null>(null);

  // Staging Tree bulb materials
  const treeStageMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const treeAmber1MatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const treeAmber2MatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const treeAmber3MatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const treeGreenMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const treeRedMatRef = useRef<THREE.MeshStandardMaterial | null>(null);

  // Instanced Mesh refs
  const conesBodyRef = useRef<THREE.InstancedMesh | null>(null);
  const conesCollarRef = useRef<THREE.InstancedMesh | null>(null);
  const barricadeRef = useRef<THREE.InstancedMesh | null>(null);

  const crowdTorsoRef = useRef<THREE.InstancedMesh | null>(null);
  const crowdHeadRef = useRef<THREE.InstancedMesh | null>(null);
  const crowdArmsRef = useRef<THREE.InstancedMesh | null>(null);
  const crowdGlowRef = useRef<THREE.InstancedMesh | null>(null);

  // Scratch Object3D & state for zero-allocation useFrame animation
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const jumbotronAccumRef = useRef(0);
  const peakHoldRef = useRef(0);
  const lastCompStageRef = useRef<string>('idle');

  // Precompute safety cones (24) & barricades (22)
  const conePositions = useMemo<Array<[number, number]>>(() => {
    const pts: Array<[number, number]> = [];
    // Left & Right borders of player lane
    for (let z = -3.4; z <= 4.4; z += 1.55) {
      pts.push([-2.55, z]);
      pts.push([2.55, z]);
    }
    // Flanking approach cones
    for (let z = 5.4; z <= 9.2; z += 1.9) {
      pts.push([-4.2, z]);
      pts.push([4.2, z]);
    }
    // Front lane corners
    pts.push([-4.6, -4.4], [4.6, -4.4], [-8.8, -4.4], [8.8, -4.4]);
    return pts.slice(0, 24);
  }, []);

  const barricadePlacements = useMemo<Array<{ x: number; z: number; rotY: number }>>(() => {
    const items: Array<{ x: number; z: number; rotY: number }> = [];
    // Left crowd barricade line (x = -9.6)
    for (let i = 0; i < 7; i++) {
      items.push({ x: -9.6, z: -5.4 + i * 2.3, rotY: Math.PI / 2 });
    }
    // Right crowd barricade line (x = +9.6)
    for (let i = 0; i < 7; i++) {
      items.push({ x: 9.6, z: -5.4 + i * 2.3, rotY: Math.PI / 2 });
    }
    // Rear grandstand barricade line (z = +10.4)
    for (let i = 0; i < 8; i++) {
      items.push({ x: -8.05 + i * 2.3, z: 10.4, rotY: 0 });
    }
    return items;
  }, []);

  // Precompute 200 spectators around left, right, and rear barricades
  const crowdData = useMemo<CrowdMemberData[]>(() => {
    const shirts = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#e2e8f0', '#06b6d4', '#334155', '#f97316'];
    const heads = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac', '#475569'];
    const glows = ['#22d3ee', '#f43f5e', '#a3e635', '#fbbf24', '#c084fc', '#ffffff'];

    const list: CrowdMemberData[] = [];
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < CROWD_COUNT; i++) {
      let x = 0;
      let z = 0;
      if (i < 75) {
        // Left barricade (3 rows deep)
        const row = i % 3;
        const col = Math.floor(i / 3);
        x = -10.35 - row * 0.92 + (rand() - 0.5) * 0.35;
        z = -5.8 + (col / 24) * 14.5 + (rand() - 0.5) * 0.35;
      } else if (i < 150) {
        // Right barricade (3 rows deep)
        const j = i - 75;
        const row = j % 3;
        const col = Math.floor(j / 3);
        x = 10.35 + row * 0.92 + (rand() - 0.5) * 0.35;
        z = -5.8 + (col / 24) * 14.5 + (rand() - 0.5) * 0.35;
      } else {
        // Rear grandstand (2 rows deep)
        const j = i - 150;
        const row = j % 2;
        const col = Math.floor(j / 2);
        x = -8.4 + (col / 24) * 16.8 + (rand() - 0.5) * 0.35;
        z = 11.15 + row * 0.95 + (rand() - 0.5) * 0.32;
      }
      const rotY = Math.atan2(-x, -z);
      list.push({
        x,
        z,
        rotY,
        scale: 0.88 + rand() * 0.24,
        phase: rand() * Math.PI * 2,
        speed: 4.5 + rand() * 3.5,
        hasGlowstick: rand() < 0.38,
        shirtColor: new THREE.Color(shirts[Math.floor(rand() * shirts.length)]),
        headColor: new THREE.Color(heads[Math.floor(rand() * heads.length)]),
        glowColor: new THREE.Color(glows[Math.floor(rand() * glows.length)]),
      });
    }
    return list;
  }, []);

  // Populate static InstancedMeshes (cones, barricades, initial crowd colors)
  useEffect(() => {
    const temp = new THREE.Object3D();

    if (conesBodyRef.current && conesCollarRef.current) {
      conePositions.forEach(([x, z], idx) => {
        temp.position.set(x, 0.28, z);
        temp.rotation.set(0, 0, 0);
        temp.scale.set(1, 1, 1);
        temp.updateMatrix();
        conesBodyRef.current!.setMatrixAt(idx, temp.matrix);

        temp.position.set(x, 0.34, z);
        temp.updateMatrix();
        conesCollarRef.current!.setMatrixAt(idx, temp.matrix);
      });
      conesBodyRef.current.instanceMatrix.needsUpdate = true;
      conesCollarRef.current.instanceMatrix.needsUpdate = true;
    }

    if (barricadeRef.current) {
      barricadePlacements.forEach((b, idx) => {
        temp.position.set(b.x, 0.52, b.z);
        temp.rotation.set(0, b.rotY, 0);
        temp.scale.set(1, 1, 1);
        temp.updateMatrix();
        barricadeRef.current!.setMatrixAt(idx, temp.matrix);
      });
      barricadeRef.current.instanceMatrix.needsUpdate = true;
    }

    if (crowdTorsoRef.current && crowdHeadRef.current && crowdArmsRef.current && crowdGlowRef.current) {
      crowdData.forEach((m, idx) => {
        crowdTorsoRef.current!.setColorAt(idx, m.shirtColor);
        crowdHeadRef.current!.setColorAt(idx, m.headColor);
        crowdArmsRef.current!.setColorAt(idx, m.shirtColor);
        crowdGlowRef.current!.setColorAt(idx, m.glowColor);
      });
      if (crowdTorsoRef.current.instanceColor) crowdTorsoRef.current.instanceColor.needsUpdate = true;
      if (crowdHeadRef.current.instanceColor) crowdHeadRef.current.instanceColor.needsUpdate = true;
      if (crowdArmsRef.current.instanceColor) crowdArmsRef.current.instanceColor.needsUpdate = true;
      if (crowdGlowRef.current.instanceColor) crowdGlowRef.current.instanceColor.needsUpdate = true;
    }
  }, [conePositions, barricadePlacements, crowdData]);

  // 6 Moving-Head Stage Spotlight configs along truss (z = -4.5)
  const spotlights = useMemo(
    () => [
      { x: -5.4, color: '#22d3ee', phase: 0.0 },
      { x: -3.2, color: '#a855f7', phase: 1.1 },
      { x: -1.1, color: '#38bdf8', phase: 2.2 },
      { x: 1.1, color: '#38bdf8', phase: 3.3 },
      { x: 3.2, color: '#f43f5e', phase: 4.4 },
      { x: 5.4, color: '#22d3ee', phase: 5.5 },
    ],
    []
  );

  // Stadium light tower corners
  const stadiumTowers = useMemo<Array<{ pos: [number, number, number]; rotY: number }>>(
    () => [
      { pos: [-13.2, 0, -11.5], rotY: Math.PI * 0.25 },
      { pos: [13.2, 0, -11.5], rotY: -Math.PI * 0.25 },
      { pos: [-13.2, 0, 11.8], rotY: Math.PI * 0.75 },
      { pos: [13.2, 0, 11.8], rotY: -Math.PI * 0.75 },
    ],
    []
  );

  // Main real-time 90Hz-safe animation loop
  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime;
    const state = useSimStore.getState();
    const {
      competitionStage,
      competitionCountdown,
      competitionProgress,
      competitionGlassShattered,
      competitionFailure,
      activeCompetition,
      lastCompetitionResult,
      systemStats,
      testFrequencyHz,
    } = state;

    // Reset peak hold when entering staging
    if (competitionStage !== lastCompStageRef.current) {
      if (competitionStage === 'staging') {
        peakHoldRef.current = 0;
      }
      lastCompStageRef.current = competitionStage;
    }

    const bass = audioTelemetry.bassEnergy;
    const liveSPL = audioTelemetry.active ? audioTelemetry.liveSPL : 0;
    const isFailureVisible =
      Boolean(competitionFailure?.hasFailed) &&
      ((competitionStage === 'burp' && competitionProgress >= 0.58) || competitionStage === 'results');
    const isVictory = competitionStage === 'results' && lastCompetitionResult?.rank === 1;

    if (liveSPL > peakHoldRef.current) {
      peakHoldRef.current = liveSPL;
    }
    if (competitionStage === 'results' && lastCompetitionResult) {
      peakHoldRef.current = Math.max(peakHoldRef.current, lastCompetitionResult.userSPL);
    }

    // 1. Animate 6 Moving-Head Stage Spotlights
    const sweepSpeed = 0.75 + bass * 2.4 + (competitionStage === 'burp' ? 1.1 : 0);
    for (let i = 0; i < spotlights.length; i++) {
      const head = spotHeadRefs.current[i];
      const mat = spotConeMatRefs.current[i];
      const sp = spotlights[i];
      if (head) {
        head.rotation.z = Math.sin(t * sweepSpeed + sp.phase) * 0.48;
        head.rotation.x = 0.26 + Math.cos(t * sweepSpeed * 0.7 + sp.phase) * 0.24;
      }
      if (mat) {
        const baseOpacity = competitionStage === 'burp' ? 0.22 : 0.12;
        mat.opacity = Math.min(0.45, baseOpacity + bass * 0.22);
        if (isFailureVisible) {
          mat.color.set(Math.sin(t * 24) > 0 ? '#ef4444' : '#f97316');
        } else if (isVictory) {
          mat.color.set(i % 2 === 0 ? '#fbbf24' : '#22d3ee');
        } else {
          mat.color.set(sp.color);
        }
      }
    }

    // Dynamic overhead stage wash light
    if (stagePointLightRef.current) {
      stagePointLightRef.current.intensity = 2.4 + bass * 3.4 + (competitionStage === 'burp' ? 1.2 : 0);
      if (isFailureVisible) {
        stagePointLightRef.current.color.set('#ef4444');
      } else if (competitionGlassShattered) {
        stagePointLightRef.current.color.set('#67e8f9');
      } else if (isVictory) {
        stagePointLightRef.current.color.set('#fbbf24');
      } else {
        stagePointLightRef.current.color.set('#38bdf8');
      }
    }

    // Rival car underglow subtle pulse
    if (leftUnderglowRef.current) {
      leftUnderglowRef.current.opacity = 0.32 + Math.sin(t * 2.5) * 0.08 + bass * 0.2;
    }
    if (rightUnderglowRef.current) {
      rightUnderglowRef.current.opacity = 0.32 + Math.cos(t * 2.5) * 0.08 + bass * 0.2;
    }

    // 2. Update Drag-Style Staging Tree LEDs
    const setBulb = (mat: THREE.MeshStandardMaterial | null, lit: boolean, hex: string, intensity = 3.2) => {
      if (!mat) return;
      mat.emissive.set(lit ? hex : '#0f172a');
      mat.emissiveIntensity = lit ? intensity : 0.1;
      mat.color.set(lit ? hex : '#1e293b');
    };

    const staged = competitionStage !== 'idle';
    setBulb(treeStageMatRef.current, staged, '#e0f2fe', 2.6);
    setBulb(
      treeAmber1MatRef.current,
      (competitionStage === 'staging' && Math.sin(t * 8) > 0) ||
        (competitionStage === 'countdown' && competitionCountdown <= 3),
      '#f59e0b',
      3.4
    );
    setBulb(treeAmber2MatRef.current, competitionStage === 'countdown' && competitionCountdown <= 2, '#f59e0b', 3.4);
    setBulb(treeAmber3MatRef.current, competitionStage === 'countdown' && competitionCountdown <= 1, '#f59e0b', 3.4);
    setBulb(
      treeGreenMatRef.current,
      (competitionStage === 'burp' && !isFailureVisible) || (competitionStage === 'results' && !isFailureVisible),
      '#22c55e',
      4.2
    );
    setBulb(treeRedMatRef.current, isFailureVisible && Math.sin(t * 16) > -0.3, '#ef4444', 4.5);

    // 3. Animate Instanced Crowd (200 spectators) based on liveSPL
    if (crowdTorsoRef.current && crowdHeadRef.current && crowdArmsRef.current && crowdGlowRef.current) {
      const effectiveSPL =
        competitionStage === 'results' && isVictory
          ? 116
          : Math.max(liveSPL, competitionStage === 'burp' ? 98 + bass * 18 : 0);

      let hype = 0.08;
      if (effectiveSPL >= 115) hype = 1.0;
      else if (effectiveSPL >= 105) hype = 0.65 + ((effectiveSPL - 105) / 10) * 0.35;
      else if (effectiveSPL >= 95) hype = 0.32 + ((effectiveSPL - 95) / 10) * 0.33;
      else if (bass > 0.15) hype = 0.15 + bass * 0.25;

      const bounceAmp = 0.02 + hype * 0.22;
      const armLift = hype * 0.42;

      for (let i = 0; i < CROWD_COUNT; i++) {
        const m = crowdData[i];
        const wave = Math.sin(t * (m.speed * (0.65 + hype * 1.15)) + m.phase);
        const hop = Math.max(0, wave) * bounceAmp;
        const sway = Math.sin(t * 2.1 + m.phase) * (0.04 + hype * 0.08);
        const s = m.scale;

        // Torso
        dummy.position.set(m.x, 0.72 * s + hop, m.z);
        dummy.rotation.set(0, m.rotY, sway);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        crowdTorsoRef.current.setMatrixAt(i, dummy.matrix);

        // Head
        dummy.position.set(m.x, 1.46 * s + hop, m.z);
        dummy.rotation.set(0, m.rotY, sway * 1.2);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        crowdHeadRef.current.setMatrixAt(i, dummy.matrix);

        // Raised Cheering Arms (single merged bar-arc / twin-arm geometry per person scaled up on hype)
        const armWave = Math.sin(t * (m.speed * 1.4) + m.phase * 1.7) * (0.12 + hype * 0.25);
        const armY = (1.16 + armLift) * s + hop;
        dummy.position.set(m.x, armY, m.z);
        dummy.rotation.set(armWave, m.rotY, sway * 1.5);
        dummy.scale.set(s, s * (0.65 + hype * 0.65), s);
        dummy.updateMatrix();
        crowdArmsRef.current.setMatrixAt(i, dummy.matrix);

        // Glowstick / Phone Light in raised hand
        if (m.hasGlowstick) {
          const glowScale = (0.7 + hype * 0.65) * s;
          dummy.position.set(
            m.x + Math.cos(m.rotY) * 0.28 * s,
            (1.38 + armLift * 1.35) * s + hop,
            m.z - Math.sin(m.rotY) * 0.28 * s
          );
          dummy.rotation.set(armWave * 1.4, m.rotY, 0.25 + sway * 2);
          dummy.scale.set(glowScale, glowScale, glowScale);
        } else {
          dummy.position.set(0, -20, 0);
          dummy.scale.set(0, 0, 0);
        }
        dummy.updateMatrix();
        crowdGlowRef.current.setMatrixAt(i, dummy.matrix);
      }

      crowdTorsoRef.current.instanceMatrix.needsUpdate = true;
      crowdHeadRef.current.instanceMatrix.needsUpdate = true;
      crowdArmsRef.current.instanceMatrix.needsUpdate = true;
      crowdGlowRef.current.instanceMatrix.needsUpdate = true;
    }

    // 4. Redraw Giant Overhead Jumbotron CanvasTexture at ~20Hz
    jumbotronAccumRef.current += delta;
    if (jumbotronAccumRef.current >= 0.05) {
      jumbotronAccumRef.current = 0;
      const { ctx, canvas, texture } = jumbotron;
      const W = canvas.width;
      const H = canvas.height;

      // Dark LED matrix backdrop
      ctx.fillStyle = '#040812';
      ctx.fillRect(0, 0, W, H);

      // Subtle LED scanline grid
      ctx.fillStyle = 'rgba(255,255,255,0.025)';
      for (let y = 0; y < H; y += 4) {
        ctx.fillRect(0, y, W, 1);
      }

      // Top Header Bar
      ctx.fillStyle = '#0b172c';
      ctx.fillRect(0, 0, W, 38);
      ctx.fillStyle = '#06b6d4';
      ctx.fillRect(0, 36, W, 2);

      const eventName = (activeCompetition?.name ?? 'PRO BASS ARENA NIGHT').toUpperCase();
      ctx.fillStyle = '#e0f2fe';
      ctx.font = '800 18px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`★ ${eventName}`, 16, 19);

      // Status Pill on top-right
      let statusLabel = 'STANDBY';
      let statusColor = '#38bdf8';
      if (isFailureVisible) {
        statusLabel = 'FAULT';
        statusColor = '#ef4444';
      } else if (competitionGlassShattered) {
        statusLabel = 'GLASS BREAKER!';
        statusColor = '#22d3ee';
      } else if (competitionStage === 'staging') {
        statusLabel = 'STAGING';
        statusColor = '#f59e0b';
      } else if (competitionStage === 'countdown') {
        statusLabel = `COUNTDOWN ${competitionCountdown}`;
        statusColor = '#f59e0b';
      } else if (competitionStage === 'burp') {
        statusLabel = 'LIVE METERING';
        statusColor = '#22c55e';
      } else if (competitionStage === 'results') {
        statusLabel = isVictory ? '1ST PLACE WIN' : 'OFFICIAL SCORE';
        statusColor = isVictory ? '#fbbf24' : '#38bdf8';
      }

      ctx.fillStyle = statusColor;
      ctx.fillRect(W - 158, 7, 146, 24);
      ctx.fillStyle = '#020617';
      ctx.font = '900 13px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(statusLabel, W - 85, 19);

      // Compute displayed SPL
      const displaySPL =
        competitionStage === 'results' && lastCompetitionResult
          ? lastCompetitionResult.userSPL
          : audioTelemetry.active && liveSPL > 1
          ? liveSPL
          : systemStats.estimatedSPL;

      const splStr = displaySPL.toFixed(1).padStart(5, ' ');
      const digitColor = isFailureVisible
        ? '#ef4444'
        : displaySPL >= 114
        ? '#22d3ee'
        : displaySPL >= 105
        ? '#f59e0b'
        : '#38bdf8';

      // Left Panel: Giant 7-Segment Live SPL Readout
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(14, 48, 330, 126);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(14, 48, 330, 126);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 12px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(audioTelemetry.active || competitionStage === 'results' ? 'TERM-LAB LIVE SPL' : 'BUILD EST. SPL', 24, 62);

      // Peak Hold Badge
      const peakVal = Math.max(peakHoldRef.current, displaySPL);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(212, 52, 124, 20);
      ctx.fillStyle = '#fbbf24';
      ctx.font = '700 12px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`PEAK ${peakVal.toFixed(1)}`, 330, 62);

      // Draw Giant 7-Segment Digits
      ctx.shadowColor = digitColor;
      ctx.shadowBlur = 14;
      drawSevenSegmentNumber(ctx, splStr, 26, 80, 42, 80, 10, digitColor, 'rgba(30, 41, 59, 0.45)');
      ctx.shadowBlur = 0;

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '900 32px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('dB', 280, 146);

      // Right Panel: 32-Band Live FFT Spectrum Analyzer
      const specX = 358;
      const specY = 48;
      const specW = 268;
      const specH = 126;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(specX, specY, specW, specH);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.strokeRect(specX, specY, specW, specH);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 11px monospace';
      ctx.fillText('32-BAND RTA SPECTRUM', specX + 8, specY + 13);

      const bands = audioTelemetry.bands;
      const barW = (specW - 16) / 32;
      for (let i = 0; i < 32; i++) {
        const raw = audioTelemetry.active
          ? bands[i] ?? 0
          : 0.08 + Math.max(0, Math.sin(t * 2.2 + i * 0.35)) * 0.12;
        const clamped = Math.min(1, Math.max(0.04, raw));
        const bh = clamped * (specH - 30);
        const bx = specX + 8 + i * barW;
        const by = specY + specH - 6 - bh;
        ctx.fillStyle = clamped > 0.78 ? '#f43f5e' : clamped > 0.48 ? '#f59e0b' : '#22d3ee';
        ctx.fillRect(bx, by, Math.max(2, barW - 2), bh);
      }

      // Bottom Telemetry Strip OR Dynamic Alert Banner
      const showAlert =
        isFailureVisible ||
        competitionGlassShattered ||
        competitionStage === 'staging' ||
        competitionStage === 'countdown' ||
        isVictory;

      if (showAlert) {
        let bannerBg = '#f59e0b';
        let bannerText = 'STAGING — HOLD BRAKE & PREPARE FOR BURP';
        let textCol = '#020617';

        if (isFailureVisible) {
          bannerBg = Math.sin(t * 14) > 0 ? '#dc2626' : '#991b1b';
          bannerText = '⚠ ELECTRICAL OVERLOAD! ALTERNATOR / VOLTAGE FAULT ⚠';
          textCol = '#ffffff';
        } else if (competitionGlassShattered) {
          bannerBg = Math.sin(t * 12) > 0 ? '#06b6d4' : '#38bdf8';
          bannerText = '⚡ WINDSHIELD SHATTERED! LEGENDARY GLASS BREAKER! ⚡';
          textCol = '#020617';
        } else if (competitionStage === 'countdown') {
          bannerBg = competitionCountdown <= 1 ? '#22c55e' : '#f59e0b';
          bannerText =
            competitionCountdown > 0
              ? `GET READY...  ${competitionCountdown}  ...  ${competitionCountdown === 1 ? 'BURP!' : 'HOLD'}`
              : 'FULL SEND — BURP!';
          textCol = '#020617';
        } else if (isVictory) {
          bannerBg = '#eab308';
          bannerText = `🏆 1ST PLACE CHAMPION — ${lastCompetitionResult!.userSPL.toFixed(1)} dB SPL! 🏆`;
          textCol = '#020617';
        }

        ctx.fillStyle = bannerBg;
        ctx.fillRect(14, 184, W - 28, 44);
        ctx.fillStyle = textCol;
        ctx.font = '900 21px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(bannerText, W / 2, 206);
      } else {
        ctx.fillStyle = '#0b1324';
        ctx.fillRect(14, 184, W - 28, 44);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
        ctx.strokeRect(14, 184, W - 28, 44);

        const freq = Math.round(audioTelemetry.active ? audioTelemetry.frequencyHz : testFrequencyHz);
        const volts = (audioTelemetry.active ? audioTelemetry.liveVoltage : systemStats.simulatedVoltage).toFixed(1);
        const lowVolt = Number(volts) < 11.6;

        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.font = '800 17px monospace';
        ctx.fillStyle = '#38bdf8';
        ctx.fillText(`FREQ: ${freq} Hz`, 30, 206);

        ctx.fillStyle = lowVolt ? '#ef4444' : '#22c55e';
        ctx.fillText(`BATT: ${volts} V`, 220, 206);

        ctx.fillStyle = '#f59e0b';
        ctx.fillText(`RMS: ${systemStats.totalRMS.toLocaleString()} W`, 415, 206);
      }

      texture.needsUpdate = true;
    }
  });

  return (
    <group name="competition-arena-environment">
      {/* Night Arena Sky & Distance Fog */}
      <color attach="background" args={['#050814']} />
      <fog attach="fog" args={['#060a18', 18, 46]} />

      {/* Twilight Sky Dome */}
      <mesh>
        <sphereGeometry args={[42, 24, 16]} />
        <meshBasicMaterial map={textures.skyDome} side={THREE.BackSide} depthWrite={false} />
      </mesh>

      {/* Procedural Night-Stadium IBL so clearcoat vehicles gleam under spotlights */}
      <Environment resolution={256} frames={1}>
        {/* Stadium Floodlight Banks */}
        <Lightformer
          form="rect"
          intensity={3.6}
          color="#dbeafe"
          scale={[6, 2.2, 1]}
          position={[-11, 10, -10]}
          target={[0, 0.5, 0]}
        />
        <Lightformer
          form="rect"
          intensity={3.6}
          color="#dbeafe"
          scale={[6, 2.2, 1]}
          position={[11, 10, -10]}
          target={[0, 0.5, 0]}
        />
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#bfdbfe"
          scale={[6, 2.0, 1]}
          position={[0, 11, 11]}
          target={[0, 0.5, 0]}
        />
        {/* Stage Truss Neon Cyan & Magenta Wash */}
        <Lightformer
          form="rect"
          intensity={3.2}
          color="#22d3ee"
          scale={[8, 1.8, 1]}
          position={[0, 5.2, -4.5]}
          target={[0, 0.5, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.9}
          color="#f43f5e"
          scale={[4, 1.4, 1]}
          position={[7, 3.8, -3]}
          target={[0, 0.5, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.9}
          color="#a855f7"
          scale={[4, 1.4, 1]}
          position={[-7, 3.8, -3]}
          target={[0, 0.5, 0]}
        />
        {/* Dark Asphalt Ground Bounce */}
        <Lightformer
          form="rect"
          intensity={0.3}
          color="#0f172a"
          scale={[24, 24, 1]}
          position={[0, -2, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
      </Environment>

      {/* Arena Accent Lighting (pairs with SceneCanvas key shadow light — zero extra shadow pass for 90Hz Quest 3) */}
      <directionalLight position={[-8, 9, -7]} intensity={0.4} color="#38bdf8" />
      <pointLight
        ref={stagePointLightRef}
        position={[0, 4.6, -2.0]}
        color="#38bdf8"
        intensity={2.6}
        distance={18}
        decay={2}
      />

      {/* ==================== DARK ASPHALT COMPETITION ARENA FLOOR (28m x 28m) ==================== */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[28, 28]} />
        <meshStandardMaterial map={textures.asphalt} roughness={0.86} metalness={0.08} />
      </mesh>

      {/* Painted Competition Lane Striping & Metering Box */}
      <group position={[0, 0.004, 0]}>
        {/* Player Center Metering Lane Boundaries */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-2.25, 0, 1.2]}>
          <planeGeometry args={[0.12, 13.5]} />
          <meshStandardMaterial color="#facc15" roughness={0.6} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[2.25, 0, 1.2]}>
          <planeGeometry args={[0.12, 13.5]} />
          <meshStandardMaterial color="#facc15" roughness={0.6} />
        </mesh>
        {/* Front Stop Line (Staging Sensor Bar) */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2.75]}>
          <planeGeometry args={[4.6, 0.22]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.55} />
        </mesh>
        {/* Rear Lane Boundary Bar */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 3.35]}>
          <planeGeometry args={[4.6, 0.14]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.55} />
        </mesh>
        {/* Flanking Rival Lane Dividers */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-8.6, 0, 0.2]}>
          <planeGeometry args={[0.1, 11.5]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.65} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[8.6, 0, 0.2]}>
          <planeGeometry args={[0.1, 11.5]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.65} />
        </mesh>
      </group>

      {/* ==================== TOWERING ALUMINUM STAGE TRUSS GANTRY (z = -4.5) ==================== */}
      <group position={[0, 0, -4.5]}>
        {/* Left & Right Vertical Box-Truss Towers */}
        {[-7.4, 7.4].map((tx) => (
          <group key={tx} position={[tx, 0, 0]}>
            {/* Heavy Steel Base Plate */}
            <mesh position={[0, 0.06, 0]}>
              <boxGeometry args={[0.95, 0.12, 0.95]} />
              <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.38} />
            </mesh>
            {/* 4 Vertical Aluminum Truss Chords */}
            {[
              [-0.22, -0.22],
              [0.22, -0.22],
              [-0.22, 0.22],
              [0.22, 0.22],
            ].map(([cx, cz], idx) => (
              <mesh key={idx} position={[cx, 3.25, cz]}>
                <cylinderGeometry args={[0.032, 0.032, 6.5, 8]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.26} />
              </mesh>
            ))}
            {/* Horizontal Bracing Rings */}
            {[1.0, 2.2, 3.4, 4.6, 5.8].map((by) => (
              <mesh key={by} position={[0, by, 0]}>
                <boxGeometry args={[0.5, 0.05, 0.5]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.3} />
              </mesh>
            ))}
          </group>
        ))}

        {/* Overhead Main Horizontal Box Truss Beam (y = 6.15, span 15.6m) */}
        {[
          [0, 6.4, -0.24],
          [0, 6.4, 0.24],
          [0, 5.9, -0.24],
          [0, 5.9, 0.24],
        ].map((pos, idx) => (
          <mesh key={idx} position={pos as [number, number, number]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.036, 0.036, 15.5, 8]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.24} />
          </mesh>
        ))}
        {/* Cross Web Bracing along top truss */}
        {[-6, -4.5, -3, -1.5, 0, 1.5, 3, 4.5, 6].map((wx) => (
          <mesh key={wx} position={[wx, 6.15, 0]}>
            <boxGeometry args={[0.06, 0.54, 0.52]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.3} />
          </mesh>
        ))}

        {/* Hanging Concert Line-Array PA Speaker Stacks flanking Jumbotron */}
        {[-4.25, 4.25].map((sx) => (
          <group key={sx} position={[sx, 4.7, 0.15]}>
            {[0, -0.34, -0.68, -1.02].map((sy, idx) => (
              <mesh key={idx} position={[0, sy, idx * 0.04]} rotation={[idx * 0.06, 0, 0]}>
                <boxGeometry args={[0.82, 0.28, 0.44]} />
                <meshStandardMaterial color="#111827" roughness={0.7} metalness={0.25} />
              </mesh>
            ))}
          </group>
        ))}

        {/* ==================== GIANT OVERHEAD LED JUMBOTRON SPL SCOREBOARD ==================== */}
        <group position={[0, 4.55, 0.12]}>
          {/* Rugged LED Wall Housing */}
          <mesh castShadow>
            <boxGeometry args={[6.95, 2.62, 0.26]} />
            <meshStandardMaterial color="#0b101b" metalness={0.72} roughness={0.35} />
          </mesh>
          {/* Neon Cyan Rim Accent Frame */}
          <mesh position={[0, 1.33, 0.12]}>
            <boxGeometry args={[7.02, 0.06, 0.06]} />
            <meshStandardMaterial color="#22d3ee" emissive="#06b6d4" emissiveIntensity={2.2} toneMapped={false} />
          </mesh>
          <mesh position={[0, -1.33, 0.12]}>
            <boxGeometry args={[7.02, 0.06, 0.06]} />
            <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={1.8} toneMapped={false} />
          </mesh>
          {/* Dynamic Live CanvasTexture Screen */}
          <mesh position={[0, 0, 0.145]}>
            <planeGeometry args={[6.72, 2.42]} />
            <meshBasicMaterial map={jumbotron.texture} toneMapped={false} />
          </mesh>
        </group>

        {/* ==================== 6 SWEEPING MOVING-HEAD STAGE SPOTLIGHTS ==================== */}
        {spotlights.map((sp, idx) => (
          <group key={idx} position={[sp.x, 5.82, 0.22]}>
            {/* Truss Mount Yoke */}
            <mesh position={[0, 0.06, 0]}>
              <boxGeometry args={[0.26, 0.14, 0.22]} />
              <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.4} />
            </mesh>
            {/* Animated Moving Head + Volumetric Beam Cone */}
            <group
              ref={(el) => {
                spotHeadRefs.current[idx] = el;
              }}
              position={[0, -0.08, 0]}
            >
              {/* Lamp Barrel */}
              <mesh>
                <cylinderGeometry args={[0.11, 0.14, 0.28, 12]} />
                <meshStandardMaterial color="#0f172a" metalness={0.65} roughness={0.35} />
              </mesh>
              {/* Glowing Lens */}
              <mesh position={[0, -0.15, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <circleGeometry args={[0.11, 12]} />
                <meshBasicMaterial color={sp.color} toneMapped={false} />
              </mesh>
              {/* Translucent Additive Volumetric Light Cone */}
              <mesh position={[0, -4.6, 0]}>
                <cylinderGeometry args={[0.14, 1.55, 9.0, 14, 1, true]} />
                <meshBasicMaterial
                  ref={(el) => {
                    spotConeMatRefs.current[idx] = el;
                  }}
                  color={sp.color}
                  alphaMap={textures.beamAlpha}
                  transparent
                  opacity={0.14}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                  side={THREE.DoubleSide}
                  toneMapped={false}
                />
              </mesh>
            </group>
          </group>
        ))}
      </group>

      {/* ==================== JUDGE'S METERING BOOTH ([-3.2, 0, -2.0]) & STAGING TREE ==================== */}
      <group position={[-3.2, 0, -2.0]}>
        {/* Pop-up Competition Canopy Tent positioned neatly beside lane & clear of arena_judge camera [-3.8, 2.15, -3.4], VR teleport [-3.2, 0, -1.5], and left rival SUV */}
        <group position={[-1.05, 0, 0.85]}>
          {/* 4 Aluminum Canopy Legs */}
          {[
            [-0.85, 1.25, -0.85],
            [0.85, 1.25, -0.85],
            [-0.85, 1.25, 0.85],
            [0.85, 1.25, 0.85],
          ].map((lp, idx) => (
            <mesh key={idx} position={lp as [number, number, number]}>
              <boxGeometry args={[0.05, 2.5, 0.05]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.3} />
            </mesh>
          ))}
          {/* Pyramidal Tent Roof */}
          <mesh position={[0, 2.7, 0]} rotation={[0, Math.PI / 4, 0]}>
            <coneGeometry args={[1.38, 0.52, 4]} />
            <meshStandardMaterial color="#0f294a" roughness={0.78} />
          </mesh>
          {/* Valance Banner facing Player Lane (+x / +z) */}
          <mesh position={[0.88, 2.34, 0]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[1.76, 0.34]} />
            <meshStandardMaterial map={textures.boothBanner} roughness={0.5} />
          </mesh>
          <mesh position={[0, 2.34, 0.88]}>
            <planeGeometry args={[1.76, 0.34]} />
            <meshStandardMaterial map={textures.boothBanner} roughness={0.5} />
          </mesh>

          {/* Folding Metering Desk */}
          <mesh position={[0, 0.78, -0.15]} castShadow>
            <boxGeometry args={[1.45, 0.06, 0.72]} />
            <meshStandardMaterial color="#1e293b" roughness={0.6} />
          </mesh>
          {/* Table Legs */}
          {[
            [-0.64, 0.39, -0.42],
            [0.64, 0.39, -0.42],
            [-0.64, 0.39, 0.12],
            [0.64, 0.39, 0.12],
          ].map((tl, idx) => (
            <mesh key={idx} position={tl as [number, number, number]}>
              <cylinderGeometry args={[0.02, 0.02, 0.78, 6]} />
              <meshStandardMaterial color="#64748b" metalness={0.75} roughness={0.35} />
            </mesh>
          ))}

          {/* Glowing Term-Lab Metering Laptop */}
          <group position={[0.18, 0.82, -0.05]} rotation={[0, 0.45, 0]}>
            {/* Laptop Base */}
            <mesh position={[0, 0.015, 0]}>
              <boxGeometry args={[0.42, 0.025, 0.28]} />
              <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.3} />
            </mesh>
            {/* Laptop Lid + Glowing Screen */}
            <group position={[0, 0.14, -0.13]} rotation={[-0.22, 0, 0]}>
              <mesh>
                <boxGeometry args={[0.42, 0.26, 0.018]} />
                <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
              </mesh>
              <mesh position={[0, 0, 0.012]}>
                <planeGeometry args={[0.38, 0.22]} />
                <meshBasicMaterial map={textures.laptopScreen} toneMapped={false} />
              </mesh>
            </group>
          </group>
        </group>

        {/* Orange Term-Lab Sensor Cable running from booth toward player car front corner */}
        <mesh position={[0.75, 0.015, 0.55]} rotation={[0, 0.35, Math.PI / 2]}>
          <cylinderGeometry args={[0.014, 0.014, 2.55, 6]} />
          <meshStandardMaterial color="#f97316" roughness={0.5} />
        </mesh>

        {/* Tall Drag-Style SPL Staging Tree (front-left corner of metering lane, visible to judge & crowd) */}
        <group position={[0.92, 0, -1.05]} rotation={[0, 0.42, 0]}>
          {/* Heavy Weighted Base */}
          <mesh position={[0, 0.05, 0]}>
            <cylinderGeometry args={[0.32, 0.36, 0.1, 14]} />
            <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.35} />
          </mesh>
          {/* Steel Mast */}
          <mesh position={[0, 1.38, 0]}>
            <cylinderGeometry args={[0.045, 0.05, 2.66, 10]} />
            <meshStandardMaterial color="#475569" metalness={0.82} roughness={0.3} />
          </mesh>
          {/* LED Light Column Housing */}
          <mesh position={[0, 1.85, 0.04]}>
            <boxGeometry args={[0.32, 1.56, 0.18]} />
            <meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.4} />
          </mesh>

          {/* Top STAGE Indicator Bar */}
          <mesh position={[0, 2.48, 0.14]}>
            <boxGeometry args={[0.22, 0.09, 0.04]} />
            <meshStandardMaterial ref={treeStageMatRef} color="#1e293b" emissive="#0f172a" toneMapped={false} />
          </mesh>
          {/* 3 Countdown Amber Bulbs (3 -> 2 -> 1) */}
          <mesh position={[0, 2.22, 0.15]}>
            <sphereGeometry args={[0.085, 12, 10]} />
            <meshStandardMaterial ref={treeAmber1MatRef} color="#1e293b" emissive="#0f172a" toneMapped={false} />
          </mesh>
          <mesh position={[0, 1.98, 0.15]}>
            <sphereGeometry args={[0.085, 12, 10]} />
            <meshStandardMaterial ref={treeAmber2MatRef} color="#1e293b" emissive="#0f172a" toneMapped={false} />
          </mesh>
          <mesh position={[0, 1.74, 0.15]}>
            <sphereGeometry args={[0.085, 12, 10]} />
            <meshStandardMaterial ref={treeAmber3MatRef} color="#1e293b" emissive="#0f172a" toneMapped={false} />
          </mesh>
          {/* GREEN GO Bulb */}
          <mesh position={[0, 1.46, 0.15]}>
            <sphereGeometry args={[0.105, 12, 10]} />
            <meshStandardMaterial ref={treeGreenMatRef} color="#1e293b" emissive="#0f172a" toneMapped={false} />
          </mesh>
          {/* RED FAULT Bulb */}
          <mesh position={[0, 1.18, 0.15]}>
            <sphereGeometry args={[0.095, 12, 10]} />
            <meshStandardMaterial ref={treeRedMatRef} color="#1e293b" emissive="#0f172a" toneMapped={false} />
          </mesh>
        </group>
      </group>

      {/* ==================== 2 RIVAL COMPETITION DEMO VEHICLES ==================== */}
      <group>
        <Vehicle3D
          position={[-6.5, 0, -1.2]}
          rotation={[0, 0.22, 0]}
          isRival
          rivalType="suv"
          rivalPaint="candy_crimson"
        />
        {/* Crimson Underglow Pool beneath Left Rival SUV */}
        <mesh position={[-6.5, 0.008, -1.2]} rotation={[-Math.PI / 2, 0, 0.22]}>
          <planeGeometry args={[2.35, 4.95]} />
          <meshBasicMaterial
            ref={leftUnderglowRef}
            color="#f43f5e"
            transparent
            opacity={0.34}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>

        <Vehicle3D
          position={[6.5, 0, -1.2]}
          rotation={[0, -0.22, 0]}
          isRival
          rivalType="truck"
          rivalPaint="hyper_lime"
        />
        {/* Hyper-Lime Underglow Pool beneath Right Rival Truck */}
        <mesh position={[6.5, 0.008, -1.2]} rotation={[-Math.PI / 2, 0, -0.22]}>
          <planeGeometry args={[2.4, 5.15]} />
          <meshBasicMaterial
            ref={rightUnderglowRef}
            color="#84cc16"
            transparent
            opacity={0.34}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* ==================== INSTANCED ORANGE SAFETY CONES (2 draw calls) ==================== */}
      <instancedMesh ref={conesBodyRef} args={[undefined, undefined, conePositions.length]}>
        <coneGeometry args={[0.17, 0.56, 10]} />
        <meshStandardMaterial color="#f97316" roughness={0.45} />
      </instancedMesh>
      <instancedMesh ref={conesCollarRef} args={[undefined, undefined, conePositions.length]}>
        <cylinderGeometry args={[0.088, 0.115, 0.11, 10]} />
        <meshStandardMaterial color="#f8fafc" emissive="#e2e8f0" emissiveIntensity={0.4} roughness={0.35} />
      </instancedMesh>

      {/* ==================== INSTANCED STEEL CROWD BARRICADES (1 draw call) ==================== */}
      <instancedMesh ref={barricadeRef} args={[undefined, undefined, barricadePlacements.length]}>
        <boxGeometry args={[2.22, 1.04, 0.08]} />
        <meshStandardMaterial color="#475569" metalness={0.82} roughness={0.36} />
      </instancedMesh>

      {/* ==================== INSTANCED ANIMATED CROWD (200 SPECTATORS, 4 draw calls) ==================== */}
      <instancedMesh ref={crowdTorsoRef} args={[undefined, undefined, CROWD_COUNT]} frustumCulled={false}>
        <cylinderGeometry args={[0.19, 0.22, 0.96, 8]} />
        <meshStandardMaterial roughness={0.75} metalness={0.08} />
      </instancedMesh>
      <instancedMesh ref={crowdHeadRef} args={[undefined, undefined, CROWD_COUNT]} frustumCulled={false}>
        <sphereGeometry args={[0.155, 8, 8]} />
        <meshStandardMaterial roughness={0.68} />
      </instancedMesh>
      <instancedMesh ref={crowdArmsRef} args={[undefined, undefined, CROWD_COUNT]} frustumCulled={false}>
        <boxGeometry args={[0.64, 0.12, 0.12]} />
        <meshStandardMaterial roughness={0.72} />
      </instancedMesh>
      <instancedMesh ref={crowdGlowRef} args={[undefined, undefined, CROWD_COUNT]} frustumCulled={false}>
        <cylinderGeometry args={[0.022, 0.022, 0.28, 6]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>

      {/* ==================== 4 DISTANT STADIUM LIGHT TOWERS ==================== */}
      {stadiumTowers.map((tower, idx) => (
        <group key={idx} position={tower.pos} rotation={[0, tower.rotY, 0]}>
          {/* Steel Tower Mast */}
          <mesh position={[0, 7.5, 0]}>
            <cylinderGeometry args={[0.16, 0.28, 15.0, 8]} />
            <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.4} />
          </mesh>
          {/* Floodlight Array Frame */}
          <mesh position={[0, 14.8, 0.2]} rotation={[0.35, 0, 0]}>
            <boxGeometry args={[3.4, 1.35, 0.24]} />
            <meshStandardMaterial color="#0f172a" metalness={0.7} roughness={0.35} />
          </mesh>
          {/* Blazing LED Floodlight Face */}
          <mesh position={[0, 14.8, 0.34]} rotation={[0.35, 0, 0]}>
            <planeGeometry args={[3.15, 1.12]} />
            <meshBasicMaterial color="#e0f2fe" toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
