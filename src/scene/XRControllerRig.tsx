import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import {
  TeleportTarget,
  XROrigin,
  useXR,
  useXRControllerLocomotion,
} from '@react-three/xr';
import { audioTelemetry } from '../audio/audioTelemetry';
import { spatialAudio } from '../audio/spatialAudioEngine';
import { CameraPreset, useSimStore } from '../store/useSimStore';

interface HapticActuatorLike {
  pulse?: (value: number, duration: number) => Promise<boolean> | void;
}

interface GamepadHapticsView {
  hapticActuators?: ReadonlyArray<HapticActuatorLike>;
}

interface XRSessionFrameRateView {
  updateTargetFrameRate?: (rate: number) => Promise<void>;
}

interface TeleportSpot {
  id: string;
  label: string;
  position: [number, number, number];
  desktopPreset: CameraPreset;
  accent: string;
}

const TELEPORT_SPOTS: TeleportSpot[] = [
  {
    id: 'trunk',
    label: 'TRUNK BAY',
    position: [0, 0.01, 3.6],
    desktopPreset: 'trunk',
    accent: '#22d3ee',
  },
  {
    id: 'driver',
    label: 'DRIVER DOOR',
    position: [-2.6, 0.01, 0.4],
    desktopPreset: 'cabin',
    accent: '#38bdf8',
  },
  {
    id: 'windshield',
    label: 'SPL METER',
    position: [0, 0.01, -3.5],
    desktopPreset: 'front',
    accent: '#f43f5e',
  },
  {
    id: 'judge',
    label: 'JUDGE BOOTH',
    position: [-3.2, 0.01, -1.5],
    desktopPreset: 'arena_judge',
    accent: '#f59e0b',
  },
  {
    id: 'grandstand',
    label: 'GRANDSTAND',
    position: [0, 0.01, 6.2],
    desktopPreset: 'arena_crowd',
    accent: '#a855f7',
  },
];

function createFloorBadgeTexture(label: string, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'rgba(8, 15, 28, 0.84)';
    ctx.beginPath();
    ctx.roundRect(6, 6, 244, 52, 14);
    ctx.fill();

    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 22px ui-sans-serif, system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 128, 33);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function DiegeticTeleportRing({
  spot,
  onTeleportTo,
}: {
  spot: TeleportSpot;
  onTeleportTo: (spot: TeleportSpot, point?: THREE.Vector3) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const pulseRingRef = useRef<THREE.Mesh>(null);
  const badgeTexture = useMemo(
    () => createFloorBadgeTexture(spot.label, spot.accent),
    [spot.label, spot.accent]
  );

  useEffect(() => {
    return () => {
      badgeTexture.dispose();
    };
  }, [badgeTexture]);

  useFrame((state) => {
    if (!pulseRingRef.current) return;
    const t = state.clock.elapsedTime;
    const bassBoost = audioTelemetry.active ? audioTelemetry.bassEnergy * 0.16 : 0;
    const scale = 0.88 + Math.sin(t * 2.6 + spot.position[0]) * 0.08 + bassBoost + (hovered ? 0.12 : 0);
    pulseRingRef.current.scale.set(scale, scale, 1);
  });

  return (
    <group position={spot.position}>
      <TeleportTarget
        onTeleport={(pt) => {
          onTeleportTo(spot, pt);
        }}
      >
        <group
          onPointerOver={(e) => {
            e.stopPropagation();
            setHovered(true);
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            setHovered(false);
            document.body.style.cursor = 'auto';
          }}
          onClick={(e) => {
            e.stopPropagation();
            onTeleportTo(spot);
          }}
        >
          {/* Invisible generous hit disc for effortless Quest 3 ray & desktop click */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
            <circleGeometry args={[0.52, 28]} />
            <meshBasicMaterial
              color={spot.accent}
              transparent
              opacity={hovered ? 0.24 : 0.09}
              depthWrite={false}
            />
          </mesh>

          {/* Outer diegetic neon ring */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
            <ringGeometry args={[0.42, 0.48, 36]} />
            <meshBasicMaterial
              color={hovered ? '#ffffff' : spot.accent}
              transparent
              opacity={hovered ? 0.95 : 0.72}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>

          {/* Audio-reactive inner pulse ring */}
          <mesh ref={pulseRingRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
            <ringGeometry args={[0.25, 0.3, 32]} />
            <meshBasicMaterial
              color={spot.accent}
              transparent
              opacity={hovered ? 0.85 : 0.48}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>

          {/* Crisp diegetic floor label plate */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0.64]}>
            <planeGeometry args={[0.72, 0.18]} />
            <meshBasicMaterial map={badgeTexture} transparent depthWrite={false} />
          </mesh>
        </group>
      </TeleportTarget>
    </group>
  );
}

export function XRControllerRig() {
  const originRef = useRef<THREE.Group>(null);
  const hapticTimerRef = useRef(0);

  // Pre-allocated scratch vectors for 90Hz zero-GC listener pose sync
  const camPosRef = useRef(new THREE.Vector3());
  const camFwdRef = useRef(new THREE.Vector3());
  const camUpRef = useRef(new THREE.Vector3());
  const camQuatRef = useRef(new THREE.Quaternion());

  const { camera } = useThree();
  const session = useXR((s) => s.session);
  const xrSessionMode = useXR((s) => s.mode);
  const venueMode = useSimStore((s) => s.venueMode);

  // Meta Quest 3 comfort-first locomotion: 1.4 m/s max smooth walk + 45-degree snap turn
  useXRControllerLocomotion(
    originRef,
    { speed: 1.4 },
    { type: 'snap', degrees: 45 }
  );

  // Sync WebXR session state into Zustand store & request 90Hz refresh rate on Meta Quest 3
  useEffect(() => {
    const store = useSimStore.getState();
    if (!session) {
      store.setXRMode('none');
      return;
    }

    const mappedMode =
      xrSessionMode === 'immersive-ar'
        ? 'ar'
        : xrSessionMode === 'immersive-vr'
        ? 'vr'
        : 'vr';
    store.setXRMode(mappedMode);
    spatialAudio.unlock();

    // Request Meta Quest 3 90Hz refresh rate when supported
    const questSession = session as unknown as XRSessionFrameRateView;
    if (typeof questSession.updateTargetFrameRate === 'function') {
      try {
        void questSession.updateTargetFrameRate(90)?.catch?.(() => {});
      } catch {
        // Ignore if runtime locks refresh rate
      }
    }
  }, [session, xrSessionMode]);

  // Reset cursor on unmount
  useEffect(() => {
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, []);

  const handleTeleportTo = (spot: TeleportSpot, point?: THREE.Vector3) => {
    spatialAudio.unlock();
    spatialAudio.playSfx('beep');

    if (session && originRef.current) {
      const targetX = point ? point.x : spot.position[0];
      const targetZ = point ? point.z : spot.position[2];
      originRef.current.position.set(targetX, 0, targetZ);
      // Orient user gently toward vehicle center [0, 0, 0]
      const angleToCar = Math.atan2(targetX, targetZ);
      originRef.current.rotation.set(0, angleToCar, 0);
    } else {
      // Desktop click snaps OrbitControls camera smoothly to that inspection preset
      useSimStore.getState().setCameraPreset(spot.desktopPreset);
    }
  };

  useFrame((_, delta) => {
    // 1. Sync active camera / XR head pose into 3D HRTF SpatialAudioEngine every frame
    camera.getWorldPosition(camPosRef.current);
    camera.getWorldQuaternion(camQuatRef.current);
    camFwdRef.current.set(0, 0, -1).applyQuaternion(camQuatRef.current).normalize();
    camUpRef.current.set(0, 1, 0).applyQuaternion(camQuatRef.current).normalize();
    spatialAudio.setListenerPose(camPosRef.current, camFwdRef.current, camUpRef.current);

    // 2. Meta Quest 3 Controller Bass Haptics (~every 50ms when bass is pumping)
    if (!session) return;
    hapticTimerRef.current += delta;
    if (hapticTimerRef.current < 0.05) return;
    hapticTimerRef.current = 0;

    if (!audioTelemetry.active || audioTelemetry.bassEnergy < 0.08) return;

    const intensity = Math.min(
      1,
      Math.max(0.08, audioTelemetry.bassEnergy * 0.85 + audioTelemetry.chassisFlex * 0.28)
    );

    const sources = session.inputSources;
    for (let i = 0; i < sources.length; i++) {
      const gamepad = sources[i]?.gamepad as unknown as GamepadHapticsView | undefined;
      const actuator = gamepad?.hapticActuators?.[0];
      if (actuator && typeof actuator.pulse === 'function') {
        try {
          void actuator.pulse(intensity, 45);
        } catch {
          // Ignore transient controller disconnect
        }
      }
    }
  });

  // Show Grandstand ring in arena mode or always in XR so all 5 inspection spots are accessible
  const visibleSpots = useMemo(() => {
    if (venueMode === 'arena' || session) return TELEPORT_SPOTS;
    return TELEPORT_SPOTS;
  }, [venueMode, session]);

  return (
    <group name="XRControllerRig">
      {/* Standing behind open trunk bay at comfortable 1.8m distance facing the subwoofers */}
      <XROrigin ref={originRef} position={[0, 0, 3.8]} />

      {/* Diegetic TeleportTarget floor rings */}
      {visibleSpots.map((spot) => (
        <DiegeticTeleportRing
          key={spot.id}
          spot={spot}
          onTeleportTo={handleTeleportTo}
        />
      ))}
    </group>
  );
}
