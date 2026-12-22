import { useEffect, useState } from 'react';
import { Globe, Link2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { fetchPreview, type LinkPreview } from '@/lib/link-preview';
import type { DetectedLink } from '@/lib/linkify';

interface Props {
  link: DetectedLink;
  isOwn?: boolean;
}

/**
 * Preview card for a shared link.
 *
 * Renders nothing until metadata arrives, so a slow or failed fetch never delays
 * or blocks the message itself. When metadata is unavailable the card degrades to
 * a domain-only fallback rather than disappearing.
 */
export function LinkPreviewCard({ link, isOwn = false }: Props) {
  const [preview, setPreview] = useState<LinkPreview | null>(null);
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setSettled(false);
    setPreview(null);

    void fetchPreview(link.href).then((result) => {
      if (cancelled) return;
      setPreview(result);
      setSettled(true);
    });

    return () => {
      cancelled = true;
    };
  }, [link.href]);

  if (!settled) return null;

  const domain = preview?.domain ?? link.displayDomain;
  const title = preview?.title ?? null;
  const description = preview?.description ?? null;
  const image = preview?.image ?? null;

  return (
    <a
      href={link.href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'mt-2 block overflow-hidden rounded-xl border transition-colors',
        isOwn
          ? 'border-primary-foreground/25 bg-primary-foreground/10 hover:bg-primary-foreground/15'
          : 'border-border bg-muted/40 hover:bg-muted/60',
      )}
    >
      {image && (
        <div className="aspect-[1.91/1] w-full overflow-hidden bg-muted">
          <img
            src={image}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
            onError={(event) => {
              event.currentTarget.parentElement?.remove();
            }}
          />
        </div>
      )}

      <div className="space-y-1 p-3">
        <div className="flex items-center gap-1.5">
          {preview?.favicon ? (
            <img
              src={preview.favicon}
              alt=""
              loading="lazy"
              referrerPolicy="no-referrer"
              className="h-3.5 w-3.5 shrink-0 rounded-sm"
              onError={(event) => {
                event.currentTarget.style.display = 'none';
              }}
            />
          ) : (
            <Globe className="h-3.5 w-3.5 shrink-0 opacity-70" />
          )}
          <span
            className={cn(
              'truncate text-[11px] font-medium uppercase tracking-wide',
              isOwn ? 'text-primary-foreground/70' : 'text-muted-foreground',
            )}
          >
            {domain}
          </span>
        </div>

        {title ? (
          <p
            className={cn(
              'line-clamp-2 text-sm font-semibold text-balance',
              isOwn ? 'text-primary-foreground' : 'text-foreground',
            )}
          >
            {title}
          </p>
        ) : (
          <p
            className={cn(
              'flex items-center gap-1.5 text-sm font-medium',
              isOwn ? 'text-primary-foreground' : 'text-foreground',
            )}
          >
            <Link2 className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{domain}</span>
          </p>
        )}

        {description && (
          <p
            className={cn(
              'line-clamp-2 text-xs text-pretty',
              isOwn ? 'text-primary-foreground/75' : 'text-muted-foreground',
            )}
          >
            {description}
          </p>
        )}
      </div>
    </a>
  );
}
