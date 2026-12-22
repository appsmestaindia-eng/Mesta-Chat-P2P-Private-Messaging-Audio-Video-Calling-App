import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { isReferralCode, rememberReferralCode } from '@/services/referrals';

/**
 * Landing page for /invite/:code. The code is stored before the redirect so it
 * survives the registration flow, including a page reload part-way through.
 */
export default function InviteLandingPage() {
  const { code = '' } = useParams();
  const navigate = useNavigate();

  useEffect(() => {
    if (isReferralCode(code)) rememberReferralCode(code);
    navigate('/register', { replace: true });
  }, [code, navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <Loader2 className="size-5 animate-spin text-muted-foreground" />
    </div>
  );
}
