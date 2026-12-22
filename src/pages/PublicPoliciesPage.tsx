import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronRight, FileText, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { fetchPublicPolicies, fetchPublicPolicy, type Policy } from '@/services/policies';

function formatDate(value: string | null): string {
  if (!value) return 'Not yet in effect';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not yet in effect';
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
}

function PolicyBody({ content }: { content: string }) {
  const blocks = content.split(/\n{2,}/).filter((block) => block.trim().length > 0);
  if (!blocks.length) {
    return <p className="text-sm text-muted-foreground">This policy has no content yet.</p>;
  }
  return (
    <div className="space-y-4">
      {blocks.map((block, index) => {
        const trimmed = block.trim();
        if (trimmed.startsWith('#')) {
          return (
            <h3
              key={index}
              className="text-base font-semibold text-foreground text-balance md:text-lg"
            >
              {trimmed.replace(/^#+\s*/, '')}
            </h3>
          );
        }
        return (
          <p key={index} className="text-sm leading-relaxed text-muted-foreground text-pretty">
            {trimmed}
          </p>
        );
      })}
    </div>
  );
}

export default function PublicPoliciesPage() {
  const { policyKey } = useParams<{ policyKey?: string }>();
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [single, setSingle] = useState<Policy | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    const load = policyKey
      ? fetchPublicPolicy(policyKey).then((policy) => {
          if (cancelled) return;
          setSingle(policy);
          setPolicies([]);
        })
      : fetchPublicPolicies().then((list) => {
          if (cancelled) return;
          setPolicies(list);
          setSingle(null);
        });

    load
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Policies could not be loaded.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [policyKey]);

  const grouped = useMemo(() => {
    const term = query.trim().toLowerCase();
    const filtered = term
      ? policies.filter(
          (policy) =>
            policy.title.toLowerCase().includes(term) ||
            policy.category.toLowerCase().includes(term) ||
            (policy.description ?? '').toLowerCase().includes(term),
        )
      : policies;
    const map = new Map<string, Policy[]>();
    for (const policy of filtered) {
      const list = map.get(policy.category) ?? [];
      list.push(policy);
      map.set(policy.category, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [policies, query]);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-4 px-5 py-4 md:px-8">
          <Link to="/" className="flex min-w-0 items-center gap-2">
            <img
              src="/brand/mesta-mark.png"
              alt="Mesta Chat"
              className="h-6 w-6 shrink-0 object-contain"
              decoding="async"
            />
            <span className="truncate text-sm font-semibold text-foreground">Mesta Chat</span>
          </Link>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/">
              <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Back
            </Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl px-5 py-8 md:px-8 md:py-12">
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Loading policies…
          </div>
        ) : error ? (
          <Card>
            <CardContent className="py-8">
              <p className="text-sm text-destructive">{error}</p>
            </CardContent>
          </Card>
        ) : policyKey ? (
          single ? (
            <article className="space-y-6">
              <div className="space-y-2">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {single.category}
                </p>
                <h1 className="text-xl font-semibold text-foreground text-balance md:text-3xl">
                  {single.title}
                </h1>
                <p className="text-sm text-muted-foreground">
                  Version {single.version} · Effective {formatDate(single.effective_date)}
                </p>
                {single.description ? (
                  <p className="text-sm text-muted-foreground text-pretty">{single.description}</p>
                ) : null}
              </div>
              <Card>
                <CardContent className="py-6">
                  <PolicyBody content={single.content} />
                </CardContent>
              </Card>
              <Button variant="outline" asChild>
                <Link to="/policies">
                  <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  All policies
                </Link>
              </Button>
            </article>
          ) : (
            <Card>
              <CardContent className="py-10 text-center">
                <FileText
                  className="mx-auto h-8 w-8 text-muted-foreground"
                  aria-hidden="true"
                />
                <h1 className="mt-3 text-base font-semibold text-foreground">
                  This policy is not available
                </h1>
                <p className="mt-1 text-sm text-muted-foreground text-pretty">
                  It may have been unpublished or renamed.
                </p>
                <Button variant="outline" className="mt-4" asChild>
                  <Link to="/policies">All policies</Link>
                </Button>
              </CardContent>
            </Card>
          )
        ) : (
          <div className="space-y-6">
            <div className="space-y-2">
              <h1 className="text-xl font-semibold text-foreground text-balance md:text-3xl">
                Policies &amp; Legal
              </h1>
              <p className="text-sm text-muted-foreground text-pretty">
                Every policy published by Mesta Chat. These are the terms that apply to your
                account.
              </p>
            </div>

            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search policies"
              className="h-11"
              aria-label="Search policies"
            />

            {grouped.length === 0 ? (
              <Card>
                <CardContent className="py-10 text-center">
                  <FileText
                    className="mx-auto h-8 w-8 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <p className="mt-3 text-sm text-muted-foreground">
                    {query ? 'No policy matches your search.' : 'No policies have been published yet.'}
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-8">
                {grouped.map(([category, list]) => (
                  <section key={category} className="space-y-3">
                    <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                      {category}
                    </h2>
                    <div className="space-y-2">
                      {list.map((policy) => (
                        <Link
                          key={policy.id}
                          to={`/policies/${policy.policy_key}`}
                          className="flex items-center gap-3 rounded-lg border border-border bg-card px-4 py-3 transition-colors hover:bg-muted"
                        >
                          <FileText
                            className="h-4 w-4 shrink-0 text-muted-foreground"
                            aria-hidden="true"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-foreground">
                              {policy.title}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              Version {policy.version} · Effective {formatDate(policy.effective_date)}
                            </p>
                          </div>
                          <ChevronRight
                            className="h-4 w-4 shrink-0 text-muted-foreground"
                            aria-hidden="true"
                          />
                        </Link>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
