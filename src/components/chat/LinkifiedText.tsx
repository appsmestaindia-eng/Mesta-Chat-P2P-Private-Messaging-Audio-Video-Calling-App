import { AlertTriangle, ExternalLink, ShieldAlert } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { type DetectedLink, detectLinks } from '@/lib/linkify';
import { cn } from '@/lib/utils';

interface Props {
  text: string;
  /** Own messages sit on the primary surface, so link colour must invert. */
  isOwn?: boolean;
  className?: string;
}

/**
 * Renders message text with safe, clickable links.
 *
 * Links are never rendered as bare anchors: every click goes through a check so a
 * suspicious destination is shown to the user before the browser navigates. The
 * href is only ever an http(s) URL — detectLinks drops every other scheme.
 */
export function LinkifiedText({ text, isOwn = false, className }: Props) {
  const [pending, setPending] = useState<DetectedLink | null>(null);

  const segments = useMemo(() => {
    const links = detectLinks(text);
    if (links.length === 0) return [{ kind: 'text' as const, value: text }];

    const out: Array<{ kind: 'text'; value: string } | { kind: 'link'; link: DetectedLink }> = [];
    let cursor = 0;

    for (const link of links) {
      const at = text.indexOf(link.raw, cursor);
      if (at === -1) continue;
      if (at > cursor) out.push({ kind: 'text', value: text.slice(cursor, at) });
      out.push({ kind: 'link', link });
      cursor = at + link.raw.length;
    }

    if (cursor < text.length) out.push({ kind: 'text', value: text.slice(cursor) });
    return out;
  }, [text]);

  const open = (link: DetectedLink) => {
    // noopener/noreferrer: the destination must not get a handle on this window
    // or learn which conversation the link came from.
    window.open(link.href, '_blank', 'noopener,noreferrer');
  };

  const handleClick = (link: DetectedLink) => {
    if (link.risk === 'unknown') {
      open(link);
      return;
    }
    setPending(link);
  };

  return (
    <>
      <p className={cn('mesta-message-text whitespace-pre-wrap leading-relaxed', className)}>
        {segments.map((segment, index) =>
          segment.kind === 'text' ? (
            <span key={index}>{segment.value}</span>
          ) : (
            <button
              key={index}
              type="button"
              onClick={() => handleClick(segment.link)}
              className={cn(
                'inline break-all text-left underline underline-offset-2 transition-opacity hover:opacity-80',
                isOwn ? 'text-primary-foreground' : 'text-accent',
                segment.link.risk !== 'unknown' && 'decoration-dotted',
              )}
              title={segment.link.href}
            >
              {segment.link.raw}
            </button>
          ),
        )}
      </p>

      <AlertDialog open={Boolean(pending)} onOpenChange={(next) => !next && setPending(null)}>
        <AlertDialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-balance">
              {pending?.risk === 'dangerous' ? (
                <ShieldAlert className="h-5 w-5 shrink-0 text-destructive" />
              ) : (
                <AlertTriangle className="h-5 w-5 shrink-0 text-accent" />
              )}
              {pending?.risk === 'dangerous' ? 'This link is likely malicious' : 'This link may be unsafe'}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-pretty">
              {pending?.risk === 'dangerous'
                ? 'This destination shows strong signs of a credential-stealing or fraudulent site. Opening it is not recommended.'
                : 'The website destination appears suspicious. It may attempt to steal personal information or credentials.'}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="space-y-3 text-sm">
            <div className="rounded-lg border border-border bg-muted/50 p-3">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Actual destination
              </p>
              <p className="mt-1 break-all font-mono text-sm text-foreground">
                {pending?.displayDomain}
              </p>
              <p className="mt-1 break-all text-xs text-muted-foreground">{pending?.href}</p>
            </div>

            {pending && pending.reasons.length > 0 && (
              <ul className="space-y-1.5">
                {pending.reasons.map((reason) => (
                  <li key={reason} className="flex items-start gap-2 text-xs text-muted-foreground">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent" />
                    <span className="text-pretty">{reason}</span>
                  </li>
                ))}
              </ul>
            )}

            <p className="text-xs text-muted-foreground">
              No known threat detected does not mean this site is safe. MestaChat checks the
              address itself, not the site's reputation.
            </p>
          </div>

          <AlertDialogFooter className="flex-col gap-2 md:flex-row">
            <AlertDialogCancel className="mt-0 w-full md:w-auto">Go Back</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pending) open(pending);
                setPending(null);
              }}
              className="w-full gap-2 md:w-auto"
            >
              <ExternalLink className="h-4 w-4" />
              Continue Anyway
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
