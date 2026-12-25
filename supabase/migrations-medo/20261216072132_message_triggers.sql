-- Conversation activity + disappearing message timers.

CREATE FUNCTION public.touch_conversation_on_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.conversations
  SET last_message_at = NEW.created_at
  WHERE id = NEW.conversation_id;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_message_created
  AFTER INSERT ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_conversation_on_message();

CREATE FUNCTION public.apply_disappearing_timer()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_seconds integer;
BEGIN
  IF NEW.expires_at IS NULL THEN
    SELECT nullif(disappearing_seconds, 0) INTO v_seconds
    FROM public.conversations WHERE id = NEW.conversation_id;

    IF v_seconds IS NOT NULL THEN
      NEW.expires_at := NEW.created_at + (v_seconds || ' seconds')::interval;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_message_disappearing
  BEFORE INSERT ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.apply_disappearing_timer();

-- Keep profile.last_seen_at fresh without letting clients write arbitrary values.
CREATE FUNCTION public.touch_last_seen()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.profiles SET last_seen_at = now() WHERE id = auth.uid();
$$;

GRANT EXECUTE ON FUNCTION public.touch_last_seen() TO authenticated;
