import * as THREE from 'three';

export interface ProceduralTextures {
  carbonBump: THREE.CanvasTexture;
  brushedMetal: THREE.CanvasTexture;
  carpetMap: THREE.CanvasTexture;
  asphaltMap: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  foilBump: THREE.CanvasTexture;
  tireTread: THREE.CanvasTexture;
  crackedGlass: THREE.CanvasTexture;
}

let cachedTextures: ProceduralTextures | null = null;

function createCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to acquire 2D canvas context for procedural textures');
  }
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColorMap: boolean
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  if (isColorMap) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/** Deterministic PRNG so textures look crisp & identical across runs */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 256x256 2x2 diagonal carbon fiber twill weave bump map */
function buildCarbonBump(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size);
  ctx.fillStyle = '#1d1f24';
  ctx.fillRect(0, 0, size, size);

  const cell = 16;
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const phase = ((x / cell) + (y / cell)) % 4;
      const isWarp = phase < 2;

      const grad = isWarp
        ? ctx.createLinearGradient(x, y, x + cell, y)
        : ctx.createLinearGradient(x, y, x, y + cell);

      if (isWarp) {
        grad.addColorStop(0, '#2c303a');
        grad.addColorStop(0.5, '#b8c0d0');
        grad.addColorStop(1, '#262a33');
      } else {
        grad.addColorStop(0, '#181a20');
        grad.addColorStop(0.5, '#687182');
        grad.addColorStop(1, '#14161b');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
    }
  }

  return finalizeTexture(canvas, 4, 4, false);
}

/** 256x256 directional brushed anodized aluminum streaks */
function buildBrushedMetal(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size);
  const rand = mulberry32(4201);

  ctx.fillStyle = '#aeb6c2';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 900; i++) {
    const y = Math.floor(rand() * size);
    const x = Math.floor(rand() * size);
    const len = 30 + rand() * 140;
    const shade = 140 + Math.floor(rand() * 95);
    const alpha = 0.08 + rand() * 0.22;
    ctx.fillStyle = `rgba(${shade}, ${shade + 4}, ${Math.min(255, shade + 10)}, ${alpha})`;
    ctx.fillRect(x, y, len, 1);
    if (x + len > size) {
      ctx.fillRect(0, y, (x + len) - size, 1);
    }
  }

  return finalizeTexture(canvas, 2, 2, true);
}

/** 256x256 dark charcoal acoustic trunk & enclosure carpet felt */
function buildCarpetMap(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size);
  const rand = mulberry32(1337);

  ctx.fillStyle = '#20232a';
  ctx.fillRect(0, 0, size, size);

  const img = ctx.getImageData(0, 0, size, size);
  const data = img.data;
  for (let i = 0; i < data.length; i += 4) {
    const grain = (rand() - 0.5) * 28;
    const fiber = rand() > 0.94 ? 14 : 0;
    data[i] = Math.max(8, Math.min(80, 32 + grain + fiber));
    data[i + 1] = Math.max(9, Math.min(84, 35 + grain + fiber));
    data[i + 2] = Math.max(12, Math.min(92, 42 + grain + fiber));
    data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  // Subtle woven nap strokes
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 320; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 10, y + (rand() - 0.5) * 10);
    ctx.stroke();
  }

  return finalizeTexture(canvas, 4, 4, true);
}

/** 512x512 dark competition lane asphalt albedo + matching roughness map */
function buildAsphaltMaps(): { map: THREE.CanvasTexture; roughness: THREE.CanvasTexture } {
  const size = 512;
  const [cColor, ctxC] = createCanvas(size);
  const [cRough, ctxR] = createCanvas(size);
  const rand = mulberry32(9001);

  ctxC.fillStyle = '#1a1d22';
  ctxC.fillRect(0, 0, size, size);
  ctxR.fillStyle = '#c8c8c8';
  ctxR.fillRect(0, 0, size, size);

  const imgC = ctxC.getImageData(0, 0, size, size);
  const imgR = ctxR.getImageData(0, 0, size, size);
  const dC = imgC.data;
  const dR = imgR.data;

  for (let i = 0; i < dC.length; i += 4) {
    const n = rand();
    const pebble = n > 0.96 ? 34 : n < 0.08 ? -10 : (n - 0.5) * 18;
    dC[i] = Math.max(10, Math.min(95, 27 + pebble));
    dC[i + 1] = Math.max(11, Math.min(98, 30 + pebble));
    dC[i + 2] = Math.max(14, Math.min(106, 35 + pebble));
    dC[i + 3] = 255;

    const rVal = Math.max(115, Math.min(245, 200 - pebble * 1.6));
    dR[i] = rVal;
    dR[i + 1] = rVal;
    dR[i + 2] = rVal;
    dR[i + 3] = 255;
  }

  ctxC.putImageData(imgC, 0, 0);
  ctxR.putImageData(imgR, 0, 0);

  // Subtle oil/tire sheen blotches in roughness map
  for (let i = 0; i < 24; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 24 + rand() * 52;
    const grad = ctxR.createRadialGradient(x, y, 2, x, y, rad);
    grad.addColorStop(0, 'rgba(95, 95, 95, 0.35)');
    grad.addColorStop(1, 'rgba(95, 95, 95, 0)');
    ctxR.fillStyle = grad;
    ctxR.beginPath();
    ctxR.arc(x, y, rad, 0, Math.PI * 2);
    ctxR.fill();
  }

  return {
    map: finalizeTexture(cColor, 8, 8, true),
    roughness: finalizeTexture(cRough, 8, 8, false),
  };
}

/** 256x256 diamond-embossed butyl sound-deadening foil bump map */
function buildFoilBump(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size);

  ctx.fillStyle = '#606060';
  ctx.fillRect(0, 0, size, size);

  const step = 32;
  ctx.lineWidth = 3;

  for (let y = -step; y < size + step; y += step) {
    for (let x = -step; x < size + step; x += step) {
      // Embossed diamond bevel
      ctx.beginPath();
      ctx.moveTo(x + step / 2, y + 3);
      ctx.lineTo(x + step - 3, y + step / 2);
      ctx.lineTo(x + step / 2, y + step - 3);
      ctx.lineTo(x + 3, y + step / 2);
      ctx.closePath();

      const grad = ctx.createLinearGradient(x, y, x + step, y + step);
      grad.addColorStop(0, '#ededed');
      grad.addColorStop(0.5, '#9e9e9e');
      grad.addColorStop(1, '#3a3a3a');
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.strokeStyle = '#242424';
      ctx.stroke();
    }
  }

  return finalizeTexture(canvas, 3, 3, false);
}

/** 256x256 directional performance tire tread bump map */
function buildTireTread(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size);

  ctx.fillStyle = '#c8c8c8';
  ctx.fillRect(0, 0, size, size);

  // Circumferential drainage grooves
  ctx.fillStyle = '#181818';
  ctx.fillRect(size * 0.28, 0, 12, size);
  ctx.fillRect(size * 0.48, 0, 10, size);
  ctx.fillRect(size * 0.68, 0, 12, size);

  // Angled shoulder sipes
  ctx.strokeStyle = '#1e1e1e';
  ctx.lineWidth = 7;
  const pitch = 24;
  for (let y = -pitch; y < size + pitch; y += pitch) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size * 0.27, y + 14);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(size, y);
    ctx.lineTo(size * 0.73, y + 14);
    ctx.stroke();

    // Inner chevron ribs
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(size * 0.34, y + 4);
    ctx.lineTo(size * 0.47, y + 13);
    ctx.moveTo(size * 0.66, y + 4);
    ctx.lineTo(size * 0.53, y + 13);
    ctx.stroke();
    ctx.lineWidth = 7;
  }

  return finalizeTexture(canvas, 1, 6, false);
}

/** 512x512 spiderweb tempered glass shatter pattern (used when glass breaks at 115+ dB) */
function buildCrackedGlass(): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createCanvas(size);
  const rand = mulberry32(7777);

  ctx.clearRect(0, 0, size, size);
  // Frosted tempered haze
  ctx.fillStyle = 'rgba(205, 232, 255, 0.28)';
  ctx.fillRect(0, 0, size, size);

  const cx = size * 0.56;
  const cy = size * 0.46;

  // Radial fracture rays
  const rays = 32;
  for (let i = 0; i < rays; i++) {
    const baseAngle = (i / rays) * Math.PI * 2 + (rand() - 0.5) * 0.14;
    let px = cx;
    let py = cy;
    ctx.beginPath();
    ctx.moveTo(px, py);
    for (let step = 0; step < 9; step++) {
      const dist = 20 + rand() * 38;
      const angle = baseAngle + (rand() - 0.5) * 0.22;
      px += Math.cos(angle) * dist;
      py += Math.sin(angle) * dist;
      ctx.lineTo(px, py);
    }
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(255, 255, 255, 0.95)' : 'rgba(215, 240, 255, 0.75)';
    ctx.lineWidth = i % 3 === 0 ? 2.4 : 1.3;
    ctx.stroke();
  }

  // Concentric spiderweb rings
  for (let ring = 1; ring <= 8; ring++) {
    const r = ring * 30;
    ctx.beginPath();
    const segs = 28;
    for (let s = 0; s <= segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const jitter = r + (rand() - 0.5) * 14;
      const x = cx + Math.cos(a) * jitter;
      const y = cy + Math.sin(a) * jitter;
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(235, 248, 255, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  // Bright impact core
  const core = ctx.createRadialGradient(cx, cy, 2, cx, cy, 48);
  core.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  core.addColorStop(0.5, 'rgba(210, 240, 255, 0.5)');
  core.addColorStop(1, 'rgba(210, 240, 255, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(cx, cy, 48, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Returns singleton cached procedural PBR CanvasTextures (~6MB total GPU memory,
 * safe for Meta Quest 3 90Hz WebXR).
 */
export function getProceduralTextures(): ProceduralTextures {
  if (cachedTextures) return cachedTextures;

  const asphalt = buildAsphaltMaps();
  cachedTextures = {
    carbonBump: buildCarbonBump(),
    brushedMetal: buildBrushedMetal(),
    carpetMap: buildCarpetMap(),
    asphaltMap: asphalt.map,
    asphaltRoughness: asphalt.roughness,
    foilBump: buildFoilBump(),
    tireTread: buildTireTread(),
    crackedGlass: buildCrackedGlass(),
  };

  return cachedTextures;
}

/** Explicitly dispose all singleton procedural textures if tearing down WebGL context. */
export function disposeProceduralTextures(): void {
  if (!cachedTextures) return;
  Object.values(cachedTextures).forEach((tex) => tex.dispose());
  cachedTextures = null;
}
