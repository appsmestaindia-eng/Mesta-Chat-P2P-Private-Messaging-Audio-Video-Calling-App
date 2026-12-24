import { holdSecureScreen } from '@/lib/mestaSecure';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { ProfilePopup } from '@/components/profile/ProfilePopup';
import { supabase } from '@/db/supabase';
import { createConversation } from '@/services/api';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Deep-link entry for `/app/profile/:userIdOrUsername`.
 *
 * The profile card itself is the existing `ProfilePopup` — this page only
 * resolves the identifier and hands it over, so the screen looks and behaves
 * exactly like the one opened from a chat.
 */
export default function UserProfilePage() {
  useEffect(() => holdSecureScreen(), []);
  const { userIdOrUsername = '' } = useParams();
  const navigate = useNavigate();
  const [userId, setUserId] = useState<string | null>(null);
  const [resolving, setResolving] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const resolve = async () => {
      setResolving(true);
      const raw = decodeURIComponent(userIdOrUsername).trim().replace(/^@/, '');

      if (!raw) {
        toast.error('That profile link is not valid.');
        navigate('/app', { replace: true });
        return;
      }

      if (UUID.test(raw)) {
        if (!cancelled) {
          setUserId(raw);
          setResolving(false);
        }
        return;
      }

      const { data } = await supabase
        .from('public_profiles')
        .select('id')
        .ilike('username', raw)
        .maybeSingle();

      if (cancelled) return;

      if (!data?.id) {
        toast.error('That profile could not be found.');
        navigate('/app', { replace: true });
        return;
      }

      setUserId(data.id);
      setResolving(false);
    };

    void resolve();
    return () => {
      cancelled = true;
    };
  }, [userIdOrUsername, navigate]);

  const openChat = async (targetId: string) => {
    try {
      const conversationId = await createConversation('direct', null, [targetId]);
      navigate(`/app/chats/${conversationId}`, { replace: true });
    } catch {
      toast.error('That conversation could not be opened.');
      navigate('/app', { replace: true });
    }
  };

  if (resolving) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <ProfilePopup
      userId={userId}
      onOpenChange={(open) => {
        if (!open) navigate('/app', { replace: true });
      }}
      onMessage={(targetId) => void openChat(targetId)}
    />
  );
}
