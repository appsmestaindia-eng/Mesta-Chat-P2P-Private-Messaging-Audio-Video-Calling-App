import * as maplibregl from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

/**
 * MapLibre v6 spawns its worker from
 * `new URL('./maplibre-gl-worker.mjs', import.meta.url)`.
 *
 * Vite pre-bundles the library into `node_modules/.vite/deps`, where that
 * sibling file does not exist, so the worker request 404s. The worker is what
 * parses the style and builds tiles, so without it the canvas stays blank —
 * while the marker and the zoom control, which are plain absolutely-positioned
 * DOM, still render. That is the blank-map symptom.
 *
 * Pointing MapLibre at the emitted asset fixes it in dev and in the build.
 */
maplibregl.setWorkerUrl(workerUrl);

export default maplibregl;
