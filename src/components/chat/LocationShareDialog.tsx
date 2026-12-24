import { useEffect, useRef, useState } from 'react';
import maplibregl from '@/lib/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  LIVE_DURATIONS,
  MAP_STYLE_URL,
  writeLiveSession,
  describeGeolocationError,
  getCurrentPosition,
  type LocationPayload,
} from '@/lib/location';
import { Loader2, Locate, MapPin, Radio, Search, X } from 'lucide-react';
import { toast } from 'sonner';

interface LocationShareDialogProps {
  conversationId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Resolves with the id of the message that was created. */
  onShare: (payload: LocationPayload) => Promise<string | null>;
}

type Tab = 'current' | 'manual' | 'live';

interface PlaceResult {
  id: string;
  label: string;
  lat: number;
  lng: number;
}

interface PhotonFeature {
  geometry: { coordinates: [number, number] };
  properties: {
    osm_id?: number;
    name?: string;
    street?: string;
    city?: string;
    country?: string;
  };
}

/** Photon is an OpenStreetMap geocoder built for type-ahead; no key required. */
const PHOTON_URL = 'https://photon.komoot.io/api/';

const DEFAULT_CENTER: [number, number] = [77.5946, 12.9716]; // Bengaluru default fallback
const DEFAULT_ZOOM = 14;

export function LocationShareDialog({
  conversationId,
  open,
  onOpenChange,
  onShare,
}: LocationShareDialogProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);

  const [tab, setTab] = useState<Tab>('current');
  const [loadingGps, setLoadingGps] = useState(false);
  const [sending, setSending] = useState(false);
  const [gpsPoint, setGpsPoint] = useState<{ lat: number; lng: number; accuracy?: number } | null>(null);
  const [manualPoint, setManualPoint] = useState<{ lat: number; lng: number }>({
    lat: DEFAULT_CENTER[1],
    lng: DEFAULT_CENTER[0],
  });
  const [placeName, setPlaceName] = useState('');
  const [liveMinutes, setLiveMinutes] = useState<number>(15);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [mapAttempt, setMapAttempt] = useState(0);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  // Initialise the MapLibre map when the dialog opens.
  useEffect(() => {
    if (!open) {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
      }
      setMapReady(false);
      setMapError(null);
      return;
    }

    let cancelled = false;
    let raf = 0;
    let observer: ResizeObserver | null = null;

    // MapLibre measures its canvas exactly once, in the constructor. Inside a
    // Radix dialog the container is still 0x0 while the open animation runs, so
    // building the map on a fixed timeout produced a zero-sized canvas: the
    // marker and the zoom control (plain DOM, absolutely positioned) showed,
    // while the map itself stayed blank. Wait for a real box instead of
    // guessing a delay.
    const start = () => {
      const container = mapContainerRef.current;
      if (cancelled || !container || mapRef.current) return;
      if (container.clientWidth === 0 || container.clientHeight === 0) {
        raf = requestAnimationFrame(start);
        return;
      }

      const map = new maplibregl.Map({
        container,
        style: MAP_STYLE_URL,
        center: DEFAULT_CENTER,
        zoom: DEFAULT_ZOOM,
        attributionControl: false,
      });
      mapRef.current = map;

      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

      // A CSS variable cannot be used here: the marker colour is written to an
      // SVG fill attribute, where var() does not resolve.
      const marker = new maplibregl.Marker({ color: '#5a61ab', draggable: true })
        .setLngLat(DEFAULT_CENTER)
        .addTo(map);
      markerRef.current = marker;

      marker.on('dragend', () => {
        const lngLat = marker.getLngLat();
        setManualPoint({ lat: lngLat.lat, lng: lngLat.lng });
      });

      map.on('click', (e: maplibregl.MapMouseEvent) => {
        marker.setLngLat(e.lngLat);
        setManualPoint({ lat: e.lngLat.lat, lng: e.lngLat.lng });
      });

      map.on('load', () => {
        if (cancelled) return;
        // The dialog may have finished animating after the map was built.
        map.resize();
        setMapReady(true);
        setMapError(null);
        console.info('[map] style loaded, layers:', map.getStyle()?.layers?.length ?? 0);
      });

      map.on('error', (e) => {
        if (cancelled) return;
        const err = (e as unknown as { error?: Error }).error;
        const message = err?.message ?? 'Map tiles could not be loaded.';
        // Log every failure with its full detail. On a device this is the only
        // way to see what actually broke, via `adb logcat` or remote debugging.
        console.error('[map] maplibre error:', message, err);
        // A missing glyph or sprite is noisy and non-fatal; only surface a
        // failure that stops the map from rendering at all.
        if (/glyph|sprite/i.test(message)) return;
        setMapError(message);
      });

      // Rotation, the on-screen keyboard and a desktop resize all change the
      // container after the map exists; without this the canvas keeps its
      // first size and the map looks cropped or blank.
      observer = new ResizeObserver(() => map.resize());
      observer.observe(container);

      // Try acquiring current GPS immediately on open.
      void acquireCurrentGps(map, marker);
    };

    raf = requestAnimationFrame(start);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      observer?.disconnect();
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
      }
    };
  }, [open, mapAttempt]);

  // When switching tabs, position the marker appropriately.
  const handleTabChange = (nextTab: Tab) => {
    setTab(nextTab);
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker) return;

    if (nextTab === 'current' || nextTab === 'live') {
      marker.setDraggable(false);
      if (gpsPoint) {
        marker.setLngLat([gpsPoint.lng, gpsPoint.lat]);
        map.flyTo({ center: [gpsPoint.lng, gpsPoint.lat], zoom: 15 });
      } else {
        void acquireCurrentGps(map, marker);
      }
    } else {
      marker.setDraggable(true);
      marker.setLngLat([manualPoint.lng, manualPoint.lat]);
    }
  };

  const acquireCurrentGps = async (
    mapInstance = mapRef.current,
    markerInstance = markerRef.current,
  ) => {
    setLoadingGps(true);
    try {
      const pos = await getCurrentPosition(10_000);
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      const accuracy = pos.coords.accuracy;
      setGpsPoint({ lat, lng, accuracy });
      setManualPoint({ lat, lng });

      if (mapInstance && markerInstance) {
        markerInstance.setLngLat([lng, lat]);
        mapInstance.flyTo({ center: [lng, lat], zoom: 15 });
      }
    } catch (err) {
      toast.error(describeGeolocationError(err));
    } finally {
      setLoadingGps(false);
    }
  };

  // Place search. Debounced so typing does not fire a request per keystroke.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) {
      setResults([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `${PHOTON_URL}?q=${encodeURIComponent(q)}&limit=6&lang=en`,
        );
        if (!res.ok) throw new Error(`Place search failed (${res.status})`);
        const data = (await res.json()) as { features?: PhotonFeature[] };
        if (cancelled) return;
        setResults(
          (data.features ?? []).map((f) => {
            const [lng, lat] = f.geometry.coordinates;
            const label =
              [f.properties.name, f.properties.street, f.properties.city, f.properties.country]
                .filter(Boolean)
                .join(', ') || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
            return {
              id: `${f.properties.osm_id ?? 'x'}-${lng}-${lat}`,
              label,
              lat,
              lng,
            };
          }),
        );
      } catch (err) {
        if (cancelled) return;
        console.error('[map] place search failed:', err);
        setResults([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  const pickPlace = (place: PlaceResult) => {
    setManualPoint({ lat: place.lat, lng: place.lng });
    setPlaceName(place.label.split(',')[0] ?? '');
    setQuery(place.label);
    setSearchOpen(false);
    setTab('manual');
    const map = mapRef.current;
    const marker = markerRef.current;
    if (map && marker) {
      marker.setDraggable(true);
      marker.setLngLat([place.lng, place.lat]);
      map.flyTo({ center: [place.lng, place.lat], zoom: 16 });
    }
  };

  const handleSend = async () => {
    setSending(true);
    try {
      if (tab === 'current') {
        const target = gpsPoint ?? manualPoint;
        await onShare({
          lat: target.lat,
          lng: target.lng,
          accuracy: gpsPoint?.accuracy,
          name: placeName.trim() || undefined,
        });
      } else if (tab === 'manual') {
        await onShare({
          lat: manualPoint.lat,
          lng: manualPoint.lng,
          name: placeName.trim() || undefined,
        });
      } else if (tab === 'live') {
        // Live location requires a GPS fix. If not acquired yet, try now.
        let pt = gpsPoint;
        if (!pt) {
          try {
            const pos = await getCurrentPosition(8_000);
            pt = {
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              accuracy: pos.coords.accuracy,
            };
            setGpsPoint(pt);
          } catch (err) {
            toast.error(describeGeolocationError(err));
            return;
          }
        }
        const liveId = (typeof crypto !== 'undefined' && crypto.randomUUID)
          ? crypto.randomUUID()
          : `live-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
        const liveUntil = new Date(Date.now() + liveMinutes * 60_000).toISOString();
        const messageId = await onShare({
          lat: pt.lat,
          lng: pt.lng,
          accuracy: pt.accuracy,
          name: placeName.trim() || undefined,
          liveId,
          liveUntil,
        });
        // Register the session so the broadcaster keeps rewriting this one
        // message until the deadline, and so a reload can resume it.
        if (messageId) {
          writeLiveSession(conversationId, {
            liveId,
            liveUntil,
            name: placeName.trim() || undefined,
            messageId,
          });
        }
      }
      onOpenChange(false);
    } catch (err) {
      const msg = (err as Error)?.message || 'Could not share location.';
      toast.error(msg);
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-xl p-0 overflow-hidden flex flex-col max-h-[90dvh]">
        <DialogHeader className="p-4 pb-2 border-b border-border">
          <DialogTitle className="flex items-center gap-2 text-base md:text-lg">
            <MapPin className="h-5 w-5 text-primary shrink-0" />
            Share Location
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            End-to-end encrypted. Coordinates are decrypted only on recipient devices.
          </DialogDescription>
        </DialogHeader>

        {/* Tab switcher */}
        <div className="flex border-b border-border bg-muted/40 p-1 text-xs md:text-sm font-medium">
          <button
            type="button"
            onClick={() => handleTabChange('current')}
            className={`flex-1 py-1.5 px-2 rounded transition-colors text-center ${
              tab === 'current'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Current
          </button>
          <button
            type="button"
            onClick={() => handleTabChange('manual')}
            className={`flex-1 py-1.5 px-2 rounded transition-colors text-center ${
              tab === 'manual'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Choose on Map
          </button>
          <button
            type="button"
            onClick={() => handleTabChange('live')}
            className={`flex-1 py-1.5 px-2 rounded transition-colors text-center flex items-center justify-center gap-1 ${
              tab === 'live'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Radio className="h-3.5 w-3.5 text-primary" />
            Share Live
          </button>
        </div>

        {/* Map view */}
        <div className="relative border-b border-border p-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSearchOpen(true);
              }}
              onFocus={() => setSearchOpen(true)}
              placeholder="Search for a place or address"
              className="h-9 pl-8 pr-8 text-xs md:text-sm"
              aria-label="Search for a place or address"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setResults([]);
                  setSearchOpen(false);
                }}
                className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:bg-muted"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          {searchOpen && (searching || results.length > 0) && (
            <ul className="absolute inset-x-2 top-full z-30 mt-1 max-h-56 overflow-y-auto rounded-md border border-border bg-popover shadow-lg">
              {searching && (
                <li className="flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Searching…
                </li>
              )}
              {!searching &&
                results.map((place) => (
                  <li key={place.id}>
                    <button
                      type="button"
                      onClick={() => pickPlace(place)}
                      className="flex w-full items-start gap-2 px-3 py-2 text-left text-xs hover:bg-muted/60"
                    >
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                      <span className="min-w-0 flex-1 break-words">{place.label}</span>
                    </button>
                  </li>
                ))}
            </ul>
          )}
        </div>

        <div className="relative w-full h-64 md:h-72 bg-muted shrink-0">
          <div ref={mapContainerRef} className="absolute inset-0 w-full h-full" />
          {!mapReady && !mapError && (
            <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-muted text-xs text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
              Loading map…
            </div>
          )}
          {mapError && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-muted px-4 text-center text-xs text-muted-foreground">
              <MapPin className="h-5 w-5 text-destructive" />
              <p>The map could not be loaded.</p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setMapAttempt((n) => n + 1)}
              >
                Retry
              </Button>
            </div>
          )}
          <Button
            type="button"
            size="icon"
            variant="secondary"
            onClick={() => void acquireCurrentGps()}
            disabled={loadingGps}
            className="absolute bottom-3 right-3 shadow-md h-9 w-9 rounded-full bg-background/95 hover:bg-background z-10"
            aria-label="Locate me"
          >
            {loadingGps ? (
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
            ) : (
              <Locate className="h-4 w-4 text-foreground" />
            )}
          </Button>
          {tab === 'manual' && (
            <div className="absolute top-2 left-2 bg-background/90 backdrop-blur px-2.5 py-1 rounded text-[11px] text-muted-foreground shadow pointer-events-none z-10">
              Drag marker or tap map to position
            </div>
          )}
        </div>

        {/* Contextual form fields */}
        <div className="p-4 space-y-3 overflow-y-auto flex-1 min-h-0 text-xs md:text-sm">
          {tab === 'live' ? (
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">Sharing duration</Label>
              <div className="grid grid-cols-3 gap-2">
                {LIVE_DURATIONS.map((d) => (
                  <button
                    key={d.minutes}
                    type="button"
                    onClick={() => setLiveMinutes(d.minutes)}
                    className={`py-2 px-3 rounded-lg border text-xs font-medium transition-colors ${
                      liveMinutes === d.minutes
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border bg-background text-foreground hover:bg-muted'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-muted-foreground">
                Live location automatically stops when time expires or when you tap Stop.
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              <Label htmlFor="loc-name" className="text-xs text-muted-foreground">
                Location name or note (optional)
              </Label>
              <Input
                id="loc-name"
                value={placeName}
                onChange={(e) => setPlaceName(e.target.value)}
                placeholder="e.g., Office, Central Station, Cafe"
                maxLength={80}
                className="h-9 text-xs md:text-sm"
              />
            </div>
          )}

          <div className="text-[11px] text-muted-foreground flex items-center justify-between pt-1 border-t border-border">
            <span>
              Coordinates: {tab === 'manual' ? manualPoint.lat.toFixed(5) : (gpsPoint?.lat ?? manualPoint.lat).toFixed(5)},{' '}
              {tab === 'manual' ? manualPoint.lng.toFixed(5) : (gpsPoint?.lng ?? manualPoint.lng).toFixed(5)}
            </span>
            <span className="text-[10px] text-muted-foreground/70">Tiles: OpenFreeMap</span>
          </div>
        </div>

        <DialogFooter className="p-3 border-t border-border bg-muted/20 flex flex-row justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={sending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleSend}
            disabled={sending || loadingGps}
            className="gap-1.5"
          >
            {sending ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Encrypting...
              </>
            ) : tab === 'live' ? (
              <>
                <Radio className="h-3.5 w-3.5" />
                Start Live Sharing
              </>
            ) : (
              <>
                <MapPin className="h-3.5 w-3.5" />
                Send Location
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
