import * as THREE from 'three';

const cutoutCache = new Map<string, THREE.CanvasTexture>();
const pendingLoads = new Map<string, Promise<THREE.CanvasTexture | null>>();

/**
 * Loads a product photo and removes its outer white/light uniform background
 * using an edge-connected flood-fill so white parts INSIDE the product stay intact!
 * Returns a transparent 2.5D cutout CanvasTexture ready for Three.js.
 */
export function loadCutoutTexture(url: string): Promise<THREE.CanvasTexture | null> {
  if (!url) return Promise.resolve(null);
  const existing = cutoutCache.get(url);
  if (existing) return Promise.resolve(existing);

  const pending = pendingLoads.get(url);
  if (pending) return pending;

  const promise = new Promise<THREE.CanvasTexture | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true })!;

        // Draw centered with 8px padding so flood-fill can always reach around edges
        const pad = 8;
        const drawSize = size - pad * 2;
        const scale = Math.min(drawSize / img.width, drawSize / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        const ox = (size - w) / 2;
        const oy = (size - h) / 2;
        ctx.clearRect(0, 0, size, size);
        ctx.drawImage(img, ox, oy, w, h);

        const imgData = ctx.getImageData(0, 0, size, size);
        const data = imgData.data;

        // Sample corner pixel of the actual drawn image to detect background color
        const sx = Math.max(0, Math.floor(ox + 2));
        const sy = Math.max(0, Math.floor(oy + 2));
        const sIdx = (sy * size + sx) * 4;
        const bgR = data[sIdx];
        const bgG = data[sIdx + 1];
        const bgB = data[sIdx + 2];
        const bgA = data[sIdx + 3];

        // Only run background cutout if the source image has an opaque light/neutral background
        const isLightBg =
          bgA > 200 &&
          bgR > 210 &&
          bgG > 210 &&
          bgB > 210 &&
          Math.max(bgR, bgG, bgB) - Math.min(bgR, bgG, bgB) < 28;

        if (isLightBg) {
          const total = size * size;
          const visited = new Uint8Array(total);
          const removed = new Uint8Array(total);
          const queue = new Int32Array(total);
          let head = 0;
          let tail = 0;

          const isBgLike = (p: number): boolean => {
            const i = p * 4;
            const a = data[i + 3];
            if (a < 20) return true;
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            const dist = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);
            const chroma = Math.max(r, g, b) - Math.min(r, g, b);
            return dist < 76 && chroma < 30 && r > 195 && g > 195 && b > 195;
          };

          const enqueue = (p: number) => {
            if (!visited[p]) {
              visited[p] = 1;
              queue[tail++] = p;
            }
          };

          // Seed from all 4 outer border edges
          for (let x = 0; x < size; x++) {
            enqueue(x);
            enqueue((size - 1) * size + x);
          }
          for (let y = 0; y < size; y++) {
            enqueue(y * size);
            enqueue(y * size + (size - 1));
          }

          while (head < tail) {
            const p = queue[head++];
            if (!isBgLike(p)) continue;
            removed[p] = 1;
            data[p * 4 + 3] = 0;

            const x = p % size;
            const y = (p - x) / size;
            if (x > 0) enqueue(p - 1);
            if (x < size - 1) enqueue(p + 1);
            if (y > 0) enqueue(p - size);
            if (y < size - 1) enqueue(p + size);
          }

          // Soft 1-pixel anti-alias feathering along the cutout contour
          for (let y = 1; y < size - 1; y++) {
            for (let x = 1; x < size - 1; x++) {
              const p = y * size + x;
              if (removed[p]) continue;
              const touchesBg =
                removed[p - 1] || removed[p + 1] || removed[p - size] || removed[p + size];
              if (touchesBg) {
                const i = p * 4;
                const lum = (data[i] + data[i + 1] + data[i + 2]) / 3;
                if (lum > 185) {
                  data[i + 3] = Math.min(data[i + 3], 115);
                }
              }
            }
          }

          ctx.putImageData(imgData, 0, 0);
        }

        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;
        cutoutCache.set(url, tex);
        pendingLoads.delete(url);
        resolve(tex);
      } catch {
        pendingLoads.delete(url);
        resolve(null);
      }
    };
    img.onerror = () => {
      pendingLoads.delete(url);
      resolve(null);
    };
    img.src = url;
  });

  pendingLoads.set(url, promise);
  return promise;
}
