-- ============================================================ privacy upgrade
CREATE TYPE public.visibility_level AS ENUM ('everyone','contacts','selected','nobody');
CREATE TYPE public.discoverability_level AS ENUM ('everyone','contacts','nobody');
CREATE TYPE public.friend_request_status AS ENUM ('pending','accepted','rejected','cancelled');
CREATE TYPE public.privacy_preset AS ENUM ('maximum','balanced','open');

CREATE TABLE public.notification_preferences (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  messages_enabled boolean NOT NULL DEFAULT true,
  calls_enabled boolean NOT NULL DEFAULT true,
  groups_enabled boolean NOT NULL DEFAULT true,
  activity_enabled boolean NOT NULL DEFAULT true,
  sound_enabled boolean NOT NULL DEFAULT true,
  vibration_enabled boolean NOT NULL DEFAULT true,
  preview_enabled boolean NOT NULL DEFAULT true,
  hide_content_on_lock_screen boolean NOT NULL DEFAULT true,
  quiet_hours_enabled boolean NOT NULL DEFAULT false,
  quiet_hours_start time NOT NULL DEFAULT '22:00',
  quiet_hours_end time NOT NULL DEFAULT '07:00',
  dnd_enabled boolean NOT NULL DEFAULT false,
  dnd_start time NOT NULL DEFAULT '22:00',
  dnd_end time NOT NULL DEFAULT '07:00',
  preset public.privacy_preset NOT NULL DEFAULT 'balanced',
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  user_agent text NOT NULL DEFAULT '',
  platform text NOT NULL DEFAULT 'web',
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);
CREATE INDEX push_subscriptions_user_idx ON public.push_subscriptions(user_id) WHERE revoked_at IS NULL;

CREATE TABLE public.contact_notification_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  contact_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  muted boolean NOT NULL DEFAULT false,
  mute_until timestamptz,
  custom_sound text,
  schedule_start time,
  schedule_end time,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, contact_id)
);

CREATE TABLE public.notification_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category text NOT NULL,
  dedupe_key text NOT NULL,
  status text NOT NULL DEFAULT 'queued',
  reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, dedupe_key)
);
CREATE INDEX notification_deliveries_created_idx ON public.notification_deliveries(created_at DESC);

CREATE TABLE public.privacy_settings (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  discoverability public.discoverability_level NOT NULL DEFAULT 'everyone',
  who_can_message public.visibility_level NOT NULL DEFAULT 'everyone',
  profile_photo public.visibility_level NOT NULL DEFAULT 'everyone',
  cover_photo public.visibility_level NOT NULL DEFAULT 'contacts',
  bio public.visibility_level NOT NULL DEFAULT 'everyone',
  about public.visibility_level NOT NULL DEFAULT 'contacts',
  online_status public.visibility_level NOT NULL DEFAULT 'contacts',
  last_seen public.visibility_level NOT NULL DEFAULT 'contacts',
  read_receipts public.visibility_level NOT NULL DEFAULT 'contacts',
  activity_status public.visibility_level NOT NULL DEFAULT 'contacts',
  auto_privacy_rules boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.privacy_exceptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  field text NOT NULL,
  allowed boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, target_id, field)
);

CREATE TABLE public.friend_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  receiver_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status public.friend_request_status NOT NULL DEFAULT 'pending',
  message text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz,
  UNIQUE (sender_id, receiver_id),
  CHECK (sender_id <> receiver_id)
);
CREATE INDEX friend_requests_receiver_idx ON public.friend_requests(receiver_id, status);

CREATE TABLE public.blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  blocker_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);

CREATE TABLE public.user_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  device_label text NOT NULL DEFAULT 'Unknown device',
  user_agent text NOT NULL DEFAULT '',
  ip_hash text,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_active_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);

CREATE TABLE public.privacy_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  action text NOT NULL,
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX privacy_audit_user_idx ON public.privacy_audit(user_id, created_at DESC);

CREATE TABLE public.data_export_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

-- ------------------------------------------------------------ helper functions
CREATE OR REPLACE FUNCTION public.is_blocked(a uuid, b uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.blocks
    WHERE (blocker_id = a AND blocked_id = b) OR (blocker_id = b AND blocked_id = a)
  );
$$;

CREATE OR REPLACE FUNCTION public.is_contact(a uuid, b uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.conversation_members m1
    JOIN public.conversations c ON c.id = m1.conversation_id AND c.type = 'direct'
    JOIN public.conversation_members m2 ON m2.conversation_id = m1.conversation_id
    WHERE m1.user_id = a AND m2.user_id = b
  );
$$;

CREATE OR REPLACE FUNCTION public.can_view_field(p_owner uuid, p_viewer uuid, p_field text)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  lvl public.visibility_level;
  allowed boolean;
BEGIN
  IF p_owner = p_viewer THEN RETURN true; END IF;
  IF p_viewer IS NULL THEN RETURN false; END IF;
  IF public.is_blocked(p_owner, p_viewer) THEN RETURN false; END IF;

  SELECT CASE p_field
    WHEN 'profile_photo' THEN profile_photo
    WHEN 'cover_photo' THEN cover_photo
    WHEN 'bio' THEN bio
    WHEN 'about' THEN about
    WHEN 'online_status' THEN online_status
    WHEN 'last_seen' THEN last_seen
    WHEN 'read_receipts' THEN read_receipts
    WHEN 'activity_status' THEN activity_status
    ELSE 'everyone'::public.visibility_level
  END INTO lvl
  FROM public.privacy_settings WHERE user_id = p_owner;

  IF lvl IS NULL OR lvl = 'everyone' THEN RETURN true; END IF;
  IF lvl = 'nobody' THEN RETURN false; END IF;
  IF lvl = 'contacts' THEN RETURN public.is_contact(p_owner, p_viewer); END IF;

  SELECT e.allowed INTO allowed FROM public.privacy_exceptions e
  WHERE e.user_id = p_owner AND e.target_id = p_viewer AND e.field = p_field;
  RETURN COALESCE(allowed, false);
END;
$$;

CREATE OR REPLACE FUNCTION public.can_message(p_sender uuid, p_receiver uuid)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE lvl public.visibility_level;
BEGIN
  IF p_sender = p_receiver THEN RETURN true; END IF;
  IF public.is_blocked(p_sender, p_receiver) THEN RETURN false; END IF;
  SELECT who_can_message INTO lvl FROM public.privacy_settings WHERE user_id = p_receiver;
  IF lvl IS NULL OR lvl = 'everyone' THEN RETURN true; END IF;
  IF lvl = 'nobody' THEN RETURN false; END IF;
  IF lvl = 'contacts' THEN RETURN public.is_contact(p_receiver, p_sender); END IF;
  RETURN EXISTS (
    SELECT 1 FROM public.privacy_exceptions
    WHERE user_id = p_receiver AND target_id = p_sender AND field = 'message' AND allowed
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.can_discover(p_viewer uuid, p_target uuid)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE lvl public.discoverability_level;
BEGIN
  IF p_viewer = p_target THEN RETURN true; END IF;
  IF public.is_blocked(p_target, p_viewer) THEN RETURN false; END IF;
  SELECT discoverability INTO lvl FROM public.privacy_settings WHERE user_id = p_target;
  IF lvl IS NULL OR lvl = 'everyone' THEN RETURN true; END IF;
  IF lvl = 'nobody' THEN RETURN false; END IF;
  RETURN public.is_contact(p_target, p_viewer);
END;
$$;

-- ------------------------------------------------------------ default rows
CREATE OR REPLACE FUNCTION public.ensure_privacy_defaults()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.notification_preferences (user_id) VALUES (NEW.id) ON CONFLICT DO NOTHING;
  INSERT INTO public.privacy_settings (user_id) VALUES (NEW.id) ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_privacy_defaults
AFTER INSERT ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.ensure_privacy_defaults();

INSERT INTO public.notification_preferences (user_id) SELECT id FROM public.profiles ON CONFLICT DO NOTHING;
INSERT INTO public.privacy_settings (user_id) SELECT id FROM public.profiles ON CONFLICT DO NOTHING;

-- ------------------------------------------------------------ masked view
CREATE OR REPLACE VIEW public.visible_profiles
WITH (security_invoker = true) AS
SELECT
  p.id,
  p.username,
  p.display_name,
  CASE WHEN public.can_view_field(p.id, auth.uid(), 'profile_photo') THEN p.avatar_url END AS avatar_url,
  CASE WHEN public.can_view_field(p.id, auth.uid(), 'bio') THEN p.bio END AS bio,
  p.status,
  CASE WHEN public.can_view_field(p.id, auth.uid(), 'last_seen') THEN p.last_seen_at END AS last_seen_at,
  p.created_at
FROM public.profiles p;

-- ------------------------------------------------------------ RLS
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_notification_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.privacy_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.privacy_exceptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.friend_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.privacy_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.data_export_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY np_own ON public.notification_preferences FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY ps_own ON public.push_subscriptions FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY cns_own ON public.contact_notification_settings FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY nd_own_read ON public.notification_deliveries FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());
CREATE POLICY pv_own ON public.privacy_settings FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY pe_own ON public.privacy_exceptions FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY fr_read ON public.friend_requests FOR SELECT TO authenticated
  USING (sender_id = auth.uid() OR receiver_id = auth.uid());
CREATE POLICY fr_insert ON public.friend_requests FOR INSERT TO authenticated
  WITH CHECK (sender_id = auth.uid() AND public.can_discover(auth.uid(), receiver_id));
CREATE POLICY fr_update ON public.friend_requests FOR UPDATE TO authenticated
  USING (receiver_id = auth.uid() OR sender_id = auth.uid())
  WITH CHECK (receiver_id = auth.uid() OR sender_id = auth.uid());
CREATE POLICY bl_own ON public.blocks FOR ALL TO authenticated
  USING (blocker_id = auth.uid()) WITH CHECK (blocker_id = auth.uid());
CREATE POLICY us_own ON public.user_sessions FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY pa_own ON public.privacy_audit FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY der_own ON public.data_export_requests FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
