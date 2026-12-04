import { Suspense, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls } from '@react-three/drei';
import { XR } from '@react-three/xr';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { audioTelemetry } from '../audio/audioTelemetry';
import { spatialAudio } from '../audio/spatialAudioEngine';
import { GameEngine } from '../lib/gameEngine';
import { CameraPreset, CompetitionStage, useSimStore } from '../store/useSimStore';
import { CompetitionArena3D } from './CompetitionArena3D';
import { CompetitionVFX } from './CompetitionVFX';
import { GarageEnvironment3D } from './GarageEnvironment3D';
import { SpatialUIPanel3D } from './SpatialUIPanel3D';
import { Vehicle3D } from './Vehicle3D';
import { XRControllerRig } from './XRControllerRig';
import { xrStore } from './xrStore';

interface CameraPresetTransform {
  position: [number, number, number];
  target: [number, number, number];
}

const CAMERA_PRESETS: Record<CameraPreset, CameraPresetTransform> = {
  overview: { position: [4.2, 2.1, 4.8], target: [0, 0.8, 0.3] },
  trunk: { position: [0.35, 1.45, 3.85], target: [0, 0.85, 1.55] },
  cabin: { position: [-2.85, 1.45, 0.65], target: [0, 0.9, 0.15] },
  front: { position: [1.55, 1.42, -3.75], target: [0, 0.95, -0.4] },
  arena_judge: { position: [3.6, 2.3, 5.2], target: [0, 1.5, -1.8] },
  arena_crowd: { position: [5.4, 3.3, 6.8], target: [0, 1.5, -1.5] },
};

function DesktopCameraController() {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const xrMode = useSimStore((s) => s.xrMode);
  const cameraPreset = useSimStore((s) => s.cameraPreset);
  const { camera } = useThree();

  const desiredPosRef = useRef(new THREE.Vector3(...CAMERA_PRESETS.overview.position));
  const desiredTargetRef = useRef(new THREE.Vector3(...CAMERA_PRESETS.overview.target));
  const isTransitioningRef = useRef(false);

  // Track subtle desktop-only micro-shake offset so OrbitControls stays clean
  const prevShakeRef = useRef(new THREE.Vector3());
  const nextShakeRef = useRef(new THREE.Vector3());

  useEffect(() => {
    const preset = CAMERA_PRESETS[cameraPreset] ?? CAMERA_PRESETS.overview;
    desiredPosRef.current.set(...preset.position);
    desiredTargetRef.current.set(...preset.target);
    isTransitioningRef.current = true;
  }, [cameraPreset]);

  useFrame((state, delta) => {
    // Strictly NEVER manipulate or shake the camera while in Meta Quest VR/AR!
    if (xrMode !== 'none') return;

    const controls = controlsRef.current;
    if (!controls) return;

    // Undo previous frame's micro-shake before lerping / orbiting
    camera.position.sub(prevShakeRef.current);
    prevShakeRef.current.set(0, 0, 0);

    if (isTransitioningRef.current) {
      const alpha = 1 - Math.exp(-delta * 5.5);
      camera.position.lerp(desiredPosRef.current, alpha);
      controls.target.lerp(desiredTargetRef.current, alpha);

      if (
        camera.position.distanceTo(desiredPosRef.current) < 0.04 &&
        controls.target.distanceTo(desiredTargetRef.current) < 0.04
      ) {
        isTransitioningRef.current = false;
      }
    }

    // Subtle desktop-only bass camera micro-shake when acoustic pressure is high
    if (audioTelemetry.active && audioTelemetry.chassisFlex > 0.12) {
      const t = state.clock.elapsedTime;
      const amp = Math.min(0.035, audioTelemetry.chassisFlex * 0.028);
      nextShakeRef.current.set(
        Math.sin(t * 58) * amp,
        Math.cos(t * 71) * amp * 0.75,
        Math.sin(t * 47) * amp * 0.5
      );
      camera.position.add(nextShakeRef.current);
      prevShakeRef.current.copy(nextShakeRef.current);
    }

    controls.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={xrMode === 'none'}
      enableDamping
      dampingFactor={0.07}
      minDistance={1.9}
      maxDistance={15}
      maxPolarAngle={Math.PI * 0.485}
      minPolarAngle={0.14}
      onStart={() => {
        isTransitioningRef.current = false;
      }}
    />
  );
}

/**
 * Drives the timed competition sequence (staging -> countdown -> burp -> results)
 * and ticks SpatialAudioEngine every animation frame.
 */
function CompetitionDirector() {
  const isPlayingAudio = useSimStore((s) => s.isPlayingAudio);
  const activeTrack = useSimStore((s) => s.activeTrack);
  const testFrequencyHz = useSimStore((s) => s.testFrequencyHz);
  const masterVolume = useSimStore((s) => s.masterVolume);
  const isMuted = useSimStore((s) => s.isMuted);
  const competitionStage = useSimStore((s) => s.competitionStage);

  const prevStageRef = useRef<CompetitionStage>('idle');
  const stageElapsedRef = useRef(0);
  const countdownStepRef = useRef(3);
  const progressSyncTimerRef = useRef(0);
  const failureCueFiredRef = useRef(false);
  const shatterCueFiredRef = useRef(false);
  const willFailRef = useRef(false);
  const willShatterRef = useRef(false);

  // Sync demo playback state into SpatialAudioEngine (pause demo during live competition run)
  useEffect(() => {
    const compLive =
      competitionStage === 'staging' ||
      competitionStage === 'countdown' ||
      competitionStage === 'burp';
    spatialAudio.syncDemoState(
      compLive ? false : isPlayingAudio,
      activeTrack,
      testFrequencyHz,
      masterVolume,
      isMuted
    );
  }, [isPlayingAudio, activeTrack, testFrequencyHz, masterVolume, isMuted, competitionStage]);

  // Ensure burp stops cleanly if component unmounts
  useEffect(() => {
    return () => {
      spatialAudio.stopCompetitionBurp();
    };
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const s = useSimStore.getState();
    const stage = s.competitionStage;

    // Detect stage transitions
    if (stage !== prevStageRef.current) {
      prevStageRef.current = stage;
      stageElapsedRef.current = 0;
      progressSyncTimerRef.current = 0;

      if (stage === 'staging') {
        spatialAudio.stopCompetitionBurp();
        spatialAudio.playSfx('crowd');
        failureCueFiredRef.current = false;
        shatterCueFiredRef.current = false;
      } else if (stage === 'countdown') {
        countdownStepRef.current = 3;
        s.setCompetitionCountdown(3);
        spatialAudio.playSfx('beep');
      } else if (stage === 'burp') {
        const fail = Boolean(s.competitionFailure?.hasFailed);
        const rawSPL =
          fail && s.competitionFailure?.splAtFailure
            ? s.competitionFailure.splAtFailure
            : s.systemStats.estimatedSPL;
        const shatter =
          !fail && GameEngine.checkGlassBreak(rawSPL, s.systemStats).glassBroke;

        willFailRef.current = fail;
        willShatterRef.current = shatter;
        failureCueFiredRef.current = false;
        shatterCueFiredRef.current = false;

        spatialAudio.playSfx('go');
        spatialAudio.startCompetitionBurp(
          rawSPL,
          s.testFrequencyHz,
          5200,
          fail,
          shatter
        );
      } else if (stage === 'idle' || stage === 'results') {
        spatialAudio.stopCompetitionBurp();
      }
    }

    // Advance active competition timeline
    if (stage === 'staging') {
      stageElapsedRef.current += dt;
      if (stageElapsedRef.current >= 1.5) {
        s.setCompetitionStage('countdown');
      }
    } else if (stage === 'countdown') {
      stageElapsedRef.current += dt;
      const elapsed = stageElapsedRef.current;

      if (elapsed >= 3.0) {
        s.setCompetitionCountdown(0);
        s.setCompetitionStage('burp');
      } else if (elapsed >= 2.0 && countdownStepRef.current > 1) {
        countdownStepRef.current = 1;
        s.setCompetitionCountdown(1);
        spatialAudio.playSfx('beep');
      } else if (elapsed >= 1.0 && countdownStepRef.current > 2) {
        countdownStepRef.current = 2;
        s.setCompetitionCountdown(2);
        spatialAudio.playSfx('beep');
      }
    } else if (stage === 'burp') {
      stageElapsedRef.current += dt;
      const progress = Math.min(1, stageElapsedRef.current / 5.2);

      // Throttle Zustand progress updates to ~25Hz so Quest 3 stays locked at 90Hz
      progressSyncTimerRef.current += dt;
      if (progressSyncTimerRef.current >= 0.04 || progress >= 1) {
        progressSyncTimerRef.current = 0;
        s.setCompetitionProgress(progress);
      }

      if (willFailRef.current && progress >= 0.65 && !failureCueFiredRef.current) {
        failureCueFiredRef.current = true;
        spatialAudio.playSfx('overload');
        s.showToast('ELECTRICAL OVERLOAD! Amplifiers hit protect mode!');
      }

      if (willShatterRef.current && progress >= 0.72 && !shatterCueFiredRef.current) {
        shatterCueFiredRef.current = true;
        s.triggerGlassShatter();
        spatialAudio.playSfx('shatter');
        s.showToast('WINDSHIELD SHATTERED! LEGENDARY SPL PRESSURE!');
      }

      if (stageElapsedRef.current >= 5.2) {
        spatialAudio.stopCompetitionBurp();
        s.completeCompetition();

        const completed = useSimStore.getState().lastCompetitionResult;
        if (completed && !completed.failure) {
          if (completed.rank === 1) {
            spatialAudio.playSfx('win');
            spatialAudio.playSfx('crowd');
          } else {
            spatialAudio.playSfx('crowd');
          }
        }
      }
    }

    // Tick spatial audio & update live telemetry every frame
    const isBurp = stage === 'burp';
    let effectiveSPL = s.systemStats.estimatedSPL;
    if (isBurp) {
      const progress = Math.min(1, stageElapsedRef.current / 5.2);
      const peakSPL =
        willFailRef.current && s.competitionFailure?.splAtFailure
          ? s.competitionFailure.splAtFailure
          : s.systemStats.estimatedSPL;
      effectiveSPL =
        willFailRef.current && progress > 0.65
          ? peakSPL * Math.max(0.45, 1 - (progress - 0.65) * 1.4)
          : Math.max(72, peakSPL * (0.72 + 0.28 * Math.pow(progress, 0.5)));
    }

    spatialAudio.tick(dt, effectiveSPL, s.systemStats.simulatedVoltage, isBurp);
  });

  return null;
}

function SceneLightingAndEnvironment() {
  const venueMode = useSimStore((s) => s.venueMode);
  const xrMode = useSimStore((s) => s.xrMode);
  const isAR = xrMode === 'ar';

  return (
    <>
      {!isAR && (
        <>
          <color
            attach="background"
            args={[venueMode === 'arena' ? '#04060d' : '#080c14']}
          />
          <fog
            attach="fog"
            args={[venueMode === 'arena' ? '#04060d' : '#080c14', 18, 52]}
          />
        </>
      )}

      {/* Procedural studio lightformers for AR Passthrough (Garage/Arena provide their own tailored IBL) */}
      {isAR && (
        <Environment resolution={256} frames={1}>
          <Lightformer
            form="rect"
            intensity={2.4}
            position={[0, 7, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[10, 3.2, 1]}
            color="#e0f2fe"
          />
          <Lightformer
            form="rect"
            intensity={1.5}
            position={[-7, 3.5, 2]}
            rotation={[0, Math.PI / 2, 0]}
            scale={[8, 2.2, 1]}
            color="#38bdf8"
          />
          <Lightformer
            form="rect"
            intensity={1.4}
            position={[7, 3.5, -2]}
            rotation={[0, -Math.PI / 2, 0]}
            scale={[8, 2.2, 1]}
            color="#fbbf24"
          />
        </Environment>
      )}

      <hemisphereLight
        args={[
          venueMode === 'arena' ? '#93c5fd' : '#e2e8f0',
          '#1e293b',
          isAR ? 1.15 : venueMode === 'arena' ? 0.85 : 1.05,
        ]}
      />

      <directionalLight
        position={[5.5, 9.5, 6.5]}
        intensity={isAR ? 2.1 : venueMode === 'arena' ? 1.85 : 2.25}
        color="#f8fafc"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={1}
        shadow-camera-far={30}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
        shadow-bias={-0.0004}
      />

      {/* Trunk & side showcase fill lights so clearcoat curves & subwoofers gleam */}
      <directionalLight
        position={[-5.5, 4.5, 6.5]}
        intensity={1.15}
        color="#7dd3fc"
      />
      <pointLight
        position={[0, 1.95, 2.2]}
        intensity={2.4}
        distance={6.5}
        decay={2}
        color="#e0f2fe"
      />

      {/* Transparent floor shadow catcher when in Meta Quest 3 Mixed Reality Passthrough */}
      {isAR && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]} receiveShadow>
          <planeGeometry args={[12, 12]} />
          <shadowMaterial transparent opacity={0.38} />
        </mesh>
      )}
    </>
  );
}

function SceneWorld() {
  const venueMode = useSimStore((s) => s.venueMode);
  const xrMode = useSimStore((s) => s.xrMode);
  const isAR = xrMode === 'ar';

  return (
    <>
      <SceneLightingAndEnvironment />

      {/* Hide opaque walls/floor in Quest 3 AR Passthrough so the car sits in the user's real room */}
      {!isAR && venueMode === 'garage' && <GarageEnvironment3D />}
      {!isAR && venueMode === 'arena' && <CompetitionArena3D />}

      <Vehicle3D />
      <CompetitionVFX />
      <XRControllerRig />
      <SpatialUIPanel3D />
      <DesktopCameraController />
      <CompetitionDirector />
    </>
  );
}

export function SceneCanvas() {
  return (
    <div className="fixed inset-0 w-full h-full select-none">
      <Canvas
        shadows
        dpr={[1, 2]}
        gl={{
          antialias: true,
          alpha: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.15,
        }}
        camera={{ position: [4.2, 2.1, 4.8], fov: 48, near: 0.1, far: 140 }}
        onPointerDown={() => {
          spatialAudio.unlock();
        }}
      >
        <XR store={xrStore}>
          <Suspense fallback={null}>
            <SceneWorld />
          </Suspense>
        </XR>
      </Canvas>
    </div>
  );
}
