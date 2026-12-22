import { useEffect, useState } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import { suggestUsernames } from '@/services/username';

type Props = {
  /** Email prefix or display name used to build candidates. */
  seed: string;
  /** Called when the person taps a suggestion. */
  onPick: (username: string) => void;
  /** Hide suggestions that match the name already in the field. */
  exclude?: string;
};

export function UsernameSuggestions({ seed, onPick, exclude }: Props) {
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const trimmed = seed.trim();
    if (trimmed.length < 3) {
      setSuggestions([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    suggestUsernames(trimmed, 3)
      .then((list) => {
        if (cancelled) return;
        setSuggestions(list.filter((name) => name !== exclude));
      })
      .catch(() => {
        if (!cancelled) setSuggestions([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [seed, exclude]);

  if (loading) {
    return (
      <div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
        <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
        Finding available usernames…
      </div>
    );
  }

  if (!suggestions.length) return null;

  return (
    <div className="mt-2">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Sparkles className="h-3 w-3" aria-hidden="true" />
        Available suggestions
      </p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {suggestions.map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => onPick(name)}
            className="rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-foreground transition-colors hover:bg-muted"
          >
            @{name}
          </button>
        ))}
      </div>
    </div>
  );
}
