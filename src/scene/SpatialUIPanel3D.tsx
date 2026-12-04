import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { audioTelemetry } from '../audio/audioTelemetry';
import { SfxName, spatialAudio } from '../audio/spatialAudioEngine';
import { PAINT_FINISHES } from '../lib/catalog';
import { DemoTrackId } from '../lib/supabase';
import { useSimStore } from '../store/useSimStore';

const TRACK_ORDER: DemoTrackId[] = [
  'slow_low_32',
  'comp_burp_42',
  'trap_808',
  'sine_sweep',
];

const TRACK_LABELS: Record<DemoTrackId, string> = {
  slow_low_32: '32Hz SLOW LOW',
  comp_burp_42: '42Hz COMP BURP',
  trap_808: '808 TRAP DROP',
  sine_sweep: '25-65Hz SWEEP',
};

interface KioskButtonProps {
  position: [number, number, number];
  width?: number;
  height?: number;
  label: string;
  sublabel?: string;
  accent?: string;
  active?: boolean;
  sfx?: SfxName;
  onPress: () => void;
}

function createButtonFaceTexture(
  label: string,
  sublabel: string | undefined,
  accent: string,
  active: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 200;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Rich dark brushed plate background
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    if (active) {
      grad.addColorStop(0, '#132a3e');
      grad.addColorStop(1, '#091524');
    } else {
      grad.addColorStop(0, '#182032');
      grad.addColorStop(1, '#0c111d');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(6, 6, 500, 188, 22);
    ctx.fill();

    // High-contrast crisp border
    ctx.strokeStyle = active ? accent : 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = active ? 8 : 4;
    ctx.stroke();

    // Top status LED bar
    ctx.fillStyle = active ? accent : 'rgba(100, 116, 139, 0.45)';
    ctx.beginPath();
    ctx.roundRect(156, 20, 200, 12, 6);
    ctx.fill();

    // Primary label
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 42px ui-sans-serif, system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 256, sublabel ? 94 : 112);

    // Optional sublabel
    if (sublabel) {
      ctx.fillStyle = active ? accent : '#94a3b8';
      ctx.font = '700 28px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText(sublabel, 256, 148);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function KioskButton3D({
  position,
  width = 0.235,
  height = 0.098,
  label,
  sublabel,
  accent = '#22d3ee',
  active = false,
  sfx = 'beep',
  onPress,
}: KioskButtonProps) {
  const capRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);
  const pressDepthRef = useRef(0);

  const faceTexture = useMemo(
    () => createButtonFaceTexture(label, sublabel, accent, active),
    [label, sublabel, accent, active]
  );

  useEffect(() => {
    return () => {
      faceTexture.dispose();
    };
  }, [faceTexture]);

  useFrame((_, delta) => {
    if (!capRef.current) return;
    // Smooth spring release after press
    pressDepthRef.current = THREE.MathUtils.lerp(
      pressDepthRef.current,
      0,
      Math.min(1, delta * 14)
    );
    const hoverLift = hovered ? 0.005 : 0;
    capRef.current.position.z = 0.016 + hoverLift - pressDepthRef.current;
  });

  const handleTrigger = () => {
    pressDepthRef.current = 0.014;
    spatialAudio.unlock();
    spatialAudio.playSfx(sfx);
    onPress();
  };

  return (
    <group position={position}>
      {/* Recessed metallic socket */}
      <mesh position={[0, 0, 0.004]}>
        <boxGeometry args={[width + 0.01, height + 0.01, 0.012]} />
        <meshStandardMaterial color="#090d16" metalness={0.7} roughness={0.4} />
      </mesh>

      {/* Interactive physical button cap (>= 23cm x 9.8cm — Quest 3 hand-poke & ray friendly) */}
      <group
        ref={capRef}
        position={[0, 0, 0.016]}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = 'auto';
        }}
        onPointerDown={(e) => {
          e.stopPropagation();
          pressDepthRef.current = 0.014;
        }}
        onClick={(e) => {
          e.stopPropagation();
          handleTrigger();
        }}
      >
        {/* Solid beveled cap body */}
        <mesh castShadow>
          <boxGeometry args={[width, height, 0.022]} />
          <meshStandardMaterial
            color={hovered ? '#1e293b' : '#111827'}
            emissive={hovered || active ? accent : '#000000'}
            emissiveIntensity={hovered ? 0.35 : active ? 0.14 : 0}
            metalness={0.55}
            roughness={0.3}
          />
        </mesh>

        {/* High-contrast faceplate */}
        <mesh position={[0, 0, 0.0118]}>
          <planeGeometry args={[width - 0.006, height - 0.006]} />
          <meshBasicMaterial map={faceTexture} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

export function SpatialUIPanel3D() {
  const venueMode = useSimStore((s) => s.venueMode);
  const xrMode = useSimStore((s) => s.xrMode);
  const trunkOpen = useSimStore((s) => s.trunkOpen);
  const doorsOpen = useSimStore((s) => s.doorsOpen);
  const paintId = useSimStore((s) => s.paintId);
  const ledColor = useSimStore((s) => s.ledColor);
  const isPlayingAudio = useSimStore((s) => s.isPlayingAudio);
  const activeTrack = useSimStore((s) => s.activeTrack);
  const testFrequencyHz = useSimStore((s) => s.testFrequencyHz);
  const competitionStage = useSimStore((s) => s.competitionStage);
  const cash = useSimStore((s) => s.profile.cash);
  const alternatorAmps = useSimStore((s) => s.activeUserVehicle.alternator_amps);
  const batteryAh = useSimStore((s) => s.activeUserVehicle.battery_capacity);
  const estimatedSPL = useSimStore((s) => s.systemStats.estimatedSPL);

  const currentPaint = useMemo(
    () => PAINT_FINISHES.find((p) => p.id === paintId) ?? PAINT_FINISHES[0],
    [paintId]
  );

  // Offscreen high-contrast telemetry header screen
  const screenResources = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 300;
    const ctx = canvas.getContext('2d');
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return { canvas, ctx, texture };
  }, []);

  useEffect(() => {
    return () => {
      screenResources.texture.dispose();
    };
  }, [screenResources]);

  const screenTimerRef = useRef(0);
  const kioskGroupRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    // Gentle ergonomic float in AR passthrough mode
    if (kioskGroupRef.current && xrMode === 'ar') {
      kioskGroupRef.current.position.y = 1.35 + Math.sin(state.clock.elapsedTime * 1.4) * 0.012;
    }

    // Redraw telemetry display at ~12Hz (zero GC)
    screenTimerRef.current += delta;
    if (screenTimerRef.current < 0.08) return;
    screenTimerRef.current = 0;

    const { ctx, canvas, texture } = screenResources;
    if (!ctx) return;

    const s = useSimStore.getState();
    const w = canvas.width;
    const h = canvas.height;

    // Background
    ctx.fillStyle = '#060b16';
    ctx.fillRect(0, 0, w, h);

    // Subtle scanline grid
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.1)';
    ctx.lineWidth = 1;
    for (let y = 36; y < h; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Header Title Bar
    ctx.fillStyle = '#0f1b2e';
    ctx.fillRect(0, 0, w, 54);
    ctx.fillStyle = s.ledColor || '#22d3ee';
    ctx.fillRect(0, 52, w, 3);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 28px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('BASS MASTER XR  //  SPATIAL KIOSK', 24, 27);

    // Venue pill on right
    const badgeColor = s.venueMode === 'arena' ? '#f43f5e' : '#22d3ee';
    ctx.fillStyle = badgeColor;
    ctx.font = '800 24px ui-monospace, SFMono-Regular, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(
      s.venueMode === 'arena' ? 'SPL ARENA LIVE' : 'GARAGE BAY',
      w - 24,
      27
    );

    // Left column: LIVE SPL Readout
    const displaySPL = audioTelemetry.active
      ? audioTelemetry.liveSPL
      : s.systemStats.estimatedSPL;
    const splColor =
      displaySPL >= 114 ? '#f43f5e' : displaySPL >= 100 ? '#f59e0b' : '#22d3ee';

    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 22px ui-monospace, monospace';
    ctx.fillText(audioTelemetry.active ? 'LIVE METER SPL' : 'PEAK EST. SPL', 28, 92);

    ctx.fillStyle = splColor;
    ctx.font = '900 84px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(`${displaySPL.toFixed(1)}`, 24, 166);
    ctx.font = '800 32px ui-monospace, monospace';
    ctx.fillText('dB', 286, 180);

    // Middle column: Voltage & Cash
    const liveV = audioTelemetry.liveVoltage;
    const vColor = liveV < 11.8 ? '#f43f5e' : liveV < 12.8 ? '#f59e0b' : '#34d399';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 20px ui-monospace, monospace';
    ctx.fillText('RAIL VOLTAGE', 392, 92);
    ctx.fillStyle = vColor;
    ctx.font = '900 44px ui-monospace, monospace';
    ctx.fillText(`${liveV.toFixed(1)}V`, 392, 138);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 20px ui-monospace, monospace';
    ctx.fillText('CAREER CASH', 392, 194);
    ctx.fillStyle = '#4ade80';
    ctx.font = '900 42px ui-monospace, monospace';
    ctx.fillText(`$${s.profile.cash.toLocaleString()}`, 392, 238);

    // Right column: Track, Frequency & 16-bar live FFT spectrum
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 20px ui-monospace, monospace';
    ctx.fillText(`TRACK: ${TRACK_LABELS[s.activeTrack]}`, 650, 92);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '800 26px ui-monospace, monospace';
    ctx.fillText(`TUNED: ${s.testFrequencyHz} Hz`, 650, 128);

    // Mini 16-band spectrum analyzer
    const barCount = 16;
    const startX = 650;
    const baseY = 258;
    const barW = 16;
    const barGap = 5;
    const maxH = 98;
    for (let i = 0; i < barCount; i++) {
      const val = audioTelemetry.bands[i * 2] ?? 0;
      const barH = Math.max(6, val * maxH);
      ctx.fillStyle =
        val > 0.78 ? '#f43f5e' : val > 0.48 ? '#f59e0b' : s.ledColor || '#22d3ee';
      ctx.fillRect(startX + i * (barW + barGap), baseY - barH, barW, barH);
    }

    // Bottom status ticker
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 21px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText(
      `${s.activeVehicle.name}  •  ${s.systemStats.totalRMS.toLocaleString()}W RMS  •  ${s.activeUserVehicle.alternator_amps}A / ${s.activeUserVehicle.battery_capacity}Ah`,
      24,
      268
    );

    texture.needsUpdate = true;
  });

  const handleToggleVenue = () => {
    const store = useSimStore.getState();
    store.setVenueMode(store.venueMode === 'garage' ? 'arena' : 'garage');
  };

  const handleCyclePaint = () => {
    const store = useSimStore.getState();
    const idx = PAINT_FINISHES.findIndex((p) => p.id === store.paintId);
    const next = PAINT_FINISHES[(idx + 1) % PAINT_FINISHES.length];
    store.setPaintId(next.id);
    store.showToast(`Paint: ${next.name}`);
  };

  const handleNextTrack = () => {
    const store = useSimStore.getState();
    const idx = TRACK_ORDER.indexOf(store.activeTrack);
    const next = TRACK_ORDER[(idx + 1) % TRACK_ORDER.length];
    store.setActiveTrack(next);
    if (!store.isPlayingAudio) {
      store.setAudioPlaying(true);
    }
  };

  const handleLaunchSPLRun = () => {
    const store = useSimStore.getState();
    if (store.competitionStage === 'results') {
      store.dismissCompetitionResults();
    }
    if (store.competitionStage !== 'idle' && store.competitionStage !== 'results') {
      return;
    }

    // Pick the highest eligible competition category automatically right from VR!
    const eligible = store.competitionCategories.filter(
      (cat) =>
        store.systemStats.estimatedSPL >= cat.min_spl &&
        store.systemStats.totalPowerDraw <= cat.max_power_watts &&
        store.profile.cash >= cat.entry_fee
    );

    if (eligible.length > 0) {
      const best = eligible[eligible.length - 1];
      store.startCompetition(best);
      store.showToast(`Launching ${best.name}!`);
      return;
    }

    // Otherwise attempt the lowest category so user gets the exact requirement toast
    const entry = store.competitionCategories[0];
    if (entry) {
      store.startCompetition(entry);
    }
  };

  const isCompBusy =
    competitionStage === 'staging' ||
    competitionStage === 'countdown' ||
    competitionStage === 'burp';

  return (
    <group
      ref={kioskGroupRef}
      name="SpatialUIPanel3D"
      position={[-2.4, 1.35, 2.3]}
      rotation={[0, 0.56, 0]}
    >
      {/* Sleek anodized chassis backplate */}
      <mesh castShadow receiveShadow position={[0, 0, -0.025]}>
        <boxGeometry args={[1.14, 0.86, 0.044]} />
        <meshStandardMaterial
          color="#0b1120"
          metalness={0.78}
          roughness={0.28}
        />
      </mesh>

      {/* Subtle curved side accent wings for VR ergonomic depth */}
      <mesh position={[-0.585, 0, -0.006]} rotation={[0, 0.24, 0]}>
        <boxGeometry args={[0.03, 0.84, 0.048]} />
        <meshStandardMaterial
          color="#111827"
          emissive={ledColor}
          emissiveIntensity={0.45}
          metalness={0.8}
          roughness={0.22}
        />
      </mesh>
      <mesh position={[0.585, 0, -0.006]} rotation={[0, -0.24, 0]}>
        <boxGeometry args={[0.03, 0.84, 0.048]} />
        <meshStandardMaterial
          color="#111827"
          emissive={ledColor}
          emissiveIntensity={0.45}
          metalness={0.8}
          roughness={0.22}
        />
      </mesh>

      {/* Top & bottom neon accent trim bars */}
      <mesh position={[0, 0.435, -0.005]}>
        <boxGeometry args={[1.14, 0.014, 0.022]} />
        <meshStandardMaterial
          color={ledColor}
          emissive={ledColor}
          emissiveIntensity={1.1}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, -0.435, -0.005]}>
        <boxGeometry args={[1.14, 0.014, 0.022]} />
        <meshStandardMaterial
          color={ledColor}
          emissive={ledColor}
          emissiveIntensity={0.7}
          toneMapped={false}
        />
      </mesh>

      {/* Cantilevered floor pedestal (hidden in AR passthrough so panel floats cleanly in real room) */}
      {xrMode !== 'ar' && (
        <group position={[0, -0.89, -0.06]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.038, 0.055, 0.92, 16]} />
            <meshStandardMaterial color="#111827" metalness={0.82} roughness={0.3} />
          </mesh>
          <mesh position={[0, -0.45, 0]} receiveShadow>
            <cylinderGeometry args={[0.28, 0.34, 0.035, 24]} />
            <meshStandardMaterial color="#0f172a" metalness={0.75} roughness={0.35} />
          </mesh>
        </group>
      )}

      {/* Live CanvasTexture Telemetry Header Screen */}
      <group position={[0, 0.255, 0.004]}>
        <mesh position={[0, 0, -0.003]}>
          <boxGeometry args={[1.04, 0.305, 0.012]} />
          <meshStandardMaterial color="#050811" metalness={0.6} roughness={0.25} />
        </mesh>
        <mesh position={[0, 0, 0.005]}>
          <planeGeometry args={[1.01, 0.285]} />
          <meshBasicMaterial map={screenResources.texture} toneMapped={false} />
        </mesh>
      </group>

      {/* ROW 1: Venue & Vehicle Controls */}
      <KioskButton3D
        position={[-0.382, 0.015, 0]}
        label={venueMode === 'garage' ? 'SPL ARENA' : 'GARAGE BAY'}
        sublabel={`NOW: ${venueMode.toUpperCase()}`}
        accent={venueMode === 'arena' ? '#f43f5e' : '#22d3ee'}
        active={venueMode === 'arena'}
        onPress={handleToggleVenue}
      />
      <KioskButton3D
        position={[-0.127, 0.015, 0]}
        label={trunkOpen ? 'CLOSE TRUNK' : 'OPEN TRUNK'}
        sublabel={trunkOpen ? 'LID OPEN' : 'LID SEALED'}
        accent="#38bdf8"
        active={trunkOpen}
        sfx="trunk"
        onPress={() => useSimStore.getState().toggleTrunk()}
      />
      <KioskButton3D
        position={[0.127, 0.015, 0]}
        label={doorsOpen ? 'CLOSE DOORS' : 'OPEN DOORS'}
        sublabel={doorsOpen ? 'CABIN OPEN' : 'CABIN SEALED'}
        accent="#38bdf8"
        active={doorsOpen}
        sfx="door"
        onPress={() => useSimStore.getState().toggleDoors()}
      />
      <KioskButton3D
        position={[0.382, 0.015, 0]}
        label="CYCLE PAINT"
        sublabel={currentPaint.name.toUpperCase().slice(0, 14)}
        accent={currentPaint.accent}
        active
        onPress={handleCyclePaint}
      />

      {/* ROW 2: Audio Demo & Tuning */}
      <KioskButton3D
        position={[-0.382, -0.115, 0]}
        label={isPlayingAudio ? 'STOP BASS' : 'PLAY BASS'}
        sublabel={isPlayingAudio ? '3D HRTF LIVE' : 'TAP TO PUMP'}
        accent={isPlayingAudio ? '#22c55e' : '#22d3ee'}
        active={isPlayingAudio}
        onPress={() => useSimStore.getState().toggleAudio()}
      />
      <KioskButton3D
        position={[-0.127, -0.115, 0]}
        label="NEXT TRACK"
        sublabel={TRACK_LABELS[activeTrack]}
        accent="#a855f7"
        active={isPlayingAudio}
        onPress={handleNextTrack}
      />
      <KioskButton3D
        position={[0.127, -0.115, 0]}
        label="FREQ  -"
        sublabel={`${Math.max(25, testFrequencyHz - 2)} Hz`}
        accent="#38bdf8"
        onPress={() => useSimStore.getState().setTestFrequencyHz(testFrequencyHz - 2)}
      />
      <KioskButton3D
        position={[0.382, -0.115, 0]}
        label="FREQ  +"
        sublabel={`${Math.min(65, testFrequencyHz + 2)} Hz`}
        accent="#38bdf8"
        onPress={() => useSimStore.getState().setTestFrequencyHz(testFrequencyHz + 2)}
      />

      {/* ROW 3: Quick Electrical Upgrades & Hero VR Competition Launch */}
      <KioskButton3D
        position={[-0.382, -0.255, 0]}
        height={0.11}
        label="+100A ALT"
        sublabel={`$400 • ${alternatorAmps}A`}
        accent="#f59e0b"
        active={cash >= 400}
        sfx="install"
        onPress={() => {
          useSimStore.getState().upgradeAlternator();
        }}
      />
      <KioskButton3D
        position={[-0.127, -0.255, 0]}
        height={0.11}
        label="+25Ah BATT"
        sublabel={`$200 • ${batteryAh}Ah`}
        accent="#10b981"
        active={cash >= 200}
        sfx="install"
        onPress={() => {
          useSimStore.getState().upgradeBattery();
        }}
      />
      <KioskButton3D
        position={[0.255, -0.255, 0]}
        width={0.49}
        height={0.11}
        label={isCompBusy ? 'SPL RUN ACTIVE...' : 'LAUNCH SPL RUN'}
        sublabel={
          isCompBusy
            ? `STAGE: ${competitionStage.toUpperCase()}`
            : `READY • ${estimatedSPL.toFixed(1)} dB EST.`
        }
        accent="#f43f5e"
        active={!isCompBusy}
        sfx="go"
        onPress={handleLaunchSPLRun}
      />
    </group>
  );
}
