import { Eye, Loader2, X } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import type { StoryViewer } from '@/services/api';
import { avatarUrl } from '@/services/storage';

interface Props {
  open: boolean;
  onClose: () => void;
  viewers: StoryViewer[];
  loading?: boolean;
}

function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

/** Plain relative time for a view timestamp — never "last seen" wording. */
function viewedLabel(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const minutes = Math.floor(Math.max(0, Date.now() - then) / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function StoryViewerSheet({ open, onClose, viewers, loading }: Props) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-50 flex max-h-[70vh] flex-col rounded-t-2xl border-t border-white/20 bg-zinc-950/95 text-white backdrop-blur-md shadow-2xl animate-in slide-in-from-bottom duration-200"
      onTouchStart={(event) => event.stopPropagation()}
      onTouchEnd={(event) => event.stopPropagation()}
    >
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Eye className="h-5 w-5 text-primary" />
          <h3 className="text-base font-semibold">Private audience</h3>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-9 w-9 text-white hover:bg-white/15"
          onClick={onClose}
          aria-label="Close audience"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-white/60">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading…
          </div>
        ) : (
          <div className="space-y-6">
            <section>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/50">
                Viewed by {viewers.length}
              </p>
              {viewers.length === 0 ? (
                <p className="text-sm text-white/50">No views yet.</p>
              ) : (
                <ul className="space-y-2.5">
                  {viewers.map((viewer) => (
                    <li key={viewer.viewer_id} className="flex items-center gap-2.5">
                      <Avatar className="h-9 w-9 border border-white/15">
                        <AvatarImage src={avatarUrl(viewer.avatar_url, 64) ?? undefined} alt="" />
                        <AvatarFallback className="bg-white/10 text-[10px] text-white">
                          {initials(viewer.display_name || viewer.username || '?')}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {viewer.display_name || viewer.username || 'Someone'}
                        </p>
                        <p className="text-xs text-white/45">{viewedLabel(viewer.viewed_at)}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

          </div>
        )}
      </div>

      <p className="border-t border-white/10 px-5 py-3 text-[11px] leading-relaxed text-white/40">
        Only you can see this. Nobody else can see who viewed or liked your movement.
      </p>
    </div>
  );
}
