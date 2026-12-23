import { useEffect, useRef, useState } from 'react';
import maplibregl from '@/lib/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Button } from '@/components/ui/button';
import {
  MAP_STYLE_URL,
  decryptLocation,
  formatRemaining,
  isLive,
  liveRemainingMs,
  type LocationPayload,
} from '@/lib/location';
import { Loader2, MapPin, Radio, Square } from 'lucide-react';
import { sendMessage } from '@/services/api';
import { clearLiveSession, encryptLocation } from '@/lib/location';
import { toast } from 'sonner';

interface LocationMessageBubbleProps {
  conversationId: string;
  ciphertext: string;
  iv: string;
  isOwn: boolean;
}

/**
 * Renders a decrypted location. The map is a real MapLibre instance so the
 * preview matches what the sender saw, but it is non-interactive inside the
 * bubble — tapping it opens the full map.
 */
export function LocationMessageBubble({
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
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);

  // Decrypt on this device only. A member without the conversation key gets a
  // placeholder rather than a broken bubble.
  useEffect(() => {
    let cancelled = false;
    void decryptLocation(conversationId, ciphertext, iv).then((result) => {
      if (cancelled) return;
      if (!result) {
        setFailed(true);
        return;
      }
      setPayload(result);
      setRemaining(liveRemainingMs(result));
    });
    return () => {
      cancelled = true;
    };
  }, [conversationId, ciphertext, iv]);

  // Live countdown. Stops on its own when the session expires.
  useEffect(() => {
    if (!payload || !isLive(payload)) return;
    const tick = () => setRemaining(liveRemainingMs(payload));
    tick();
    const timer = setInterval(tick, 30_000);
    return () => clearInterval(timer);
  }, [payload]);

  // Build the preview map once the coordinates are known.
  useEffect(() => {
    if (!payload) return;
    let cancelled = false;
    let raf = 0;
    let observer: ResizeObserver | null = null;

    // Same rule as the share dialog: never construct the map against a 0x0 box,
    // because MapLibre measures the canvas once and never re-measures on its
    // own. A bubble that is still laying out would otherwise stay blank.
    const start = () => {
      const container = containerRef.current;
      if (cancelled || !container || mapRef.current) return;
      if (container.clientWidth === 0 || container.clientHeight === 0) {
        raf = requestAnimationFrame(start);
        return;
      }

      const map = new maplibregl.Map({
        container,
        style: MAP_STYLE_URL,
        center: [payload.lng, payload.lat],
        zoom: 15,
        interactive: false,
        attributionControl: false,
      });
      mapRef.current = map;

      // var() does not resolve inside an SVG fill attribute.
      new maplibregl.Marker({ color: '#5a61ab' })
        .setLngLat([payload.lng, payload.lat])
        .addTo(map);

      map.on('load', () => {
        if (!cancelled) map.resize();
      });

      observer = new ResizeObserver(() => map.resize());
      observer.observe(container);
    };

    raf = requestAnimationFrame(start);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      observer?.disconnect();
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [payload]);

  /**
   * Stopping is itself an encrypted location message whose `liveUntil` is now.
   * Every recipient device sees the session end, and the sender's own polling
   * stops because the countdown reaches zero.
   */
  const stopSharing = async () => {
    if (!payload?.liveId) return;
    setStopping(true);
    try {
      const ended: LocationPayload = {
        ...payload,
        liveUntil: new Date().toISOString(),
      };
      const { ciphertext: nextCipher, iv: nextIv } = await encryptLocation(conversationId, ended);
      await sendMessage({
        conversation_id: conversationId,
        ciphertext: nextCipher,
        iv: nextIv,
        msg_type: 'location',
        preview_text: 'Location',
      });
      clearLiveSession(conversationId);
      setPayload(ended);
      setRemaining(0);
      toast.success('Live location stopped.');
    } catch {
      toast.error('Could not stop live location. Try again.');
    } finally {
      setStopping(false);
    }
  };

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
        onClick={() => setExpanded((v) => !v)}
        className="relative block h-36 w-full overflow-hidden bg-muted"
        aria-label="Open location map"
      >
        <div ref={containerRef} className="absolute inset-0 h-full w-full" />
        {live && !ended && (
          <span className="absolute left-2 top-2 z-10 flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[10px] font-medium text-primary-foreground">
            <Radio className="h-3 w-3" />
            Live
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
            variant="outline"
            size="sm"
            className="mt-1 h-7 w-full gap-1 text-[11px]"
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
      </div>

      {expanded && (
        <div className="border-t border-border px-3 py-2 text-[11px] text-muted-foreground">
          <a
            href={`https://www.openstreetmap.org/?mlat=${payload.lat}&mlon=${payload.lng}#map=16/${payload.lat}/${payload.lng}`}
            target="_blank"
            rel="noreferrer noopener"
            className="text-primary underline-offset-2 hover:underline"
          >
            Open in OpenStreetMap
          </a>
        </div>
      )}
    </div>
  );
}
