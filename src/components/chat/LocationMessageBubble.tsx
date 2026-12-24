import { useCallback, useEffect, useRef, useState } from 'react';
import maplibregl from '@/lib/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import {
  LIVE_DURATIONS,
  LIVE_LOCATION_SESSION_EVENT,
  MAP_STYLE_URL,
  decryptLocation,
  describeGeolocationError,
  formatRemaining,
  getCurrentPosition,
  isLive,
  liveRemainingMs,
  readLiveSession,
  writeLiveSession,
  type LocationPayload,
} from '@/lib/location';
import { Loader2, MapPin, Radio, Share2, Square } from 'lucide-react';
import { sendMessage, updateLocationMessage } from '@/services/api';
import { clearLiveSession, encryptLocation } from '@/lib/location';
import { LiveLocationMapDialog } from './LiveLocationMapDialog';
import { supabase } from '@/db/supabase';
import { toast } from 'sonner';

interface LocationMessageBubbleProps {
  messageId: string;
  conversationId: string;
  ciphertext: string;
  iv: string;
  isOwn: boolean;
}

const MARKER_COLOR = '#5a61ab';

/**
 * Builds a non-interactive MapLibre map inside `container` and returns a
 * teardown. MapLibre measures its canvas once, so a container that is still
 * laying out would stay blank — hence the frame-by-frame wait for a real box.
 */
function mountMap(
  container: HTMLDivElement,
  center: [number, number],
  zoom: number,
  interactive: boolean,
): { map: maplibregl.Map; marker: maplibregl.Marker; destroy: () => void } | null {
  if (container.clientWidth === 0 || container.clientHeight === 0) return null;

  const map = new maplibregl.Map({
    container,
    style: MAP_STYLE_URL,
    center,
    zoom,
    interactive,
    attributionControl: false,
  });

  // var() does not resolve inside an SVG fill attribute.
  const marker = new maplibregl.Marker({ color: MARKER_COLOR }).setLngLat(center).addTo(map);

  const observer = new ResizeObserver(() => map.resize());
  observer.observe(container);
  map.on('load', () => map.resize());

  return {
    map,
    marker,
    destroy: () => {
      observer.disconnect();
      map.remove();
    },
  };
}

/**
 * Renders a decrypted location. A live share is one message whose ciphertext is
 * rewritten in place, so this bubble listens for that row's UPDATE and moves the
 * existing marker rather than rebuilding the map.
 */
export function LocationMessageBubble({
  messageId,
  conversationId,
  ciphertext,
  iv,
  isOwn,
}: LocationMessageBubbleProps) {
  const [payload, setPayload] = useState<LocationPayload | null>(null);
  const [failed, setFailed] = useState(false);
  const [remaining, setRemaining] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [body, setBody] = useState({ ciphertext, iv });
  const [mapOpen, setMapOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [starting, setStarting] = useState(false);
  const [sharing, setSharing] = useState(() => Boolean(readLiveSession(conversationId)));

  useEffect(() => {
    const onSession = (e: Event) => {
      const customEvent = e as CustomEvent<{ conversationId?: string }>;
      if (!customEvent.detail || customEvent.detail.conversationId === conversationId) {
        setSharing(Boolean(readLiveSession(conversationId)));
      }
    };
    window.addEventListener(LIVE_LOCATION_SESSION_EVENT, onSession);
    return () => {
      window.removeEventListener(LIVE_LOCATION_SESSION_EVENT, onSession);
    };
  }, [conversationId]);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const mountedCleanup = useRef<(() => void) | null>(null);
  const bigCleanup = useRef<(() => void) | null>(null);
  const bigContainerRef = useRef<HTMLDivElement | null>(null);
  const bigMapRef = useRef<maplibregl.Map | null>(null);
  const bigMarkerRef = useRef<maplibregl.Marker | null>(null);

  // A live share rewrites this row's ciphertext. Realtime delivers the new
  // ciphertext to every member; the plaintext never leaves the device.
  useEffect(() => {
    setBody({ ciphertext, iv });
  }, [ciphertext, iv]);

  useEffect(() => {
    if (!messageId) return;
    const channel = supabase
      .channel(`live-location:${messageId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
          filter: `id=eq.${messageId}`,
        },
        (event) => {
          const row = event.new as { ciphertext?: string; iv?: string };
          if (row.ciphertext && row.iv) setBody({ ciphertext: row.ciphertext, iv: row.iv });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [messageId]);

  // Decrypt on this device only. A member without the conversation key gets a
  // placeholder rather than a broken bubble.
  useEffect(() => {
    let cancelled = false;
    void decryptLocation(conversationId, body.ciphertext, body.iv).then((result) => {
      if (cancelled) return;
      if (!result) {
        setFailed(true);
        return;
      }
      setFailed(false);
      setPayload(result);
      setRemaining(liveRemainingMs(result));
    });
    return () => {
      cancelled = true;
    };
  }, [conversationId, body.ciphertext, body.iv]);

  // Live countdown. Stops on its own when the session expires.
  useEffect(() => {
    if (!payload || !isLive(payload)) return;
    const tick = () => setRemaining(liveRemainingMs(payload));
    tick();
    const timer = setInterval(tick, 15_000);
    return () => clearInterval(timer);
  }, [conversationId]);

  const lat = payload?.lat;
  const lng = payload?.lng;
  const hasCoords = lat !== undefined && lng !== undefined;

  // Latest coordinates, readable from effects that must not re-run on movement.
  const coordsRef = useRef<[number, number] | null>(null);
  if (hasCoords) coordsRef.current = [lng as number, lat as number];

  // Build the preview map once. Keyed on whether coordinates exist, never on
  // their values — a moving sender must move the marker, not rebuild the map.
  useEffect(() => {
    if (!hasCoords) return;
    const center = coordsRef.current;
    if (!center) return;
    let cancelled = false;
    let raf = 0;

    const start = () => {
      if (cancelled || mapRef.current) return;
      const container = containerRef.current;
      if (!container) return;
      const mounted = mountMap(container, center, 15, false);
      if (!mounted) {
        raf = requestAnimationFrame(start);
        return;
      }
      mapRef.current = mounted.map;
      markerRef.current = mounted.marker;
      mountedCleanup.current = mounted.destroy;
    };

    raf = requestAnimationFrame(start);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      markerRef.current = null;
      mapRef.current = null;
      mountedCleanup.current?.();
      mountedCleanup.current = null;
    };
  }, [hasCoords]);

  // Move the marker when the sender moves.
  useEffect(() => {
    if (lat === undefined || lng === undefined) return;
    const marker = markerRef.current;
    const map = mapRef.current;
    if (!marker || !map) return;
    marker.setLngLat([lng, lat]);
    map.easeTo({ center: [lng, lat], duration: 600 });
  }, [lat, lng]);

  // The expanded map is a second instance, built only while the dialog is open.
  useEffect(() => {
    if (!expanded) return;
    const center = coordsRef.current;
    if (!center) return;
    let cancelled = false;
    let raf = 0;

    const start = () => {
      if (cancelled || bigMapRef.current) return;
      const container = bigContainerRef.current;
      if (!container) return;
      const mounted = mountMap(container, center, 16, true);
      if (!mounted) {
        raf = requestAnimationFrame(start);
        return;
      }
      bigMapRef.current = mounted.map;
      bigMarkerRef.current = mounted.marker;
      bigCleanup.current = mounted.destroy;
    };

    raf = requestAnimationFrame(start);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      bigMarkerRef.current = null;
      bigMapRef.current = null;
      bigCleanup.current?.();
      bigCleanup.current = null;
    };
  }, [expanded]);

  useEffect(() => {
    if (!expanded || lat === undefined || lng === undefined) return;
    bigMarkerRef.current?.setLngLat([lng, lat]);
    bigMapRef.current?.easeTo({ center: [lng, lat], duration: 600 });
  }, [expanded, lat, lng]);

  /**
   * Stopping rewrites the same message with `liveUntil` set to now. Every
   * recipient device sees the session end on the bubble it already has, and the
   * sender's broadcaster stops because the local session is gone.
   */
  const stopSharing = useCallback(async () => {
    if (!payload?.liveId) return;
    setStopping(true);
    try {
      const ended: LocationPayload = { ...payload, liveUntil: new Date().toISOString() };
      const { ciphertext: nextCipher, iv: nextIv } = await encryptLocation(conversationId, ended);
      await updateLocationMessage(messageId, nextCipher, nextIv);
      clearLiveSession(conversationId);
      setBody({ ciphertext: nextCipher, iv: nextIv });
      setPayload(ended);
      setRemaining(0);
      toast.success('Live location stopped.');
    } catch {
      toast.error('Could not stop live location. Try again.');
    } finally {
      setStopping(false);
    }
  }, [payload, conversationId, messageId]);

  /**
   * The recipient's own share. Each participant owns their own message row, so
   * a two-way share is two messages that this map view merges.
   */
  const startSharing = useCallback(
    async (minutes: number) => {
      setStarting(true);
      try {
        const pos = await getCurrentPosition(12_000);
        const liveId = (typeof crypto !== 'undefined' && crypto.randomUUID)
          ? crypto.randomUUID()
          : `live-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
        const liveUntil = new Date(Date.now() + minutes * 60_000).toISOString();
        const next: LocationPayload = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          liveId,
          liveUntil,
        };
        const { ciphertext: nextCipher, iv: nextIv } = await encryptLocation(conversationId, next);
        const row = await sendMessage({
          conversation_id: conversationId,
          ciphertext: nextCipher,
          iv: nextIv,
          msg_type: 'location',
          preview_text: 'Location',
        });
        writeLiveSession(conversationId, { liveId, liveUntil, messageId: row.id });
        setSharing(true);
        setShareOpen(false);
        toast.success('You are sharing your live location.');
      } catch (err) {
        toast.error(describeGeolocationError(err));
      } finally {
        setStarting(false);
      }
    },
    [conversationId],
  );

  if (failed) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
        <MapPin className="h-4 w-4 shrink-0" />
        Location unavailable — this device does not hold the key for it.
      </div>
    );
  }

  if (!payload) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
        <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
        Decrypting location…
      </div>
    );
  }

  const live = isLive(payload);
  const ended = live && remaining <= 0;

  return (
    <div className="w-64 max-w-full overflow-hidden rounded-lg border border-border bg-card">
      <button
        type="button"
        onClick={() => setExpanded(true)}
        className="relative block h-36 w-full overflow-hidden bg-muted"
        aria-label="Open location map"
      >
        <div ref={containerRef} className="absolute inset-0 h-full w-full" />
        {live && (
          <span
            className={
              ended
                ? 'absolute left-2 top-2 z-10 flex items-center gap-1 rounded-full bg-muted-foreground px-2 py-0.5 text-[10px] font-medium text-background'
                : 'absolute left-2 top-2 z-10 flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[10px] font-medium text-primary-foreground'
            }
          >
            <Radio className="h-3 w-3" />
            {ended ? 'Ended' : 'Live'}
          </span>
        )}
      </button>

      <div className="space-y-1 px-3 py-2">
        <p className="truncate text-xs font-medium text-foreground">
          {payload.name || (live ? 'Live location' : 'Shared location')}
        </p>
        <p className="text-[11px] text-muted-foreground">
          {payload.lat.toFixed(5)}, {payload.lng.toFixed(5)}
        </p>
        {live && (
          <p className="text-[11px] text-muted-foreground">
            {ended ? 'Live location ended' : formatRemaining(remaining)}
          </p>
        )}
        {live && !ended && isOwn && payload.liveId && (
          <Button
            type="button"
            variant="destructive"
            size="sm"
            className="mt-1 h-7 w-full gap-1 text-[11px] font-semibold"
            onClick={() => void stopSharing()}
            disabled={stopping}
          >
            {stopping ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Square className="h-3 w-3" />
            )}
            Stop sharing
          </Button>
        )}

        {live && !ended && !isOwn && !sharing && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="mt-1 h-7 w-full gap-1 text-[11px] font-semibold"
            onClick={() => setShareOpen(true)}
          >
            <Share2 className="h-3 w-3" />
            Share your location
          </Button>
        )}

        {live && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 w-full gap-1 text-[11px]"
            onClick={() => setMapOpen(true)}
          >
            <MapPin className="h-3 w-3" />
            View everyone on the map
          </Button>
        )}
      </div>

      <LiveLocationMapDialog
        open={mapOpen}
        onOpenChange={setMapOpen}
        conversationId={conversationId}
        refreshKey={body.ciphertext}
      />

      <Dialog open={shareOpen} onOpenChange={setShareOpen}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-sm">
          <DialogTitle className="text-sm font-semibold">Share your live location</DialogTitle>
          <p className="text-pretty text-xs text-muted-foreground">
            They will see your position update until you stop or the time runs out.
          </p>
          <div className="space-y-2">
            {LIVE_DURATIONS.map((option) => (
              <Button
                key={option.minutes}
                type="button"
                variant="outline"
                className="w-full justify-start"
                disabled={starting}
                onClick={() => void startSharing(option.minutes)}
              >
                {starting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {option.label}
              </Button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={expanded} onOpenChange={setExpanded}>
        <DialogContent className="max-w-[calc(100%-2rem)] gap-0 overflow-hidden p-0 md:max-w-lg">
          <DialogTitle className="px-4 py-3 text-sm font-semibold">
            {payload.name || (live ? 'Live location' : 'Shared location')}
          </DialogTitle>
          <div className="relative h-72 w-full bg-muted md:h-96">
            <div ref={bigContainerRef} className="absolute inset-0 h-full w-full" />
          </div>
          <div className="flex items-center justify-between gap-2 px-4 py-3">
            <p className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground">
              {payload.lat.toFixed(5)}, {payload.lng.toFixed(5)}
              {live && (ended ? ' · ended' : ` · ${formatRemaining(remaining)}`)}
            </p>
            <a
              href={`https://www.openstreetmap.org/?mlat=${payload.lat}&mlon=${payload.lng}#map=16/${payload.lat}/${payload.lng}`}
              target="_blank"
              rel="noreferrer noopener"
              className="shrink-0 text-[11px] text-primary underline-offset-2 hover:underline"
            >
              Open in maps
            </a>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
