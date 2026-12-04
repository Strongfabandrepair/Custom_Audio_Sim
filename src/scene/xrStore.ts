import { createXRStore } from '@react-three/xr';
import { spatialAudio } from '../audio/spatialAudioEngine';
import { useSimStore } from '../store/useSimStore';

/**
 * Shared WebXR store configured for Meta Quest 3:
 * - Full controller + hand tracking with ray, grab, touch, and teleport pointers
 * - High refresh rate request (90Hz / 120Hz on Quest 3)
 * - No desktop emulator hijacking
 */
export const xrStore = createXRStore({
  hand: { teleportPointer: true },
  controller: { teleportPointer: true },
  emulate: false,
  offerSession: false,
  frameRate: 'high',
});

/**
 * Synchronous check for WebXR API availability in the current browser.
 */
export function isWebXRSupported(): boolean {
  return typeof navigator !== 'undefined' && 'xr' in navigator && Boolean(navigator.xr);
}

/**
 * Async check for a specific WebXR session mode ('immersive-vr' or 'immersive-ar').
 */
export async function isXRModeSupported(
  mode: 'immersive-vr' | 'immersive-ar'
): Promise<boolean> {
  if (!isWebXRSupported() || !navigator.xr) return false;
  try {
    return await navigator.xr.isSessionSupported(mode);
  } catch {
    return false;
  }
}

/**
 * Enters Meta Quest 3 Immersive VR mode safely.
 */
export async function enterQuestVR(): Promise<boolean> {
  spatialAudio.unlock();

  if (!isWebXRSupported()) {
    useSimStore
      .getState()
      .showToast('WebXR VR not detected — open this URL in Meta Quest 3 Browser over HTTPS.');
    return false;
  }

  try {
    const supported = await isXRModeSupported('immersive-vr');
    if (!supported) {
      useSimStore
        .getState()
        .showToast('Immersive VR headset not connected. Connect Quest 3 or open in Quest Browser.');
      return false;
    }

    const session = await xrStore.enterVR();
    if (!session) {
      useSimStore.getState().showToast('Could not start VR session — check Quest WebXR permissions.');
      return false;
    }
    return true;
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'VR session request declined';
    useSimStore.getState().showToast(`VR unavailable: ${reason}`);
    return false;
  }
}

/**
 * Enters Meta Quest 3 Mixed Reality Passthrough AR mode safely.
 */
export async function enterQuestAR(): Promise<boolean> {
  spatialAudio.unlock();

  if (!isWebXRSupported()) {
    useSimStore
      .getState()
      .showToast('Mixed Reality Passthrough requires Meta Quest 3 Browser over HTTPS.');
    return false;
  }

  try {
    const supported = await isXRModeSupported('immersive-ar');
    if (!supported) {
      useSimStore
        .getState()
        .showToast('Passthrough AR not supported on this browser — try VR mode or Meta Quest 3.');
      return false;
    }

    const session = await xrStore.enterAR();
    if (!session) {
      useSimStore
        .getState()
        .showToast('Could not start Mixed Reality Passthrough session.');
      return false;
    }
    return true;
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'AR session request declined';
    useSimStore.getState().showToast(`Passthrough AR unavailable: ${reason}`);
    return false;
  }
}
