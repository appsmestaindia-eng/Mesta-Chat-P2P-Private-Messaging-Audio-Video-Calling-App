import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { isReferralCode, rememberReferralCode } from '@/services/referrals';

/**
 * Landing page for /invite/:code. The code is stored before the redirect so it
 * survives the registration flow, including a page reload part-way through.
 */
export default function InviteLandingPage() {
  const { code = '' } = useParams();
  const navigate = useNavigate();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    // Someone who already has an account has nothing to register.
    if (user) {
      navigate('/app', { replace: true });
      return;
    }
    if (isReferralCode(code)) rememberReferralCode(code);
    navigate('/register', { replace: true });
  }, [code, loading, navigate, user]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <Loader2 className="size-5 animate-spin text-muted-foreground" />
    </div>
  );
}
