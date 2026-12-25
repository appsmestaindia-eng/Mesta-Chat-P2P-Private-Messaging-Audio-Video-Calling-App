-- Mesta Chat core schema
-- Privacy-first messaging: profiles, conversations, E2EE messages, calls, moderation.

CREATE TYPE public.user_role AS ENUM ('user', 'admin');
CREATE TYPE public.account_status AS ENUM ('active', 'suspended');
CREATE TYPE public.conversation_type AS ENUM ('direct', 'group');
CREATE TYPE public.member_role AS ENUM ('member', 'owner');
CREATE TYPE public.message_type AS ENUM ('text', 'image', 'video', 'document', 'voice', 'system');
CREATE TYPE public.report_status AS ENUM ('open', 'reviewing', 'resolved', 'dismissed');
CREATE TYPE public.call_type AS ENUM ('audio', 'video');
CREATE TYPE public.call_status AS ENUM ('ringing', 'active', 'ended', 'missed', 'declined');

-- ---------------------------------------------------------------- profiles
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  username text NOT NULL UNIQUE,
  display_name text NOT NULL DEFAULT '',
  avatar_url text,
  bio text NOT NULL DEFAULT '',
  role public.user_role NOT NULL DEFAULT 'user',
  status public.account_status NOT NULL DEFAULT 'active',
  email_verified boolean NOT NULL DEFAULT false,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, username, display_name, email_verified)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'username', ''), 'mesta_' || substr(NEW.id::text, 1, 8)),
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'display_name', ''), NULLIF(NEW.raw_user_meta_data->>'username', ''), 'Mesta User'),
    NEW.email_confirmed_at IS NOT NULL
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

CREATE FUNCTION public.get_user_role(uid uuid)
RETURNS public.user_role
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT role FROM public.profiles WHERE id = uid;
$$;

CREATE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT COALESCE((SELECT role = 'admin'::public.user_role FROM public.profiles WHERE id = auth.uid()), false);
$$;

-- ---------------------------------------------------------- conversations
CREATE TABLE public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type public.conversation_type NOT NULL DEFAULT 'direct',
  title text,
  avatar_url text,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  disappearing_seconds integer NOT NULL DEFAULT 0,
  last_message_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.conversation_members (
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role public.member_role NOT NULL DEFAULT 'member',
  last_read_at timestamptz NOT NULL DEFAULT now(),
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (conversation_id, user_id)
);

CREATE INDEX conversation_members_user_idx ON public.conversation_members (user_id);

CREATE FUNCTION public.is_conversation_member(cid uuid, uid uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.conversation_members
    WHERE conversation_id = cid AND user_id = uid
  );
$$;

CREATE FUNCTION public.shares_conversation(a uuid, b uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.conversation_members m1
    JOIN public.conversation_members m2 ON m1.conversation_id = m2.conversation_id
    WHERE m1.user_id = a AND m2.user_id = b
  );
$$;

-- --------------------------------------------------------------- messages
CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  ciphertext text NOT NULL,
  iv text NOT NULL,
  msg_type public.message_type NOT NULL DEFAULT 'text',
  media_path text,
  media_meta jsonb,
  reply_to_id uuid REFERENCES public.messages(id) ON DELETE SET NULL,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX messages_conversation_idx ON public.messages (conversation_id, created_at DESC);
CREATE INDEX messages_expiry_idx ON public.messages (expires_at) WHERE expires_at IS NOT NULL;

CREATE FUNCTION public.is_message_member(mid uuid, uid uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.messages m
    JOIN public.conversation_members cm ON cm.conversation_id = m.conversation_id
    WHERE m.id = mid AND cm.user_id = uid
  );
$$;

CREATE TABLE public.message_receipts (
  message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  delivered_at timestamptz,
  read_at timestamptz,
  PRIMARY KEY (message_id, user_id)
);

CREATE TABLE public.message_reactions (
  message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  emoji text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (message_id, user_id, emoji)
);

-- ------------------------------------------------------- E2EE key material
CREATE TABLE public.devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  label text NOT NULL DEFAULT 'Web device',
  public_key jsonb NOT NULL,
  last_active_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX devices_user_idx ON public.devices (user_id);

CREATE TABLE public.conversation_keys (
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  device_id uuid NOT NULL REFERENCES public.devices(id) ON DELETE CASCADE,
  wrapped_key text NOT NULL,
  iv text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (conversation_id, device_id)
);

-- --------------------------------------------------------------- stories
CREATE TABLE public.stories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  ciphertext text NOT NULL DEFAULT '',
  iv text NOT NULL DEFAULT '',
  media_path text,
  media_meta jsonb,
  background text NOT NULL DEFAULT 'ink',
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '24 hours'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX stories_user_idx ON public.stories (user_id, created_at DESC);

CREATE TABLE public.story_views (
  story_id uuid NOT NULL REFERENCES public.stories(id) ON DELETE CASCADE,
  viewer_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  viewed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (story_id, viewer_id)
);

-- ----------------------------------------------------------------- calls
CREATE TABLE public.calls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  initiator_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  call_type public.call_type NOT NULL DEFAULT 'audio',
  status public.call_status NOT NULL DEFAULT 'ringing',
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz
);

CREATE INDEX calls_conversation_idx ON public.calls (conversation_id, started_at DESC);

CREATE TABLE public.call_participants (
  call_id uuid NOT NULL REFERENCES public.calls(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  joined_at timestamptz,
  left_at timestamptz,
  PRIMARY KEY (call_id, user_id)
);

CREATE FUNCTION public.is_call_member(cid uuid, uid uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.calls c
    JOIN public.conversation_members cm ON cm.conversation_id = c.conversation_id
    WHERE c.id = cid AND cm.user_id = uid
  );
$$;

-- ------------------------------------------------- moderation & governance
CREATE TABLE public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  reported_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  category text NOT NULL DEFAULT 'other',
  details text NOT NULL DEFAULT '',
  status public.report_status NOT NULL DEFAULT 'open',
  resolution_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.security_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  event_type text NOT NULL,
  severity text NOT NULL DEFAULT 'info',
  ip_address text,
  user_agent text,
  metadata jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX security_logs_created_idx ON public.security_logs (created_at DESC);

CREATE TABLE public.admin_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  target_type text,
  target_id text,
  details jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX admin_audit_created_idx ON public.admin_audit_logs (created_at DESC);

CREATE TABLE public.platform_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  description text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL
);

-- ------------------------------------------------------------ shareable views
CREATE VIEW public.public_profiles AS
  SELECT id, username, display_name, avatar_url, bio, status, last_seen_at, created_at
  FROM public.profiles;

CREATE VIEW public.device_public_keys AS
  SELECT id, user_id, public_key, last_active_at
  FROM public.devices;

GRANT SELECT ON public.public_profiles TO authenticated;
GRANT SELECT ON public.device_public_keys TO authenticated;

-- --------------------------------------------------------------- RLS: profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "profiles_select_admin" ON public.profiles
  FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id AND role IS NOT DISTINCT FROM public.get_user_role(auth.uid()));
CREATE POLICY "profiles_update_admin" ON public.profiles
  FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "profiles_delete_admin" ON public.profiles
  FOR DELETE TO authenticated USING (public.is_admin());

-- ---------------------------------------------------------- RLS: conversations
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "conversations_select_member" ON public.conversations
  FOR SELECT TO authenticated USING (public.is_conversation_member(id, auth.uid()));
CREATE POLICY "conversations_select_admin" ON public.conversations
  FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "conversations_insert_own" ON public.conversations
  FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid());
CREATE POLICY "conversations_update_member" ON public.conversations
  FOR UPDATE TO authenticated USING (public.is_conversation_member(id, auth.uid()))
  WITH CHECK (public.is_conversation_member(id, auth.uid()));
CREATE POLICY "conversations_update_admin" ON public.conversations
  FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "conversations_delete_owner" ON public.conversations
  FOR DELETE TO authenticated USING (created_by = auth.uid() OR public.is_admin());

-- ---------------------------------------------------- RLS: conversation_members
ALTER TABLE public.conversation_members ENABLE ROW LEVEL SECURITY;

CREATE POLICY "members_select_member" ON public.conversation_members
  FOR SELECT TO authenticated USING (public.is_conversation_member(conversation_id, auth.uid()));
CREATE POLICY "members_select_admin" ON public.conversation_members
  FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "members_insert_member" ON public.conversation_members
  FOR INSERT TO authenticated WITH CHECK (public.is_conversation_member(conversation_id, auth.uid()));
CREATE POLICY "members_update_own" ON public.conversation_members
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "members_update_admin" ON public.conversation_members
  FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "members_delete_own" ON public.conversation_members
  FOR DELETE TO authenticated USING (user_id = auth.uid() OR public.is_admin());

-- --------------------------------------------------------------- RLS: messages
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "messages_select_member" ON public.messages
  FOR SELECT TO authenticated USING (public.is_conversation_member(conversation_id, auth.uid()));
CREATE POLICY "messages_select_admin" ON public.messages
  FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "messages_insert_member" ON public.messages
  FOR INSERT TO authenticated
  WITH CHECK (sender_id = auth.uid() AND public.is_conversation_member(conversation_id, auth.uid()));
CREATE POLICY "messages_update_sender" ON public.messages
  FOR UPDATE TO authenticated USING (sender_id = auth.uid()) WITH CHECK (sender_id = auth.uid());
CREATE POLICY "messages_delete_sender" ON public.messages
  FOR DELETE TO authenticated USING (sender_id = auth.uid() OR public.is_admin());

-- ------------------------------------------------------- RLS: message_receipts
ALTER TABLE public.message_receipts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "receipts_select_member" ON public.message_receipts
  FOR SELECT TO authenticated USING (public.is_message_member(message_id, auth.uid()));
CREATE POLICY "receipts_select_admin" ON public.message_receipts
  FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "receipts_insert_own" ON public.message_receipts
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.is_message_member(message_id, auth.uid()));
CREATE POLICY "receipts_update_own" ON public.message_receipts
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "receipts_delete_admin" ON public.message_receipts
  FOR DELETE TO authenticated USING (public.is_admin());

-- ------------------------------------------------------ RLS: message_reactions
ALTER TABLE public.message_reactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "reactions_select_member" ON public.message_reactions
  FOR SELECT TO authenticated USING (public.is_message_member(message_id, auth.uid()));
CREATE POLICY "reactions_select_admin" ON public.message_reactions
  FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "reactions_insert_own" ON public.message_reactions
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.is_message_member(message_id, auth.uid()));
CREATE POLICY "reactions_update_own" ON public.message_reactions
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "reactions_delete_own" ON public.message_reactions
  FOR DELETE TO authenticated USING (user_id = auth.uid() OR public.is_admin());

-- ---------------------------------------------------------------- RLS: devices
ALTER TABLE public.devices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "devices_select_own" ON public.devices
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "devices_insert_own" ON public.devices
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "devices_update_own" ON public.devices
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "devices_delete_own" ON public.devices
  FOR DELETE TO authenticated USING (user_id = auth.uid());

-- ------------------------------------------------------- RLS: conversation_keys
ALTER TABLE public.conversation_keys ENABLE ROW LEVEL SECURITY;

CREATE POLICY "ckeys_select_own" ON public.conversation_keys
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "ckeys_insert_own" ON public.conversation_keys
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.is_conversation_member(conversation_id, auth.uid()));
CREATE POLICY "ckeys_update_own" ON public.conversation_keys
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "ckeys_delete_own" ON public.conversation_keys
  FOR DELETE TO authenticated USING (user_id = auth.uid());

-- --------------------------------------------------------------- RLS: stories
ALTER TABLE public.stories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "stories_select_connected" ON public.stories
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.shares_conversation(user_id, auth.uid()));
CREATE POLICY "stories_select_admin" ON public.stories
  FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "stories_insert_own" ON public.stories
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "stories_update_own" ON public.stories
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "stories_delete_own" ON public.stories
  FOR DELETE TO authenticated USING (user_id = auth.uid() OR public.is_admin());

-- ---------------------------------------------------------- RLS: story_views
ALTER TABLE public.story_views ENABLE ROW LEVEL SECURITY;

CREATE POLICY "story_views_select_own" ON public.story_views
  FOR SELECT TO authenticated USING (viewer_id = auth.uid());
CREATE POLICY "story_views_select_author" ON public.story_views
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.stories s WHERE s.id = story_id AND s.user_id = auth.uid()));
CREATE POLICY "story_views_select_admin" ON public.story_views
  FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "story_views_insert_own" ON public.story_views
  FOR INSERT TO authenticated WITH CHECK (viewer_id = auth.uid());
CREATE POLICY "story_views_delete_admin" ON public.story_views
  FOR DELETE TO authenticated USING (public.is_admin());

-- ----------------------------------------------------------------- RLS: calls
ALTER TABLE public.calls ENABLE ROW LEVEL SECURITY;

CREATE POLICY "calls_select_member" ON public.calls
  FOR SELECT TO authenticated USING (public.is_conversation_member(conversation_id, auth.uid()));
CREATE POLICY "calls_select_admin" ON public.calls
  FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "calls_insert_member" ON public.calls
  FOR INSERT TO authenticated
  WITH CHECK (initiator_id = auth.uid() AND public.is_conversation_member(conversation_id, auth.uid()));
CREATE POLICY "calls_update_member" ON public.calls
  FOR UPDATE TO authenticated USING (public.is_conversation_member(conversation_id, auth.uid()))
  WITH CHECK (public.is_conversation_member(conversation_id, auth.uid()));
CREATE POLICY "calls_delete_admin" ON public.calls
  FOR DELETE TO authenticated USING (public.is_admin());

-- ------------------------------------------------------ RLS: call_participants
ALTER TABLE public.call_participants ENABLE ROW LEVEL SECURITY;

CREATE POLICY "call_participants_select_member" ON public.call_participants
  FOR SELECT TO authenticated USING (public.is_call_member(call_id, auth.uid()));
CREATE POLICY "call_participants_select_admin" ON public.call_participants
  FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "call_participants_insert_member" ON public.call_participants
  FOR INSERT TO authenticated WITH CHECK (public.is_call_member(call_id, auth.uid()));
CREATE POLICY "call_participants_update_own" ON public.call_participants
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "call_participants_delete_admin" ON public.call_participants
  FOR DELETE TO authenticated USING (public.is_admin());

-- --------------------------------------------------------------- RLS: reports
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "reports_select_own" ON public.reports
  FOR SELECT TO authenticated USING (reporter_id = auth.uid());
CREATE POLICY "reports_select_admin" ON public.reports
  FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "reports_insert_own" ON public.reports
  FOR INSERT TO authenticated WITH CHECK (reporter_id = auth.uid());
CREATE POLICY "reports_update_admin" ON public.reports
  FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "reports_delete_admin" ON public.reports
  FOR DELETE TO authenticated USING (public.is_admin());

-- --------------------------------------------------------- RLS: security_logs
ALTER TABLE public.security_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "security_logs_select_own" ON public.security_logs
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "security_logs_select_admin" ON public.security_logs
  FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "security_logs_insert_own" ON public.security_logs
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "security_logs_delete_admin" ON public.security_logs
  FOR DELETE TO authenticated USING (public.is_admin());

-- ------------------------------------------------------ RLS: admin_audit_logs
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "audit_select_admin" ON public.admin_audit_logs
  FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "audit_insert_admin" ON public.admin_audit_logs
  FOR INSERT TO authenticated WITH CHECK (public.is_admin() AND admin_id = auth.uid());

-- ----------------------------------------------------- RLS: platform_settings
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "settings_select_authenticated" ON public.platform_settings
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "settings_insert_admin" ON public.platform_settings
  FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "settings_update_admin" ON public.platform_settings
  FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "settings_delete_admin" ON public.platform_settings
  FOR DELETE TO authenticated USING (public.is_admin());

-- ------------------------------------------------------------- storage RLS
CREATE POLICY "avatars_public_read" ON storage.objects
  FOR SELECT TO public USING (bucket_id = 'avatars');
CREATE POLICY "avatars_owner_write" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'avatars' AND owner = auth.uid());
CREATE POLICY "avatars_owner_update" ON storage.objects
  FOR UPDATE TO authenticated USING (bucket_id = 'avatars' AND owner = auth.uid());
CREATE POLICY "avatars_owner_delete" ON storage.objects
  FOR DELETE TO authenticated USING (bucket_id = 'avatars' AND owner = auth.uid());

CREATE POLICY "media_public_read" ON storage.objects
  FOR SELECT TO public USING (bucket_id = 'media');
CREATE POLICY "media_owner_write" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'media' AND owner = auth.uid());
CREATE POLICY "media_owner_update" ON storage.objects
  FOR UPDATE TO authenticated USING (bucket_id = 'media' AND owner = auth.uid());
CREATE POLICY "media_owner_delete" ON storage.objects
  FOR DELETE TO authenticated USING (bucket_id = 'media' AND owner = auth.uid());

-- ------------------------------------------------------------- realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.message_receipts;
ALTER PUBLICATION supabase_realtime ADD TABLE public.message_reactions;
ALTER PUBLICATION supabase_realtime ADD TABLE public.conversations;
ALTER PUBLICATION supabase_realtime ADD TABLE public.conversation_members;
ALTER PUBLICATION supabase_realtime ADD TABLE public.stories;
ALTER PUBLICATION supabase_realtime ADD TABLE public.calls;
ALTER PUBLICATION supabase_realtime ADD TABLE public.call_participants;
ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;

-- ------------------------------------------------------------- seed settings
INSERT INTO public.platform_settings (key, value, description) VALUES
  ('registration_open', 'true'::jsonb, 'Allow new accounts to register'),
  ('email_verification_required', 'true'::jsonb, 'Accounts must verify email before messaging'),
  ('max_group_members', '256'::jsonb, 'Maximum members per group conversation'),
  ('disappearing_default_seconds', '0'::jsonb, 'Default disappearing message timer in seconds'),
  ('story_ttl_hours', '24'::jsonb, 'Lifetime of a Movement in hours'),
  ('login_max_attempts', '5'::jsonb, 'Failed login attempts before temporary lockout'),
  ('login_lockout_minutes', '15'::jsonb, 'Lockout duration in minutes'),
  ('turn_servers', '[]'::jsonb, 'TURN relay servers for WebRTC fallback'),
  ('google_drive_enabled', 'false'::jsonb, 'Route encrypted media to Google Drive instead of platform storage');

-- ------------------------------------------------------------- storage buckets
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('avatars', 'avatars', true, 2097152, ARRAY['image/png','image/jpeg','image/webp']),
  ('media', 'media', true, 26214400, NULL);
