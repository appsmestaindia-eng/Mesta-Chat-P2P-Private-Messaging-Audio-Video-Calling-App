import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { backStep } from '@/lib/androidBack';

/** Answers Android's back button. False tells the app to go to the background. */
export function useAndroidBack(): void {
  const navigate = useNavigate();
  useEffect(() => {
    const host = window as unknown as { __mestaBack?: () => boolean };
    host.__mestaBack = () => {
      const canGoBack = ((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0;
      const step = backStep(window.location.pathname, canGoBack);
      if (step === 'leave') return false;
      if (step === 'previous') navigate(-1);
      else if (step !== 'handled') navigate(step.to, { replace: true });
      return true;
    };
    return () => {
      delete host.__mestaBack;
    };
  }, [navigate]);
}
