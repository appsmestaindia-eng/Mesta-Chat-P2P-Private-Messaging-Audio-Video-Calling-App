import { useEffect, useRef, useState } from 'react';
import maplibregl from '@/lib/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { supabase } from '@/db/supabase';
import {
  MAP_STYLE_URL,
  decryptLocation,
  formatRemaining,
  isLive,
  liveRemainingMs,
  notifyLiveLocationDialogState,
  type LocationPayload,
} from '@/lib/location';
import { Loader2, Radio } from 'lucide-react';

export interface LiveParticipant {
  messageId: string;
  senderId: string;
  name: string;
  avatarUrl: string | null;
  payload: LocationPayload;
}

interface LiveLocationMapDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  conversationId: string;
  /** Re-read whenever a bubble reports a fresh fix. */
  refreshKey?: string;
}

/**
 * Full-screen map of every live share in one conversation.
 *
 * Each participant owns their own message row — RLS only lets a sender rewrite
 * their own — so a two-way share is two messages, one per person. This view
 * merges them onto a single map with profile photos as markers.
 */
export function LiveLocationMapDialog({
  open,
  onOpenChange,
  conversationId,
  refreshKey,
}: LiveLocationMapDialogProps) {
  const [participants, setParticipants] = useState<LiveParticipant[]>([]);
  const [loading, setLoading] = useState(true);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<Map<string, maplibregl.Marker>>(new Map());

  // Notify chat list when map dialog opens/closes so context menus are locked
  useEffect(() => {
    notifyLiveLocationDialogState(open);
    return () => {
      if (open) notifyLiveLocationDialogState(false);
    };
  }, [open]);

  // Load and decrypt every location message in the conversation, then keep only
  // the sessions that are still running. Realtime channel listens for live updates.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    const load = async () => {
      const { data } = await supabase
        .from('messages')
        .select('id, sender_id, ciphertext, iv, created_at')
        .eq('conversation_id', conversationId)
        .eq('msg_type', 'location')
        .order('created_at', { ascending: false })
        .limit(60);

      const rows = data ?? [];
      const senderIds = [...new Set(rows.map((r) => r.sender_id))];
      const { data: profiles } = senderIds.length
        ? await supabase
            .from('profiles')
            .select('id, username, display_name, avatar_url')
            .in('id', senderIds)
        : { data: [] as { id: string; username: string | null; display_name: string | null; avatar_url: string | null }[] };

      const byId = new Map((profiles ?? []).map((p) => [p.id, p]));
      const seen = new Set<string>();
      const next: LiveParticipant[] = [];

      for (const row of rows) {
        const payload = await decryptLocation(conversationId, row.ciphertext, row.iv);
        if (!payload || !isLive(payload) || !payload.liveId) continue;
        if (liveRemainingMs(payload) <= 0) continue;
        // One marker per session, newest row wins.
        if (seen.has(payload.liveId)) continue;
        seen.add(payload.liveId);
        const profile = byId.get(row.sender_id);
        next.push({
          messageId: row.id,
          senderId: row.sender_id,
          name: profile?.display_name || profile?.username || 'Member',
          avatarUrl: profile?.avatar_url ?? null,
          payload,
        });
      }

      if (cancelled) return;
      setParticipants(next);
      setLoading(false);
    };

    void load();

    // Subscribe to realtime updates on location messages in this conversation
    const channel = supabase
      .channel(`live-location-dialog:${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (event) => {
          const updatedRow = event.new as { msg_type?: string };
          if (!updatedRow.msg_type || updatedRow.msg_type === 'location') {
            void load();
          }
        },
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (event) => {
          const newRow = event.new as { msg_type?: string };
          if (newRow.msg_type === 'location') {
            void load();
          }
        },
      )
      .subscribe();

    return () => {
      cancelled = true;
      void supabase.removeChannel(channel);
    };
  }, [open, conversationId, refreshKey]);

  // Build the map once per open, then move markers as fixes arrive.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    let raf = 0;

    const start = () => {
      if (cancelled || mapRef.current) return;
      const container = containerRef.current;
      if (!container || container.clientWidth === 0 || container.clientHeight === 0) {
        raf = requestAnimationFrame(start);
        return;
      }
      const first = participants[0]?.payload;
      const map = new maplibregl.Map({
        container,
        style: MAP_STYLE_URL,
        center: first ? [first.lng, first.lat] : [0, 0],
        zoom: first ? 14 : 2,
        attributionControl: false,
      });
      mapRef.current = map;
      const observer = new ResizeObserver(() => map.resize());
      observer.observe(container);
      map.on('load', () => map.resize());
    };

    raf = requestAnimationFrame(start);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      for (const marker of markersRef.current.values()) {
        marker.remove();
      }
      markersRef.current.clear();
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // Rebuilding on participant count keeps the initial centre honest without
    // rebuilding on every coordinate tick.
  }, [open, participants.length]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || participants.length === 0) return;

    const bounds = new maplibregl.LngLatBounds();
    for (const person of participants) {
      const lngLat: [number, number] = [person.payload.lng, person.payload.lat];
      bounds.extend(lngLat);

      const existing = markersRef.current.get(person.messageId);
      if (existing) {
        existing.setLngLat(lngLat);
        continue;
      }

      const el = document.createElement('div');
      el.className =
        'flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border-2 border-primary bg-card shadow-lg';
      if (person.avatarUrl) {
        const img = document.createElement('img');
        img.src = person.avatarUrl;
        img.alt = person.name;
        img.className = 'h-full w-full object-cover';
        el.appendChild(img);
      } else {
        el.textContent = person.name.slice(0, 1).toUpperCase();
        el.className += ' text-sm font-semibold text-foreground';
      }

      const marker = new maplibregl.Marker({ element: el }).setLngLat(lngLat).addTo(map);
      markersRef.current.set(person.messageId, marker);
    }

    if (participants.length > 1) {
      map.fitBounds(bounds, { padding: 64, maxZoom: 15, duration: 600 });
    } else {
      map.easeTo({ center: [participants[0].payload.lng, participants[0].payload.lat], duration: 600 });
    }
  }, [participants]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="z-[70] max-w-[calc(100%-2rem)] gap-0 overflow-hidden p-0 md:max-w-2xl"
        onContextMenu={(e) => e.stopPropagation()}
      >
        <DialogTitle className="flex items-center gap-2 px-4 py-3 text-sm font-semibold">
          <Radio className="h-4 w-4 text-primary" />
          Live locations
        </DialogTitle>

        <div className="relative h-72 w-full bg-muted md:h-[28rem]">
          <div ref={containerRef} className="absolute inset-0 h-full w-full" />
          {loading && (
            <div className="absolute inset-0 flex items-center justify-center bg-muted/60">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          )}
          {!loading && participants.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center px-6 text-center text-sm text-muted-foreground">
              No one is sharing a live location right now.
            </div>
          )}
        </div>

        {participants.length > 0 && (
          <ul className="max-h-40 divide-y divide-border overflow-y-auto">
            {participants.map((person) => (
              <li key={person.messageId} className="flex items-center gap-3 px-4 py-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-xs font-semibold text-foreground">
                  {person.avatarUrl ? (
                    <img src={person.avatarUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    person.name.slice(0, 1).toUpperCase()
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-medium text-foreground">
                    {person.name}
                  </span>
                  <span className="block truncate text-[11px] text-muted-foreground">
                    {formatRemaining(liveRemainingMs(person.payload))}
                  </span>
                </span>
                <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-[10px] font-medium text-primary-foreground">
                  Live
                </span>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
