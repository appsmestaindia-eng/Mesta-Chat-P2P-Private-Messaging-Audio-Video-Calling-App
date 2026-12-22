import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Loader2, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { joinGroupByInvite } from '@/services/api';

export default function JoinGroupPage() {
  const { token = '' } = useParams();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(`/join/${token}`)}`, { replace: true });
      return;
    }
    if (started.current) return;
    started.current = true;
    setJoining(true);
    joinGroupByInvite(token)
      .then((conversationId) => {
        navigate(`/app/chats/${conversationId}`, { replace: true });
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'This invite could not be used.');
      })
      .finally(() => setJoining(false));
  }, [authLoading, navigate, token, user]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm rounded-lg border border-border bg-card p-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted">
          <Users className="h-5 w-5 text-foreground" />
        </div>
        <h1 className="mt-4 font-serif text-xl font-bold">Group invite</h1>
        {error ? (
          <>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{error}</p>
            <Button className="mt-4 h-11 w-full" onClick={() => navigate('/app')}>
              Go to Chats
            </Button>
          </>
        ) : (
          <p className="mt-2 flex items-center justify-center gap-2 text-sm text-muted-foreground">
            {joining && <Loader2 className="h-4 w-4 animate-spin" />}
            Joining the group…
          </p>
        )}
      </div>
    </div>
  );
}
