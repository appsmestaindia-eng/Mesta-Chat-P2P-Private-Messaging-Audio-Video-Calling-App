import * as maplibregl from 'maplibre-gl';
import workerSource from 'maplibre-gl/dist/maplibre-gl-worker.mjs?raw';

/**
 * MapLibre v6 spawns its worker from a separate file. Two things break that in
 * production:
 *
 *  1. Vite pre-bundles the library into `.vite/deps`, where the sibling worker
 *     file does not exist, so the request 404s.
 *  2. Even once the file is emitted as an asset, the host serves `.mjs` as
 *     `application/octet-stream`. Chrome and Android WebView enforce strict MIME
 *     checking for module scripts and refuse to execute it, so the worker never
 *     starts and the style is never parsed.
 *
 * The worker source is self-contained — no imports, no exports — so it is
 * inlined here and handed to MapLibre as a blob with an explicit JavaScript MIME
 * type. That takes the network fetch and the host's MIME configuration out of
 * the picture entirely.
 */
const workerBlob = new Blob([workerSource], { type: 'text/javascript' });
maplibregl.setWorkerUrl(URL.createObjectURL(workerBlob));

export default maplibregl;
