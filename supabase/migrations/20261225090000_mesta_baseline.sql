-- Mesta Chat: complete database, generated from MeDo's schema export (25 Dec 2026).
-- Replaces every earlier migration; those are kept in supabase/migrations-medo.
-- ============================================================
-- SECTION: SCHEMA
-- ============================================================

--
-- PostgreSQL database dump
--


-- Dumped from database version 17.12
-- Dumped by pg_dump version 17.6

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: pg_cron; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS "pg_cron" WITH SCHEMA "pg_catalog";


--
-- Name: EXTENSION "pg_cron"; Type: COMMENT; Schema: -; Owner: -
--



--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA IF NOT EXISTS "public";


--
-- Name: SCHEMA "public"; Type: COMMENT; Schema: -; Owner: -
--



--
-- Name: pg_net; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS "pg_net" WITH SCHEMA "extensions";


--
-- Name: EXTENSION "pg_net"; Type: COMMENT; Schema: -; Owner: -
--



--
-- Name: pgcrypto; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";


--
-- Name: EXTENSION "pgcrypto"; Type: COMMENT; Schema: -; Owner: -
--



--
-- Name: supabase_vault; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault";


--
-- Name: EXTENSION "supabase_vault"; Type: COMMENT; Schema: -; Owner: -
--



--
-- Name: uuid-ossp; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";


--
-- Name: EXTENSION "uuid-ossp"; Type: COMMENT; Schema: -; Owner: -
--



--
-- Name: account_status; Type: TYPE; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public'
      AND t.typname = 'account_status'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE TYPE "public"."account_status" AS ENUM (
    'active',
    'suspended'
);
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: call_status; Type: TYPE; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public'
      AND t.typname = 'call_status'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE TYPE "public"."call_status" AS ENUM (
    'ringing',
    'active',
    'ended',
    'missed',
    'declined'
);
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: call_type; Type: TYPE; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public'
      AND t.typname = 'call_type'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE TYPE "public"."call_type" AS ENUM (
    'audio',
    'video'
);
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: conversation_type; Type: TYPE; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public'
      AND t.typname = 'conversation_type'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE TYPE "public"."conversation_type" AS ENUM (
    'direct',
    'group'
);
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: discoverability_level; Type: TYPE; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public'
      AND t.typname = 'discoverability_level'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE TYPE "public"."discoverability_level" AS ENUM (
    'everyone',
    'contacts',
    'nobody'
);
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: feedback_category; Type: TYPE; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public'
      AND t.typname = 'feedback_category'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE TYPE "public"."feedback_category" AS ENUM (
    'performance',
    'messaging',
    'calls',
    'movements',
    'privacy',
    'other'
);
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: feedback_status; Type: TYPE; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public'
      AND t.typname = 'feedback_status'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE TYPE "public"."feedback_status" AS ENUM (
    'new',
    'reviewed',
    'in_progress',
    'resolved'
);
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: friend_request_status; Type: TYPE; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public'
      AND t.typname = 'friend_request_status'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE TYPE "public"."friend_request_status" AS ENUM (
    'pending',
    'accepted',
    'rejected',
    'cancelled'
);
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: group_permission; Type: TYPE; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public'
      AND t.typname = 'group_permission'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE TYPE "public"."group_permission" AS ENUM (
    'everyone',
    'admins'
);
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: member_role; Type: TYPE; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public'
      AND t.typname = 'member_role'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE TYPE "public"."member_role" AS ENUM (
    'member',
    'owner',
    'admin'
);
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: message_policy; Type: TYPE; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public'
      AND t.typname = 'message_policy'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE TYPE "public"."message_policy" AS ENUM (
    'everyone',
    'friend_request'
);
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: message_type; Type: TYPE; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public'
      AND t.typname = 'message_type'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE TYPE "public"."message_type" AS ENUM (
    'text',
    'image',
    'video',
    'document',
    'voice',
    'system',
    'gif',
    'location'
);
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: privacy_preset; Type: TYPE; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public'
      AND t.typname = 'privacy_preset'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE TYPE "public"."privacy_preset" AS ENUM (
    'maximum',
    'balanced',
    'open'
);
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: report_status; Type: TYPE; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public'
      AND t.typname = 'report_status'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE TYPE "public"."report_status" AS ENUM (
    'open',
    'reviewing',
    'resolved',
    'dismissed'
);
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: user_role; Type: TYPE; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public'
      AND t.typname = 'user_role'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE TYPE "public"."user_role" AS ENUM (
    'user',
    'admin'
);
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: visibility_level; Type: TYPE; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public'
      AND t.typname = 'visibility_level'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE TYPE "public"."visibility_level" AS ENUM (
    'everyone',
    'contacts',
    'selected',
    'nobody',
    'fav_friends'
);
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: accept_policy("uuid", integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."accept_policy"("p_policy_id" "uuid", "p_version" integer) RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  uid uuid := auth.uid();
  pol public.policies;
begin
  if uid is null then
    raise exception 'Not authenticated';
  end if;

  select * into pol from public.policies where id = p_policy_id;
  if pol.id is null or pol.status <> 'published' then
    raise exception 'Policy is not published';
  end if;
  if p_version <> pol.version then
    raise exception 'Version mismatch';
  end if;

  insert into public.policy_acceptances (policy_id, version, user_id)
  values (p_policy_id, p_version, uid)
  on conflict (policy_id, version, user_id) do nothing;

  perform public.log_policy_action(
    p_policy_id, pol.policy_key, 'accept',
    jsonb_build_object('version', p_version, 'user_id', uid)
  );
end;
$$;


SET default_tablespace = '';

SET default_table_access_method = "heap";

--
-- Name: message_receipts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."message_receipts" (
    "message_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "delivered_at" timestamp with time zone,
    "read_at" timestamp with time zone
);

ALTER TABLE ONLY "public"."message_receipts" REPLICA IDENTITY FULL;


--
-- Name: acknowledge_delivery("uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."acknowledge_delivery"("p_conversation_id" "uuid") RETURNS SETOF "public"."message_receipts"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  if not exists (
    select 1 from public.conversation_members
    where conversation_id = p_conversation_id and user_id = auth.uid()
  ) then
    raise exception 'Not a member of this conversation';
  end if;

  insert into public.message_receipts (message_id, user_id, delivered_at)
  select m.id, auth.uid(), now()
  from public.messages m
  where m.conversation_id = p_conversation_id
    and m.sender_id <> auth.uid()
  on conflict (message_id, user_id) do update
    set delivered_at = coalesce(public.message_receipts.delivered_at, now());

  return query
    select r.*
    from public.message_receipts r
    join public.messages m on m.id = r.message_id
    where m.conversation_id = p_conversation_id
      and r.user_id = auth.uid();
end;
$$;


--
-- Name: group_calls; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."group_calls" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "conversation_id" "uuid" NOT NULL,
    "created_by" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "call_type" "public"."call_type" DEFAULT 'audio'::"public"."call_type" NOT NULL,
    "status" "text" DEFAULT 'active'::"text" NOT NULL,
    "started_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "ended_at" timestamp with time zone,
    CONSTRAINT "group_calls_status_check" CHECK (("status" = ANY (ARRAY['active'::"text", 'ended'::"text"])))
);


--
-- Name: active_group_call("uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."active_group_call"("p_conversation_id" "uuid") RETURNS "public"."group_calls"
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select *
  from public.group_calls
  where conversation_id = p_conversation_id
    and status = 'active'
    and public.is_conversation_member(p_conversation_id, auth.uid())
  order by started_at desc
  limit 1;
$$;


--
-- Name: add_group_members("uuid", "uuid"[]); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."add_group_members"("p_conversation_id" "uuid", "p_user_ids" "uuid"[]) RETURNS integer
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_member uuid;
  v_max integer;
  v_added integer := 0;
  v_ids uuid[];
begin
  if not public.is_conversation_member(p_conversation_id, auth.uid()) then
    raise exception 'not a member of this conversation';
  end if;

  if not public.can_add_members(p_conversation_id, auth.uid()) then
    raise exception 'Only group admins can add members to this group.';
  end if;

  -- The same id twice must never count twice.
  select coalesce(array_agg(distinct x), array[]::uuid[])
  into v_ids
  from unnest(coalesce(p_user_ids, array[]::uuid[])) as x;

  if coalesce(array_length(v_ids, 1), 0) = 0 then
    return 0;
  end if;

  select coalesce((select (value)::text::int from public.platform_settings where key = 'max_group_members'), 256)
  into v_max;

  -- Only ids that are not already members can push the group over the limit.
  if (select count(*) from public.conversation_members where conversation_id = p_conversation_id)
     + (select count(*) from unnest(v_ids) as x
        where not exists (
          select 1 from public.conversation_members m
          where m.conversation_id = p_conversation_id and m.user_id = x
        )) > v_max then
    raise exception 'group member limit reached';
  end if;

  foreach v_member in array v_ids loop
    insert into public.conversation_members (conversation_id, user_id, role)
    values (p_conversation_id, v_member, 'member')
    on conflict do nothing;
    if found then
      v_added := v_added + 1;
    end if;
  end loop;

  return v_added;
end;
$$;


--
-- Name: admin_dashboard_stats(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."admin_dashboard_stats"() RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  r jsonb;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  SELECT jsonb_build_object(
    'total_users', (SELECT count(*) FROM public.profiles),
    'verified_users', (SELECT count(*) FROM public.profiles WHERE email_verified),
    'unverified_users', (SELECT count(*) FROM public.profiles WHERE NOT email_verified),
    'suspended_users', (SELECT count(*) FROM public.profiles WHERE status = 'suspended'),
    'admins', (SELECT count(*) FROM public.profiles WHERE role = 'admin'),
    'new_users_7d', (SELECT count(*) FROM public.profiles WHERE created_at > now() - interval '7 days'),
    'conversations', (SELECT count(*) FROM public.conversations),
    'group_conversations', (SELECT count(*) FROM public.conversations WHERE type = 'group'),
    'messages', (SELECT count(*) FROM public.messages),
    'messages_24h', (SELECT count(*) FROM public.messages WHERE created_at > now() - interval '24 hours'),
    'stories_active', (SELECT count(*) FROM public.stories WHERE expires_at > now()),
    'calls_total', (SELECT count(*) FROM public.calls),
    'open_reports', (SELECT count(*) FROM public.reports WHERE status = 'open'),
    'security_events_24h', (SELECT count(*) FROM public.security_logs WHERE created_at > now() - interval '24 hours')
  ) INTO r;

  RETURN r;
END;
$$;


--
-- Name: admin_database_health(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."admin_database_health"() RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  r jsonb;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  SELECT jsonb_build_object(
    'db_size_bytes', pg_database_size(current_database()),
    'public_tables', (SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'),
    'rls_enabled_tables', (
      SELECT count(*) FROM pg_tables t
      JOIN pg_class c ON c.relname = t.tablename
      JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = t.schemaname
      WHERE t.schemaname = 'public' AND c.relrowsecurity
    ),
    'active_connections', (SELECT count(*) FROM pg_stat_activity WHERE datname = current_database()),
    'storage_objects', (SELECT count(*) FROM storage.objects),
    'expired_messages', (SELECT count(*) FROM public.messages WHERE expires_at IS NOT NULL AND expires_at < now()),
    'oldest_message_at', (SELECT min(created_at) FROM public.messages),
    'latest_migration', (SELECT max(version) FROM supabase_migrations.schema_migrations)
  ) INTO r;

  RETURN r;
END;
$$;


--
-- Name: admin_list_users("text", integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."admin_list_users"("p_search" "text" DEFAULT ''::"text", "p_limit" integer DEFAULT 50, "p_offset" integer DEFAULT 0) RETURNS TABLE("id" "uuid", "username" "text", "display_name" "text", "avatar_url" "text", "role" "public"."user_role", "status" "public"."account_status", "email_verified" boolean, "email_masked" "text", "created_at" timestamp with time zone, "last_seen_at" timestamp with time zone, "message_count" bigint)
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  RETURN QUERY
  SELECT
    p.id, p.username, p.display_name, p.avatar_url, p.role, p.status, p.email_verified,
    CASE
      WHEN p.email IS NULL THEN NULL
      ELSE left(p.email, 1) || '***' || substring(p.email from position('@' in p.email))
    END,
    p.created_at, p.last_seen_at,
    (SELECT count(*) FROM public.messages m WHERE m.sender_id = p.id)
  FROM public.profiles p
  WHERE trim(coalesce(p_search, '')) = ''
     OR p.username ILIKE '%' || trim(p_search) || '%'
     OR p.display_name ILIKE '%' || trim(p_search) || '%'
  ORDER BY p.created_at DESC
  LIMIT greatest(1, least(p_limit, 200))
  OFFSET greatest(0, p_offset);
END;
$$;


--
-- Name: admin_reveal_email("uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."admin_reveal_email"("p_user_id" "uuid") RETURNS "text"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_email text;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  SELECT u.email INTO v_email FROM auth.users u WHERE u.id = p_user_id;

  INSERT INTO public.admin_audit_logs (admin_id, action, target_type, target_id, details)
  VALUES (
    auth.uid(),
    'reveal_email',
    'user',
    p_user_id,
    jsonb_build_object('reason', 'administrative review', 'at', now())
  );

  RETURN v_email;
END;
$$;


--
-- Name: admin_set_user_role("uuid", "public"."user_role"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."admin_set_user_role"("p_user_id" "uuid", "p_role" "public"."user_role") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  IF p_user_id = auth.uid() THEN
    RAISE EXCEPTION 'cannot change your own role';
  END IF;

  UPDATE public.profiles SET role = p_role WHERE id = p_user_id;

  INSERT INTO public.admin_audit_logs (admin_id, action, target_type, target_id, details)
  VALUES (auth.uid(), 'set_user_role', 'profile', p_user_id::text, jsonb_build_object('role', p_role));
END;
$$;


--
-- Name: admin_set_user_status("uuid", "public"."account_status"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."admin_set_user_status"("p_user_id" "uuid", "p_status" "public"."account_status") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  IF p_user_id = auth.uid() THEN
    RAISE EXCEPTION 'cannot change your own account status';
  END IF;

  UPDATE public.profiles SET status = p_status WHERE id = p_user_id;

  INSERT INTO public.admin_audit_logs (admin_id, action, target_type, target_id, details)
  VALUES (auth.uid(), 'set_user_status', 'profile', p_user_id::text, jsonb_build_object('status', p_status));
END;
$$;


--
-- Name: calls; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."calls" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "conversation_id" "uuid" NOT NULL,
    "initiator_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "call_type" "public"."call_type" DEFAULT 'audio'::"public"."call_type" NOT NULL,
    "status" "public"."call_status" DEFAULT 'ringing'::"public"."call_status" NOT NULL,
    "started_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "ended_at" timestamp with time zone,
    "callee_id" "uuid"
);

ALTER TABLE ONLY "public"."calls" REPLICA IDENTITY FULL;


--
-- Name: answer_call("uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."answer_call"("p_call_id" "uuid") RETURNS "public"."calls"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare v_uid uuid := auth.uid(); v_row public.calls;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  select * into v_row from public.calls where id = p_call_id;
  if v_row.id is null then raise exception 'Call not found'; end if;
  if v_row.initiator_id <> v_uid
     and v_row.callee_id is distinct from v_uid
     and not (v_row.callee_id is null and public.is_conversation_member(v_row.conversation_id, v_uid)) then
    raise exception 'You are not a participant in this call';
  end if;
  if v_row.status not in ('ringing','active') then
    raise exception 'This call is no longer active';
  end if;
  update public.calls set status = 'active' where id = p_call_id returning * into v_row;
  return v_row;
end;
$$;


--
-- Name: apply_disappearing_timer(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."apply_disappearing_timer"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
    declare
      v_seconds integer;
    begin
      select nullif(disappearing_seconds, 0) into v_seconds
      from public.conversations
      where id = new.conversation_id;

      if v_seconds is null then
        new.expires_at := null;
      else
        new.expires_at := greatest(new.created_at, now()) + (v_seconds || ' seconds')::interval;
      end if;

      return new;
    end;
    $$;


--
-- Name: apply_message_tombstone("uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."apply_message_tombstone"("p_message_id" "uuid") RETURNS "text"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_media text;
begin
  select media_path into v_media from public.messages where id = p_message_id;

  update public.messages
     set deleted_for_everyone = true,
         ciphertext = '',
         iv = '',
         media_path = null,
         media_meta = null,
         preview_text = null,
         edited_at = null
   where id = p_message_id
     and deleted_for_everyone = false;

  return v_media;
end;
$$;


--
-- Name: apply_message_tombstone("uuid", "uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."apply_message_tombstone"("p_message_id" "uuid", "p_deleted_by" "uuid" DEFAULT NULL::"uuid") RETURNS "text"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_media text;
  v_deleter uuid := p_deleted_by;
begin
  select media_path into v_media from public.messages where id = p_message_id;

  if v_deleter is null then
    select requested_by into v_deleter
      from public.message_deletion_requests
     where message_id = p_message_id
     order by created_at desc
     limit 1;
  end if;

  update public.messages
     set deleted_for_everyone = true,
         deleted_by = coalesce(v_deleter, deleted_by, sender_id),
         ciphertext = '',
         iv = '',
         media_path = null,
         media_meta = null,
         preview_text = null,
         edited_at = null
   where id = p_message_id
     and deleted_for_everyone = false;

  return v_media;
end;
$$;


--
-- Name: apply_privacy_preset("public"."privacy_preset"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."apply_privacy_preset"("p_preset" "public"."privacy_preset") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  IF p_preset = 'maximum' THEN
    UPDATE public.privacy_settings SET
      discoverability = 'contacts', who_can_message = 'contacts',
      profile_photo = 'contacts', cover_photo = 'nobody', bio = 'contacts',
      about = 'nobody', online_status = 'nobody', last_seen = 'nobody',
      read_receipts = 'nobody', activity_status = 'nobody',
      auto_privacy_rules = true, updated_at = now()
    WHERE user_id = auth.uid();
  ELSIF p_preset = 'open' THEN
    UPDATE public.privacy_settings SET
      discoverability = 'everyone', who_can_message = 'everyone',
      profile_photo = 'everyone', cover_photo = 'everyone', bio = 'everyone',
      about = 'everyone', online_status = 'everyone', last_seen = 'everyone',
      read_receipts = 'everyone', activity_status = 'everyone',
      auto_privacy_rules = false, updated_at = now()
    WHERE user_id = auth.uid();
  ELSE
    UPDATE public.privacy_settings SET
      discoverability = 'everyone', who_can_message = 'everyone',
      profile_photo = 'everyone', cover_photo = 'contacts', bio = 'everyone',
      about = 'contacts', online_status = 'contacts', last_seen = 'contacts',
      read_receipts = 'contacts', activity_status = 'contacts',
      auto_privacy_rules = true, updated_at = now()
    WHERE user_id = auth.uid();
  END IF;
  UPDATE public.notification_preferences SET preset = p_preset, updated_at = now() WHERE user_id = auth.uid();
  INSERT INTO public.privacy_audit (user_id, action, detail)
  VALUES (auth.uid(), 'preset_applied', jsonb_build_object('preset', p_preset));
END;
$$;


--
-- Name: can_add_members("uuid", "uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."can_add_members"("cid" "uuid", "uid" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select public.is_conversation_member(cid, uid)
     and (
       public.conversation_permission(cid, 'add_members') = 'everyone'
       or public.is_conversation_admin(cid, uid)
     );
$$;


--
-- Name: can_discover("uuid", "uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."can_discover"("p_viewer" "uuid", "p_target" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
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


--
-- Name: can_message("uuid", "uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."can_message"("p_sender" "uuid", "p_receiver" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  lvl public.visibility_level;
  policy public.message_policy;
begin
  if p_sender = p_receiver then return true; end if;
  if public.is_blocked(p_sender, p_receiver) then return false; end if;

  -- New gate: the receiver may require an accepted friend request.
  select message_policy into policy
  from public.privacy_settings where user_id = p_receiver;
  if policy = 'friend_request' and not public.is_friend(p_sender, p_receiver) then
    return false;
  end if;

  -- Existing visibility rules.
  select who_can_message into lvl
  from public.privacy_settings where user_id = p_receiver;
  if lvl is null or lvl = 'everyone' then return true; end if;
  if lvl = 'nobody' then return false; end if;
  if lvl = 'contacts' then return public.is_contact(p_receiver, p_sender); end if;
  return exists (
    select 1 from public.privacy_exceptions
    where user_id = p_receiver and target_id = p_sender and field = 'message' and allowed
  );
end;
$$;


--
-- Name: can_pin_in_conversation("uuid", "uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."can_pin_in_conversation"("cid" "uuid", "uid" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select public.is_conversation_member(cid, uid)
     and (
       public.conversation_permission(cid, 'pin') = 'everyone'
       or public.is_conversation_admin(cid, uid)
     );
$$;


--
-- Name: can_send_in_conversation("uuid", "uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."can_send_in_conversation"("cid" "uuid", "uid" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select public.is_conversation_member(cid, uid)
     and (
       public.conversation_permission(cid, 'send') = 'everyone'
       or public.is_conversation_admin(cid, uid)
     );
$$;


--
-- Name: can_start_calls("uuid", "uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."can_start_calls"("cid" "uuid", "uid" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select public.is_conversation_member(cid, uid)
     and (
       public.conversation_permission(cid, 'start_calls') = 'everyone'
       or public.is_conversation_admin(cid, uid)
     );
$$;


--
-- Name: can_view_field("uuid", "uuid", "text"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."can_view_field"("p_owner" "uuid", "p_viewer" "uuid", "p_field" "text") RETURNS boolean
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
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


--
-- Name: can_view_last_seen("uuid", "uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."can_view_last_seen"("target" "uuid", "viewer" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select case
    when target = viewer then true
    -- A blocked relationship hides last seen in both directions.
    when exists (
      select 1 from public.blocks
      where (blocker_id = target and blocked_id = viewer)
         or (blocker_id = viewer and blocked_id = target)
    ) then false
    -- Explicit deny override.
    when exists (
      select 1 from public.privacy_exceptions
      where user_id = target and target_id = viewer and field = 'last_seen' and allowed = false
    ) then false
    else
      case coalesce(
        (select last_seen::text from public.privacy_settings where user_id = target),
        'contacts'
      )
        when 'everyone' then true
        when 'contacts' then public.shares_conversation(target, viewer)
        when 'selected' then exists (
          select 1 from public.privacy_exceptions
          where user_id = target and target_id = viewer and field = 'last_seen' and allowed = true
        )
        when 'nobody' then false
        else false
      end
    end
  end;
$$;


--
-- Name: can_view_online("uuid", "uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."can_view_online"("target" "uuid", "viewer" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select case
    when target = viewer then true
    when exists (
      select 1 from public.blocks
      where (blocker_id = target and blocked_id = viewer)
         or (blocker_id = viewer and blocked_id = target)
    ) then false
    when exists (
      select 1 from public.privacy_exceptions
      where user_id = target and target_id = viewer and field = 'online_status' and allowed = false
    ) then false
    else
      case coalesce(
        (select online_status::text from public.privacy_settings where user_id = target),
        'contacts'
      )
        when 'everyone' then true
        when 'contacts' then public.shares_conversation(target, viewer)
        when 'selected' then exists (
          select 1 from public.privacy_exceptions
          where user_id = target and target_id = viewer and field = 'online_status' and allowed = true
        )
        when 'nobody' then false
        else false
      end
    end
  end;
$$;


--
-- Name: can_view_story("uuid", "uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."can_view_story"("owner" "uuid", "viewer" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select case
    when owner = viewer then true
    when exists (
      select 1 from public.privacy_exceptions
      where user_id = owner and target_id = viewer and field = 'story' and allowed = false
    ) then false
    else
      case coalesce(
        (select story_audience from public.privacy_settings where user_id = owner),
        'contacts'
      )
        when 'everyone' then true
        when 'contacts' then public.shares_conversation(owner, viewer)
        when 'selected' then exists (
          select 1 from public.privacy_exceptions
          where user_id = owner and target_id = viewer and field = 'story' and allowed = true
        )
        else false
      end
    end
  end;
$$;


--
-- Name: cancel_message_deletion("uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."cancel_message_deletion"("p_request_id" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare v_uid uuid := auth.uid(); v_count integer;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;

  update public.message_deletion_requests
     set cancelled_at = now()
   where id = p_request_id
     and requested_by = v_uid
     and executed_at is null
     and cancelled_at is null
     and execute_after > now();

  get diagnostics v_count = row_count;
  return v_count > 0;
end;
$$;


--
-- Name: check_login_throttle("text"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."check_login_throttle"("p_identifier" "text") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_max integer;
  v_window integer;
  v_fails integer;
BEGIN
  SELECT coalesce((SELECT (value)::text::int FROM public.platform_settings WHERE key = 'login_max_attempts'), 5) INTO v_max;
  SELECT coalesce((SELECT (value)::text::int FROM public.platform_settings WHERE key = 'login_lockout_minutes'), 15) INTO v_window;

  SELECT count(*) INTO v_fails
  FROM public.security_logs
  WHERE event_type = 'login_failed'
    AND lower(metadata->>'identifier') = lower(trim(p_identifier))
    AND created_at > now() - (v_window || ' minutes')::interval;

  RETURN jsonb_build_object(
    'locked', v_fails >= v_max,
    'attempts', v_fails,
    'max', v_max,
    'window_minutes', v_window
  );
END;
$$;


--
-- Name: check_username_available("text"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."check_username_available"("p_username" "text") RETURNS boolean
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $_$
declare
  v text := lower(btrim(coalesce(p_username, '')));
begin
  if v !~ '^[a-z0-9_]{3,20}$' then
    return false;
  end if;
  return not exists (select 1 from public.profiles where lower(username) = v);
end;
$_$;


--
-- Name: claim_referral("text"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."claim_referral"("p_code" "text") RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_uid uuid := auth.uid();
  v_referrer uuid;
  v_code text := upper(trim(coalesce(p_code, '')));
  v_inserted integer;
begin
  if v_uid is null or v_code = '' then
    return false;
  end if;

  select rc.user_id into v_referrer from public.referral_codes rc where rc.code = v_code;
  if v_referrer is null or v_referrer = v_uid then
    return false;
  end if;

  insert into public.referrals (referrer_id, referred_id, code)
  values (v_referrer, v_uid, v_code)
  on conflict (referred_id) do nothing;

  get diagnostics v_inserted = row_count;
  return v_inserted > 0;
end;
$$;


--
-- Name: clear_secret_auth_failures(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."clear_secret_auth_failures"() RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Not authenticated';
  end if;

  update public.secret_chat_lockouts
  set failed_attempts = 0, updated_at = now()
  where user_id = uid and (locked_until is null or locked_until <= now());
end;
$$;


--
-- Name: conversation_permission("uuid", "text"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."conversation_permission"("cid" "uuid", "p_column" "text") RETURNS "public"."group_permission"
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_type public.conversation_type;
  v_value public.group_permission;
begin
  select c.type, case p_column
                   when 'send' then c.who_can_send
                   when 'add_members' then c.who_can_add_members
                   when 'start_calls' then c.who_can_start_calls
                   when 'pin' then c.who_can_pin
                 end
    into v_type, v_value
  from public.conversations c
  where c.id = cid;

  if v_type is null or v_type = 'direct' then
    return 'everyone';
  end if;

  return coalesce(v_value, 'everyone');
end;
$$;


--
-- Name: conversation_summaries(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."conversation_summaries"() RETURNS TABLE("id" "uuid", "type" "public"."conversation_type", "title" "text", "avatar_url" "text", "last_message_at" timestamp with time zone, "disappearing_seconds" integer, "unread_count" bigint, "member_count" bigint, "peer_id" "uuid", "peer_username" "text", "peer_display_name" "text", "peer_avatar_url" "text", "last_ciphertext" "text", "last_iv" "text", "last_type" "public"."message_type", "last_sender" "uuid", "last_created_at" timestamp with time zone)
    LANGUAGE "sql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT
    r.id, r.type, r.title, r.avatar_url, r.last_message_at, r.disappearing_seconds,
    r.unread_count, r.member_count, r.peer_id, r.peer_username, r.peer_display_name,
    CASE
      WHEN r.peer_id IS NOT NULL
       AND public.can_view_field(r.peer_id, auth.uid(), 'profile_photo')
      THEN r.peer_avatar_url
      ELSE NULL
    END AS peer_avatar_url,
    r.last_ciphertext, r.last_iv, r.last_type, r.last_sender, r.last_created_at
  FROM public.conversation_summaries_raw() r
$$;


--
-- Name: conversation_summaries_raw(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."conversation_summaries_raw"() RETURNS TABLE("id" "uuid", "type" "public"."conversation_type", "title" "text", "avatar_url" "text", "last_message_at" timestamp with time zone, "disappearing_seconds" integer, "unread_count" bigint, "member_count" bigint, "peer_id" "uuid", "peer_username" "text", "peer_display_name" "text", "peer_avatar_url" "text", "last_ciphertext" "text", "last_iv" "text", "last_type" "public"."message_type", "last_sender" "uuid", "last_created_at" timestamp with time zone)
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT
    c.id, c.type, c.title, c.avatar_url, c.last_message_at, c.disappearing_seconds,
    (
      SELECT count(*) FROM public.messages m2
      WHERE m2.conversation_id = c.id
        AND m2.sender_id <> auth.uid()
        AND m2.created_at > me.last_read_at
    ) AS unread_count,
    (SELECT count(*) FROM public.conversation_members cm3 WHERE cm3.conversation_id = c.id) AS member_count,
    peer.id, peer.username, peer.display_name, peer.avatar_url,
    lm.ciphertext, lm.iv, lm.msg_type, lm.sender_id, lm.created_at
  FROM public.conversations c
  JOIN public.conversation_members me ON me.conversation_id = c.id AND me.user_id = auth.uid()
  LEFT JOIN LATERAL (
    SELECT p.id, p.username, p.display_name, p.avatar_url
    FROM public.conversation_members cm
    JOIN public.profiles p ON p.id = cm.user_id
    WHERE cm.conversation_id = c.id AND cm.user_id <> auth.uid()
    ORDER BY cm.joined_at
    LIMIT 1
  ) peer ON c.type = 'direct'::public.conversation_type
  LEFT JOIN LATERAL (
    SELECT m.ciphertext, m.iv, m.msg_type, m.sender_id, m.created_at
    FROM public.messages m
    WHERE m.conversation_id = c.id
    ORDER BY m.created_at DESC
    LIMIT 1
  ) lm ON true
  ORDER BY c.last_message_at DESC
  LIMIT 200;
$$;


--
-- Name: count_unseen_movements(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."count_unseen_movements"() RETURNS integer
    LANGUAGE "sql" STABLE
    SET "search_path" TO 'public'
    AS $$
  SELECT count(*)::int
  FROM public.stories s
  WHERE s.expires_at > now()
    AND s.user_id <> auth.uid()
    AND NOT EXISTS (
      SELECT 1 FROM public.story_views v
      WHERE v.story_id = s.id AND v.viewer_id = auth.uid()
    );
$$;


--
-- Name: create_conversation("public"."conversation_type", "text", "uuid"[]); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."create_conversation"("p_type" "public"."conversation_type", "p_title" "text", "p_member_ids" "uuid"[]) RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_id uuid;
  v_uid uuid := auth.uid();
  v_member uuid;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;

  if p_type = 'direct' then
    if coalesce(array_length(p_member_ids, 1), 0) <> 1 then
      raise exception 'direct conversations require exactly one peer';
    end if;

    select c.id into v_id
    from public.conversations c
    join public.conversation_members a on a.conversation_id = c.id and a.user_id = v_uid
    join public.conversation_members b on b.conversation_id = c.id and b.user_id = p_member_ids[1]
    where c.type = 'direct'
    limit 1;

    if v_id is not null then
      return v_id;
    end if;

    -- No existing conversation: the receiver's message policy applies.
    if not public.can_message(v_uid, p_member_ids[1]) then
      raise exception 'This person only accepts messages from friends. Send a friend request first.'
        using errcode = '42501';
    end if;
  end if;

  insert into public.conversations (type, title, created_by)
  values (p_type, nullif(trim(coalesce(p_title, '')), ''), v_uid)
  returning id into v_id;

  insert into public.conversation_members (conversation_id, user_id, role)
  values (v_id, v_uid, 'owner');

  foreach v_member in array coalesce(p_member_ids, array[]::uuid[]) loop
    if v_member <> v_uid then
      insert into public.conversation_members (conversation_id, user_id, role)
      values (v_id, v_member, 'member')
      on conflict do nothing;
    end if;
  end loop;

  return v_id;
end;
$$;


--
-- Name: group_invites; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."group_invites" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "conversation_id" "uuid" NOT NULL,
    "created_by" "uuid" NOT NULL,
    "token" "text" NOT NULL,
    "expires_at" timestamp with time zone,
    "max_uses" integer,
    "uses" integer DEFAULT 0 NOT NULL,
    "revoked_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


--
-- Name: create_group_invite("uuid", integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."create_group_invite"("p_conversation_id" "uuid", "p_expires_hours" integer DEFAULT NULL::integer, "p_max_uses" integer DEFAULT NULL::integer) RETURNS "public"."group_invites"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare v_role text; v_row public.group_invites;
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  select role::text into v_role from conversation_members
    where conversation_id = p_conversation_id and user_id = auth.uid();
  if v_role is null then raise exception 'You are not a member of this group'; end if;
  if v_role not in ('owner','admin') then
    raise exception 'Only the owner or an admin can create invite links';
  end if;
  insert into group_invites (conversation_id, created_by, token, expires_at, max_uses)
  values (
    p_conversation_id,
    auth.uid(),
    replace(gen_random_uuid()::text,'-','') || replace(gen_random_uuid()::text,'-',''),
    case when p_expires_hours is null then null
         else now() + make_interval(hours => p_expires_hours) end,
    p_max_uses
  ) returning * into v_row;
  return v_row;
end;
$$;


--
-- Name: delete_message_for_everyone("uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."delete_message_for_everyone"("p_message_id" "uuid") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_row public.messages;
  v_media text;
begin
  if auth.uid() is null then
    raise exception 'Sign in before deleting a message.' using errcode = '42501';
  end if;

  select * into v_row from public.messages where id = p_message_id for update;
  if not found then
    raise exception 'Message not found.' using errcode = 'P0002';
  end if;

  if v_row.sender_id <> auth.uid() and not public.is_admin() then
    raise exception 'You can only delete your own messages for everyone.' using errcode = '42501';
  end if;

  if v_row.deleted_for_everyone then
    return jsonb_build_object('message', to_jsonb(v_row), 'media_path', null);
  end if;

  v_media := v_row.media_path;

  update public.messages
     set deleted_for_everyone = true,
         deleted_by = auth.uid(),
         ciphertext = '',
         iv = '',
         media_path = null,
         media_meta = null,
         preview_text = null,
         edited_at = null
   where id = p_message_id
  returning * into v_row;

  return jsonb_build_object('message', to_jsonb(v_row), 'media_path', v_media);
end;
$$;


--
-- Name: delete_message_for_me("uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."delete_message_for_me"("p_message_id" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_conv uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in before deleting a message.' using errcode = '42501';
  end if;

  select conversation_id into v_conv from public.messages where id = p_message_id;
  if v_conv is null then
    raise exception 'Message not found.' using errcode = 'P0002';
  end if;

  if not public.is_conversation_member(v_conv, auth.uid()) then
    raise exception 'You are not a member of this conversation.' using errcode = '42501';
  end if;

  insert into public.message_deletions (user_id, message_id)
  values (auth.uid(), p_message_id)
  on conflict (user_id, message_id) do nothing;

  return true;
end;
$$;


--
-- Name: deliver_due_scheduled_messages(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."deliver_due_scheduled_messages"() RETURNS integer
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  row_rec record;
  new_message_id uuid;
  delivered integer := 0;
begin
  for row_rec in
    select *
    from public.scheduled_messages
    where status = 'pending'
      and scheduled_for <= now()
    order by scheduled_for
    limit 100
    for update skip locked
  loop
    -- Authorization: the sender must still belong to the conversation.
    if not exists (
      select 1 from public.conversation_members m
      where m.conversation_id = row_rec.conversation_id
        and m.user_id = row_rec.sender_id
    ) then
      update public.scheduled_messages
        set status = 'failed',
            failure_reason = 'Sender is no longer a member of this conversation.'
        where id = row_rec.id;
      continue;
    end if;

    insert into public.messages (
      conversation_id, sender_id, ciphertext, iv, msg_type,
      media_path, media_meta, reply_to_id
    ) values (
      row_rec.conversation_id, row_rec.sender_id, row_rec.ciphertext, row_rec.iv,
      row_rec.msg_type, row_rec.media_path, row_rec.media_meta, row_rec.reply_to_id
    )
    returning id into new_message_id;

    update public.scheduled_messages
      set status = 'sent', sent_message_id = new_message_id
      where id = row_rec.id;

    delivered := delivered + 1;
  end loop;

  return delivered;
end;
$$;


--
-- Name: deliver_due_scheduled_messages("text", integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."deliver_due_scheduled_messages"("p_worker_id" "text" DEFAULT 'worker'::"text", "p_batch" integer DEFAULT 50) RETURNS TABLE("delivered" integer, "suppressed" integer, "failed" integer, "retried" integer)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  row_rec record;
  new_message_id uuid;
  v_delivered integer := 0;
  v_suppressed integer := 0;
  v_failed integer := 0;
  v_retried integer := 0;
  v_secret boolean;
  v_blocked boolean;
  v_member boolean;
  v_attempts integer;
  v_backoff interval;
begin
  -- Reclaim rows whose worker died mid-flight. Without this a crash between
  -- claiming and committing would strand the job in 'processing' forever.
  update public.scheduled_messages
     set status = 'pending',
         locked_at = null,
         locked_by = null
   where status = 'processing'
     and locked_at < now() - interval '5 minutes';

  for row_rec in
    select *
      from public.scheduled_messages
     where status = 'pending'
       and scheduled_for <= now()
       and (next_attempt_at is null or next_attempt_at <= now())
     order by scheduled_for
     limit p_batch
     for update skip locked
  loop
    -- Claim. The row is locked for the duration of this transaction, so a
    -- second worker running at the same time skips it rather than duplicating.
    update public.scheduled_messages
       set status = 'processing',
           locked_at = now(),
           locked_by = p_worker_id
     where id = row_rec.id;

    v_attempts := coalesce(row_rec.attempts, 0);

    -- Secret Chats never deliver and never notify. Checked before anything is
    -- written so a suppressed job cannot leak into the message timeline.
    select exists (
      select 1 from public.secret_chats sc
       where sc.conversation_id = row_rec.conversation_id
    ) into v_secret;

    if v_secret then
      update public.scheduled_messages
         set status = 'suppressed',
             failure_reason = 'Secret Chats never deliver scheduled messages.',
             locked_at = null,
             locked_by = null
       where id = row_rec.id;
      v_suppressed := v_suppressed + 1;
      continue;
    end if;

    -- The sender must still belong to the conversation.
    select exists (
      select 1 from public.conversation_members m
       where m.conversation_id = row_rec.conversation_id
         and m.user_id = row_rec.sender_id
    ) into v_member;

    if not v_member then
      update public.scheduled_messages
         set status = 'failed',
             failure_reason = 'Sender is no longer a member of this conversation.',
             locked_at = null,
             locked_by = null
       where id = row_rec.id;
      v_failed := v_failed + 1;
      continue;
    end if;

    -- A recipient who blocked the sender must not receive the message.
    select exists (
      select 1
        from public.conversation_members m
       where m.conversation_id = row_rec.conversation_id
         and m.user_id <> row_rec.sender_id
         and public.is_blocked(m.user_id, row_rec.sender_id)
    ) into v_blocked;

    if v_blocked then
      update public.scheduled_messages
         set status = 'failed',
             failure_reason = 'A recipient has blocked the sender.',
             locked_at = null,
             locked_by = null
       where id = row_rec.id;
      v_failed := v_failed + 1;
      continue;
    end if;

    begin
      insert into public.messages (
        conversation_id, sender_id, ciphertext, iv, msg_type,
        media_path, media_meta, reply_to_id
      ) values (
        row_rec.conversation_id, row_rec.sender_id, row_rec.ciphertext, row_rec.iv,
        row_rec.msg_type, row_rec.media_path, row_rec.media_meta, row_rec.reply_to_id
      )
      returning id into new_message_id;

      update public.scheduled_messages
         set status = 'sent',
             sent_message_id = new_message_id,
             attempts = v_attempts + 1,
             locked_at = null,
             locked_by = null,
             failure_reason = null
       where id = row_rec.id;

      v_delivered := v_delivered + 1;
    exception when others then
      -- Transient failure. Back off exponentially and try again, up to five
      -- attempts, then give up and leave a reason the sender can read.
      v_attempts := v_attempts + 1;
      v_backoff := least(interval '1 hour', interval '30 seconds' * power(2, v_attempts));

      update public.scheduled_messages
         set attempts = v_attempts,
             status = case when v_attempts >= 5 then 'failed' else 'pending' end,
             next_attempt_at = case when v_attempts >= 5 then null else now() + v_backoff end,
             failure_reason = case
               when v_attempts >= 5 then 'Delivery failed after 5 attempts: ' || sqlerrm
               else 'Retrying after error: ' || sqlerrm
             end,
             locked_at = null,
             locked_by = null
       where id = row_rec.id;

      if v_attempts >= 5 then
        v_failed := v_failed + 1;
      else
        v_retried := v_retried + 1;
      end if;
    end;
  end loop;

  return query select v_delivered, v_suppressed, v_failed, v_retried;
end;
$$;


--
-- Name: dispatch_call_end_push(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."dispatch_call_end_push"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  if new.status = old.status then
    return new;
  end if;

  if new.status not in ('ended', 'declined', 'missed')
     and not (old.status = 'ringing' and new.status = 'active') then
    return new;
  end if;

  perform public.push_dispatch(jsonb_build_object(
    'category', 'call_end',
    'call_id', new.id,
    -- The device that acted must not be told to stop ringing. auth.uid() is the
    -- caller for a client-driven update; the initiator is the fallback for a
    -- server-side transition.
    'actor_id', coalesce(auth.uid(), new.initiator_id),
    'call_status', new.status
  ));
  return new;
end;
$$;


--
-- Name: dispatch_call_push(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."dispatch_call_push"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  perform public.push_dispatch(jsonb_build_object(
    'category', 'call',
    'call_id', new.id,
    'actor_id', new.initiator_id
  ));
  return new;
end;
$$;


--
-- Name: dispatch_message_push(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."dispatch_message_push"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  secret text;
  vaulted integer;
begin
  select count(*) into vaulted
  from public.secret_chats s
  join public.conversation_members m
    on m.conversation_id = s.conversation_id
  where s.conversation_id = new.conversation_id
    and m.user_id <> new.sender_id
    and s.user_id = m.user_id;

  -- Every recipient has this conversation in their vault: nothing to notify.
  if vaulted > 0 and vaulted >= (
    select count(*) from public.conversation_members m
    where m.conversation_id = new.conversation_id
      and m.user_id <> new.sender_id
  ) then
    return new;
  end if;

  select value #>> '{}' into secret
  from public.platform_settings
  where key = 'push_dispatch_secret';

  if secret is null or secret = '' then
    return new;
  end if;

  perform net.http_post(
    url := 'https://cfzvlsiouxajidyomvrh.supabase.co/functions/v1/push-send',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-push-secret', secret
    ),
    body := jsonb_build_object('message_id', new.id, 'category', 'message'),
    timeout_milliseconds := 5000
  );

  return new;
end;
$$;


--
-- Name: dispatch_story_answer_push(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."dispatch_story_answer_push"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  perform public.push_dispatch(jsonb_build_object(
    'category', 'story_reply',
    'story_id', new.story_id,
    'answer_id', extract(epoch from new.created_at)::bigint::text,
    'actor_id', new.user_id
  ));
  return new;
end;
$$;


--
-- Name: dispatch_story_like_push(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."dispatch_story_like_push"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  perform public.push_dispatch(jsonb_build_object(
    'category', 'story_like',
    'story_id', new.story_id,
    'like_id', extract(epoch from new.created_at)::bigint::text,
    'actor_id', new.user_id
  ));
  return new;
end;
$$;


--
-- Name: dispatch_story_push(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."dispatch_story_push"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  perform public.push_dispatch(jsonb_build_object(
    'category', 'movement',
    'story_id', new.id,
    'actor_id', new.user_id
  ));
  return new;
end;
$$;


--
-- Name: messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."messages" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "conversation_id" "uuid" NOT NULL,
    "sender_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "ciphertext" "text" NOT NULL,
    "iv" "text" NOT NULL,
    "msg_type" "public"."message_type" DEFAULT 'text'::"public"."message_type" NOT NULL,
    "media_path" "text",
    "media_meta" "jsonb",
    "reply_to_id" "uuid",
    "expires_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "deleted_for_everyone" boolean DEFAULT false NOT NULL,
    "edited_at" timestamp with time zone,
    "preview_text" "text",
    "movement_id" "uuid",
    "deleted_by" "uuid"
);

ALTER TABLE ONLY "public"."messages" REPLICA IDENTITY FULL;


--
-- Name: COLUMN "messages"."media_meta"; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN "public"."messages"."media_meta" IS 'Encrypted-media metadata: name, size, mime, iv. GIFs also carry width, height, source and source_id.';


--
-- Name: COLUMN "messages"."edited_at"; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN "public"."messages"."edited_at" IS 'Set when the sender rewrote the body. The row keeps its id and created_at so ordering never shifts.';


--
-- Name: COLUMN "messages"."preview_text"; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN "public"."messages"."preview_text" IS 'Transient plaintext preview used only to build a push payload. Cleared by push-send immediately after dispatch.';


--
-- Name: edit_message("uuid", "text", "text"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."edit_message"("p_message_id" "uuid", "p_ciphertext" "text", "p_iv" "text") RETURNS "public"."messages"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  m public.messages;
begin
  select * into m from public.messages where id = p_message_id for update;

  if not found then
    raise exception 'Message not found';
  end if;

  if m.sender_id <> auth.uid() then
    raise exception 'You can only edit your own messages';
  end if;

  if m.deleted_for_everyone then
    raise exception 'This message was deleted';
  end if;

  if now() - m.created_at > interval '60 seconds' then
    raise exception 'Messages can only be edited within 60 seconds of sending';
  end if;

  if p_ciphertext is null or length(p_ciphertext) = 0 then
    raise exception 'Message body is required';
  end if;

  update public.messages
     set ciphertext = p_ciphertext,
         iv = p_iv,
         edited_at = now()
   where id = p_message_id
  returning * into m;

  return m;
end;
$$;


--
-- Name: end_call("uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."end_call"("p_call_id" "uuid") RETURNS "public"."calls"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare v_uid uuid := auth.uid(); v_row public.calls;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  select * into v_row from public.calls where id = p_call_id;
  if v_row.id is null then raise exception 'Call not found'; end if;
  if v_row.initiator_id <> v_uid
     and v_row.callee_id is distinct from v_uid
     and not (v_row.callee_id is null and public.is_conversation_member(v_row.conversation_id, v_uid)) then
    raise exception 'You are not a participant in this call';
  end if;
  update public.calls
    set status = 'ended', ended_at = coalesce(ended_at, now())
    where id = p_call_id
    returning * into v_row;
  return v_row;
end;
$$;


--
-- Name: end_group_call_for_all("uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."end_group_call_for_all"("p_group_call_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_uid uuid := auth.uid();
  v_call public.group_calls;
begin
  if v_uid is null then
    raise exception 'You need to be signed in to end a call.';
  end if;

  select * into v_call from public.group_calls where id = p_group_call_id;

  if v_call.id is null then
    raise exception 'Call not found.';
  end if;

  if v_call.created_by <> v_uid
     and not public.group_call_is_admin(v_call.conversation_id, v_uid) then
    raise exception 'Only the call creator or a group admin can end the call for everyone.';
  end if;

  update public.group_calls
  set status = 'ended', ended_at = now()
  where id = p_group_call_id;

  update public.group_call_participants
  set status = 'left', left_at = now()
  where group_call_id = p_group_call_id
    and status <> 'left';
end;
$$;


--
-- Name: enforce_conversation_pin_limit(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."enforce_conversation_pin_limit"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
  if (select count(*) from public.conversation_pins where user_id = new.user_id) >= 3 then
    raise exception 'You can pin at most 3 chats.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;


--
-- Name: enforce_group_add_privacy(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."enforce_group_add_privacy"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  actor uuid := auth.uid();
  pref text;
  conv_type text;
begin
  -- Joining yourself (invite link, own row on group creation) is always allowed.
  if actor is null or new.user_id = actor then
    return new;
  end if;

  select type into conv_type from public.conversations where id = new.conversation_id;
  if conv_type is distinct from 'group' then
    return new;
  end if;

  select coalesce(who_can_add_to_groups, 'contacts') into pref
    from public.privacy_settings where user_id = new.user_id;
  pref := coalesce(pref, 'contacts');

  if pref = 'nobody' then
    raise exception 'This person does not accept group invitations.'
      using errcode = '42501';
  end if;

  if pref = 'contacts' and not public.shares_conversation(new.user_id, actor) then
    raise exception 'This person only accepts group invitations from contacts.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;


--
-- Name: enforce_group_permission_changes(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."enforce_group_permission_changes"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  if new.who_can_send is distinct from old.who_can_send
     or new.who_can_add_members is distinct from old.who_can_add_members
     or new.who_can_start_calls is distinct from old.who_can_start_calls
     or new.who_can_pin is distinct from old.who_can_pin then
    -- auth.uid() is null for the service role, which bypasses RLS by design.
    if auth.uid() is not null
       and not public.is_conversation_admin(old.id, auth.uid())
       and not public.is_admin() then
      raise exception 'Only the group owner or an admin can change group permissions.'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;


--
-- Name: enforce_message_pin_limit(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."enforce_message_pin_limit"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
  if (select count(*) from public.message_pins where conversation_id = new.conversation_id) >= 3 then
    raise exception 'A conversation can have at most 3 pinned messages.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;


--
-- Name: ensure_privacy_defaults(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."ensure_privacy_defaults"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  INSERT INTO public.notification_preferences (user_id) VALUES (NEW.id) ON CONFLICT DO NOTHING;
  INSERT INTO public.privacy_settings (user_id) VALUES (NEW.id) ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;


--
-- Name: ensure_referral_code(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."ensure_referral_code"() RETURNS "text"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_uid uuid := auth.uid();
  v_code text;
  v_try integer := 0;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;

  select rc.code into v_code from public.referral_codes rc where rc.user_id = v_uid;
  if v_code is not null then
    return v_code;
  end if;

  while v_try < 8 loop
    v_try := v_try + 1;
    v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    begin
      insert into public.referral_codes (user_id, code) values (v_uid, v_code);
      return v_code;
    exception when unique_violation then
      select rc.code into v_code from public.referral_codes rc where rc.user_id = v_uid;
      if v_code is not null then
        return v_code;
      end if;
    end;
  end loop;

  raise exception 'could not allocate a referral code';
end;
$$;


--
-- Name: execute_due_message_deletions(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."execute_due_message_deletions"() RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  r record;
  v_done integer := 0;
  v_media text;
  v_media_paths text[] := array[]::text[];
begin
  for r in
    select id, message_id, requested_by
      from public.message_deletion_requests
     where executed_at is null
       and cancelled_at is null
       and execute_after <= now()
     order by execute_after
     for update skip locked
  loop
    v_media := public.apply_message_tombstone(r.message_id, r.requested_by);
    if v_media is not null and v_media <> '' then
      v_media_paths := array_append(v_media_paths, v_media);
    end if;
    update public.message_deletion_requests set executed_at = now() where id = r.id;
    v_done := v_done + 1;
  end loop;

  return jsonb_build_object('count', v_done, 'media_paths', to_jsonb(v_media_paths));
end;
$$;


--
-- Name: feedback_admin_list(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."feedback_admin_list"() RETURNS TABLE("id" "uuid", "user_id" "uuid", "display_name" "text", "username" "text", "avatar_url" "text", "rating" smallint, "category" "public"."feedback_category", "comment" "text", "status" "public"."feedback_status", "created_at" timestamp with time zone)
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select f.id, f.user_id, p.display_name, p.username, p.avatar_url,
         f.rating, f.category, f.comment, f.status, f.created_at
  from public.feedback f
  left join public.profiles p on p.id = f.user_id
  where public.is_super_admin()
  order by f.created_at desc;
$$;


--
-- Name: feedback_prompt_due(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."feedback_prompt_due"() RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select auth.uid() is not null
    and not exists (
      select 1 from public.feedback f
      where f.user_id = auth.uid()
        and f.feedback_date = (now() at time zone 'utc')::date
    )
    and not exists (
      select 1 from public.feedback_dismissals d
      where d.user_id = auth.uid()
        and d.dismissed_on = (now() at time zone 'utc')::date
    );
$$;


--
-- Name: feedback_touch_updated_at(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."feedback_touch_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
  new.updated_at := now();
  return new;
end;
$$;


--
-- Name: fetch_hidden_message_ids("uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."fetch_hidden_message_ids"("p_conversation_id" "uuid") RETURNS SETOF "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  perform public.execute_due_message_deletions();
  return query
    select d.message_id
      from public.message_deletions d
      join public.messages m on m.id = d.message_id
     where d.user_id = auth.uid()
       and m.conversation_id = p_conversation_id;
end;
$$;


--
-- Name: get_user_role("uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."get_user_role"("uid" "uuid") RETURNS "public"."user_role"
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT role FROM public.profiles WHERE id = uid;
$$;


--
-- Name: group_call_is_admin("uuid", "uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."group_call_is_admin"("p_conversation" "uuid", "p_user" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select exists (
    select 1
    from public.conversation_members
    where conversation_id = p_conversation
      and user_id = p_user
      and role::text in ('owner', 'admin')
  );
$$;


--
-- Name: guard_message_expiry(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."guard_message_expiry"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
    declare
      v_seconds integer;
    begin
      select nullif(disappearing_seconds, 0) into v_seconds
      from public.conversations
      where id = new.conversation_id;

      if v_seconds is null then
        new.expires_at := null;
      end if;

      return new;
    end;
    $$;


--
-- Name: guard_message_tombstone(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."guard_message_tombstone"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
  if old.deleted_for_everyone and not new.deleted_for_everyone then
    raise exception 'A message deleted for everyone cannot be restored.' using errcode = '42501';
  end if;
  if old.deleted_for_everyone and coalesce(new.ciphertext, '') <> '' then
    raise exception 'A message deleted for everyone cannot be edited.' using errcode = '42501';
  end if;
  return new;
end;
$$;


--
-- Name: handle_new_user(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."handle_new_user"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  bootstrap_admin boolean;
  is_owner boolean;
BEGIN
  is_owner := lower(coalesce(NEW.email, '')) = 'apps.mestaindia@gmail.com';

  -- Only the owner's address becomes admin. Making the first account admin would
  -- hand the console of a new database to whoever registers first.
  bootstrap_admin := false;

  INSERT INTO public.profiles (id, email, username, display_name, email_verified, role, is_super_admin)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'username', ''), 'mesta_' || substr(NEW.id::text, 1, 8)),
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'display_name', ''), NULLIF(NEW.raw_user_meta_data->>'username', ''), 'Mesta User'),
    NEW.email_confirmed_at IS NOT NULL,
    CASE WHEN is_owner OR bootstrap_admin THEN 'admin'::public.user_role ELSE 'user'::public.user_role END,
    is_owner OR bootstrap_admin
  );
  RETURN NEW;
END;
$$;


--
-- Name: heartbeat_group_call("uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."heartbeat_group_call"("p_group_call_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return;
  end if;

  update public.group_call_participants
  set last_seen_at = now(),
      status = case when status = 'reconnecting' then 'connected' else status end
  where group_call_id = p_group_call_id
    and user_id = v_uid
    and status <> 'left';
end;
$$;


--
-- Name: is_admin(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."is_admin"() RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT COALESCE((SELECT role = 'admin'::public.user_role FROM public.profiles WHERE id = auth.uid()), false);
$$;


--
-- Name: is_blocked("uuid", "uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."is_blocked"("a" "uuid", "b" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.blocks
    WHERE (blocker_id = a AND blocked_id = b) OR (blocker_id = b AND blocked_id = a)
  );
$$;


--
-- Name: is_call_member("uuid", "uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."is_call_member"("cid" "uuid", "uid" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.calls c
    JOIN public.conversation_members cm ON cm.conversation_id = c.conversation_id
    WHERE c.id = cid AND cm.user_id = uid
  );
$$;


--
-- Name: is_contact("uuid", "uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."is_contact"("a" "uuid", "b" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.conversation_members m1
    JOIN public.conversations c ON c.id = m1.conversation_id AND c.type = 'direct'
    JOIN public.conversation_members m2 ON m2.conversation_id = m1.conversation_id
    WHERE m1.user_id = a AND m2.user_id = b
  );
$$;


--
-- Name: is_conversation_admin("uuid", "uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."is_conversation_admin"("cid" "uuid", "uid" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select exists (
    select 1
    from public.conversation_members m
    where m.conversation_id = cid
      and m.user_id = uid
      and m.role::text in ('owner', 'admin')
  );
$$;


--
-- Name: is_conversation_member("uuid", "uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."is_conversation_member"("cid" "uuid", "uid" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.conversation_members
    WHERE conversation_id = cid AND user_id = uid
  );
$$;


--
-- Name: is_conversation_owner("uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."is_conversation_owner"("p_conversation_id" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select exists (
    select 1
    from public.conversation_members m
    where m.conversation_id = p_conversation_id
      and m.user_id = auth.uid()
      and m.role = 'owner'
  );
$$;


--
-- Name: is_friend("uuid", "uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."is_friend"("a" "uuid", "b" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select exists (
    select 1
    from public.friend_requests
    where status = 'accepted'
      and (
        (sender_id = a and receiver_id = b)
        or (sender_id = b and receiver_id = a)
      )
  );
$$;


--
-- Name: is_group_call_member("uuid", "uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."is_group_call_member"("gcid" "uuid", "uid" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select exists (
    select 1
    from public.group_calls gc
    join public.conversation_members cm on cm.conversation_id = gc.conversation_id
    where gc.id = gcid and cm.user_id = uid
  );
$$;


--
-- Name: is_message_member("uuid", "uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."is_message_member"("mid" "uuid", "uid" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.messages m
    JOIN public.conversation_members cm ON cm.conversation_id = m.conversation_id
    WHERE m.id = mid AND cm.user_id = uid
  );
$$;


--
-- Name: is_super_admin(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."is_super_admin"() RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select coalesce(
    (select p.is_super_admin from public.profiles p where p.id = auth.uid()),
    false
  );
$$;


--
-- Name: is_username_available("text"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."is_username_available"("p_username" "text") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE lower(username) = lower(trim(p_username))
  );
$$;


--
-- Name: join_group_by_invite("text"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."join_group_by_invite"("p_token" "text") RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare v_row public.group_invites;
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  select * into v_row from group_invites where token = p_token for update;
  if v_row.id is null then raise exception 'This invite link is not valid'; end if;
  if v_row.revoked_at is not null then raise exception 'This invite link was revoked'; end if;
  if v_row.expires_at is not null and v_row.expires_at < now() then
    raise exception 'This invite link has expired';
  end if;
  if v_row.max_uses is not null and v_row.uses >= v_row.max_uses then
    raise exception 'This invite link has reached its usage limit';
  end if;
  if exists (select 1 from conversation_members
             where conversation_id = v_row.conversation_id and user_id = auth.uid()) then
    return v_row.conversation_id;
  end if;
  insert into conversation_members (conversation_id, user_id, role)
  values (v_row.conversation_id, auth.uid(), 'member'::member_role);
  update group_invites set uses = uses + 1 where id = v_row.id;
  return v_row.conversation_id;
end;
$$;


--
-- Name: group_call_participants; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."group_call_participants" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "group_call_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "status" "text" DEFAULT 'joining'::"text" NOT NULL,
    "audio_enabled" boolean DEFAULT true NOT NULL,
    "video_enabled" boolean DEFAULT false NOT NULL,
    "joined_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "left_at" timestamp with time zone,
    "last_seen_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "group_call_participants_status_check" CHECK (("status" = ANY (ARRAY['joining'::"text", 'connected'::"text", 'reconnecting'::"text", 'left'::"text"])))
);


--
-- Name: join_group_call("uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."join_group_call"("p_group_call_id" "uuid") RETURNS "public"."group_call_participants"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_uid uuid := auth.uid();
  v_call public.group_calls;
  v_row public.group_call_participants;
begin
  if v_uid is null then
    raise exception 'You need to be signed in to join a call.';
  end if;

  select * into v_call from public.group_calls where id = p_group_call_id;

  if v_call.id is null then
    raise exception 'Call not found.';
  end if;

  if v_call.status <> 'active' then
    raise exception 'This call has already ended.';
  end if;

  if not public.is_conversation_member(v_call.conversation_id, v_uid) then
    raise exception 'You are not a member of this group.';
  end if;

  insert into public.group_call_participants (group_call_id, user_id, status)
  values (p_group_call_id, v_uid, 'connected')
  on conflict (group_call_id, user_id) do update
    set status = 'connected',
        left_at = null,
        last_seen_at = now()
  returning * into v_row;

  return v_row;
end;
$$;


--
-- Name: leave_conversation("uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."leave_conversation"("p_conversation_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  DELETE FROM public.conversation_members
  WHERE conversation_id = p_conversation_id AND user_id = auth.uid();
END;
$$;


--
-- Name: leave_group_call("uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."leave_group_call"("p_group_call_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_uid uuid := auth.uid();
  v_remaining integer;
begin
  if v_uid is null then
    raise exception 'You need to be signed in to leave a call.';
  end if;

  update public.group_call_participants
  set status = 'left', left_at = now()
  where group_call_id = p_group_call_id
    and user_id = v_uid;

  select count(*) into v_remaining
  from public.group_call_participants
  where group_call_id = p_group_call_id
    and status <> 'left';

  if v_remaining = 0 then
    update public.group_calls
    set status = 'ended', ended_at = now()
    where id = p_group_call_id
      and status = 'active';
  end if;
end;
$$;


--
-- Name: list_group_invites("uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."list_group_invites"("p_conversation_id" "uuid") RETURNS SETOF "public"."group_invites"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare v_role text;
begin
  select role::text into v_role from conversation_members
    where conversation_id = p_conversation_id and user_id = auth.uid();
  if v_role not in ('owner','admin') then raise exception 'Not allowed'; end if;
  return query select * from group_invites
    where conversation_id = p_conversation_id order by created_at desc;
end;
$$;


--
-- Name: log_policy_action("uuid", "text", "text", "jsonb"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."log_policy_action"("p_policy_id" "uuid", "p_policy_key" "text", "p_action" "text", "p_detail" "jsonb" DEFAULT '{}'::"jsonb") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  insert into public.policy_audit_logs (policy_id, policy_key, actor_id, action, detail)
  values (p_policy_id, p_policy_key, auth.uid(), p_action, coalesce(p_detail, '{}'::jsonb));
end;
$$;


--
-- Name: log_security_event("text", "text", "jsonb"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."log_security_event"("p_event_type" "text", "p_severity" "text" DEFAULT 'info'::"text", "p_metadata" "jsonb" DEFAULT '{}'::"jsonb") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  INSERT INTO public.security_logs (user_id, event_type, severity, metadata)
  VALUES (auth.uid(), p_event_type, p_severity, p_metadata);
END;
$$;


--
-- Name: lookup_username("text"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."lookup_username"("p_username" "text") RETURNS TABLE("id" "uuid", "username" "text", "display_name" "text", "avatar_url" "text")
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select p.id, p.username, p.display_name, p.avatar_url
  from public.profiles p
  where lower(p.username) = lower(trim(p_username))
    and p.status = 'active'::public.account_status
  limit 1;
$$;


--
-- Name: mark_conversation_read("uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."mark_conversation_read"("p_conversation_id" "uuid") RETURNS SETOF "public"."message_receipts"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_send_read_receipts boolean := true;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  if not exists (
    select 1 from public.conversation_members
    where conversation_id = p_conversation_id and user_id = auth.uid()
  ) then
    raise exception 'Not a member of this conversation';
  end if;

  update public.conversation_members
  set last_read_at = now()
  where conversation_id = p_conversation_id and user_id = auth.uid();

  select coalesce(read_receipts, true)
  into v_send_read_receipts
  from public.messaging_privacy
  where user_id = auth.uid();

  if v_send_read_receipts is null then
    v_send_read_receipts := true;
  end if;

  -- Reading implies delivery: create the row when the recipient opened the
  -- chat before the delivery acknowledgement landed.
  insert into public.message_receipts (message_id, user_id, delivered_at, read_at)
  select m.id, auth.uid(), now(), case when v_send_read_receipts then now() else null end
  from public.messages m
  where m.conversation_id = p_conversation_id
    and m.sender_id <> auth.uid()
  on conflict (message_id, user_id) do update
    set delivered_at = coalesce(public.message_receipts.delivered_at, now()),
        read_at = case
          when v_send_read_receipts then coalesce(public.message_receipts.read_at, now())
          else public.message_receipts.read_at
        end;

  -- Mark notification events for this conversation read for auth.uid()
  update public.notification_events
  set read_at = now()
  where user_id = auth.uid()
    and conversation_id = p_conversation_id
    and read_at is null;

  return query
    select r.*
    from public.message_receipts r
    join public.messages m on m.id = r.message_id
    where m.conversation_id = p_conversation_id
      and r.user_id = auth.uid();
end;
$$;


--
-- Name: mark_group_participant_reconnecting("uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."mark_group_participant_reconnecting"("p_group_call_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return;
  end if;

  update public.group_call_participants
  set status = 'reconnecting', last_seen_at = now()
  where group_call_id = p_group_call_id
    and user_id = v_uid
    and status = 'connected';
end;
$$;


--
-- Name: mark_notification_read("uuid", "uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."mark_notification_read"("p_event_id" "uuid" DEFAULT NULL::"uuid", "p_message_id" "uuid" DEFAULT NULL::"uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  if p_event_id is not null then
    update public.notification_events
    set read_at = now()
    where id = p_event_id and user_id = auth.uid() and read_at is null;
  end if;

  if p_message_id is not null then
    update public.notification_events
    set read_at = now()
    where message_id = p_message_id and user_id = auth.uid() and read_at is null;
  end if;
end;
$$;


--
-- Name: movement_audience_allows("public"."visibility_level", "uuid", "uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."movement_audience_allows"("p_audience" "public"."visibility_level", "p_owner" "uuid", "p_viewer" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT CASE p_audience
    WHEN 'everyone' THEN true
    WHEN 'contacts' THEN public.is_contact(p_owner, p_viewer)
    WHEN 'selected' THEN EXISTS (
      SELECT 1 FROM public.movement_settings s
      WHERE s.user_id = p_owner AND p_viewer = ANY (s.selected_contacts)
    )
    WHEN 'fav_friends' THEN EXISTS (
      SELECT 1 FROM public.movement_settings s
      WHERE s.user_id = p_owner AND p_viewer = ANY (s.fav_friends)
    )
    ELSE false
  END;
$$;


--
-- Name: movement_can_like("uuid", "uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."movement_can_like"("p_owner" "uuid", "p_viewer" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE s public.movement_settings;
BEGIN
  IF p_viewer IS NULL OR p_owner IS NULL THEN RETURN false; END IF;
  IF p_owner = p_viewer THEN RETURN false; END IF;
  IF public.is_blocked(p_owner, p_viewer) THEN RETURN false; END IF;
  SELECT * INTO s FROM public.movement_settings WHERE user_id = p_owner;
  IF NOT FOUND THEN RETURN true; END IF;
  IF NOT s.allow_likes THEN RETURN false; END IF;
  IF p_viewer = ANY (s.hidden_from) THEN RETURN false; END IF;
  RETURN public.movement_audience_allows(s.like_audience, p_owner, p_viewer);
END;
$$;


--
-- Name: movement_can_reply("uuid", "uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."movement_can_reply"("p_owner" "uuid", "p_viewer" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE s public.movement_settings;
BEGIN
  IF p_viewer IS NULL OR p_owner IS NULL THEN RETURN false; END IF;
  IF p_owner = p_viewer THEN RETURN false; END IF;
  IF public.is_blocked(p_owner, p_viewer) THEN RETURN false; END IF;
  SELECT * INTO s FROM public.movement_settings WHERE user_id = p_owner;
  IF NOT FOUND THEN RETURN true; END IF;
  IF NOT s.allow_replies THEN RETURN false; END IF;
  IF p_viewer = ANY (s.hidden_from) THEN RETURN false; END IF;
  RETURN public.movement_audience_allows(s.reply_audience, p_owner, p_viewer);
END;
$$;


--
-- Name: movement_can_view("uuid", "uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."movement_can_view"("p_owner" "uuid", "p_viewer" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE s public.movement_settings;
BEGIN
  IF p_viewer IS NULL OR p_owner IS NULL THEN RETURN false; END IF;
  IF p_owner = p_viewer THEN RETURN true; END IF;
  IF public.is_blocked(p_owner, p_viewer) THEN RETURN false; END IF;
  SELECT * INTO s FROM public.movement_settings WHERE user_id = p_owner;
  IF NOT FOUND THEN RETURN true; END IF;
  IF p_viewer = ANY (s.hidden_from) THEN RETURN false; END IF;
  RETURN public.movement_audience_allows(s.view_audience, p_owner, p_viewer);
END;
$$;


--
-- Name: movement_can_view_story("uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."movement_can_view_story"("p_story" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT public.movement_can_view(public.movement_story_owner(p_story), auth.uid());
$$;


--
-- Name: movement_interaction_flags("uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."movement_interaction_flags"("p_owner" "uuid") RETURNS TABLE("can_view" boolean, "can_like" boolean, "can_reply" boolean)
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT
    public.movement_can_view(p_owner, auth.uid()),
    public.movement_can_like(p_owner, auth.uid()),
    public.movement_can_reply(p_owner, auth.uid());
$$;


--
-- Name: movement_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."movement_settings" (
    "user_id" "uuid" NOT NULL,
    "view_audience" "public"."visibility_level" DEFAULT 'everyone'::"public"."visibility_level" NOT NULL,
    "allow_likes" boolean DEFAULT true NOT NULL,
    "like_audience" "public"."visibility_level" DEFAULT 'everyone'::"public"."visibility_level" NOT NULL,
    "allow_replies" boolean DEFAULT true NOT NULL,
    "reply_audience" "public"."visibility_level" DEFAULT 'everyone'::"public"."visibility_level" NOT NULL,
    "video_sound_default" boolean DEFAULT true NOT NULL,
    "selected_contacts" "uuid"[] DEFAULT '{}'::"uuid"[] NOT NULL,
    "hidden_from" "uuid"[] DEFAULT '{}'::"uuid"[] NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "fav_friends" "uuid"[] DEFAULT '{}'::"uuid"[] NOT NULL
);


--
-- Name: movement_settings_get(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."movement_settings_get"() RETURNS "public"."movement_settings"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE s public.movement_settings;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  INSERT INTO public.movement_settings (user_id) VALUES (auth.uid())
    ON CONFLICT (user_id) DO NOTHING;
  SELECT * INTO s FROM public.movement_settings WHERE user_id = auth.uid();
  RETURN s;
END;
$$;


--
-- Name: movement_settings_set("public"."visibility_level", boolean, "public"."visibility_level", boolean, "public"."visibility_level", boolean, "uuid"[], "uuid"[], "uuid"[]); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."movement_settings_set"("p_view_audience" "public"."visibility_level" DEFAULT NULL::"public"."visibility_level", "p_allow_likes" boolean DEFAULT NULL::boolean, "p_like_audience" "public"."visibility_level" DEFAULT NULL::"public"."visibility_level", "p_allow_replies" boolean DEFAULT NULL::boolean, "p_reply_audience" "public"."visibility_level" DEFAULT NULL::"public"."visibility_level", "p_video_sound_default" boolean DEFAULT NULL::boolean, "p_selected_contacts" "uuid"[] DEFAULT NULL::"uuid"[], "p_hidden_from" "uuid"[] DEFAULT NULL::"uuid"[], "p_fav_friends" "uuid"[] DEFAULT NULL::"uuid"[]) RETURNS "public"."movement_settings"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE s public.movement_settings;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;

  IF p_selected_contacts IS NOT NULL AND EXISTS (
    SELECT 1 FROM unnest(p_selected_contacts) AS x
    WHERE NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = x)
  ) THEN
    RAISE EXCEPTION 'Selected contacts contain an unknown account';
  END IF;

  IF p_hidden_from IS NOT NULL AND EXISTS (
    SELECT 1 FROM unnest(p_hidden_from) AS x
    WHERE NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = x)
  ) THEN
    RAISE EXCEPTION 'Hidden list contains an unknown account';
  END IF;

  IF p_fav_friends IS NOT NULL AND EXISTS (
    SELECT 1 FROM unnest(p_fav_friends) AS x
    WHERE NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = x)
  ) THEN
    RAISE EXCEPTION 'Fav Friends contains an unknown account';
  END IF;

  INSERT INTO public.movement_settings (user_id) VALUES (auth.uid())
    ON CONFLICT (user_id) DO NOTHING;

  UPDATE public.movement_settings m SET
    view_audience = COALESCE(p_view_audience, m.view_audience),
    allow_likes = COALESCE(p_allow_likes, m.allow_likes),
    like_audience = COALESCE(p_like_audience, m.like_audience),
    allow_replies = COALESCE(p_allow_replies, m.allow_replies),
    reply_audience = COALESCE(p_reply_audience, m.reply_audience),
    video_sound_default = COALESCE(p_video_sound_default, m.video_sound_default),
    selected_contacts = COALESCE(p_selected_contacts, m.selected_contacts),
    hidden_from = COALESCE(p_hidden_from, m.hidden_from),
    fav_friends = COALESCE(p_fav_friends, m.fav_friends),
    updated_at = now()
  WHERE m.user_id = auth.uid()
  RETURNING * INTO s;

  RETURN s;
END;
$$;


--
-- Name: movement_story_owner("uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."movement_story_owner"("p_story" "uuid") RETURNS "uuid"
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT user_id FROM public.stories WHERE id = p_story;
$$;


--
-- Name: mutual_contacts("uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."mutual_contacts"("p_other" "uuid") RETURNS TABLE("id" "uuid", "username" "text", "display_name" "text", "avatar_url" "text")
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  WITH mine AS (
    SELECT m2.user_id AS uid
    FROM public.conversation_members m1
    JOIN public.conversations c ON c.id = m1.conversation_id AND c.type = 'direct'
    JOIN public.conversation_members m2 ON m2.conversation_id = m1.conversation_id
    WHERE m1.user_id = auth.uid() AND m2.user_id <> auth.uid()
  ), theirs AS (
    SELECT m2.user_id AS uid
    FROM public.conversation_members m1
    JOIN public.conversations c ON c.id = m1.conversation_id AND c.type = 'direct'
    JOIN public.conversation_members m2 ON m2.conversation_id = m1.conversation_id
    WHERE m1.user_id = p_other AND m2.user_id <> p_other
  )
  SELECT p.id, p.username, p.display_name, p.avatar_url
  FROM public.profiles p
  JOIN mine ON mine.uid = p.id
  JOIN theirs ON theirs.uid = p.id
  WHERE public.can_discover(auth.uid(), p.id)
  LIMIT 20;
$$;


--
-- Name: my_active_call(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."my_active_call"() RETURNS "public"."calls"
    LANGUAGE "sql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select * from public.calls
  where status in ('ringing','active')
    and (
      initiator_id = auth.uid()
      or callee_id = auth.uid()
      or (callee_id is null and public.is_conversation_member(conversation_id, auth.uid()))
    )
  order by started_at desc
  limit 1;
$$;


--
-- Name: my_referral_stats(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."my_referral_stats"() RETURNS TABLE("code" "text", "total_invited" bigint, "registered" bigint, "active" bigint)
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select
    rc.code,
    count(r.id) as total_invited,
    count(r.id) filter (where r.status in ('registered', 'active')) as registered,
    count(r.id) filter (where r.status = 'active') as active
  from public.referral_codes rc
  left join public.referrals r on r.referrer_id = rc.user_id
  where rc.user_id = auth.uid()
  group by rc.code;
$$;


--
-- Name: my_story_likes(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."my_story_likes"() RETURNS SETOF "uuid"
    LANGUAGE "sql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select story_id from story_likes where user_id = auth.uid();
$$;


--
-- Name: my_story_views(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."my_story_views"() RETURNS SETOF "uuid"
    LANGUAGE "sql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select story_id from story_views where viewer_id = auth.uid();
$$;


--
-- Name: peek_is_sender("uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."peek_is_sender"("p_message_id" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select exists (
    select 1 from public.messages m
    where m.id = p_message_id and m.sender_id = auth.uid()
  );
$$;


--
-- Name: peek_open("uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."peek_open"("p_message_id" "uuid") RETURNS TABLE("status" "text", "ciphertext" "text", "iv" "text", "media_path" "text", "media_meta" "jsonb")
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_uid uuid := auth.uid();
  v_msg public.messages;
  v_payload public.peek_payloads;
begin
  if v_uid is null then raise exception 'NOT_AUTHENTICATED'; end if;

  select * into v_msg from public.messages where id = p_message_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_msg.sender_id = v_uid then raise exception 'SENDER_CANNOT_OPEN'; end if;
  if not exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = v_msg.conversation_id and cm.user_id = v_uid
  ) then
    raise exception 'NOT_A_MEMBER';
  end if;

  select * into v_payload from public.peek_payloads where message_id = p_message_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_payload.revoked_at is not null then raise exception 'REVOKED'; end if;

  if v_payload.expires_at is not null and v_payload.expires_at <= now() then
    delete from public.peek_payloads where message_id = p_message_id;
    return query select 'EXPIRED'::text, null::text, null::text, null::text, null::jsonb;
    return;
  end if;

  begin
    insert into public.peek_views (message_id, viewer_id) values (p_message_id, v_uid);
  exception when unique_violation then
    raise exception 'ALREADY_OPENED';
  end;

  return query
    select 'OK'::text, v_payload.ciphertext, v_payload.iv, v_payload.media_path, v_payload.media_meta;
end;
$$;


--
-- Name: peek_purge_expired(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."peek_purge_expired"() RETURNS TABLE("media_path" "text")
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  return query
    with gone as (
      delete from public.peek_payloads p
      where p.expires_at is not null and p.expires_at <= now()
      returning p.media_path
    )
    select gone.media_path from gone;
end;
$$;


--
-- Name: peek_revoke("uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."peek_revoke"("p_message_id" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_uid uuid := auth.uid();
  v_sender uuid;
  v_revoked timestamptz;
begin
  if v_uid is null then raise exception 'NOT_AUTHENTICATED'; end if;

  select sender_id into v_sender from public.messages where id = p_message_id;
  if v_sender is null then raise exception 'NOT_FOUND'; end if;
  if v_sender <> v_uid then raise exception 'NOT_SENDER'; end if;

  select revoked_at into v_revoked from public.peek_payloads where message_id = p_message_id;
  if v_revoked is not null then return true; end if;
  if exists (select 1 from public.peek_views where message_id = p_message_id) then
    raise exception 'ALREADY_VIEWED';
  end if;

  update public.peek_payloads set revoked_at = now() where message_id = p_message_id;
  return true;
end;
$$;


--
-- Name: peek_send("uuid", "public"."message_type", "text", "text", "text", "text", "text", "jsonb", "jsonb", "uuid", "text", timestamp with time zone); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."peek_send"("p_conversation_id" "uuid", "p_msg_type" "public"."message_type", "p_label_ciphertext" "text", "p_label_iv" "text", "p_ciphertext" "text", "p_iv" "text", "p_media_path" "text" DEFAULT NULL::"text", "p_media_meta" "jsonb" DEFAULT NULL::"jsonb", "p_display_meta" "jsonb" DEFAULT NULL::"jsonb", "p_reply_to_id" "uuid" DEFAULT NULL::"uuid", "p_preview_text" "text" DEFAULT NULL::"text", "p_expires_at" timestamp with time zone DEFAULT NULL::timestamp with time zone) RETURNS "public"."messages"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_uid uuid := auth.uid();
  v_row public.messages;
  v_meta jsonb;
begin
  if v_uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if not public.can_send_in_conversation(p_conversation_id, v_uid) then
    raise exception 'NOT_A_MEMBER';
  end if;
  if p_msg_type not in ('text', 'image', 'video', 'document', 'voice') then
    raise exception 'UNSUPPORTED_TYPE';
  end if;
  if p_expires_at is not null and p_expires_at <= now() then
    raise exception 'INVALID_EXPIRY';
  end if;

  -- The deadline is public metadata: the card has to show a countdown and an
  -- expired state without ever reading the sealed payload.
  v_meta := coalesce(p_display_meta, '{}'::jsonb) || jsonb_build_object('peek', true);
  if p_expires_at is not null then
    v_meta := v_meta || jsonb_build_object('peekExpiresAt', p_expires_at);
  end if;

  insert into public.messages (
    conversation_id, sender_id, ciphertext, iv, msg_type, media_path, media_meta, reply_to_id, preview_text
  ) values (
    p_conversation_id, v_uid, p_label_ciphertext, p_label_iv, p_msg_type, null,
    v_meta, p_reply_to_id, p_preview_text
  )
  returning * into v_row;

  insert into public.peek_payloads (
    message_id, conversation_id, sender_id, ciphertext, iv, media_path, media_meta, expires_at
  ) values (
    v_row.id, p_conversation_id, v_uid, p_ciphertext, p_iv, p_media_path, p_media_meta, p_expires_at
  );

  return v_row;
end;
$$;


--
-- Name: peek_status("uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."peek_status"("p_message_id" "uuid") RETURNS TABLE("user_id" "uuid", "viewed_at" timestamp with time zone)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_uid uuid := auth.uid();
  v_msg public.messages;
begin
  if v_uid is null then raise exception 'NOT_AUTHENTICATED'; end if;

  select * into v_msg from public.messages where id = p_message_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_msg.sender_id <> v_uid and not is_admin() then raise exception 'NOT_SENDER'; end if;

  return query
    select cm.user_id, pv.viewed_at
    from public.conversation_members cm
    left join public.peek_views pv
      on pv.message_id = p_message_id and pv.viewer_id = cm.user_id
    where cm.conversation_id = v_msg.conversation_id
      and cm.user_id <> v_msg.sender_id
    order by pv.viewed_at nulls last, cm.user_id;
end;
$$;


--
-- Name: pending_policy_acceptances(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."pending_policy_acceptances"() RETURNS TABLE("policy_id" "uuid", "policy_key" "text", "title" "text", "version" integer, "content" "text")
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select p.id, p.policy_key, p.title, p.version, p.content
  from public.policies p
  where p.status = 'published'
    and p.requires_acceptance = true
    and p.is_public = true
    and (p.effective_date is null or p.effective_date <= current_date)
    and not exists (
      select 1 from public.policy_acceptances a
      where a.policy_id = p.id
        and a.version = p.version
        and a.user_id = auth.uid()
    );
$$;


--
-- Name: policies; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."policies" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "policy_key" "text" NOT NULL,
    "title" "text" NOT NULL,
    "category" "text" NOT NULL,
    "description" "text" DEFAULT ''::"text" NOT NULL,
    "content" "text" DEFAULT ''::"text" NOT NULL,
    "status" "text" DEFAULT 'draft'::"text" NOT NULL,
    "version" integer DEFAULT 1 NOT NULL,
    "effective_date" "date",
    "applies_to" "text" DEFAULT 'both'::"text" NOT NULL,
    "mandatory" boolean DEFAULT false NOT NULL,
    "requires_acceptance" boolean DEFAULT false NOT NULL,
    "requires_reacceptance" boolean DEFAULT true NOT NULL,
    "language" "text" DEFAULT 'en'::"text" NOT NULL,
    "is_public" boolean DEFAULT true NOT NULL,
    "jurisdiction" "text" DEFAULT ''::"text" NOT NULL,
    "company_identity" "text" DEFAULT ''::"text" NOT NULL,
    "legal_review_required" boolean DEFAULT true NOT NULL,
    "legal_reviewed_at" timestamp with time zone,
    "legal_reviewed_by" "uuid",
    "created_by" "uuid",
    "updated_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "archived_at" timestamp with time zone,
    CONSTRAINT "policies_applies_to_check" CHECK (("applies_to" = ANY (ARRAY['new'::"text", 'existing'::"text", 'both'::"text"]))),
    CONSTRAINT "policies_status_check" CHECK (("status" = ANY (ARRAY['draft'::"text", 'published'::"text", 'archived'::"text"]))),
    CONSTRAINT "policies_version_check" CHECK (("version" >= 1))
);


--
-- Name: publish_policy("uuid", "text"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."publish_policy"("p_policy_id" "uuid", "p_change_note" "text" DEFAULT ''::"text") RETURNS "public"."policies"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  pol public.policies;
  next_version integer;
begin
  if not public.is_super_admin() then
    raise exception 'Not authorized';
  end if;

  select * into pol from public.policies where id = p_policy_id for update;
  if pol.id is null then
    raise exception 'Policy not found';
  end if;

  -- A published policy is never overwritten in place: the next publication
  -- always becomes a new version.
  next_version := case when pol.status = 'published' then pol.version + 1 else pol.version end;

  insert into public.policy_versions (
    policy_id, version, title, description, content, status,
    change_note, created_by, approved_by, published_by, published_at
  )
  values (
    pol.id, next_version, pol.title, pol.description, pol.content, 'published',
    coalesce(p_change_note, ''), auth.uid(), pol.legal_reviewed_by, auth.uid(), now()
  )
  on conflict (policy_id, version) do update
    set title = excluded.title,
        description = excluded.description,
        content = excluded.content,
        published_at = now(),
        published_by = auth.uid();

  update public.policies
  set status = 'published',
      version = next_version,
      updated_by = auth.uid(),
      updated_at = now(),
      archived_at = null
  where id = pol.id
  returning * into pol;

  perform public.log_policy_action(
    pol.id, pol.policy_key, 'publish',
    jsonb_build_object('version', next_version, 'change_note', coalesce(p_change_note, ''))
  );

  return pol;
end;
$$;


--
-- Name: purge_expired_messages(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."purge_expired_messages"() RETURNS integer
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
    declare
      n integer;
    begin
      perform 1
        from public.conversations c
       where coalesce(c.disappearing_seconds, 0) > 0
         and exists (
           select 1
             from public.messages m
            where m.conversation_id = c.id
              and m.expires_at is not null
              and m.expires_at < now()
         )
         for update;

      delete from public.messages m
       using public.conversations c
       where c.id = m.conversation_id
         and coalesce(c.disappearing_seconds, 0) > 0
         and m.expires_at is not null
         and m.expires_at < now();

      get diagnostics n = row_count;

      delete from public.stories where expires_at < now();

      return n;
    end;
    $$;


--
-- Name: push_dispatch("jsonb"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."push_dispatch"("payload" "jsonb") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  secret text;
begin
  select value #>> '{}' into secret
  from public.platform_settings
  where key = 'push_dispatch_secret';

  if secret is null or secret = '' then
    return;
  end if;

  perform net.http_post(
    url := 'https://cfzvlsiouxajidyomvrh.supabase.co/functions/v1/push-send',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-push-secret', secret
    ),
    body := payload,
    timeout_milliseconds := 5000
  );
end;
$$;


--
-- Name: realtime_topic_allowed("text", "uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."realtime_topic_allowed"("p_topic" "text", "p_uid" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $_$
declare
  prefix text;
  raw_id text;
  target uuid;
begin
  if p_uid is null then
    return false;
  end if;

  prefix := split_part(p_topic, ':', 1);
  raw_id := split_part(p_topic, ':', 2);

  if raw_id !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    return false;
  end if;

  target := raw_id::uuid;

  if prefix = 'call' then
    return public.is_call_member(target, p_uid);
  end if;

  if prefix = 'groupcall' then
    return public.is_group_call_member(target, p_uid);
  end if;

  return false;
end;
$_$;


--
-- Name: reconcile_disappearing_timer(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."reconcile_disappearing_timer"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
    declare
      v_seconds integer := nullif(new.disappearing_seconds, 0);
    begin
      if v_seconds is null then
        update public.messages
           set expires_at = null
         where conversation_id = new.id
           and expires_at is not null;
      else
        update public.messages
           set expires_at = now() + (v_seconds || ' seconds')::interval
         where conversation_id = new.id
           and expires_at is null;
      end if;

      return null;
    end;
    $$;


--
-- Name: record_secret_auth_failure(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."record_secret_auth_failure"() RETURNS TABLE("failed_attempts" integer, "locked_until" timestamp with time zone)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
#variable_conflict use_column
declare
  uid uuid := auth.uid();
  current_locked timestamptz;
  next_attempts integer;
begin
  if uid is null then
    raise exception 'Not authenticated';
  end if;

  select l.locked_until into current_locked
  from public.secret_chat_lockouts l
  where l.user_id = uid;

  -- An active lock is never extended by further attempts.
  if current_locked is not null and current_locked > now() then
    return query select l.failed_attempts, l.locked_until
      from public.secret_chat_lockouts l where l.user_id = uid;
    return;
  end if;

  insert into public.secret_chat_lockouts (user_id, failed_attempts, locked_until, updated_at)
  values (uid, 1, null, now())
  on conflict (user_id) do update
    set failed_attempts = case
          when public.secret_chat_lockouts.locked_until is not null
               and public.secret_chat_lockouts.locked_until <= now()
          then 1
          else public.secret_chat_lockouts.failed_attempts + 1
        end,
        updated_at = now()
  returning failed_attempts into next_attempts;

  if next_attempts >= 3 then
    update public.secret_chat_lockouts
    set locked_until = now() + interval '5 hours',
        failed_attempts = 0,
        updated_at = now()
    where user_id = uid;
  end if;

  return query select l.failed_attempts, l.locked_until
    from public.secret_chat_lockouts l where l.user_id = uid;
end;
$$;


--
-- Name: record_story_view("uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."record_story_view"("p_story_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  insert into story_views (story_id, viewer_id) values (p_story_id, auth.uid())
  on conflict (story_id, viewer_id) do nothing;
end;
$$;


--
-- Name: request_message_deletion("uuid", integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."request_message_deletion"("p_message_id" "uuid", "p_delay_seconds" integer DEFAULT 5) RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_uid uuid := auth.uid();
  v_row public.messages;
  v_delay integer := greatest(0, least(coalesce(p_delay_seconds, 5), 60));
  v_id uuid;
  v_after timestamptz;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;

  select * into v_row from public.messages where id = p_message_id;
  if v_row.id is null then raise exception 'Message not found'; end if;
  if v_row.sender_id <> v_uid then
    raise exception 'Only the sender can delete this message for everyone';
  end if;
  if v_row.deleted_for_everyone then
    return jsonb_build_object('request_id', null, 'execute_after', null, 'already_deleted', true);
  end if;

  if v_row.created_at < now() - interval '15 minutes' then
    raise exception 'Delete for everyone is only available for 15 minutes after sending';
  end if;

  update public.message_deletion_requests
     set cancelled_at = now()
   where message_id = p_message_id
     and executed_at is null
     and cancelled_at is null;

  v_after := now() + make_interval(secs => v_delay);

  insert into public.message_deletion_requests (message_id, conversation_id, requested_by, execute_after)
  values (p_message_id, v_row.conversation_id, v_uid, v_after)
  returning id into v_id;

  return jsonb_build_object('request_id', v_id, 'execute_after', v_after, 'already_deleted', false);
end;
$$;


--
-- Name: revoke_group_invite("uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."revoke_group_invite"("p_invite_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare v_conv uuid; v_role text;
begin
  select conversation_id into v_conv from group_invites where id = p_invite_id;
  if v_conv is null then raise exception 'Invite not found'; end if;
  select role::text into v_role from conversation_members
    where conversation_id = v_conv and user_id = auth.uid();
  if v_role not in ('owner','admin') then raise exception 'Not allowed'; end if;
  update group_invites set revoked_at = now() where id = p_invite_id;
end;
$$;


--
-- Name: search_people("text"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."search_people"("p_query" "text") RETURNS TABLE("id" "uuid", "username" "text", "display_name" "text", "avatar_url" "text", "bio" "text", "last_seen_at" timestamp with time zone)
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT v.id, v.username, v.display_name, v.avatar_url, v.bio, v.last_seen_at
  FROM public.visible_profiles v
  WHERE v.id <> auth.uid()
    AND public.can_discover(auth.uid(), v.id)
    AND (v.username ILIKE '%' || p_query || '%' OR v.display_name ILIKE '%' || p_query || '%')
  ORDER BY v.username
  LIMIT 20;
$$;


--
-- Name: search_users("text"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."search_users"("p_query" "text") RETURNS TABLE("id" "uuid", "username" "text", "display_name" "text", "avatar_url" "text", "bio" "text", "last_seen_at" timestamp with time zone)
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT p.id, p.username, p.display_name, p.avatar_url, p.bio, p.last_seen_at
  FROM public.profiles p
  WHERE p.id <> auth.uid()
    AND p.status = 'active'
    AND position('@' in trim(p_query)) = 0
    AND length(trim(p_query)) BETWEEN 1 AND 32
    AND p.username ILIKE '%' || trim(p_query) || '%'
  ORDER BY (lower(p.username) = lower(trim(p_query))) DESC, p.username
  LIMIT 20;
$$;


--
-- Name: secret_auth_status(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."secret_auth_status"() RETURNS TABLE("failed_attempts" integer, "locked_until" timestamp with time zone)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
#variable_conflict use_column
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    return;
  end if;

  return query
  select l.failed_attempts, l.locked_until
  from public.secret_chat_lockouts l
  where l.user_id = uid;
end;
$$;


--
-- Name: send_movement_reply("uuid", "uuid", "text", "text", "uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."send_movement_reply"("p_story_id" "uuid", "p_conversation_id" "uuid", "p_ciphertext" "text", "p_iv" "text", "p_message_id" "uuid" DEFAULT NULL::"uuid") RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE owner uuid; new_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;

  -- Idempotency: a retried send with the same client id returns the stored row.
  IF p_message_id IS NOT NULL THEN
    SELECT m.id INTO new_id FROM public.messages m
    WHERE m.id = p_message_id AND m.sender_id = auth.uid();
    IF new_id IS NOT NULL THEN RETURN new_id; END IF;
  END IF;

  SELECT s.user_id INTO owner FROM public.stories s WHERE s.id = p_story_id;
  IF owner IS NULL THEN RAISE EXCEPTION 'Movement not found'; END IF;

  IF NOT public.movement_can_reply(owner, auth.uid()) THEN
    RAISE EXCEPTION 'This person is not accepting replies to this movement';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.conversation_members m
    WHERE m.conversation_id = p_conversation_id AND m.user_id = auth.uid()
  ) OR NOT EXISTS (
    SELECT 1 FROM public.conversation_members m
    WHERE m.conversation_id = p_conversation_id AND m.user_id = owner
  ) THEN
    RAISE EXCEPTION 'There is no direct conversation with this author';
  END IF;

  INSERT INTO public.messages (id, conversation_id, sender_id, ciphertext, iv, msg_type, movement_id)
  VALUES (COALESCE(p_message_id, gen_random_uuid()), p_conversation_id, auth.uid(), p_ciphertext, p_iv, 'text', p_story_id)
  ON CONFLICT (id) DO NOTHING
  RETURNING id INTO new_id;

  IF new_id IS NULL THEN
    SELECT m.id INTO new_id FROM public.messages m WHERE m.id = p_message_id;
  END IF;

  RETURN new_id;
END;
$$;


--
-- Name: set_group_participant_media("uuid", boolean, boolean); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."set_group_participant_media"("p_group_call_id" "uuid", "p_audio" boolean, "p_video" boolean) RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return;
  end if;

  update public.group_call_participants
  set audio_enabled = p_audio,
      video_enabled = p_video,
      last_seen_at = now()
  where group_call_id = p_group_call_id
    and user_id = v_uid;
end;
$$;


--
-- Name: shares_conversation("uuid", "uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."shares_conversation"("a" "uuid", "b" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.conversation_members m1
    JOIN public.conversation_members m2 ON m1.conversation_id = m2.conversation_id
    WHERE m1.user_id = a AND m2.user_id = b
  );
$$;


--
-- Name: start_call("uuid", "text"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."start_call"("p_conversation_id" "uuid", "p_call_type" "text") RETURNS "public"."calls"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_uid uuid := auth.uid();
  v_type public.conversation_type;
  v_peer uuid;
  v_row public.calls;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  if p_call_type not in ('audio','video') then raise exception 'Invalid call type'; end if;

  select type into v_type from public.conversations where id = p_conversation_id;
  if v_type is null then raise exception 'Conversation not found'; end if;
  if not public.is_conversation_member(p_conversation_id, v_uid) then
    raise exception 'You are not a member of this conversation';
  end if;

  if exists (
    select 1 from public.calls
    where conversation_id = p_conversation_id and status in ('ringing','active')
  ) then
    raise exception 'A call is already in progress in this conversation';
  end if;

  if v_type = 'direct' then
    select m.user_id into v_peer
    from public.conversation_members m
    where m.conversation_id = p_conversation_id and m.user_id <> v_uid
    limit 1;
    if v_peer is null then
      raise exception 'A direct call needs exactly one recipient';
    end if;
  else
    v_peer := null;
  end if;

  insert into public.calls (conversation_id, initiator_id, callee_id, call_type, status, started_at)
  values (p_conversation_id, v_uid, v_peer, p_call_type::public.call_type, 'ringing', now())
  returning * into v_row;

  return v_row;
end;
$$;


--
-- Name: start_group_call("uuid", "public"."call_type"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."start_group_call"("p_conversation_id" "uuid", "p_call_type" "public"."call_type") RETURNS "public"."group_calls"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_uid uuid := auth.uid();
  v_type text;
  v_call public.group_calls;
begin
  if v_uid is null then
    raise exception 'You need to be signed in to start a call.';
  end if;

  select type::text into v_type
  from public.conversations
  where id = p_conversation_id;

  if v_type is null then
    raise exception 'Conversation not found.';
  end if;

  if v_type <> 'group' then
    raise exception 'Group calling is only available in group conversations.';
  end if;

  if not public.is_conversation_member(p_conversation_id, v_uid) then
    raise exception 'You are not a member of this group.';
  end if;

  if not public.can_start_calls(p_conversation_id, v_uid) then
    raise exception 'Only group admins can start calls in this group.';
  end if;

  select * into v_call
  from public.group_calls
  where conversation_id = p_conversation_id
    and status = 'active'
  order by started_at desc
  limit 1;

  if v_call.id is null then
    insert into public.group_calls (conversation_id, created_by, call_type)
    values (p_conversation_id, v_uid, p_call_type)
    returning * into v_call;
  end if;

  return v_call;
end;
$$;


--
-- Name: story_can_view("uuid", "uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."story_can_view"("p_story_id" "uuid", "p_viewer" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_owner uuid;
  v_audience visibility_level;
BEGIN
  IF p_viewer IS NULL THEN RETURN false; END IF;
  SELECT user_id, audience INTO v_owner, v_audience FROM public.stories WHERE id = p_story_id;
  IF v_owner IS NULL THEN RETURN false; END IF;
  IF v_owner = p_viewer THEN RETURN true; END IF;
  IF public.is_blocked(v_owner, p_viewer) THEN RETURN false; END IF;
  IF EXISTS (
    SELECT 1 FROM public.movement_settings s
    WHERE s.user_id = v_owner AND p_viewer = ANY (s.hidden_from)
  ) THEN
    RETURN false;
  END IF;
  IF v_audience IS NULL THEN
    RETURN public.movement_can_view(v_owner, p_viewer);
  END IF;
  RETURN public.movement_audience_allows(v_audience, v_owner, p_viewer);
END;
$$;


--
-- Name: story_like_count("uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."story_like_count"("p_story_id" "uuid") RETURNS integer
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT count(*)::int FROM public.story_likes WHERE story_id = p_story_id;
$$;


--
-- Name: story_likes_list("uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."story_likes_list"("p_story_id" "uuid") RETURNS TABLE("user_id" "uuid", "emoji" "text", "created_at" timestamp with time zone, "username" "text", "display_name" "text", "avatar_url" "text")
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if not exists (select 1 from stories where id = p_story_id and user_id = auth.uid()) then
    raise exception 'Only the owner can see who liked this movement';
  end if;
  return query
    select l.user_id, l.emoji, l.created_at, p.username, p.display_name, p.avatar_url
    from story_likes l join profiles p on p.id = l.user_id
    where l.story_id = p_story_id
    order by l.created_at desc;
end;
$$;


--
-- Name: story_view_count("uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."story_view_count"("p_story_id" "uuid") RETURNS integer
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare v_count int;
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if not exists (select 1 from stories where id = p_story_id and user_id = auth.uid()) then
    raise exception 'Only the owner can see the view count';
  end if;
  select count(*)::int into v_count from story_views where story_id = p_story_id;
  return v_count;
end;
$$;


--
-- Name: story_viewers("uuid"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."story_viewers"("p_story_id" "uuid") RETURNS TABLE("viewer_id" "uuid", "viewed_at" timestamp with time zone, "username" "text", "display_name" "text", "avatar_url" "text")
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if not exists (select 1 from stories where id = p_story_id and user_id = auth.uid()) then
    raise exception 'Only the owner can see who viewed this movement';
  end if;
  return query
    select v.viewer_id, v.viewed_at, p.username, p.display_name, p.avatar_url
    from story_views v
    join profiles p on p.id = v.viewer_id
    where v.story_id = p_story_id
      and v.viewer_id <> auth.uid()
    order by v.viewed_at desc;
end;
$$;


--
-- Name: suggested_people(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."suggested_people"() RETURNS TABLE("id" "uuid", "username" "text", "display_name" "text", "avatar_url" "text", "mutual_count" bigint)
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  WITH counts AS (
    SELECT m2.user_id AS uid, count(*) AS mutual_count
    FROM public.conversation_members m1
    JOIN public.conversations c ON c.id = m1.conversation_id AND c.type = 'direct'
    JOIN public.conversation_members m2 ON m2.conversation_id = m1.conversation_id
    WHERE m1.user_id = auth.uid() AND m2.user_id <> auth.uid()
    GROUP BY m2.user_id
  )
  SELECT p.id, p.username, p.display_name, p.avatar_url, counts.mutual_count
  FROM public.profiles p
  JOIN counts ON counts.uid = p.id
  WHERE public.can_discover(auth.uid(), p.id)
    AND NOT public.is_blocked(auth.uid(), p.id)
  ORDER BY counts.mutual_count DESC
  LIMIT 12;
$$;


--
-- Name: sync_my_verification(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."sync_my_verification"() RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_verified boolean;
BEGIN
  SELECT (email_confirmed_at IS NOT NULL) INTO v_verified
  FROM auth.users WHERE id = auth.uid();

  IF v_verified IS NULL THEN
    RETURN false;
  END IF;

  UPDATE public.profiles
  SET email_verified = v_verified
  WHERE id = auth.uid() AND email_verified IS DISTINCT FROM v_verified;

  RETURN v_verified;
END;
$$;


--
-- Name: toggle_story_like("uuid", "text"); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."toggle_story_like"("p_story_id" "uuid", "p_emoji" "text" DEFAULT '❤️'::"text") RETURNS TABLE("liked" boolean, "emoji" "text")
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE owner uuid; existing text;
BEGIN
  SELECT s.user_id INTO owner FROM public.stories s WHERE s.id = p_story_id;
  IF owner IS NULL THEN RAISE EXCEPTION 'Movement not found'; END IF;

  SELECT l.emoji INTO existing FROM public.story_likes l
    WHERE l.story_id = p_story_id AND l.user_id = auth.uid();

  IF existing IS NOT NULL THEN
    DELETE FROM public.story_likes l
      WHERE l.story_id = p_story_id AND l.user_id = auth.uid();
    RETURN QUERY SELECT false, existing;
    RETURN;
  END IF;

  IF NOT public.movement_can_like(owner, auth.uid()) THEN
    RAISE EXCEPTION 'Likes are not available for this movement';
  END IF;

  INSERT INTO public.story_likes (story_id, user_id, emoji)
  VALUES (p_story_id, auth.uid(), COALESCE(p_emoji, '❤️'))
  ON CONFLICT (story_id, user_id) DO UPDATE SET emoji = excluded.emoji;

  RETURN QUERY SELECT true, COALESCE(p_emoji, '❤️');
END;
$$;


--
-- Name: touch_conversation_on_message(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."touch_conversation_on_message"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  UPDATE public.conversations
  SET last_message_at = NEW.created_at
  WHERE id = NEW.conversation_id;
  RETURN NEW;
END;
$$;


--
-- Name: touch_file_transfer(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."touch_file_transfer"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
  new.updated_at = now();
  if new.status = 'completed' and old.status is distinct from 'completed' then
    new.completed_at = now();
  end if;
  return new;
end;
$$;


--
-- Name: touch_last_seen(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."touch_last_seen"() RETURNS "void"
    LANGUAGE "sql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  UPDATE public.profiles SET last_seen_at = now() WHERE id = auth.uid();
$$;


--
-- Name: touch_scheduled_message(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."touch_scheduled_message"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
  new.updated_at := now();
  return new;
end;
$$;


--
-- Name: touch_secret_chat_settings(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE OR REPLACE FUNCTION "public"."touch_secret_chat_settings"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
  new.updated_at := now();
  return new;
end;
$$;


--
-- Name: admin_audit_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."admin_audit_logs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "admin_id" "uuid",
    "action" "text" NOT NULL,
    "target_type" "text",
    "target_id" "text",
    "details" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


--
-- Name: profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."profiles" (
    "id" "uuid" NOT NULL,
    "email" "text",
    "username" "text" NOT NULL,
    "display_name" "text" DEFAULT ''::"text" NOT NULL,
    "avatar_url" "text",
    "bio" "text" DEFAULT ''::"text" NOT NULL,
    "role" "public"."user_role" DEFAULT 'user'::"public"."user_role" NOT NULL,
    "status" "public"."account_status" DEFAULT 'active'::"public"."account_status" NOT NULL,
    "email_verified" boolean DEFAULT false NOT NULL,
    "last_seen_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "is_super_admin" boolean DEFAULT false NOT NULL,
    "about_me" "text" DEFAULT ''::"text" NOT NULL,
    "social_links" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "app_lock_enabled" boolean DEFAULT false NOT NULL
);


--
-- Name: COLUMN "profiles"."about_me"; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN "public"."profiles"."about_me" IS 'Free-form About Me text shown on the profile page.';


--
-- Name: COLUMN "profiles"."social_links"; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN "public"."profiles"."social_links" IS 'Map of youtube/instagram/facebook/website/other to a URL.';


--
-- Name: COLUMN "profiles"."app_lock_enabled"; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN "public"."profiles"."app_lock_enabled" IS 'True once App Lock has been configured on any device. New devices must set up a local PIN before showing private content.';


--
-- Name: admin_profiles; Type: VIEW; Schema: public; Owner: -
--

CREATE OR REPLACE VIEW "public"."admin_profiles" AS
 SELECT "id",
    "username",
    "display_name",
    "avatar_url",
    "role",
    "status",
    "email_verified",
    "created_at",
    "last_seen_at",
        CASE
            WHEN ("email" IS NULL) THEN NULL::"text"
            ELSE (("left"("email", 1) || '***'::"text") || SUBSTRING("email" FROM POSITION(('@'::"text") IN ("email"))))
        END AS "email_masked"
   FROM "public"."profiles"
  WHERE "public"."is_admin"();


--
-- Name: app_links; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."app_links" (
    "id" "text" NOT NULL,
    "content" "text" NOT NULL,
    "file_name" "text",
    "created_by" "uuid" DEFAULT "auth"."uid"(),
    "updated_by" "uuid" DEFAULT "auth"."uid"(),
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "app_links_content_len" CHECK ((("char_length"("content") >= 2) AND ("char_length"("content") <= 65536))),
    CONSTRAINT "app_links_singleton" CHECK (("id" = 'assetlinks'::"text"))
);


--
-- Name: blocks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."blocks" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "blocker_id" "uuid" NOT NULL,
    "blocked_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "blocks_check" CHECK (("blocker_id" <> "blocked_id"))
);


--
-- Name: call_participants; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."call_participants" (
    "call_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "joined_at" timestamp with time zone,
    "left_at" timestamp with time zone
);


--
-- Name: contact_notification_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."contact_notification_settings" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "contact_id" "uuid" NOT NULL,
    "muted" boolean DEFAULT false NOT NULL,
    "mute_until" timestamp with time zone,
    "custom_sound" "text",
    "schedule_start" time without time zone,
    "schedule_end" time without time zone,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


--
-- Name: conversation_keys; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."conversation_keys" (
    "conversation_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "device_id" "uuid" NOT NULL,
    "wrapped_key" "text" NOT NULL,
    "iv" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "sender_device_id" "uuid"
);


--
-- Name: conversation_members; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."conversation_members" (
    "conversation_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "role" "public"."member_role" DEFAULT 'member'::"public"."member_role" NOT NULL,
    "last_read_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "joined_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "muted_until" timestamp with time zone
);


--
-- Name: COLUMN "conversation_members"."muted_until"; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN "public"."conversation_members"."muted_until" IS 'Null means not muted. A timestamp in the future silences notifications until then.';


--
-- Name: conversation_pins; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."conversation_pins" (
    "user_id" "uuid" NOT NULL,
    "conversation_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


--
-- Name: conversations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."conversations" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "type" "public"."conversation_type" DEFAULT 'direct'::"public"."conversation_type" NOT NULL,
    "title" "text",
    "avatar_url" "text",
    "created_by" "uuid" DEFAULT "auth"."uid"(),
    "disappearing_seconds" integer DEFAULT 0 NOT NULL,
    "last_message_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "who_can_send" "public"."group_permission" DEFAULT 'everyone'::"public"."group_permission" NOT NULL,
    "who_can_add_members" "public"."group_permission" DEFAULT 'everyone'::"public"."group_permission" NOT NULL,
    "who_can_start_calls" "public"."group_permission" DEFAULT 'everyone'::"public"."group_permission" NOT NULL,
    "who_can_pin" "public"."group_permission" DEFAULT 'everyone'::"public"."group_permission" NOT NULL
);

ALTER TABLE ONLY "public"."conversations" REPLICA IDENTITY FULL;


--
-- Name: data_export_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."data_export_requests" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "completed_at" timestamp with time zone
);


--
-- Name: devices; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."devices" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "label" "text" DEFAULT 'Web device'::"text" NOT NULL,
    "public_key" "jsonb" NOT NULL,
    "last_active_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "wrapped_private_key" "text",
    "kek_salt" "text",
    "kek_iv" "text"
);


--
-- Name: device_public_keys; Type: VIEW; Schema: public; Owner: -
--

CREATE OR REPLACE VIEW "public"."device_public_keys" AS
 SELECT "id",
    "user_id",
    "public_key",
    "last_active_at"
   FROM "public"."devices";


--
-- Name: email_dedupe; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."email_dedupe" (
    "dedupe_key" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


--
-- Name: email_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."email_logs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "recipient" "text" NOT NULL,
    "subject" "text" NOT NULL,
    "email_type" "text" NOT NULL,
    "provider_message_id" "text",
    "status" "text" DEFAULT 'queued'::"text" NOT NULL,
    "error_code" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


--
-- Name: email_templates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."email_templates" (
    "key" "text" NOT NULL,
    "subject" "text" NOT NULL,
    "body_html" "text" NOT NULL,
    "body_text" "text" DEFAULT ''::"text" NOT NULL,
    "enabled" boolean DEFAULT true NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_by" "uuid"
);


--
-- Name: email_verifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."email_verifications" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "email" "text" NOT NULL,
    "purpose" "text" DEFAULT 'signup'::"text" NOT NULL,
    "code_hash" "text" NOT NULL,
    "attempts" integer DEFAULT 0 NOT NULL,
    "expires_at" timestamp with time zone NOT NULL,
    "consumed_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


--
-- Name: fcm_credentials; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."fcm_credentials" (
    "id" boolean DEFAULT true NOT NULL,
    "enabled" boolean DEFAULT false NOT NULL,
    "project_id" "text",
    "client_email" "text",
    "private_key" "text",
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_by" "uuid",
    CONSTRAINT "fcm_credentials_id_check" CHECK ("id")
);


--
-- Name: fcm_tokens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."fcm_tokens" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "token" "text" NOT NULL,
    "platform" "text" DEFAULT 'android'::"text" NOT NULL,
    "device_label" "text",
    "app_version" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "last_seen_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "revoked_at" timestamp with time zone,
    "device_id" "text",
    "app_id" "text"
);


--
-- Name: COLUMN "fcm_tokens"."device_id"; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN "public"."fcm_tokens"."device_id" IS 'Stable per-install identifier supplied by the Android wrapper.';


--
-- Name: COLUMN "fcm_tokens"."app_id"; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN "public"."fcm_tokens"."app_id" IS 'Firebase Android app id or package name that issued the token.';


--
-- Name: feedback; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."feedback" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "rating" smallint NOT NULL,
    "category" "public"."feedback_category" NOT NULL,
    "comment" "text",
    "status" "public"."feedback_status" DEFAULT 'new'::"public"."feedback_status" NOT NULL,
    "feedback_date" "date" DEFAULT (("now"() AT TIME ZONE 'utc'::"text"))::"date" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "feedback_comment_check" CHECK ((("comment" IS NULL) OR ("char_length"("comment") <= 2000))),
    CONSTRAINT "feedback_rating_check" CHECK ((("rating" >= 1) AND ("rating" <= 5)))
);


--
-- Name: feedback_dismissals; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."feedback_dismissals" (
    "user_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "dismissed_on" "date" DEFAULT (("now"() AT TIME ZONE 'utc'::"text"))::"date" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


--
-- Name: file_transfers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."file_transfers" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "conversation_id" "uuid" NOT NULL,
    "sender_id" "uuid" NOT NULL,
    "recipient_id" "uuid" NOT NULL,
    "file_name" "text" NOT NULL,
    "file_size" bigint NOT NULL,
    "mime_type" "text" DEFAULT 'application/octet-stream'::"text" NOT NULL,
    "sha256" "text",
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "bytes_transferred" bigint DEFAULT 0 NOT NULL,
    "relay_used" boolean DEFAULT false NOT NULL,
    "error" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "completed_at" timestamp with time zone,
    "message_id" "uuid",
    CONSTRAINT "file_transfers_file_size_check" CHECK ((("file_size" > 0) AND ("file_size" <= '2147483648'::bigint))),
    CONSTRAINT "file_transfers_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'accepted'::"text", 'declined'::"text", 'transferring'::"text", 'paused'::"text", 'completed'::"text", 'cancelled'::"text", 'failed'::"text"])))
);


--
-- Name: friend_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."friend_requests" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "sender_id" "uuid" NOT NULL,
    "receiver_id" "uuid" NOT NULL,
    "status" "public"."friend_request_status" DEFAULT 'pending'::"public"."friend_request_status" NOT NULL,
    "message" "text" DEFAULT ''::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "responded_at" timestamp with time zone,
    CONSTRAINT "friend_requests_check" CHECK (("sender_id" <> "receiver_id"))
);


--
-- Name: message_deletion_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."message_deletion_requests" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "message_id" "uuid" NOT NULL,
    "conversation_id" "uuid" NOT NULL,
    "requested_by" "uuid" NOT NULL,
    "execute_after" timestamp with time zone NOT NULL,
    "executed_at" timestamp with time zone,
    "cancelled_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


--
-- Name: message_deletions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."message_deletions" (
    "user_id" "uuid" NOT NULL,
    "message_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


--
-- Name: message_pins; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."message_pins" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "conversation_id" "uuid" NOT NULL,
    "message_id" "uuid" NOT NULL,
    "pinned_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


--
-- Name: message_reactions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."message_reactions" (
    "message_id" "uuid" NOT NULL,
    "user_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "emoji" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

ALTER TABLE ONLY "public"."message_reactions" REPLICA IDENTITY FULL;


--
-- Name: messaging_privacy; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."messaging_privacy" (
    "user_id" "uuid" NOT NULL,
    "typing_indicators" boolean DEFAULT true NOT NULL,
    "recording_indicators" boolean DEFAULT true NOT NULL,
    "read_receipts" boolean DEFAULT true NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


--
-- Name: notification_category_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."notification_category_settings" (
    "user_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "category" "text" NOT NULL,
    "enabled" boolean DEFAULT true NOT NULL,
    "sound_enabled" boolean DEFAULT true NOT NULL,
    "vibration_enabled" boolean DEFAULT true NOT NULL,
    "preview_enabled" boolean DEFAULT true NOT NULL,
    "sound_id" "text" DEFAULT 'chime'::"text" NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "notification_category_settings_category_check" CHECK (("category" = ANY (ARRAY['messages'::"text", 'media'::"text", 'voice'::"text", 'groups'::"text", 'audio_calls'::"text", 'video_calls'::"text", 'movements'::"text", 'story_replies'::"text", 'story_likes'::"text", 'group_invites'::"text", 'security'::"text"])))
);


--
-- Name: notification_deliveries; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."notification_deliveries" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "category" "text" NOT NULL,
    "dedupe_key" "text" NOT NULL,
    "status" "text" DEFAULT 'queued'::"text" NOT NULL,
    "reason" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "error" "text",
    "event_id" "uuid",
    "expires_at" timestamp with time zone DEFAULT ("now"() + '30 days'::interval) NOT NULL
);


--
-- Name: notification_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."notification_events" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "category" "text" NOT NULL,
    "actor_id" "uuid",
    "conversation_id" "uuid",
    "message_id" "uuid",
    "story_id" "uuid",
    "call_id" "uuid",
    "msg_type" "text",
    "title" "text" NOT NULL,
    "body" "text" NOT NULL,
    "deep_link" "text" NOT NULL,
    "read_at" timestamp with time zone,
    "dismissed_at" timestamp with time zone,
    "expires_at" timestamp with time zone DEFAULT ("now"() + '30 days'::interval) NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


--
-- Name: notification_preferences; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."notification_preferences" (
    "user_id" "uuid" NOT NULL,
    "messages_enabled" boolean DEFAULT true NOT NULL,
    "calls_enabled" boolean DEFAULT true NOT NULL,
    "groups_enabled" boolean DEFAULT true NOT NULL,
    "activity_enabled" boolean DEFAULT true NOT NULL,
    "sound_enabled" boolean DEFAULT true NOT NULL,
    "vibration_enabled" boolean DEFAULT true NOT NULL,
    "preview_enabled" boolean DEFAULT true NOT NULL,
    "hide_content_on_lock_screen" boolean DEFAULT true NOT NULL,
    "quiet_hours_enabled" boolean DEFAULT false NOT NULL,
    "quiet_hours_start" time without time zone DEFAULT '22:00:00'::time without time zone NOT NULL,
    "quiet_hours_end" time without time zone DEFAULT '07:00:00'::time without time zone NOT NULL,
    "dnd_enabled" boolean DEFAULT false NOT NULL,
    "dnd_start" time without time zone DEFAULT '22:00:00'::time without time zone NOT NULL,
    "dnd_end" time without time zone DEFAULT '07:00:00'::time without time zone NOT NULL,
    "preset" "public"."privacy_preset" DEFAULT 'balanced'::"public"."privacy_preset" NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "alert_sound" "text" DEFAULT 'chime'::"text" NOT NULL,
    "call_sound" "text" DEFAULT 'ring'::"text" NOT NULL,
    "alert_volume" integer DEFAULT 70 NOT NULL,
    "notification_preview" "text" DEFAULT 'plain'::"text" NOT NULL,
    CONSTRAINT "notification_preferences_alert_sound_check" CHECK (("alert_sound" = ANY (ARRAY['chime'::"text", 'ping'::"text", 'bell'::"text", 'drop'::"text", 'pulse'::"text", 'marimba'::"text", 'none'::"text"]))),
    CONSTRAINT "notification_preferences_alert_volume_check" CHECK ((("alert_volume" >= 0) AND ("alert_volume" <= 100))),
    CONSTRAINT "notification_preferences_call_sound_check" CHECK (("call_sound" = ANY (ARRAY['ring'::"text", 'chime'::"text", 'bell'::"text", 'pulse'::"text", 'none'::"text"]))),
    CONSTRAINT "notification_preferences_preview_mode_check" CHECK (("notification_preview" = ANY (ARRAY['plain'::"text", 'encrypted'::"text"])))
);


--
-- Name: COLUMN "notification_preferences"."notification_preview"; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN "public"."notification_preferences"."notification_preview" IS 'plain = sender + message text, encrypted = sender + "Encrypted Message Received."';


--
-- Name: peek_payloads; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."peek_payloads" (
    "message_id" "uuid" NOT NULL,
    "conversation_id" "uuid" NOT NULL,
    "sender_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "ciphertext" "text" NOT NULL,
    "iv" "text" NOT NULL,
    "media_path" "text",
    "media_meta" "jsonb",
    "revoked_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "expires_at" timestamp with time zone
);


--
-- Name: peek_views; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."peek_views" (
    "message_id" "uuid" NOT NULL,
    "viewer_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "viewed_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


--
-- Name: platform_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."platform_settings" (
    "key" "text" NOT NULL,
    "value" "jsonb" NOT NULL,
    "description" "text" DEFAULT ''::"text" NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_by" "uuid"
);


--
-- Name: policy_acceptances; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."policy_acceptances" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "policy_id" "uuid" NOT NULL,
    "version" integer NOT NULL,
    "user_id" "uuid" NOT NULL,
    "accepted_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


--
-- Name: policy_audit_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."policy_audit_logs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "policy_id" "uuid",
    "policy_key" "text",
    "actor_id" "uuid",
    "action" "text" NOT NULL,
    "detail" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


--
-- Name: policy_versions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."policy_versions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "policy_id" "uuid" NOT NULL,
    "version" integer NOT NULL,
    "title" "text" NOT NULL,
    "description" "text" DEFAULT ''::"text" NOT NULL,
    "content" "text" DEFAULT ''::"text" NOT NULL,
    "status" "text" DEFAULT 'published'::"text" NOT NULL,
    "change_note" "text" DEFAULT ''::"text" NOT NULL,
    "created_by" "uuid",
    "approved_by" "uuid",
    "published_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "published_at" timestamp with time zone
);


--
-- Name: privacy_audit; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."privacy_audit" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "action" "text" NOT NULL,
    "detail" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


--
-- Name: privacy_exceptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."privacy_exceptions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "target_id" "uuid" NOT NULL,
    "field" "text" NOT NULL,
    "allowed" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


--
-- Name: privacy_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."privacy_settings" (
    "user_id" "uuid" NOT NULL,
    "discoverability" "public"."discoverability_level" DEFAULT 'everyone'::"public"."discoverability_level" NOT NULL,
    "who_can_message" "public"."visibility_level" DEFAULT 'everyone'::"public"."visibility_level" NOT NULL,
    "profile_photo" "public"."visibility_level" DEFAULT 'everyone'::"public"."visibility_level" NOT NULL,
    "cover_photo" "public"."visibility_level" DEFAULT 'contacts'::"public"."visibility_level" NOT NULL,
    "bio" "public"."visibility_level" DEFAULT 'everyone'::"public"."visibility_level" NOT NULL,
    "about" "public"."visibility_level" DEFAULT 'contacts'::"public"."visibility_level" NOT NULL,
    "online_status" "public"."visibility_level" DEFAULT 'contacts'::"public"."visibility_level" NOT NULL,
    "last_seen" "public"."visibility_level" DEFAULT 'contacts'::"public"."visibility_level" NOT NULL,
    "read_receipts" "public"."visibility_level" DEFAULT 'contacts'::"public"."visibility_level" NOT NULL,
    "activity_status" "public"."visibility_level" DEFAULT 'contacts'::"public"."visibility_level" NOT NULL,
    "auto_privacy_rules" boolean DEFAULT true NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "who_can_add_to_groups" "text" DEFAULT 'contacts'::"text" NOT NULL,
    "ip_protection" boolean DEFAULT true NOT NULL,
    "story_audience" "text" DEFAULT 'contacts'::"text" NOT NULL,
    "message_policy" "public"."message_policy" DEFAULT 'everyone'::"public"."message_policy" NOT NULL,
    CONSTRAINT "privacy_settings_story_audience_check" CHECK (("story_audience" = ANY (ARRAY['everyone'::"text", 'contacts'::"text", 'selected'::"text"]))),
    CONSTRAINT "privacy_settings_who_can_add_to_groups_check" CHECK (("who_can_add_to_groups" = ANY (ARRAY['everyone'::"text", 'contacts'::"text", 'nobody'::"text"])))
);


--
-- Name: COLUMN "privacy_settings"."who_can_add_to_groups"; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN "public"."privacy_settings"."who_can_add_to_groups" IS 'Who may add this user to a group.';


--
-- Name: COLUMN "privacy_settings"."ip_protection"; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN "public"."privacy_settings"."ip_protection" IS 'When true, the client asks the relay to mask the user IP during calls.';


--
-- Name: COLUMN "privacy_settings"."story_audience"; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN "public"."privacy_settings"."story_audience" IS 'Who may view this user''s movements. Per-person overrides live in privacy_exceptions with field = ''story''.';


--
-- Name: public_profiles; Type: VIEW; Schema: public; Owner: -
--

CREATE OR REPLACE VIEW "public"."public_profiles" AS
 SELECT "id",
    "username",
    "display_name",
        CASE
            WHEN "public"."can_view_field"("id", "auth"."uid"(), 'profile_photo'::"text") THEN "avatar_url"
            ELSE NULL::"text"
        END AS "avatar_url",
        CASE
            WHEN "public"."can_view_field"("id", "auth"."uid"(), 'bio'::"text") THEN "bio"
            ELSE NULL::"text"
        END AS "bio",
    "status",
        CASE
            WHEN "public"."can_view_field"("id", "auth"."uid"(), 'last_seen'::"text") THEN "last_seen_at"
            ELSE NULL::timestamp with time zone
        END AS "last_seen_at",
    "created_at",
        CASE
            WHEN "public"."can_view_field"("id", "auth"."uid"(), 'about'::"text") THEN "about_me"
            ELSE NULL::"text"
        END AS "about_me",
        CASE
            WHEN "public"."can_view_field"("id", "auth"."uid"(), 'online_status'::"text") THEN ("last_seen_at" > ("now"() - '00:02:00'::interval))
            ELSE NULL::boolean
        END AS "is_online"
   FROM "public"."profiles" "p"
  WHERE ("status" = 'active'::"public"."account_status");


--
-- Name: push_devices; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."push_devices" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "provider" "text" NOT NULL,
    "token" "text" NOT NULL,
    "platform" "text",
    "device_id" "text",
    "app_id" "text",
    "app_version" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "last_seen_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "revoked_at" timestamp with time zone,
    CONSTRAINT "push_devices_provider_check" CHECK (("provider" = ANY (ARRAY['webtoapp'::"text", 'fcm'::"text", 'webpush'::"text"]))),
    CONSTRAINT "push_devices_token_check" CHECK ((("char_length"("token") >= 16) AND ("char_length"("token") <= 4096)))
);


--
-- Name: TABLE "push_devices"; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE "public"."push_devices" IS 'One row per push credential. provider selects the sender allowed to use it.';


--
-- Name: push_subscriptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."push_subscriptions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "endpoint" "text" NOT NULL,
    "p256dh" "text" NOT NULL,
    "auth" "text" NOT NULL,
    "user_agent" "text" DEFAULT ''::"text" NOT NULL,
    "platform" "text" DEFAULT 'web'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "last_seen_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "revoked_at" timestamp with time zone
);


--
-- Name: referral_codes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."referral_codes" (
    "user_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "code" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "referral_codes_code_check" CHECK (("code" ~ '^[A-Z0-9]{8}$'::"text"))
);


--
-- Name: referrals; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."referrals" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "referrer_id" "uuid" NOT NULL,
    "referred_id" "uuid" NOT NULL,
    "code" "text" NOT NULL,
    "status" "text" DEFAULT 'registered'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "activated_at" timestamp with time zone,
    CONSTRAINT "referrals_no_self" CHECK (("referrer_id" <> "referred_id")),
    CONSTRAINT "referrals_status_check" CHECK (("status" = ANY (ARRAY['registered'::"text", 'active'::"text"])))
);


--
-- Name: reports; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."reports" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "reporter_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "reported_user_id" "uuid",
    "category" "text" DEFAULT 'other'::"text" NOT NULL,
    "details" "text" DEFAULT ''::"text" NOT NULL,
    "status" "public"."report_status" DEFAULT 'open'::"public"."report_status" NOT NULL,
    "resolution_note" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


--
-- Name: scheduled_messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."scheduled_messages" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "conversation_id" "uuid" NOT NULL,
    "sender_id" "uuid" NOT NULL,
    "ciphertext" "text" NOT NULL,
    "iv" "text" NOT NULL,
    "msg_type" "public"."message_type" DEFAULT 'text'::"public"."message_type" NOT NULL,
    "media_path" "text",
    "media_meta" "jsonb",
    "reply_to_id" "uuid",
    "scheduled_for" timestamp with time zone NOT NULL,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "sent_message_id" "uuid",
    "failure_reason" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "attempts" integer DEFAULT 0 NOT NULL,
    "locked_at" timestamp with time zone,
    "locked_by" "text",
    "next_attempt_at" timestamp with time zone,
    CONSTRAINT "scheduled_messages_horizon" CHECK (("scheduled_for" <= ("created_at" + '15 days'::interval))),
    CONSTRAINT "scheduled_messages_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'processing'::"text", 'sent'::"text", 'cancelled'::"text", 'failed'::"text", 'suppressed'::"text"])))
);


--
-- Name: secret_chat_lockouts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."secret_chat_lockouts" (
    "user_id" "uuid" NOT NULL,
    "failed_attempts" integer DEFAULT 0 NOT NULL,
    "locked_until" timestamp with time zone,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "secret_chat_lockouts_failed_attempts_check" CHECK (("failed_attempts" >= 0))
);


--
-- Name: secret_chat_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."secret_chat_settings" (
    "user_id" "uuid" NOT NULL,
    "tap_count" integer DEFAULT 3 NOT NULL,
    "pin_verifier" "text",
    "pin_salt" "text",
    "biometric_enabled" boolean DEFAULT false NOT NULL,
    "lock_timeout" integer DEFAULT 60000 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "secret_chat_settings_tap_count_check" CHECK ((("tap_count" >= 1) AND ("tap_count" <= 20)))
);


--
-- Name: secret_chats; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."secret_chats" (
    "user_id" "uuid" NOT NULL,
    "conversation_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


--
-- Name: security_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."security_logs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid",
    "event_type" "text" NOT NULL,
    "severity" "text" DEFAULT 'info'::"text" NOT NULL,
    "ip_address" "text",
    "user_agent" "text",
    "metadata" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


--
-- Name: stories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."stories" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "ciphertext" "text" DEFAULT ''::"text" NOT NULL,
    "iv" "text" DEFAULT ''::"text" NOT NULL,
    "media_path" "text",
    "media_meta" "jsonb",
    "background" "text" DEFAULT 'ink'::"text" NOT NULL,
    "expires_at" timestamp with time zone DEFAULT ("now"() + '24:00:00'::interval) NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "audience" "public"."visibility_level"
);


--
-- Name: story_answers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."story_answers" (
    "story_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "answer" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


--
-- Name: story_likes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."story_likes" (
    "story_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "emoji" "text" DEFAULT '❤️'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


--
-- Name: story_poll_votes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."story_poll_votes" (
    "story_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "option_index" integer NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


--
-- Name: story_polls; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."story_polls" (
    "story_id" "uuid" NOT NULL,
    "question" "text" NOT NULL,
    "options" "jsonb" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


--
-- Name: story_questions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."story_questions" (
    "story_id" "uuid" NOT NULL,
    "prompt" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


--
-- Name: story_views; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."story_views" (
    "story_id" "uuid" NOT NULL,
    "viewer_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "viewed_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


--
-- Name: user_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE IF NOT EXISTS "public"."user_sessions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "device_label" "text" DEFAULT 'Unknown device'::"text" NOT NULL,
    "user_agent" "text" DEFAULT ''::"text" NOT NULL,
    "ip_hash" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "last_active_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "revoked_at" timestamp with time zone
);


--
-- Name: visible_profiles; Type: VIEW; Schema: public; Owner: -
--

CREATE OR REPLACE VIEW "public"."visible_profiles" AS
 SELECT "p"."id",
    "p"."username",
    "p"."display_name",
        CASE
            WHEN "public"."can_view_field"("p"."id", "auth"."uid"(), 'profile_photo'::"text") THEN "p"."avatar_url"
            ELSE NULL::"text"
        END AS "avatar_url",
        CASE
            WHEN "public"."can_view_field"("p"."id", "auth"."uid"(), 'bio'::"text") THEN "p"."bio"
            ELSE NULL::"text"
        END AS "bio",
    "p"."status",
        CASE
            WHEN "public"."can_view_field"("p"."id", "auth"."uid"(), 'last_seen'::"text") THEN "p"."last_seen_at"
            ELSE NULL::timestamp with time zone
        END AS "last_seen_at",
    "p"."created_at",
    COALESCE("ps"."message_policy", 'everyone'::"public"."message_policy") AS "message_policy"
   FROM ("public"."profiles" "p"
     LEFT JOIN "public"."privacy_settings" "ps" ON (("ps"."user_id" = "p"."id")));


--
-- Name: admin_audit_logs admin_audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'admin_audit_logs_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'admin_audit_logs'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."admin_audit_logs"
    ADD CONSTRAINT "admin_audit_logs_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: app_links app_links_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'app_links_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'app_links'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."app_links"
    ADD CONSTRAINT "app_links_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: blocks blocks_blocker_id_blocked_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'blocks_blocker_id_blocked_id_key'
      AND n.nspname = 'public'
      AND c.relname = 'blocks'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."blocks"
    ADD CONSTRAINT "blocks_blocker_id_blocked_id_key" UNIQUE ("blocker_id", "blocked_id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: blocks blocks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'blocks_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'blocks'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."blocks"
    ADD CONSTRAINT "blocks_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: call_participants call_participants_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'call_participants_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'call_participants'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."call_participants"
    ADD CONSTRAINT "call_participants_pkey" PRIMARY KEY ("call_id", "user_id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: calls calls_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'calls_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'calls'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."calls"
    ADD CONSTRAINT "calls_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: contact_notification_settings contact_notification_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'contact_notification_settings_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'contact_notification_settings'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."contact_notification_settings"
    ADD CONSTRAINT "contact_notification_settings_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: contact_notification_settings contact_notification_settings_user_id_contact_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'contact_notification_settings_user_id_contact_id_key'
      AND n.nspname = 'public'
      AND c.relname = 'contact_notification_settings'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."contact_notification_settings"
    ADD CONSTRAINT "contact_notification_settings_user_id_contact_id_key" UNIQUE ("user_id", "contact_id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: conversation_keys conversation_keys_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'conversation_keys_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'conversation_keys'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."conversation_keys"
    ADD CONSTRAINT "conversation_keys_pkey" PRIMARY KEY ("conversation_id", "device_id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: conversation_members conversation_members_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'conversation_members_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'conversation_members'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."conversation_members"
    ADD CONSTRAINT "conversation_members_pkey" PRIMARY KEY ("conversation_id", "user_id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: conversation_pins conversation_pins_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'conversation_pins_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'conversation_pins'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."conversation_pins"
    ADD CONSTRAINT "conversation_pins_pkey" PRIMARY KEY ("user_id", "conversation_id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: conversations conversations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'conversations_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'conversations'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."conversations"
    ADD CONSTRAINT "conversations_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: data_export_requests data_export_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'data_export_requests_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'data_export_requests'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."data_export_requests"
    ADD CONSTRAINT "data_export_requests_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: devices devices_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'devices_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'devices'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."devices"
    ADD CONSTRAINT "devices_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: email_dedupe email_dedupe_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'email_dedupe_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'email_dedupe'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."email_dedupe"
    ADD CONSTRAINT "email_dedupe_pkey" PRIMARY KEY ("dedupe_key");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: email_logs email_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'email_logs_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'email_logs'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."email_logs"
    ADD CONSTRAINT "email_logs_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: email_templates email_templates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'email_templates_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'email_templates'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."email_templates"
    ADD CONSTRAINT "email_templates_pkey" PRIMARY KEY ("key");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: email_verifications email_verifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'email_verifications_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'email_verifications'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."email_verifications"
    ADD CONSTRAINT "email_verifications_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: fcm_credentials fcm_credentials_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'fcm_credentials_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'fcm_credentials'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."fcm_credentials"
    ADD CONSTRAINT "fcm_credentials_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: fcm_tokens fcm_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'fcm_tokens_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'fcm_tokens'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."fcm_tokens"
    ADD CONSTRAINT "fcm_tokens_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: fcm_tokens fcm_tokens_token_key; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'fcm_tokens_token_key'
      AND n.nspname = 'public'
      AND c.relname = 'fcm_tokens'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."fcm_tokens"
    ADD CONSTRAINT "fcm_tokens_token_key" UNIQUE ("token");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: feedback_dismissals feedback_dismissals_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'feedback_dismissals_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'feedback_dismissals'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."feedback_dismissals"
    ADD CONSTRAINT "feedback_dismissals_pkey" PRIMARY KEY ("user_id", "dismissed_on");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: feedback feedback_one_per_day; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'feedback_one_per_day'
      AND n.nspname = 'public'
      AND c.relname = 'feedback'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."feedback"
    ADD CONSTRAINT "feedback_one_per_day" UNIQUE ("user_id", "feedback_date");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: feedback feedback_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'feedback_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'feedback'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."feedback"
    ADD CONSTRAINT "feedback_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: file_transfers file_transfers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'file_transfers_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'file_transfers'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."file_transfers"
    ADD CONSTRAINT "file_transfers_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: friend_requests friend_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'friend_requests_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'friend_requests'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."friend_requests"
    ADD CONSTRAINT "friend_requests_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: friend_requests friend_requests_sender_id_receiver_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'friend_requests_sender_id_receiver_id_key'
      AND n.nspname = 'public'
      AND c.relname = 'friend_requests'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."friend_requests"
    ADD CONSTRAINT "friend_requests_sender_id_receiver_id_key" UNIQUE ("sender_id", "receiver_id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: group_call_participants group_call_participants_group_call_id_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'group_call_participants_group_call_id_user_id_key'
      AND n.nspname = 'public'
      AND c.relname = 'group_call_participants'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."group_call_participants"
    ADD CONSTRAINT "group_call_participants_group_call_id_user_id_key" UNIQUE ("group_call_id", "user_id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: group_call_participants group_call_participants_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'group_call_participants_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'group_call_participants'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."group_call_participants"
    ADD CONSTRAINT "group_call_participants_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: group_calls group_calls_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'group_calls_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'group_calls'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."group_calls"
    ADD CONSTRAINT "group_calls_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: group_invites group_invites_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'group_invites_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'group_invites'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."group_invites"
    ADD CONSTRAINT "group_invites_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: group_invites group_invites_token_key; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'group_invites_token_key'
      AND n.nspname = 'public'
      AND c.relname = 'group_invites'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."group_invites"
    ADD CONSTRAINT "group_invites_token_key" UNIQUE ("token");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: message_deletion_requests message_deletion_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'message_deletion_requests_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'message_deletion_requests'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."message_deletion_requests"
    ADD CONSTRAINT "message_deletion_requests_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: message_deletions message_deletions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'message_deletions_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'message_deletions'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."message_deletions"
    ADD CONSTRAINT "message_deletions_pkey" PRIMARY KEY ("user_id", "message_id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: message_pins message_pins_conversation_id_message_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'message_pins_conversation_id_message_id_key'
      AND n.nspname = 'public'
      AND c.relname = 'message_pins'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."message_pins"
    ADD CONSTRAINT "message_pins_conversation_id_message_id_key" UNIQUE ("conversation_id", "message_id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: message_pins message_pins_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'message_pins_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'message_pins'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."message_pins"
    ADD CONSTRAINT "message_pins_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: message_reactions message_reactions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'message_reactions_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'message_reactions'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."message_reactions"
    ADD CONSTRAINT "message_reactions_pkey" PRIMARY KEY ("message_id", "user_id", "emoji");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: message_receipts message_receipts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'message_receipts_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'message_receipts'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."message_receipts"
    ADD CONSTRAINT "message_receipts_pkey" PRIMARY KEY ("message_id", "user_id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: messages messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'messages_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'messages'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."messages"
    ADD CONSTRAINT "messages_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: messaging_privacy messaging_privacy_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'messaging_privacy_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'messaging_privacy'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."messaging_privacy"
    ADD CONSTRAINT "messaging_privacy_pkey" PRIMARY KEY ("user_id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: movement_settings movement_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'movement_settings_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'movement_settings'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."movement_settings"
    ADD CONSTRAINT "movement_settings_pkey" PRIMARY KEY ("user_id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: notification_category_settings notification_category_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'notification_category_settings_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'notification_category_settings'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."notification_category_settings"
    ADD CONSTRAINT "notification_category_settings_pkey" PRIMARY KEY ("user_id", "category");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: notification_deliveries notification_deliveries_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'notification_deliveries_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'notification_deliveries'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."notification_deliveries"
    ADD CONSTRAINT "notification_deliveries_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: notification_deliveries notification_deliveries_user_id_dedupe_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'notification_deliveries_user_id_dedupe_key_key'
      AND n.nspname = 'public'
      AND c.relname = 'notification_deliveries'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."notification_deliveries"
    ADD CONSTRAINT "notification_deliveries_user_id_dedupe_key_key" UNIQUE ("user_id", "dedupe_key");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: notification_events notification_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'notification_events_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'notification_events'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."notification_events"
    ADD CONSTRAINT "notification_events_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: notification_preferences notification_preferences_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'notification_preferences_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'notification_preferences'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."notification_preferences"
    ADD CONSTRAINT "notification_preferences_pkey" PRIMARY KEY ("user_id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: peek_payloads peek_payloads_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'peek_payloads_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'peek_payloads'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."peek_payloads"
    ADD CONSTRAINT "peek_payloads_pkey" PRIMARY KEY ("message_id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: peek_views peek_views_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'peek_views_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'peek_views'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."peek_views"
    ADD CONSTRAINT "peek_views_pkey" PRIMARY KEY ("message_id", "viewer_id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: platform_settings platform_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'platform_settings_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'platform_settings'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."platform_settings"
    ADD CONSTRAINT "platform_settings_pkey" PRIMARY KEY ("key");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: policies policies_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'policies_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'policies'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."policies"
    ADD CONSTRAINT "policies_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: policies policies_policy_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'policies_policy_key_key'
      AND n.nspname = 'public'
      AND c.relname = 'policies'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."policies"
    ADD CONSTRAINT "policies_policy_key_key" UNIQUE ("policy_key");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: policy_acceptances policy_acceptances_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'policy_acceptances_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'policy_acceptances'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."policy_acceptances"
    ADD CONSTRAINT "policy_acceptances_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: policy_acceptances policy_acceptances_policy_id_version_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'policy_acceptances_policy_id_version_user_id_key'
      AND n.nspname = 'public'
      AND c.relname = 'policy_acceptances'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."policy_acceptances"
    ADD CONSTRAINT "policy_acceptances_policy_id_version_user_id_key" UNIQUE ("policy_id", "version", "user_id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: policy_audit_logs policy_audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'policy_audit_logs_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'policy_audit_logs'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."policy_audit_logs"
    ADD CONSTRAINT "policy_audit_logs_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: policy_versions policy_versions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'policy_versions_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'policy_versions'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."policy_versions"
    ADD CONSTRAINT "policy_versions_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: policy_versions policy_versions_policy_id_version_key; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'policy_versions_policy_id_version_key'
      AND n.nspname = 'public'
      AND c.relname = 'policy_versions'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."policy_versions"
    ADD CONSTRAINT "policy_versions_policy_id_version_key" UNIQUE ("policy_id", "version");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: privacy_audit privacy_audit_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'privacy_audit_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'privacy_audit'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."privacy_audit"
    ADD CONSTRAINT "privacy_audit_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: privacy_exceptions privacy_exceptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'privacy_exceptions_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'privacy_exceptions'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."privacy_exceptions"
    ADD CONSTRAINT "privacy_exceptions_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: privacy_exceptions privacy_exceptions_user_id_target_id_field_key; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'privacy_exceptions_user_id_target_id_field_key'
      AND n.nspname = 'public'
      AND c.relname = 'privacy_exceptions'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."privacy_exceptions"
    ADD CONSTRAINT "privacy_exceptions_user_id_target_id_field_key" UNIQUE ("user_id", "target_id", "field");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: privacy_settings privacy_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'privacy_settings_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'privacy_settings'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."privacy_settings"
    ADD CONSTRAINT "privacy_settings_pkey" PRIMARY KEY ("user_id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: profiles profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'profiles_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'profiles'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: profiles profiles_username_key; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'profiles_username_key'
      AND n.nspname = 'public'
      AND c.relname = 'profiles'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_username_key" UNIQUE ("username");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: push_devices push_devices_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'push_devices_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'push_devices'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."push_devices"
    ADD CONSTRAINT "push_devices_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: push_devices push_devices_provider_token_key; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'push_devices_provider_token_key'
      AND n.nspname = 'public'
      AND c.relname = 'push_devices'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."push_devices"
    ADD CONSTRAINT "push_devices_provider_token_key" UNIQUE ("provider", "token");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: push_subscriptions push_subscriptions_endpoint_key; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'push_subscriptions_endpoint_key'
      AND n.nspname = 'public'
      AND c.relname = 'push_subscriptions'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."push_subscriptions"
    ADD CONSTRAINT "push_subscriptions_endpoint_key" UNIQUE ("endpoint");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: push_subscriptions push_subscriptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'push_subscriptions_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'push_subscriptions'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."push_subscriptions"
    ADD CONSTRAINT "push_subscriptions_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: referral_codes referral_codes_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'referral_codes_code_key'
      AND n.nspname = 'public'
      AND c.relname = 'referral_codes'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."referral_codes"
    ADD CONSTRAINT "referral_codes_code_key" UNIQUE ("code");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: referral_codes referral_codes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'referral_codes_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'referral_codes'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."referral_codes"
    ADD CONSTRAINT "referral_codes_pkey" PRIMARY KEY ("user_id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: referrals referrals_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'referrals_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'referrals'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."referrals"
    ADD CONSTRAINT "referrals_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: referrals referrals_referred_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'referrals_referred_id_key'
      AND n.nspname = 'public'
      AND c.relname = 'referrals'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."referrals"
    ADD CONSTRAINT "referrals_referred_id_key" UNIQUE ("referred_id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: reports reports_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'reports_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'reports'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."reports"
    ADD CONSTRAINT "reports_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: scheduled_messages scheduled_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'scheduled_messages_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'scheduled_messages'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."scheduled_messages"
    ADD CONSTRAINT "scheduled_messages_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: secret_chat_lockouts secret_chat_lockouts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'secret_chat_lockouts_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'secret_chat_lockouts'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."secret_chat_lockouts"
    ADD CONSTRAINT "secret_chat_lockouts_pkey" PRIMARY KEY ("user_id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: secret_chat_settings secret_chat_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'secret_chat_settings_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'secret_chat_settings'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."secret_chat_settings"
    ADD CONSTRAINT "secret_chat_settings_pkey" PRIMARY KEY ("user_id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: secret_chats secret_chats_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'secret_chats_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'secret_chats'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."secret_chats"
    ADD CONSTRAINT "secret_chats_pkey" PRIMARY KEY ("user_id", "conversation_id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: security_logs security_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'security_logs_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'security_logs'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."security_logs"
    ADD CONSTRAINT "security_logs_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: stories stories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'stories_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'stories'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."stories"
    ADD CONSTRAINT "stories_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_answers story_answers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'story_answers_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'story_answers'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."story_answers"
    ADD CONSTRAINT "story_answers_pkey" PRIMARY KEY ("story_id", "user_id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_likes story_likes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'story_likes_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'story_likes'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."story_likes"
    ADD CONSTRAINT "story_likes_pkey" PRIMARY KEY ("story_id", "user_id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_poll_votes story_poll_votes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'story_poll_votes_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'story_poll_votes'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."story_poll_votes"
    ADD CONSTRAINT "story_poll_votes_pkey" PRIMARY KEY ("story_id", "user_id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_polls story_polls_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'story_polls_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'story_polls'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."story_polls"
    ADD CONSTRAINT "story_polls_pkey" PRIMARY KEY ("story_id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_questions story_questions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'story_questions_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'story_questions'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."story_questions"
    ADD CONSTRAINT "story_questions_pkey" PRIMARY KEY ("story_id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_views story_views_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'story_views_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'story_views'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."story_views"
    ADD CONSTRAINT "story_views_pkey" PRIMARY KEY ("story_id", "viewer_id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_views story_views_story_viewer_key; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'story_views_story_viewer_key'
      AND n.nspname = 'public'
      AND c.relname = 'story_views'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."story_views"
    ADD CONSTRAINT "story_views_story_viewer_key" UNIQUE ("story_id", "viewer_id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: user_sessions user_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'user_sessions_pkey'
      AND n.nspname = 'public'
      AND c.relname = 'user_sessions'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."user_sessions"
    ADD CONSTRAINT "user_sessions_pkey" PRIMARY KEY ("id");
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: admin_audit_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "admin_audit_created_idx" ON "public"."admin_audit_logs" USING "btree" ("created_at" DESC);


--
-- Name: app_links_created_by_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "app_links_created_by_idx" ON "public"."app_links" USING "btree" ("created_by");


--
-- Name: app_links_updated_by_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "app_links_updated_by_idx" ON "public"."app_links" USING "btree" ("updated_by");


--
-- Name: calls_callee_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "calls_callee_status_idx" ON "public"."calls" USING "btree" ("callee_id", "status");


--
-- Name: calls_conversation_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "calls_conversation_idx" ON "public"."calls" USING "btree" ("conversation_id", "started_at" DESC);


--
-- Name: calls_conversation_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "calls_conversation_status_idx" ON "public"."calls" USING "btree" ("conversation_id", "status");


--
-- Name: conversation_keys_conversation_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "conversation_keys_conversation_idx" ON "public"."conversation_keys" USING "btree" ("conversation_id");


--
-- Name: conversation_members_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "conversation_members_user_idx" ON "public"."conversation_members" USING "btree" ("user_id");


--
-- Name: devices_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "devices_user_idx" ON "public"."devices" USING "btree" ("user_id");


--
-- Name: email_logs_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "email_logs_created_at_idx" ON "public"."email_logs" USING "btree" ("created_at" DESC);


--
-- Name: email_logs_provider_message_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "email_logs_provider_message_id_idx" ON "public"."email_logs" USING "btree" ("provider_message_id");


--
-- Name: email_verifications_lookup_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "email_verifications_lookup_idx" ON "public"."email_verifications" USING "btree" ("user_id", "purpose", "created_at" DESC);


--
-- Name: fcm_tokens_user_active_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "fcm_tokens_user_active_idx" ON "public"."fcm_tokens" USING "btree" ("user_id") WHERE ("revoked_at" IS NULL);


--
-- Name: feedback_category_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "feedback_category_idx" ON "public"."feedback" USING "btree" ("category");


--
-- Name: feedback_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "feedback_created_at_idx" ON "public"."feedback" USING "btree" ("created_at" DESC);


--
-- Name: feedback_rating_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "feedback_rating_idx" ON "public"."feedback" USING "btree" ("rating");


--
-- Name: feedback_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "feedback_status_idx" ON "public"."feedback" USING "btree" ("status");


--
-- Name: file_transfers_conversation_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "file_transfers_conversation_idx" ON "public"."file_transfers" USING "btree" ("conversation_id", "created_at" DESC);


--
-- Name: file_transfers_message_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "file_transfers_message_id_idx" ON "public"."file_transfers" USING "btree" ("message_id");


--
-- Name: file_transfers_recipient_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "file_transfers_recipient_idx" ON "public"."file_transfers" USING "btree" ("recipient_id", "status");


--
-- Name: friend_requests_receiver_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "friend_requests_receiver_idx" ON "public"."friend_requests" USING "btree" ("receiver_id", "status");


--
-- Name: group_call_participants_call_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "group_call_participants_call_idx" ON "public"."group_call_participants" USING "btree" ("group_call_id", "status");


--
-- Name: group_calls_conversation_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "group_calls_conversation_idx" ON "public"."group_calls" USING "btree" ("conversation_id", "status");


--
-- Name: message_deletion_requests_due_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "message_deletion_requests_due_idx" ON "public"."message_deletion_requests" USING "btree" ("execute_after") WHERE (("executed_at" IS NULL) AND ("cancelled_at" IS NULL));


--
-- Name: message_deletion_requests_message_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "message_deletion_requests_message_idx" ON "public"."message_deletion_requests" USING "btree" ("message_id");


--
-- Name: message_pins_conversation_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "message_pins_conversation_idx" ON "public"."message_pins" USING "btree" ("conversation_id", "created_at" DESC);


--
-- Name: messages_conversation_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "messages_conversation_idx" ON "public"."messages" USING "btree" ("conversation_id", "created_at" DESC);


--
-- Name: messages_expiry_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "messages_expiry_idx" ON "public"."messages" USING "btree" ("expires_at") WHERE ("expires_at" IS NOT NULL);


--
-- Name: messages_movement_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "messages_movement_idx" ON "public"."messages" USING "btree" ("movement_id") WHERE ("movement_id" IS NOT NULL);


--
-- Name: notification_deliveries_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "notification_deliveries_created_idx" ON "public"."notification_deliveries" USING "btree" ("created_at" DESC);


--
-- Name: notification_events_user_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "notification_events_user_created_idx" ON "public"."notification_events" USING "btree" ("user_id", "created_at" DESC);


--
-- Name: notification_events_user_unread_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "notification_events_user_unread_idx" ON "public"."notification_events" USING "btree" ("user_id") WHERE ("read_at" IS NULL);


--
-- Name: peek_payloads_conversation_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "peek_payloads_conversation_idx" ON "public"."peek_payloads" USING "btree" ("conversation_id");


--
-- Name: peek_payloads_expires_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "peek_payloads_expires_idx" ON "public"."peek_payloads" USING "btree" ("expires_at") WHERE ("expires_at" IS NOT NULL);


--
-- Name: peek_payloads_sender_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "peek_payloads_sender_idx" ON "public"."peek_payloads" USING "btree" ("sender_id");


--
-- Name: peek_views_viewer_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "peek_views_viewer_idx" ON "public"."peek_views" USING "btree" ("viewer_id");


--
-- Name: policies_category_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "policies_category_idx" ON "public"."policies" USING "btree" ("category");


--
-- Name: policies_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "policies_status_idx" ON "public"."policies" USING "btree" ("status");


--
-- Name: policy_acceptances_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "policy_acceptances_user_idx" ON "public"."policy_acceptances" USING "btree" ("user_id");


--
-- Name: policy_audit_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "policy_audit_created_idx" ON "public"."policy_audit_logs" USING "btree" ("created_at" DESC);


--
-- Name: policy_versions_policy_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "policy_versions_policy_idx" ON "public"."policy_versions" USING "btree" ("policy_id", "version" DESC);


--
-- Name: privacy_audit_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "privacy_audit_user_idx" ON "public"."privacy_audit" USING "btree" ("user_id", "created_at" DESC);


--
-- Name: profiles_username_lower_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX IF NOT EXISTS "profiles_username_lower_key" ON "public"."profiles" USING "btree" ("lower"("username"));


--
-- Name: push_devices_provider_active_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "push_devices_provider_active_idx" ON "public"."push_devices" USING "btree" ("provider", "last_seen_at" DESC) WHERE ("revoked_at" IS NULL);


--
-- Name: push_devices_user_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "push_devices_user_id_idx" ON "public"."push_devices" USING "btree" ("user_id");


--
-- Name: push_subscriptions_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "push_subscriptions_user_idx" ON "public"."push_subscriptions" USING "btree" ("user_id") WHERE ("revoked_at" IS NULL);


--
-- Name: referrals_referrer_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "referrals_referrer_idx" ON "public"."referrals" USING "btree" ("referrer_id", "created_at" DESC);


--
-- Name: referrals_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "referrals_status_idx" ON "public"."referrals" USING "btree" ("status");


--
-- Name: scheduled_messages_due_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "scheduled_messages_due_idx" ON "public"."scheduled_messages" USING "btree" ("scheduled_for") WHERE ("status" = 'pending'::"text");


--
-- Name: scheduled_messages_sender_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "scheduled_messages_sender_idx" ON "public"."scheduled_messages" USING "btree" ("sender_id", "conversation_id", "scheduled_for");


--
-- Name: scheduled_messages_sent_once_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX IF NOT EXISTS "scheduled_messages_sent_once_idx" ON "public"."scheduled_messages" USING "btree" ("id") WHERE ("status" = 'sent'::"text");


--
-- Name: scheduled_messages_sent_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX IF NOT EXISTS "scheduled_messages_sent_unique" ON "public"."scheduled_messages" USING "btree" ("sent_message_id") WHERE ("sent_message_id" IS NOT NULL);


--
-- Name: secret_chats_conversation_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "secret_chats_conversation_idx" ON "public"."secret_chats" USING "btree" ("conversation_id");


--
-- Name: security_logs_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "security_logs_created_idx" ON "public"."security_logs" USING "btree" ("created_at" DESC);


--
-- Name: stories_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "stories_user_idx" ON "public"."stories" USING "btree" ("user_id", "created_at" DESC);


--
-- Name: story_answers_story_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "story_answers_story_idx" ON "public"."story_answers" USING "btree" ("story_id");


--
-- Name: story_poll_votes_story_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX IF NOT EXISTS "story_poll_votes_story_idx" ON "public"."story_poll_votes" USING "btree" ("story_id");


--
-- Name: conversation_pins conversation_pins_limit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE OR REPLACE TRIGGER "conversation_pins_limit" BEFORE INSERT ON "public"."conversation_pins" FOR EACH ROW EXECUTE FUNCTION "public"."enforce_conversation_pin_limit"();


--
-- Name: conversation_members enforce_group_add_privacy; Type: TRIGGER; Schema: public; Owner: -
--

CREATE OR REPLACE TRIGGER "enforce_group_add_privacy" BEFORE INSERT ON "public"."conversation_members" FOR EACH ROW EXECUTE FUNCTION "public"."enforce_group_add_privacy"();


--
-- Name: feedback feedback_touch_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE OR REPLACE TRIGGER "feedback_touch_updated_at" BEFORE UPDATE ON "public"."feedback" FOR EACH ROW EXECUTE FUNCTION "public"."feedback_touch_updated_at"();


--
-- Name: file_transfers file_transfers_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE OR REPLACE TRIGGER "file_transfers_touch" BEFORE UPDATE ON "public"."file_transfers" FOR EACH ROW EXECUTE FUNCTION "public"."touch_file_transfer"();


--
-- Name: message_pins message_pins_limit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE OR REPLACE TRIGGER "message_pins_limit" BEFORE INSERT ON "public"."message_pins" FOR EACH ROW EXECUTE FUNCTION "public"."enforce_message_pin_limit"();


--
-- Name: messages messages_guard_tombstone; Type: TRIGGER; Schema: public; Owner: -
--

CREATE OR REPLACE TRIGGER "messages_guard_tombstone" BEFORE UPDATE ON "public"."messages" FOR EACH ROW EXECUTE FUNCTION "public"."guard_message_tombstone"();


--
-- Name: calls on_call_end_push; Type: TRIGGER; Schema: public; Owner: -
--

CREATE OR REPLACE TRIGGER "on_call_end_push" AFTER UPDATE ON "public"."calls" FOR EACH ROW EXECUTE FUNCTION "public"."dispatch_call_end_push"();


--
-- Name: calls on_call_push; Type: TRIGGER; Schema: public; Owner: -
--

CREATE OR REPLACE TRIGGER "on_call_push" AFTER INSERT ON "public"."calls" FOR EACH ROW EXECUTE FUNCTION "public"."dispatch_call_push"();


--
-- Name: conversations on_conversation_disappearing; Type: TRIGGER; Schema: public; Owner: -
--

CREATE OR REPLACE TRIGGER "on_conversation_disappearing" AFTER UPDATE OF "disappearing_seconds" ON "public"."conversations" FOR EACH ROW WHEN (("old"."disappearing_seconds" IS DISTINCT FROM "new"."disappearing_seconds")) EXECUTE FUNCTION "public"."reconcile_disappearing_timer"();


--
-- Name: messages on_message_created; Type: TRIGGER; Schema: public; Owner: -
--

CREATE OR REPLACE TRIGGER "on_message_created" AFTER INSERT ON "public"."messages" FOR EACH ROW EXECUTE FUNCTION "public"."touch_conversation_on_message"();


--
-- Name: messages on_message_disappearing; Type: TRIGGER; Schema: public; Owner: -
--

CREATE OR REPLACE TRIGGER "on_message_disappearing" BEFORE INSERT ON "public"."messages" FOR EACH ROW EXECUTE FUNCTION "public"."apply_disappearing_timer"();


--
-- Name: messages on_message_expiry_guard; Type: TRIGGER; Schema: public; Owner: -
--

CREATE OR REPLACE TRIGGER "on_message_expiry_guard" BEFORE UPDATE OF "expires_at" ON "public"."messages" FOR EACH ROW EXECUTE FUNCTION "public"."guard_message_expiry"();


--
-- Name: messages on_message_push; Type: TRIGGER; Schema: public; Owner: -
--

CREATE OR REPLACE TRIGGER "on_message_push" AFTER INSERT ON "public"."messages" FOR EACH ROW EXECUTE FUNCTION "public"."dispatch_message_push"();


--
-- Name: story_answers on_story_answer_push; Type: TRIGGER; Schema: public; Owner: -
--

CREATE OR REPLACE TRIGGER "on_story_answer_push" AFTER INSERT ON "public"."story_answers" FOR EACH ROW EXECUTE FUNCTION "public"."dispatch_story_answer_push"();


--
-- Name: story_likes on_story_like_push; Type: TRIGGER; Schema: public; Owner: -
--

CREATE OR REPLACE TRIGGER "on_story_like_push" AFTER INSERT ON "public"."story_likes" FOR EACH ROW EXECUTE FUNCTION "public"."dispatch_story_like_push"();


--
-- Name: stories on_story_push; Type: TRIGGER; Schema: public; Owner: -
--

CREATE OR REPLACE TRIGGER "on_story_push" AFTER INSERT ON "public"."stories" FOR EACH ROW EXECUTE FUNCTION "public"."dispatch_story_push"();


--
-- Name: profiles profiles_privacy_defaults; Type: TRIGGER; Schema: public; Owner: -
--

CREATE OR REPLACE TRIGGER "profiles_privacy_defaults" AFTER INSERT ON "public"."profiles" FOR EACH ROW EXECUTE FUNCTION "public"."ensure_privacy_defaults"();


--
-- Name: scheduled_messages scheduled_messages_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE OR REPLACE TRIGGER "scheduled_messages_touch" BEFORE UPDATE ON "public"."scheduled_messages" FOR EACH ROW EXECUTE FUNCTION "public"."touch_scheduled_message"();


--
-- Name: secret_chat_settings secret_chat_settings_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE OR REPLACE TRIGGER "secret_chat_settings_touch" BEFORE UPDATE ON "public"."secret_chat_settings" FOR EACH ROW EXECUTE FUNCTION "public"."touch_secret_chat_settings"();


--
-- Name: conversations trg_enforce_group_permission_changes; Type: TRIGGER; Schema: public; Owner: -
--

CREATE OR REPLACE TRIGGER "trg_enforce_group_permission_changes" BEFORE UPDATE ON "public"."conversations" FOR EACH ROW EXECUTE FUNCTION "public"."enforce_group_permission_changes"();


--
-- Name: admin_audit_logs admin_audit_logs_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'admin_audit_logs_admin_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'admin_audit_logs'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."admin_audit_logs"
    ADD CONSTRAINT "admin_audit_logs_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: app_links app_links_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'app_links_created_by_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'app_links'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."app_links"
    ADD CONSTRAINT "app_links_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: app_links app_links_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'app_links_updated_by_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'app_links'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."app_links"
    ADD CONSTRAINT "app_links_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: blocks blocks_blocked_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'blocks_blocked_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'blocks'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."blocks"
    ADD CONSTRAINT "blocks_blocked_id_fkey" FOREIGN KEY ("blocked_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: blocks blocks_blocker_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'blocks_blocker_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'blocks'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."blocks"
    ADD CONSTRAINT "blocks_blocker_id_fkey" FOREIGN KEY ("blocker_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: call_participants call_participants_call_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'call_participants_call_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'call_participants'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."call_participants"
    ADD CONSTRAINT "call_participants_call_id_fkey" FOREIGN KEY ("call_id") REFERENCES "public"."calls"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: call_participants call_participants_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'call_participants_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'call_participants'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."call_participants"
    ADD CONSTRAINT "call_participants_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: calls calls_callee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'calls_callee_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'calls'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."calls"
    ADD CONSTRAINT "calls_callee_id_fkey" FOREIGN KEY ("callee_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: calls calls_conversation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'calls_conversation_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'calls'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."calls"
    ADD CONSTRAINT "calls_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: calls calls_initiator_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'calls_initiator_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'calls'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."calls"
    ADD CONSTRAINT "calls_initiator_id_fkey" FOREIGN KEY ("initiator_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: contact_notification_settings contact_notification_settings_contact_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'contact_notification_settings_contact_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'contact_notification_settings'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."contact_notification_settings"
    ADD CONSTRAINT "contact_notification_settings_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: contact_notification_settings contact_notification_settings_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'contact_notification_settings_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'contact_notification_settings'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."contact_notification_settings"
    ADD CONSTRAINT "contact_notification_settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: conversation_keys conversation_keys_conversation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'conversation_keys_conversation_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'conversation_keys'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."conversation_keys"
    ADD CONSTRAINT "conversation_keys_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: conversation_keys conversation_keys_device_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'conversation_keys_device_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'conversation_keys'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."conversation_keys"
    ADD CONSTRAINT "conversation_keys_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "public"."devices"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: conversation_keys conversation_keys_sender_device_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'conversation_keys_sender_device_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'conversation_keys'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."conversation_keys"
    ADD CONSTRAINT "conversation_keys_sender_device_id_fkey" FOREIGN KEY ("sender_device_id") REFERENCES "public"."devices"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: conversation_keys conversation_keys_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'conversation_keys_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'conversation_keys'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."conversation_keys"
    ADD CONSTRAINT "conversation_keys_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: conversation_members conversation_members_conversation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'conversation_members_conversation_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'conversation_members'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."conversation_members"
    ADD CONSTRAINT "conversation_members_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: conversation_members conversation_members_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'conversation_members_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'conversation_members'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."conversation_members"
    ADD CONSTRAINT "conversation_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: conversation_pins conversation_pins_conversation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'conversation_pins_conversation_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'conversation_pins'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."conversation_pins"
    ADD CONSTRAINT "conversation_pins_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: conversation_pins conversation_pins_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'conversation_pins_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'conversation_pins'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."conversation_pins"
    ADD CONSTRAINT "conversation_pins_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: conversations conversations_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'conversations_created_by_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'conversations'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."conversations"
    ADD CONSTRAINT "conversations_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: data_export_requests data_export_requests_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'data_export_requests_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'data_export_requests'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."data_export_requests"
    ADD CONSTRAINT "data_export_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: devices devices_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'devices_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'devices'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."devices"
    ADD CONSTRAINT "devices_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: email_templates email_templates_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'email_templates_updated_by_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'email_templates'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."email_templates"
    ADD CONSTRAINT "email_templates_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: email_verifications email_verifications_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'email_verifications_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'email_verifications'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."email_verifications"
    ADD CONSTRAINT "email_verifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: fcm_credentials fcm_credentials_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'fcm_credentials_updated_by_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'fcm_credentials'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."fcm_credentials"
    ADD CONSTRAINT "fcm_credentials_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: fcm_tokens fcm_tokens_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'fcm_tokens_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'fcm_tokens'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."fcm_tokens"
    ADD CONSTRAINT "fcm_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: feedback_dismissals feedback_dismissals_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'feedback_dismissals_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'feedback_dismissals'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."feedback_dismissals"
    ADD CONSTRAINT "feedback_dismissals_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: feedback feedback_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'feedback_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'feedback'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."feedback"
    ADD CONSTRAINT "feedback_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: file_transfers file_transfers_conversation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'file_transfers_conversation_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'file_transfers'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."file_transfers"
    ADD CONSTRAINT "file_transfers_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: file_transfers file_transfers_message_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'file_transfers_message_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'file_transfers'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."file_transfers"
    ADD CONSTRAINT "file_transfers_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "public"."messages"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: file_transfers file_transfers_recipient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'file_transfers_recipient_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'file_transfers'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."file_transfers"
    ADD CONSTRAINT "file_transfers_recipient_id_fkey" FOREIGN KEY ("recipient_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: file_transfers file_transfers_sender_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'file_transfers_sender_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'file_transfers'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."file_transfers"
    ADD CONSTRAINT "file_transfers_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: friend_requests friend_requests_receiver_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'friend_requests_receiver_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'friend_requests'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."friend_requests"
    ADD CONSTRAINT "friend_requests_receiver_id_fkey" FOREIGN KEY ("receiver_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: friend_requests friend_requests_sender_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'friend_requests_sender_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'friend_requests'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."friend_requests"
    ADD CONSTRAINT "friend_requests_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: group_call_participants group_call_participants_group_call_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'group_call_participants_group_call_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'group_call_participants'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."group_call_participants"
    ADD CONSTRAINT "group_call_participants_group_call_id_fkey" FOREIGN KEY ("group_call_id") REFERENCES "public"."group_calls"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: group_call_participants group_call_participants_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'group_call_participants_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'group_call_participants'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."group_call_participants"
    ADD CONSTRAINT "group_call_participants_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: group_calls group_calls_conversation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'group_calls_conversation_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'group_calls'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."group_calls"
    ADD CONSTRAINT "group_calls_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: group_calls group_calls_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'group_calls_created_by_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'group_calls'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."group_calls"
    ADD CONSTRAINT "group_calls_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: group_invites group_invites_conversation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'group_invites_conversation_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'group_invites'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."group_invites"
    ADD CONSTRAINT "group_invites_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: group_invites group_invites_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'group_invites_created_by_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'group_invites'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."group_invites"
    ADD CONSTRAINT "group_invites_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: message_deletion_requests message_deletion_requests_message_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'message_deletion_requests_message_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'message_deletion_requests'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."message_deletion_requests"
    ADD CONSTRAINT "message_deletion_requests_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "public"."messages"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: message_deletion_requests message_deletion_requests_requested_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'message_deletion_requests_requested_by_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'message_deletion_requests'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."message_deletion_requests"
    ADD CONSTRAINT "message_deletion_requests_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: message_deletions message_deletions_message_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'message_deletions_message_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'message_deletions'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."message_deletions"
    ADD CONSTRAINT "message_deletions_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "public"."messages"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: message_deletions message_deletions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'message_deletions_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'message_deletions'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."message_deletions"
    ADD CONSTRAINT "message_deletions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: message_pins message_pins_conversation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'message_pins_conversation_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'message_pins'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."message_pins"
    ADD CONSTRAINT "message_pins_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: message_pins message_pins_message_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'message_pins_message_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'message_pins'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."message_pins"
    ADD CONSTRAINT "message_pins_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "public"."messages"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: message_pins message_pins_pinned_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'message_pins_pinned_by_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'message_pins'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."message_pins"
    ADD CONSTRAINT "message_pins_pinned_by_fkey" FOREIGN KEY ("pinned_by") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: message_reactions message_reactions_message_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'message_reactions_message_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'message_reactions'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."message_reactions"
    ADD CONSTRAINT "message_reactions_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "public"."messages"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: message_reactions message_reactions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'message_reactions_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'message_reactions'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."message_reactions"
    ADD CONSTRAINT "message_reactions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: message_receipts message_receipts_message_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'message_receipts_message_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'message_receipts'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."message_receipts"
    ADD CONSTRAINT "message_receipts_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "public"."messages"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: message_receipts message_receipts_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'message_receipts_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'message_receipts'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."message_receipts"
    ADD CONSTRAINT "message_receipts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: messages messages_conversation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'messages_conversation_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'messages'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."messages"
    ADD CONSTRAINT "messages_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: messages messages_deleted_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'messages_deleted_by_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'messages'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."messages"
    ADD CONSTRAINT "messages_deleted_by_fkey" FOREIGN KEY ("deleted_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: messages messages_movement_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'messages_movement_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'messages'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."messages"
    ADD CONSTRAINT "messages_movement_id_fkey" FOREIGN KEY ("movement_id") REFERENCES "public"."stories"("id") ON DELETE SET NULL;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: messages messages_reply_to_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'messages_reply_to_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'messages'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."messages"
    ADD CONSTRAINT "messages_reply_to_id_fkey" FOREIGN KEY ("reply_to_id") REFERENCES "public"."messages"("id") ON DELETE SET NULL;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: messages messages_sender_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'messages_sender_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'messages'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."messages"
    ADD CONSTRAINT "messages_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: messaging_privacy messaging_privacy_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'messaging_privacy_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'messaging_privacy'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."messaging_privacy"
    ADD CONSTRAINT "messaging_privacy_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: movement_settings movement_settings_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'movement_settings_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'movement_settings'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."movement_settings"
    ADD CONSTRAINT "movement_settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: notification_category_settings notification_category_settings_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'notification_category_settings_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'notification_category_settings'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."notification_category_settings"
    ADD CONSTRAINT "notification_category_settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: notification_deliveries notification_deliveries_event_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'notification_deliveries_event_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'notification_deliveries'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."notification_deliveries"
    ADD CONSTRAINT "notification_deliveries_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "public"."notification_events"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: notification_deliveries notification_deliveries_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'notification_deliveries_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'notification_deliveries'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."notification_deliveries"
    ADD CONSTRAINT "notification_deliveries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: notification_events notification_events_actor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'notification_events_actor_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'notification_events'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."notification_events"
    ADD CONSTRAINT "notification_events_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: notification_events notification_events_call_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'notification_events_call_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'notification_events'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."notification_events"
    ADD CONSTRAINT "notification_events_call_id_fkey" FOREIGN KEY ("call_id") REFERENCES "public"."calls"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: notification_events notification_events_conversation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'notification_events_conversation_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'notification_events'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."notification_events"
    ADD CONSTRAINT "notification_events_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: notification_events notification_events_message_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'notification_events_message_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'notification_events'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."notification_events"
    ADD CONSTRAINT "notification_events_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "public"."messages"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: notification_events notification_events_story_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'notification_events_story_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'notification_events'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."notification_events"
    ADD CONSTRAINT "notification_events_story_id_fkey" FOREIGN KEY ("story_id") REFERENCES "public"."stories"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: notification_events notification_events_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'notification_events_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'notification_events'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."notification_events"
    ADD CONSTRAINT "notification_events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: notification_preferences notification_preferences_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'notification_preferences_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'notification_preferences'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."notification_preferences"
    ADD CONSTRAINT "notification_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: peek_payloads peek_payloads_conversation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'peek_payloads_conversation_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'peek_payloads'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."peek_payloads"
    ADD CONSTRAINT "peek_payloads_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: peek_payloads peek_payloads_message_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'peek_payloads_message_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'peek_payloads'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."peek_payloads"
    ADD CONSTRAINT "peek_payloads_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "public"."messages"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: peek_payloads peek_payloads_sender_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'peek_payloads_sender_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'peek_payloads'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."peek_payloads"
    ADD CONSTRAINT "peek_payloads_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: peek_views peek_views_message_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'peek_views_message_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'peek_views'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."peek_views"
    ADD CONSTRAINT "peek_views_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "public"."messages"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: peek_views peek_views_viewer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'peek_views_viewer_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'peek_views'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."peek_views"
    ADD CONSTRAINT "peek_views_viewer_id_fkey" FOREIGN KEY ("viewer_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: platform_settings platform_settings_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'platform_settings_updated_by_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'platform_settings'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."platform_settings"
    ADD CONSTRAINT "platform_settings_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: policies policies_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'policies_created_by_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'policies'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."policies"
    ADD CONSTRAINT "policies_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: policies policies_legal_reviewed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'policies_legal_reviewed_by_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'policies'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."policies"
    ADD CONSTRAINT "policies_legal_reviewed_by_fkey" FOREIGN KEY ("legal_reviewed_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: policies policies_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'policies_updated_by_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'policies'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."policies"
    ADD CONSTRAINT "policies_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: policy_acceptances policy_acceptances_policy_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'policy_acceptances_policy_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'policy_acceptances'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."policy_acceptances"
    ADD CONSTRAINT "policy_acceptances_policy_id_fkey" FOREIGN KEY ("policy_id") REFERENCES "public"."policies"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: policy_acceptances policy_acceptances_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'policy_acceptances_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'policy_acceptances'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."policy_acceptances"
    ADD CONSTRAINT "policy_acceptances_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: policy_audit_logs policy_audit_logs_actor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'policy_audit_logs_actor_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'policy_audit_logs'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."policy_audit_logs"
    ADD CONSTRAINT "policy_audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: policy_audit_logs policy_audit_logs_policy_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'policy_audit_logs_policy_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'policy_audit_logs'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."policy_audit_logs"
    ADD CONSTRAINT "policy_audit_logs_policy_id_fkey" FOREIGN KEY ("policy_id") REFERENCES "public"."policies"("id") ON DELETE SET NULL;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: policy_versions policy_versions_approved_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'policy_versions_approved_by_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'policy_versions'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."policy_versions"
    ADD CONSTRAINT "policy_versions_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: policy_versions policy_versions_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'policy_versions_created_by_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'policy_versions'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."policy_versions"
    ADD CONSTRAINT "policy_versions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: policy_versions policy_versions_policy_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'policy_versions_policy_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'policy_versions'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."policy_versions"
    ADD CONSTRAINT "policy_versions_policy_id_fkey" FOREIGN KEY ("policy_id") REFERENCES "public"."policies"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: policy_versions policy_versions_published_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'policy_versions_published_by_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'policy_versions'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."policy_versions"
    ADD CONSTRAINT "policy_versions_published_by_fkey" FOREIGN KEY ("published_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: privacy_audit privacy_audit_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'privacy_audit_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'privacy_audit'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."privacy_audit"
    ADD CONSTRAINT "privacy_audit_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: privacy_exceptions privacy_exceptions_target_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'privacy_exceptions_target_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'privacy_exceptions'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."privacy_exceptions"
    ADD CONSTRAINT "privacy_exceptions_target_id_fkey" FOREIGN KEY ("target_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: privacy_exceptions privacy_exceptions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'privacy_exceptions_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'privacy_exceptions'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."privacy_exceptions"
    ADD CONSTRAINT "privacy_exceptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: privacy_settings privacy_settings_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'privacy_settings_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'privacy_settings'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."privacy_settings"
    ADD CONSTRAINT "privacy_settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: profiles profiles_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'profiles_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'profiles'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: push_devices push_devices_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'push_devices_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'push_devices'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."push_devices"
    ADD CONSTRAINT "push_devices_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: push_subscriptions push_subscriptions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'push_subscriptions_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'push_subscriptions'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."push_subscriptions"
    ADD CONSTRAINT "push_subscriptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: referral_codes referral_codes_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'referral_codes_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'referral_codes'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."referral_codes"
    ADD CONSTRAINT "referral_codes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: referrals referrals_referred_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'referrals_referred_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'referrals'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."referrals"
    ADD CONSTRAINT "referrals_referred_id_fkey" FOREIGN KEY ("referred_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: referrals referrals_referrer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'referrals_referrer_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'referrals'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."referrals"
    ADD CONSTRAINT "referrals_referrer_id_fkey" FOREIGN KEY ("referrer_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: reports reports_reported_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'reports_reported_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'reports'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."reports"
    ADD CONSTRAINT "reports_reported_user_id_fkey" FOREIGN KEY ("reported_user_id") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: reports reports_reporter_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'reports_reporter_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'reports'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."reports"
    ADD CONSTRAINT "reports_reporter_id_fkey" FOREIGN KEY ("reporter_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: scheduled_messages scheduled_messages_conversation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'scheduled_messages_conversation_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'scheduled_messages'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."scheduled_messages"
    ADD CONSTRAINT "scheduled_messages_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: scheduled_messages scheduled_messages_reply_to_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'scheduled_messages_reply_to_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'scheduled_messages'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."scheduled_messages"
    ADD CONSTRAINT "scheduled_messages_reply_to_id_fkey" FOREIGN KEY ("reply_to_id") REFERENCES "public"."messages"("id") ON DELETE SET NULL;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: scheduled_messages scheduled_messages_sender_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'scheduled_messages_sender_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'scheduled_messages'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."scheduled_messages"
    ADD CONSTRAINT "scheduled_messages_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: scheduled_messages scheduled_messages_sent_message_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'scheduled_messages_sent_message_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'scheduled_messages'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."scheduled_messages"
    ADD CONSTRAINT "scheduled_messages_sent_message_id_fkey" FOREIGN KEY ("sent_message_id") REFERENCES "public"."messages"("id") ON DELETE SET NULL;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: secret_chat_lockouts secret_chat_lockouts_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'secret_chat_lockouts_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'secret_chat_lockouts'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."secret_chat_lockouts"
    ADD CONSTRAINT "secret_chat_lockouts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: secret_chat_settings secret_chat_settings_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'secret_chat_settings_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'secret_chat_settings'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."secret_chat_settings"
    ADD CONSTRAINT "secret_chat_settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: secret_chats secret_chats_conversation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'secret_chats_conversation_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'secret_chats'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."secret_chats"
    ADD CONSTRAINT "secret_chats_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: secret_chats secret_chats_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'secret_chats_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'secret_chats'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."secret_chats"
    ADD CONSTRAINT "secret_chats_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: security_logs security_logs_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'security_logs_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'security_logs'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."security_logs"
    ADD CONSTRAINT "security_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: stories stories_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'stories_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'stories'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."stories"
    ADD CONSTRAINT "stories_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_answers story_answers_story_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'story_answers_story_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'story_answers'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."story_answers"
    ADD CONSTRAINT "story_answers_story_id_fkey" FOREIGN KEY ("story_id") REFERENCES "public"."stories"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_answers story_answers_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'story_answers_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'story_answers'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."story_answers"
    ADD CONSTRAINT "story_answers_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_likes story_likes_story_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'story_likes_story_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'story_likes'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."story_likes"
    ADD CONSTRAINT "story_likes_story_id_fkey" FOREIGN KEY ("story_id") REFERENCES "public"."stories"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_likes story_likes_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'story_likes_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'story_likes'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."story_likes"
    ADD CONSTRAINT "story_likes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_poll_votes story_poll_votes_story_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'story_poll_votes_story_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'story_poll_votes'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."story_poll_votes"
    ADD CONSTRAINT "story_poll_votes_story_id_fkey" FOREIGN KEY ("story_id") REFERENCES "public"."stories"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_poll_votes story_poll_votes_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'story_poll_votes_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'story_poll_votes'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."story_poll_votes"
    ADD CONSTRAINT "story_poll_votes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_polls story_polls_story_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'story_polls_story_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'story_polls'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."story_polls"
    ADD CONSTRAINT "story_polls_story_id_fkey" FOREIGN KEY ("story_id") REFERENCES "public"."stories"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_questions story_questions_story_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'story_questions_story_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'story_questions'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."story_questions"
    ADD CONSTRAINT "story_questions_story_id_fkey" FOREIGN KEY ("story_id") REFERENCES "public"."stories"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_views story_views_story_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'story_views_story_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'story_views'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."story_views"
    ADD CONSTRAINT "story_views_story_id_fkey" FOREIGN KEY ("story_id") REFERENCES "public"."stories"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_views story_views_viewer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'story_views_viewer_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'story_views'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."story_views"
    ADD CONSTRAINT "story_views_viewer_id_fkey" FOREIGN KEY ("viewer_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: user_sessions user_sessions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.conname = 'user_sessions_user_id_fkey'
      AND n.nspname = 'public'
      AND c.relname = 'user_sessions'
  ) THEN
    EXECUTE $pg_schema_sql$
ALTER TABLE ONLY "public"."user_sessions"
    ADD CONSTRAINT "user_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: admin_audit_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."admin_audit_logs" ENABLE ROW LEVEL SECURITY;

--
-- Name: app_links; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."app_links" ENABLE ROW LEVEL SECURITY;

--
-- Name: app_links app_links_delete_super_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'app_links_delete_super_admin'
      AND n.nspname = 'public'
      AND c.relname = 'app_links'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "app_links_delete_super_admin" ON "public"."app_links" FOR DELETE TO "authenticated" USING ("public"."is_super_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: app_links app_links_insert_super_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'app_links_insert_super_admin'
      AND n.nspname = 'public'
      AND c.relname = 'app_links'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "app_links_insert_super_admin" ON "public"."app_links" FOR INSERT TO "authenticated" WITH CHECK ("public"."is_super_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: app_links app_links_select_super_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'app_links_select_super_admin'
      AND n.nspname = 'public'
      AND c.relname = 'app_links'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "app_links_select_super_admin" ON "public"."app_links" FOR SELECT TO "authenticated" USING ("public"."is_super_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: app_links app_links_update_super_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'app_links_update_super_admin'
      AND n.nspname = 'public'
      AND c.relname = 'app_links'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "app_links_update_super_admin" ON "public"."app_links" FOR UPDATE TO "authenticated" USING ("public"."is_super_admin"()) WITH CHECK ("public"."is_super_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: admin_audit_logs audit_insert_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'audit_insert_admin'
      AND n.nspname = 'public'
      AND c.relname = 'admin_audit_logs'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "audit_insert_admin" ON "public"."admin_audit_logs" FOR INSERT TO "authenticated" WITH CHECK (("public"."is_admin"() AND ("admin_id" = "auth"."uid"())));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: admin_audit_logs audit_select_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'audit_select_admin'
      AND n.nspname = 'public'
      AND c.relname = 'admin_audit_logs'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "audit_select_admin" ON "public"."admin_audit_logs" FOR SELECT TO "authenticated" USING ("public"."is_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: blocks bl_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'bl_own'
      AND n.nspname = 'public'
      AND c.relname = 'blocks'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "bl_own" ON "public"."blocks" TO "authenticated" USING (("blocker_id" = "auth"."uid"())) WITH CHECK (("blocker_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: blocks; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."blocks" ENABLE ROW LEVEL SECURITY;

--
-- Name: call_participants; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."call_participants" ENABLE ROW LEVEL SECURITY;

--
-- Name: call_participants call_participants_delete_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'call_participants_delete_admin'
      AND n.nspname = 'public'
      AND c.relname = 'call_participants'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "call_participants_delete_admin" ON "public"."call_participants" FOR DELETE TO "authenticated" USING ("public"."is_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: call_participants call_participants_insert_member; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'call_participants_insert_member'
      AND n.nspname = 'public'
      AND c.relname = 'call_participants'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "call_participants_insert_member" ON "public"."call_participants" FOR INSERT TO "authenticated" WITH CHECK ("public"."is_call_member"("call_id", "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: call_participants call_participants_select_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'call_participants_select_admin'
      AND n.nspname = 'public'
      AND c.relname = 'call_participants'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "call_participants_select_admin" ON "public"."call_participants" FOR SELECT TO "authenticated" USING ("public"."is_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: call_participants call_participants_select_member; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'call_participants_select_member'
      AND n.nspname = 'public'
      AND c.relname = 'call_participants'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "call_participants_select_member" ON "public"."call_participants" FOR SELECT TO "authenticated" USING ("public"."is_call_member"("call_id", "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: call_participants call_participants_update_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'call_participants_update_own'
      AND n.nspname = 'public'
      AND c.relname = 'call_participants'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "call_participants_update_own" ON "public"."call_participants" FOR UPDATE TO "authenticated" USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: calls; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."calls" ENABLE ROW LEVEL SECURITY;

--
-- Name: calls calls_delete_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'calls_delete_admin'
      AND n.nspname = 'public'
      AND c.relname = 'calls'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "calls_delete_admin" ON "public"."calls" FOR DELETE TO "authenticated" USING ("public"."is_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: calls calls_insert_caller; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'calls_insert_caller'
      AND n.nspname = 'public'
      AND c.relname = 'calls'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "calls_insert_caller" ON "public"."calls" FOR INSERT WITH CHECK ((("initiator_id" = "auth"."uid"()) AND "public"."is_conversation_member"("conversation_id", "auth"."uid"()) AND (("callee_id" IS NULL) OR (EXISTS ( SELECT 1
   FROM "public"."conversation_members" "m"
  WHERE (("m"."conversation_id" = "calls"."conversation_id") AND ("m"."user_id" = "calls"."callee_id")))))));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: calls calls_select_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'calls_select_admin'
      AND n.nspname = 'public'
      AND c.relname = 'calls'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "calls_select_admin" ON "public"."calls" FOR SELECT TO "authenticated" USING ("public"."is_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: calls calls_select_participant; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'calls_select_participant'
      AND n.nspname = 'public'
      AND c.relname = 'calls'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "calls_select_participant" ON "public"."calls" FOR SELECT USING ((("initiator_id" = "auth"."uid"()) OR ("callee_id" = "auth"."uid"()) OR (("callee_id" IS NULL) AND "public"."is_conversation_member"("conversation_id", "auth"."uid"()))));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: calls calls_update_participant; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'calls_update_participant'
      AND n.nspname = 'public'
      AND c.relname = 'calls'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "calls_update_participant" ON "public"."calls" FOR UPDATE USING ((("initiator_id" = "auth"."uid"()) OR ("callee_id" = "auth"."uid"()) OR (("callee_id" IS NULL) AND "public"."is_conversation_member"("conversation_id", "auth"."uid"())))) WITH CHECK ((("initiator_id" = "auth"."uid"()) OR ("callee_id" = "auth"."uid"()) OR (("callee_id" IS NULL) AND "public"."is_conversation_member"("conversation_id", "auth"."uid"()))));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: conversation_keys ckeys_delete_member; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'ckeys_delete_member'
      AND n.nspname = 'public'
      AND c.relname = 'conversation_keys'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "ckeys_delete_member" ON "public"."conversation_keys" FOR DELETE TO "authenticated" USING ("public"."is_conversation_member"("conversation_id", "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: conversation_keys ckeys_delete_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'ckeys_delete_own'
      AND n.nspname = 'public'
      AND c.relname = 'conversation_keys'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "ckeys_delete_own" ON "public"."conversation_keys" FOR DELETE TO "authenticated" USING (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: conversation_keys ckeys_insert_member; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'ckeys_insert_member'
      AND n.nspname = 'public'
      AND c.relname = 'conversation_keys'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "ckeys_insert_member" ON "public"."conversation_keys" FOR INSERT TO "authenticated" WITH CHECK (("public"."is_conversation_member"("conversation_id", "auth"."uid"()) AND "public"."is_conversation_member"("conversation_id", "user_id")));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: conversation_keys ckeys_select_member; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'ckeys_select_member'
      AND n.nspname = 'public'
      AND c.relname = 'conversation_keys'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "ckeys_select_member" ON "public"."conversation_keys" FOR SELECT TO "authenticated" USING ((("user_id" = "auth"."uid"()) OR "public"."is_conversation_member"("conversation_id", "auth"."uid"())));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: conversation_keys ckeys_update_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'ckeys_update_own'
      AND n.nspname = 'public'
      AND c.relname = 'conversation_keys'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "ckeys_update_own" ON "public"."conversation_keys" FOR UPDATE TO "authenticated" USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: contact_notification_settings cns_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'cns_own'
      AND n.nspname = 'public'
      AND c.relname = 'contact_notification_settings'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "cns_own" ON "public"."contact_notification_settings" TO "authenticated" USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: contact_notification_settings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."contact_notification_settings" ENABLE ROW LEVEL SECURITY;

--
-- Name: conversation_keys; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."conversation_keys" ENABLE ROW LEVEL SECURITY;

--
-- Name: conversation_members; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."conversation_members" ENABLE ROW LEVEL SECURITY;

--
-- Name: conversation_pins; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."conversation_pins" ENABLE ROW LEVEL SECURITY;

--
-- Name: conversation_pins conversation_pins_delete; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'conversation_pins_delete'
      AND n.nspname = 'public'
      AND c.relname = 'conversation_pins'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "conversation_pins_delete" ON "public"."conversation_pins" FOR DELETE USING (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: conversation_pins conversation_pins_insert; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'conversation_pins_insert'
      AND n.nspname = 'public'
      AND c.relname = 'conversation_pins'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "conversation_pins_insert" ON "public"."conversation_pins" FOR INSERT WITH CHECK ((("user_id" = "auth"."uid"()) AND (EXISTS ( SELECT 1
   FROM "public"."conversation_members" "m"
  WHERE (("m"."conversation_id" = "conversation_pins"."conversation_id") AND ("m"."user_id" = "auth"."uid"()))))));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: conversation_pins conversation_pins_read; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'conversation_pins_read'
      AND n.nspname = 'public'
      AND c.relname = 'conversation_pins'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "conversation_pins_read" ON "public"."conversation_pins" FOR SELECT USING (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: conversations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."conversations" ENABLE ROW LEVEL SECURITY;

--
-- Name: conversations conversations_delete_owner; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'conversations_delete_owner'
      AND n.nspname = 'public'
      AND c.relname = 'conversations'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "conversations_delete_owner" ON "public"."conversations" FOR DELETE TO "authenticated" USING ((("created_by" = "auth"."uid"()) OR "public"."is_admin"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: conversations conversations_insert_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'conversations_insert_own'
      AND n.nspname = 'public'
      AND c.relname = 'conversations'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "conversations_insert_own" ON "public"."conversations" FOR INSERT TO "authenticated" WITH CHECK (("created_by" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: conversations conversations_select_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'conversations_select_admin'
      AND n.nspname = 'public'
      AND c.relname = 'conversations'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "conversations_select_admin" ON "public"."conversations" FOR SELECT TO "authenticated" USING ("public"."is_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: conversations conversations_select_member; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'conversations_select_member'
      AND n.nspname = 'public'
      AND c.relname = 'conversations'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "conversations_select_member" ON "public"."conversations" FOR SELECT TO "authenticated" USING ("public"."is_conversation_member"("id", "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: conversations conversations_update_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'conversations_update_admin'
      AND n.nspname = 'public'
      AND c.relname = 'conversations'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "conversations_update_admin" ON "public"."conversations" FOR UPDATE TO "authenticated" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: conversations conversations_update_member; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'conversations_update_member'
      AND n.nspname = 'public'
      AND c.relname = 'conversations'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "conversations_update_member" ON "public"."conversations" FOR UPDATE TO "authenticated" USING ("public"."is_conversation_member"("id", "auth"."uid"())) WITH CHECK ("public"."is_conversation_member"("id", "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: data_export_requests; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."data_export_requests" ENABLE ROW LEVEL SECURITY;

--
-- Name: data_export_requests der_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'der_own'
      AND n.nspname = 'public'
      AND c.relname = 'data_export_requests'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "der_own" ON "public"."data_export_requests" TO "authenticated" USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: devices; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."devices" ENABLE ROW LEVEL SECURITY;

--
-- Name: devices devices_delete_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'devices_delete_own'
      AND n.nspname = 'public'
      AND c.relname = 'devices'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "devices_delete_own" ON "public"."devices" FOR DELETE TO "authenticated" USING (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: devices devices_insert_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'devices_insert_own'
      AND n.nspname = 'public'
      AND c.relname = 'devices'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "devices_insert_own" ON "public"."devices" FOR INSERT TO "authenticated" WITH CHECK (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: devices devices_select_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'devices_select_own'
      AND n.nspname = 'public'
      AND c.relname = 'devices'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "devices_select_own" ON "public"."devices" FOR SELECT TO "authenticated" USING (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: devices devices_update_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'devices_update_own'
      AND n.nspname = 'public'
      AND c.relname = 'devices'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "devices_update_own" ON "public"."devices" FOR UPDATE TO "authenticated" USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: email_dedupe; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."email_dedupe" ENABLE ROW LEVEL SECURITY;

--
-- Name: email_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."email_logs" ENABLE ROW LEVEL SECURITY;

--
-- Name: email_logs email_logs_super_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'email_logs_super_admin'
      AND n.nspname = 'public'
      AND c.relname = 'email_logs'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "email_logs_super_admin" ON "public"."email_logs" TO "authenticated" USING ("public"."is_super_admin"()) WITH CHECK ("public"."is_super_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: email_templates; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."email_templates" ENABLE ROW LEVEL SECURITY;

--
-- Name: email_templates email_templates_super_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'email_templates_super_admin'
      AND n.nspname = 'public'
      AND c.relname = 'email_templates'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "email_templates_super_admin" ON "public"."email_templates" TO "authenticated" USING ("public"."is_super_admin"()) WITH CHECK ("public"."is_super_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: email_verifications; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."email_verifications" ENABLE ROW LEVEL SECURITY;

--
-- Name: email_verifications email_verifications_delete_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'email_verifications_delete_admin'
      AND n.nspname = 'public'
      AND c.relname = 'email_verifications'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "email_verifications_delete_admin" ON "public"."email_verifications" FOR DELETE TO "authenticated" USING ("public"."is_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: email_verifications email_verifications_select_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'email_verifications_select_admin'
      AND n.nspname = 'public'
      AND c.relname = 'email_verifications'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "email_verifications_select_admin" ON "public"."email_verifications" FOR SELECT TO "authenticated" USING ("public"."is_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: fcm_credentials; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."fcm_credentials" ENABLE ROW LEVEL SECURITY;

--
-- Name: fcm_tokens; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."fcm_tokens" ENABLE ROW LEVEL SECURITY;

--
-- Name: fcm_tokens fcm_tokens_delete_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'fcm_tokens_delete_own'
      AND n.nspname = 'public'
      AND c.relname = 'fcm_tokens'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "fcm_tokens_delete_own" ON "public"."fcm_tokens" FOR DELETE TO "authenticated" USING (("auth"."uid"() = "user_id"));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: fcm_tokens fcm_tokens_insert_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'fcm_tokens_insert_own'
      AND n.nspname = 'public'
      AND c.relname = 'fcm_tokens'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "fcm_tokens_insert_own" ON "public"."fcm_tokens" FOR INSERT TO "authenticated" WITH CHECK (("auth"."uid"() = "user_id"));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: fcm_tokens fcm_tokens_select_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'fcm_tokens_select_own'
      AND n.nspname = 'public'
      AND c.relname = 'fcm_tokens'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "fcm_tokens_select_own" ON "public"."fcm_tokens" FOR SELECT TO "authenticated" USING (("auth"."uid"() = "user_id"));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: fcm_tokens fcm_tokens_update_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'fcm_tokens_update_own'
      AND n.nspname = 'public'
      AND c.relname = 'fcm_tokens'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "fcm_tokens_update_own" ON "public"."fcm_tokens" FOR UPDATE TO "authenticated" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: feedback; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."feedback" ENABLE ROW LEVEL SECURITY;

--
-- Name: feedback feedback_delete_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'feedback_delete_admin'
      AND n.nspname = 'public'
      AND c.relname = 'feedback'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "feedback_delete_admin" ON "public"."feedback" FOR DELETE TO "authenticated" USING ("public"."is_super_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: feedback_dismissals; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."feedback_dismissals" ENABLE ROW LEVEL SECURITY;

--
-- Name: feedback_dismissals feedback_dismissals_insert_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'feedback_dismissals_insert_own'
      AND n.nspname = 'public'
      AND c.relname = 'feedback_dismissals'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "feedback_dismissals_insert_own" ON "public"."feedback_dismissals" FOR INSERT TO "authenticated" WITH CHECK (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: feedback_dismissals feedback_dismissals_select_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'feedback_dismissals_select_admin'
      AND n.nspname = 'public'
      AND c.relname = 'feedback_dismissals'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "feedback_dismissals_select_admin" ON "public"."feedback_dismissals" FOR SELECT TO "authenticated" USING ("public"."is_super_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: feedback_dismissals feedback_dismissals_select_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'feedback_dismissals_select_own'
      AND n.nspname = 'public'
      AND c.relname = 'feedback_dismissals'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "feedback_dismissals_select_own" ON "public"."feedback_dismissals" FOR SELECT TO "authenticated" USING (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: feedback feedback_insert_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'feedback_insert_own'
      AND n.nspname = 'public'
      AND c.relname = 'feedback'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "feedback_insert_own" ON "public"."feedback" FOR INSERT TO "authenticated" WITH CHECK (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: feedback feedback_select_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'feedback_select_admin'
      AND n.nspname = 'public'
      AND c.relname = 'feedback'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "feedback_select_admin" ON "public"."feedback" FOR SELECT TO "authenticated" USING ("public"."is_super_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: feedback feedback_select_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'feedback_select_own'
      AND n.nspname = 'public'
      AND c.relname = 'feedback'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "feedback_select_own" ON "public"."feedback" FOR SELECT TO "authenticated" USING (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: feedback feedback_update_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'feedback_update_admin'
      AND n.nspname = 'public'
      AND c.relname = 'feedback'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "feedback_update_admin" ON "public"."feedback" FOR UPDATE TO "authenticated" USING ("public"."is_super_admin"()) WITH CHECK ("public"."is_super_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: file_transfers; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."file_transfers" ENABLE ROW LEVEL SECURITY;

--
-- Name: file_transfers file_transfers_delete; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'file_transfers_delete'
      AND n.nspname = 'public'
      AND c.relname = 'file_transfers'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "file_transfers_delete" ON "public"."file_transfers" FOR DELETE USING (("sender_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: file_transfers file_transfers_insert; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'file_transfers_insert'
      AND n.nspname = 'public'
      AND c.relname = 'file_transfers'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "file_transfers_insert" ON "public"."file_transfers" FOR INSERT WITH CHECK ((("sender_id" = "auth"."uid"()) AND ("sender_id" <> "recipient_id") AND (EXISTS ( SELECT 1
   FROM "public"."conversation_members" "m"
  WHERE (("m"."conversation_id" = "file_transfers"."conversation_id") AND ("m"."user_id" = "auth"."uid"())))) AND (EXISTS ( SELECT 1
   FROM "public"."conversation_members" "m"
  WHERE (("m"."conversation_id" = "file_transfers"."conversation_id") AND ("m"."user_id" = "file_transfers"."recipient_id"))))));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: file_transfers file_transfers_read; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'file_transfers_read'
      AND n.nspname = 'public'
      AND c.relname = 'file_transfers'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "file_transfers_read" ON "public"."file_transfers" FOR SELECT USING ((("sender_id" = "auth"."uid"()) OR ("recipient_id" = "auth"."uid"())));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: file_transfers file_transfers_update; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'file_transfers_update'
      AND n.nspname = 'public'
      AND c.relname = 'file_transfers'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "file_transfers_update" ON "public"."file_transfers" FOR UPDATE USING ((("sender_id" = "auth"."uid"()) OR ("recipient_id" = "auth"."uid"()))) WITH CHECK ((("sender_id" = "auth"."uid"()) OR ("recipient_id" = "auth"."uid"())));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: friend_requests fr_insert; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'fr_insert'
      AND n.nspname = 'public'
      AND c.relname = 'friend_requests'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "fr_insert" ON "public"."friend_requests" FOR INSERT TO "authenticated" WITH CHECK ((("sender_id" = "auth"."uid"()) AND "public"."can_discover"("auth"."uid"(), "receiver_id")));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: friend_requests fr_read; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'fr_read'
      AND n.nspname = 'public'
      AND c.relname = 'friend_requests'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "fr_read" ON "public"."friend_requests" FOR SELECT TO "authenticated" USING ((("sender_id" = "auth"."uid"()) OR ("receiver_id" = "auth"."uid"())));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: friend_requests fr_update; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'fr_update'
      AND n.nspname = 'public'
      AND c.relname = 'friend_requests'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "fr_update" ON "public"."friend_requests" FOR UPDATE TO "authenticated" USING ((("receiver_id" = "auth"."uid"()) OR ("sender_id" = "auth"."uid"()))) WITH CHECK ((("receiver_id" = "auth"."uid"()) OR ("sender_id" = "auth"."uid"())));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: friend_requests; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."friend_requests" ENABLE ROW LEVEL SECURITY;

--
-- Name: group_call_participants; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."group_call_participants" ENABLE ROW LEVEL SECURITY;

--
-- Name: group_calls; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."group_calls" ENABLE ROW LEVEL SECURITY;

--
-- Name: group_calls group_calls_insert_creator; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'group_calls_insert_creator'
      AND n.nspname = 'public'
      AND c.relname = 'group_calls'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "group_calls_insert_creator" ON "public"."group_calls" FOR INSERT WITH CHECK ((("created_by" = "auth"."uid"()) AND "public"."can_start_calls"("conversation_id", "auth"."uid"())));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: group_calls group_calls_select_member; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'group_calls_select_member'
      AND n.nspname = 'public'
      AND c.relname = 'group_calls'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "group_calls_select_member" ON "public"."group_calls" FOR SELECT USING ("public"."is_conversation_member"("conversation_id", "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: group_calls group_calls_update_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'group_calls_update_admin'
      AND n.nspname = 'public'
      AND c.relname = 'group_calls'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "group_calls_update_admin" ON "public"."group_calls" FOR UPDATE USING ((("created_by" = "auth"."uid"()) OR "public"."group_call_is_admin"("conversation_id", "auth"."uid"()))) WITH CHECK ((("created_by" = "auth"."uid"()) OR "public"."group_call_is_admin"("conversation_id", "auth"."uid"())));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: group_invites; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."group_invites" ENABLE ROW LEVEL SECURITY;

--
-- Name: group_invites group_invites_admin_read; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'group_invites_admin_read'
      AND n.nspname = 'public'
      AND c.relname = 'group_invites'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "group_invites_admin_read" ON "public"."group_invites" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."conversation_members" "m"
  WHERE (("m"."conversation_id" = "group_invites"."conversation_id") AND ("m"."user_id" = "auth"."uid"()) AND (("m"."role")::"text" = ANY (ARRAY['owner'::"text", 'admin'::"text"]))))));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: group_call_participants group_participants_insert_self; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'group_participants_insert_self'
      AND n.nspname = 'public'
      AND c.relname = 'group_call_participants'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "group_participants_insert_self" ON "public"."group_call_participants" FOR INSERT WITH CHECK (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: group_call_participants group_participants_select_member; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'group_participants_select_member'
      AND n.nspname = 'public'
      AND c.relname = 'group_call_participants'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "group_participants_select_member" ON "public"."group_call_participants" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."group_calls" "gc"
  WHERE (("gc"."id" = "group_call_participants"."group_call_id") AND "public"."is_conversation_member"("gc"."conversation_id", "auth"."uid"())))));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: group_call_participants group_participants_update_self; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'group_participants_update_self'
      AND n.nspname = 'public'
      AND c.relname = 'group_call_participants'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "group_participants_update_self" ON "public"."group_call_participants" FOR UPDATE USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: conversation_members members_delete_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'members_delete_own'
      AND n.nspname = 'public'
      AND c.relname = 'conversation_members'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "members_delete_own" ON "public"."conversation_members" FOR DELETE USING ((("user_id" = "auth"."uid"()) OR "public"."is_conversation_owner"("conversation_id") OR "public"."is_admin"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: conversation_members members_insert_member; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'members_insert_member'
      AND n.nspname = 'public'
      AND c.relname = 'conversation_members'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "members_insert_member" ON "public"."conversation_members" FOR INSERT WITH CHECK (("public"."is_conversation_member"("conversation_id", "auth"."uid"()) AND (("user_id" = "auth"."uid"()) OR "public"."can_add_members"("conversation_id", "auth"."uid"()))));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: conversation_members members_select_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'members_select_admin'
      AND n.nspname = 'public'
      AND c.relname = 'conversation_members'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "members_select_admin" ON "public"."conversation_members" FOR SELECT TO "authenticated" USING ("public"."is_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: conversation_members members_select_member; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'members_select_member'
      AND n.nspname = 'public'
      AND c.relname = 'conversation_members'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "members_select_member" ON "public"."conversation_members" FOR SELECT TO "authenticated" USING ("public"."is_conversation_member"("conversation_id", "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: conversation_members members_update_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'members_update_admin'
      AND n.nspname = 'public'
      AND c.relname = 'conversation_members'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "members_update_admin" ON "public"."conversation_members" FOR UPDATE TO "authenticated" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: conversation_members members_update_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'members_update_own'
      AND n.nspname = 'public'
      AND c.relname = 'conversation_members'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "members_update_own" ON "public"."conversation_members" FOR UPDATE TO "authenticated" USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: message_deletion_requests; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."message_deletion_requests" ENABLE ROW LEVEL SECURITY;

--
-- Name: message_deletions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."message_deletions" ENABLE ROW LEVEL SECURITY;

--
-- Name: message_pins; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."message_pins" ENABLE ROW LEVEL SECURITY;

--
-- Name: message_pins message_pins_delete; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'message_pins_delete'
      AND n.nspname = 'public'
      AND c.relname = 'message_pins'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "message_pins_delete" ON "public"."message_pins" FOR DELETE USING ((EXISTS ( SELECT 1
   FROM "public"."conversation_members" "m"
  WHERE (("m"."conversation_id" = "message_pins"."conversation_id") AND ("m"."user_id" = "auth"."uid"())))));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: message_pins message_pins_insert; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'message_pins_insert'
      AND n.nspname = 'public'
      AND c.relname = 'message_pins'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "message_pins_insert" ON "public"."message_pins" FOR INSERT WITH CHECK ((("pinned_by" = "auth"."uid"()) AND "public"."can_pin_in_conversation"("conversation_id", "auth"."uid"())));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: message_pins message_pins_read; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'message_pins_read'
      AND n.nspname = 'public'
      AND c.relname = 'message_pins'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "message_pins_read" ON "public"."message_pins" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."conversation_members" "m"
  WHERE (("m"."conversation_id" = "message_pins"."conversation_id") AND ("m"."user_id" = "auth"."uid"())))));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: message_reactions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."message_reactions" ENABLE ROW LEVEL SECURITY;

--
-- Name: message_receipts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."message_receipts" ENABLE ROW LEVEL SECURITY;

--
-- Name: messages; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."messages" ENABLE ROW LEVEL SECURITY;

--
-- Name: messages messages_delete_sender; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'messages_delete_sender'
      AND n.nspname = 'public'
      AND c.relname = 'messages'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "messages_delete_sender" ON "public"."messages" FOR DELETE TO "authenticated" USING ((("sender_id" = "auth"."uid"()) OR "public"."is_admin"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: messages messages_insert_member; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'messages_insert_member'
      AND n.nspname = 'public'
      AND c.relname = 'messages'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "messages_insert_member" ON "public"."messages" FOR INSERT WITH CHECK ((("sender_id" = "auth"."uid"()) AND "public"."can_send_in_conversation"("conversation_id", "auth"."uid"())));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: messages messages_select_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'messages_select_admin'
      AND n.nspname = 'public'
      AND c.relname = 'messages'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "messages_select_admin" ON "public"."messages" FOR SELECT TO "authenticated" USING ("public"."is_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: messages messages_select_member; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'messages_select_member'
      AND n.nspname = 'public'
      AND c.relname = 'messages'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "messages_select_member" ON "public"."messages" FOR SELECT TO "authenticated" USING ("public"."is_conversation_member"("conversation_id", "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: messages messages_update_sender; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'messages_update_sender'
      AND n.nspname = 'public'
      AND c.relname = 'messages'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "messages_update_sender" ON "public"."messages" FOR UPDATE TO "authenticated" USING (("sender_id" = "auth"."uid"())) WITH CHECK (("sender_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: messaging_privacy; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."messaging_privacy" ENABLE ROW LEVEL SECURITY;

--
-- Name: movement_settings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."movement_settings" ENABLE ROW LEVEL SECURITY;

--
-- Name: movement_settings movement_settings_delete_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'movement_settings_delete_own'
      AND n.nspname = 'public'
      AND c.relname = 'movement_settings'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "movement_settings_delete_own" ON "public"."movement_settings" FOR DELETE TO "authenticated" USING (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: movement_settings movement_settings_insert_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'movement_settings_insert_own'
      AND n.nspname = 'public'
      AND c.relname = 'movement_settings'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "movement_settings_insert_own" ON "public"."movement_settings" FOR INSERT TO "authenticated" WITH CHECK (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: movement_settings movement_settings_select_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'movement_settings_select_admin'
      AND n.nspname = 'public'
      AND c.relname = 'movement_settings'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "movement_settings_select_admin" ON "public"."movement_settings" FOR SELECT TO "authenticated" USING ("public"."is_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: movement_settings movement_settings_select_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'movement_settings_select_own'
      AND n.nspname = 'public'
      AND c.relname = 'movement_settings'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "movement_settings_select_own" ON "public"."movement_settings" FOR SELECT TO "authenticated" USING (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: movement_settings movement_settings_update_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'movement_settings_update_own'
      AND n.nspname = 'public'
      AND c.relname = 'movement_settings'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "movement_settings_update_own" ON "public"."movement_settings" FOR UPDATE TO "authenticated" USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: notification_deliveries nd_own_read; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'nd_own_read'
      AND n.nspname = 'public'
      AND c.relname = 'notification_deliveries'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "nd_own_read" ON "public"."notification_deliveries" FOR SELECT TO "authenticated" USING ((("user_id" = "auth"."uid"()) OR "public"."is_admin"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: notification_category_settings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."notification_category_settings" ENABLE ROW LEVEL SECURITY;

--
-- Name: notification_category_settings notification_category_settings_delete_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'notification_category_settings_delete_own'
      AND n.nspname = 'public'
      AND c.relname = 'notification_category_settings'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "notification_category_settings_delete_own" ON "public"."notification_category_settings" FOR DELETE TO "authenticated" USING (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: notification_category_settings notification_category_settings_insert_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'notification_category_settings_insert_own'
      AND n.nspname = 'public'
      AND c.relname = 'notification_category_settings'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "notification_category_settings_insert_own" ON "public"."notification_category_settings" FOR INSERT TO "authenticated" WITH CHECK (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: notification_category_settings notification_category_settings_select_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'notification_category_settings_select_own'
      AND n.nspname = 'public'
      AND c.relname = 'notification_category_settings'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "notification_category_settings_select_own" ON "public"."notification_category_settings" FOR SELECT TO "authenticated" USING (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: notification_category_settings notification_category_settings_update_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'notification_category_settings_update_own'
      AND n.nspname = 'public'
      AND c.relname = 'notification_category_settings'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "notification_category_settings_update_own" ON "public"."notification_category_settings" FOR UPDATE TO "authenticated" USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: notification_deliveries; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."notification_deliveries" ENABLE ROW LEVEL SECURITY;

--
-- Name: notification_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."notification_events" ENABLE ROW LEVEL SECURITY;

--
-- Name: notification_events notification_events_delete_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'notification_events_delete_own'
      AND n.nspname = 'public'
      AND c.relname = 'notification_events'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "notification_events_delete_own" ON "public"."notification_events" FOR DELETE TO "authenticated" USING (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: notification_events notification_events_no_client_insert; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'notification_events_no_client_insert'
      AND n.nspname = 'public'
      AND c.relname = 'notification_events'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "notification_events_no_client_insert" ON "public"."notification_events" FOR INSERT TO "authenticated" WITH CHECK (false);
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: notification_events notification_events_select_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'notification_events_select_own'
      AND n.nspname = 'public'
      AND c.relname = 'notification_events'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "notification_events_select_own" ON "public"."notification_events" FOR SELECT TO "authenticated" USING (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: notification_events notification_events_update_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'notification_events_update_own'
      AND n.nspname = 'public'
      AND c.relname = 'notification_events'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "notification_events_update_own" ON "public"."notification_events" FOR UPDATE TO "authenticated" USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: notification_preferences; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."notification_preferences" ENABLE ROW LEVEL SECURITY;

--
-- Name: notification_preferences np_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'np_own'
      AND n.nspname = 'public'
      AND c.relname = 'notification_preferences'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "np_own" ON "public"."notification_preferences" TO "authenticated" USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: message_deletion_requests own deletion requests; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'own deletion requests'
      AND n.nspname = 'public'
      AND c.relname = 'message_deletion_requests'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "own deletion requests" ON "public"."message_deletion_requests" FOR SELECT TO "authenticated" USING (("auth"."uid"() = "requested_by"));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: message_deletions own deletions; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'own deletions'
      AND n.nspname = 'public'
      AND c.relname = 'message_deletions'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "own deletions" ON "public"."message_deletions" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: messaging_privacy own messaging privacy; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'own messaging privacy'
      AND n.nspname = 'public'
      AND c.relname = 'messaging_privacy'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "own messaging privacy" ON "public"."messaging_privacy" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: privacy_audit pa_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'pa_own'
      AND n.nspname = 'public'
      AND c.relname = 'privacy_audit'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "pa_own" ON "public"."privacy_audit" TO "authenticated" USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: privacy_exceptions pe_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'pe_own'
      AND n.nspname = 'public'
      AND c.relname = 'privacy_exceptions'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "pe_own" ON "public"."privacy_exceptions" TO "authenticated" USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: peek_payloads; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."peek_payloads" ENABLE ROW LEVEL SECURITY;

--
-- Name: peek_views; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."peek_views" ENABLE ROW LEVEL SECURITY;

--
-- Name: peek_views peek_views_delete_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'peek_views_delete_admin'
      AND n.nspname = 'public'
      AND c.relname = 'peek_views'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "peek_views_delete_admin" ON "public"."peek_views" FOR DELETE TO "authenticated" USING ("public"."is_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: peek_views peek_views_select_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'peek_views_select_admin'
      AND n.nspname = 'public'
      AND c.relname = 'peek_views'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "peek_views_select_admin" ON "public"."peek_views" FOR SELECT TO "authenticated" USING ("public"."is_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: peek_views peek_views_select_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'peek_views_select_own'
      AND n.nspname = 'public'
      AND c.relname = 'peek_views'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "peek_views_select_own" ON "public"."peek_views" FOR SELECT TO "authenticated" USING (("viewer_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: peek_views peek_views_select_sender; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'peek_views_select_sender'
      AND n.nspname = 'public'
      AND c.relname = 'peek_views'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "peek_views_select_sender" ON "public"."peek_views" FOR SELECT TO "authenticated" USING ("public"."peek_is_sender"("message_id"));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: platform_settings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."platform_settings" ENABLE ROW LEVEL SECURITY;

--
-- Name: policies; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."policies" ENABLE ROW LEVEL SECURITY;

--
-- Name: policies policies_admin_all; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'policies_admin_all'
      AND n.nspname = 'public'
      AND c.relname = 'policies'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "policies_admin_all" ON "public"."policies" TO "authenticated" USING ("public"."is_super_admin"()) WITH CHECK ("public"."is_super_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: policies policies_public_read; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'policies_public_read'
      AND n.nspname = 'public'
      AND c.relname = 'policies'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "policies_public_read" ON "public"."policies" FOR SELECT TO "authenticated", "anon" USING ((("status" = 'published'::"text") AND ("is_public" = true)));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: policy_acceptances; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."policy_acceptances" ENABLE ROW LEVEL SECURITY;

--
-- Name: policy_acceptances policy_acceptances_insert_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'policy_acceptances_insert_own'
      AND n.nspname = 'public'
      AND c.relname = 'policy_acceptances'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "policy_acceptances_insert_own" ON "public"."policy_acceptances" FOR INSERT TO "authenticated" WITH CHECK (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: policy_acceptances policy_acceptances_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'policy_acceptances_own'
      AND n.nspname = 'public'
      AND c.relname = 'policy_acceptances'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "policy_acceptances_own" ON "public"."policy_acceptances" FOR SELECT TO "authenticated" USING ((("user_id" = "auth"."uid"()) OR "public"."is_super_admin"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: policy_audit_logs policy_audit_admin_read; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'policy_audit_admin_read'
      AND n.nspname = 'public'
      AND c.relname = 'policy_audit_logs'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "policy_audit_admin_read" ON "public"."policy_audit_logs" FOR SELECT TO "authenticated" USING ("public"."is_super_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: policy_audit_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."policy_audit_logs" ENABLE ROW LEVEL SECURITY;

--
-- Name: policy_versions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."policy_versions" ENABLE ROW LEVEL SECURITY;

--
-- Name: policy_versions policy_versions_admin_all; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'policy_versions_admin_all'
      AND n.nspname = 'public'
      AND c.relname = 'policy_versions'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "policy_versions_admin_all" ON "public"."policy_versions" TO "authenticated" USING ("public"."is_super_admin"()) WITH CHECK ("public"."is_super_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: policy_versions policy_versions_public_read; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'policy_versions_public_read'
      AND n.nspname = 'public'
      AND c.relname = 'policy_versions'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "policy_versions_public_read" ON "public"."policy_versions" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."policies" "p"
  WHERE (("p"."id" = "policy_versions"."policy_id") AND ("p"."status" = 'published'::"text") AND ("p"."is_public" = true)))));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: privacy_audit; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."privacy_audit" ENABLE ROW LEVEL SECURITY;

--
-- Name: privacy_exceptions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."privacy_exceptions" ENABLE ROW LEVEL SECURITY;

--
-- Name: privacy_settings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."privacy_settings" ENABLE ROW LEVEL SECURITY;

--
-- Name: profiles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;

--
-- Name: profiles profiles_delete_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'profiles_delete_admin'
      AND n.nspname = 'public'
      AND c.relname = 'profiles'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "profiles_delete_admin" ON "public"."profiles" FOR DELETE TO "authenticated" USING ("public"."is_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: profiles profiles_select_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'profiles_select_own'
      AND n.nspname = 'public'
      AND c.relname = 'profiles'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "profiles_select_own" ON "public"."profiles" FOR SELECT TO "authenticated" USING (("id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: profiles profiles_update_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'profiles_update_own'
      AND n.nspname = 'public'
      AND c.relname = 'profiles'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "profiles_update_own" ON "public"."profiles" FOR UPDATE TO "authenticated" USING (("auth"."uid"() = "id")) WITH CHECK ((("auth"."uid"() = "id") AND (NOT ("role" IS DISTINCT FROM "public"."get_user_role"("auth"."uid"())))));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: push_subscriptions ps_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'ps_own'
      AND n.nspname = 'public'
      AND c.relname = 'push_subscriptions'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "ps_own" ON "public"."push_subscriptions" TO "authenticated" USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: push_devices; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."push_devices" ENABLE ROW LEVEL SECURITY;

--
-- Name: push_devices push_devices_delete_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'push_devices_delete_own'
      AND n.nspname = 'public'
      AND c.relname = 'push_devices'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "push_devices_delete_own" ON "public"."push_devices" FOR DELETE TO "authenticated" USING (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: push_devices push_devices_insert_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'push_devices_insert_own'
      AND n.nspname = 'public'
      AND c.relname = 'push_devices'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "push_devices_insert_own" ON "public"."push_devices" FOR INSERT TO "authenticated" WITH CHECK (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: push_devices push_devices_select_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'push_devices_select_own'
      AND n.nspname = 'public'
      AND c.relname = 'push_devices'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "push_devices_select_own" ON "public"."push_devices" FOR SELECT TO "authenticated" USING (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: push_devices push_devices_update_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'push_devices_update_own'
      AND n.nspname = 'public'
      AND c.relname = 'push_devices'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "push_devices_update_own" ON "public"."push_devices" FOR UPDATE TO "authenticated" USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: push_subscriptions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."push_subscriptions" ENABLE ROW LEVEL SECURITY;

--
-- Name: privacy_settings pv_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'pv_own'
      AND n.nspname = 'public'
      AND c.relname = 'privacy_settings'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "pv_own" ON "public"."privacy_settings" TO "authenticated" USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: message_reactions reactions_delete_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'reactions_delete_own'
      AND n.nspname = 'public'
      AND c.relname = 'message_reactions'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "reactions_delete_own" ON "public"."message_reactions" FOR DELETE TO "authenticated" USING ((("user_id" = "auth"."uid"()) OR "public"."is_admin"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: message_reactions reactions_insert_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'reactions_insert_own'
      AND n.nspname = 'public'
      AND c.relname = 'message_reactions'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "reactions_insert_own" ON "public"."message_reactions" FOR INSERT TO "authenticated" WITH CHECK ((("user_id" = "auth"."uid"()) AND "public"."is_message_member"("message_id", "auth"."uid"())));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: message_reactions reactions_select_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'reactions_select_admin'
      AND n.nspname = 'public'
      AND c.relname = 'message_reactions'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "reactions_select_admin" ON "public"."message_reactions" FOR SELECT TO "authenticated" USING ("public"."is_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: message_reactions reactions_select_member; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'reactions_select_member'
      AND n.nspname = 'public'
      AND c.relname = 'message_reactions'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "reactions_select_member" ON "public"."message_reactions" FOR SELECT TO "authenticated" USING ("public"."is_message_member"("message_id", "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: message_reactions reactions_update_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'reactions_update_own'
      AND n.nspname = 'public'
      AND c.relname = 'message_reactions'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "reactions_update_own" ON "public"."message_reactions" FOR UPDATE TO "authenticated" USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: secret_chat_lockouts read own lockout; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'read own lockout'
      AND n.nspname = 'public'
      AND c.relname = 'secret_chat_lockouts'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "read own lockout" ON "public"."secret_chat_lockouts" FOR SELECT TO "authenticated" USING (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: message_receipts receipts_delete_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'receipts_delete_admin'
      AND n.nspname = 'public'
      AND c.relname = 'message_receipts'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "receipts_delete_admin" ON "public"."message_receipts" FOR DELETE TO "authenticated" USING ("public"."is_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: message_receipts receipts_insert_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'receipts_insert_own'
      AND n.nspname = 'public'
      AND c.relname = 'message_receipts'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "receipts_insert_own" ON "public"."message_receipts" FOR INSERT TO "authenticated" WITH CHECK ((("user_id" = "auth"."uid"()) AND "public"."is_message_member"("message_id", "auth"."uid"())));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: message_receipts receipts_select_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'receipts_select_admin'
      AND n.nspname = 'public'
      AND c.relname = 'message_receipts'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "receipts_select_admin" ON "public"."message_receipts" FOR SELECT TO "authenticated" USING ("public"."is_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: message_receipts receipts_select_member; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'receipts_select_member'
      AND n.nspname = 'public'
      AND c.relname = 'message_receipts'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "receipts_select_member" ON "public"."message_receipts" FOR SELECT TO "authenticated" USING ("public"."is_message_member"("message_id", "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: message_receipts receipts_update_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'receipts_update_own'
      AND n.nspname = 'public'
      AND c.relname = 'message_receipts'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "receipts_update_own" ON "public"."message_receipts" FOR UPDATE TO "authenticated" USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: referral_codes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."referral_codes" ENABLE ROW LEVEL SECURITY;

--
-- Name: referral_codes referral_codes_select_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'referral_codes_select_admin'
      AND n.nspname = 'public'
      AND c.relname = 'referral_codes'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "referral_codes_select_admin" ON "public"."referral_codes" FOR SELECT TO "authenticated" USING ("public"."is_super_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: referral_codes referral_codes_select_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'referral_codes_select_own'
      AND n.nspname = 'public'
      AND c.relname = 'referral_codes'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "referral_codes_select_own" ON "public"."referral_codes" FOR SELECT TO "authenticated" USING (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: referrals; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."referrals" ENABLE ROW LEVEL SECURITY;

--
-- Name: referrals referrals_select_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'referrals_select_admin'
      AND n.nspname = 'public'
      AND c.relname = 'referrals'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "referrals_select_admin" ON "public"."referrals" FOR SELECT TO "authenticated" USING ("public"."is_super_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: referrals referrals_select_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'referrals_select_own'
      AND n.nspname = 'public'
      AND c.relname = 'referrals'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "referrals_select_own" ON "public"."referrals" FOR SELECT TO "authenticated" USING ((("referrer_id" = "auth"."uid"()) OR ("referred_id" = "auth"."uid"())));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: reports; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."reports" ENABLE ROW LEVEL SECURITY;

--
-- Name: reports reports_delete_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'reports_delete_admin'
      AND n.nspname = 'public'
      AND c.relname = 'reports'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "reports_delete_admin" ON "public"."reports" FOR DELETE TO "authenticated" USING ("public"."is_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: reports reports_insert_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'reports_insert_own'
      AND n.nspname = 'public'
      AND c.relname = 'reports'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "reports_insert_own" ON "public"."reports" FOR INSERT TO "authenticated" WITH CHECK (("reporter_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: reports reports_select_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'reports_select_admin'
      AND n.nspname = 'public'
      AND c.relname = 'reports'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "reports_select_admin" ON "public"."reports" FOR SELECT TO "authenticated" USING ("public"."is_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: reports reports_select_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'reports_select_own'
      AND n.nspname = 'public'
      AND c.relname = 'reports'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "reports_select_own" ON "public"."reports" FOR SELECT TO "authenticated" USING (("reporter_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: reports reports_update_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'reports_update_admin'
      AND n.nspname = 'public'
      AND c.relname = 'reports'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "reports_update_admin" ON "public"."reports" FOR UPDATE TO "authenticated" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: scheduled_messages; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."scheduled_messages" ENABLE ROW LEVEL SECURITY;

--
-- Name: scheduled_messages scheduled_messages_delete_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'scheduled_messages_delete_own'
      AND n.nspname = 'public'
      AND c.relname = 'scheduled_messages'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "scheduled_messages_delete_own" ON "public"."scheduled_messages" FOR DELETE TO "authenticated" USING ((("sender_id" = "auth"."uid"()) AND ("status" = 'pending'::"text")));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: scheduled_messages scheduled_messages_insert_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'scheduled_messages_insert_own'
      AND n.nspname = 'public'
      AND c.relname = 'scheduled_messages'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "scheduled_messages_insert_own" ON "public"."scheduled_messages" FOR INSERT TO "authenticated" WITH CHECK ((("sender_id" = "auth"."uid"()) AND ("status" = 'pending'::"text") AND ("scheduled_for" > "now"()) AND (EXISTS ( SELECT 1
   FROM "public"."conversation_members" "m"
  WHERE (("m"."conversation_id" = "scheduled_messages"."conversation_id") AND ("m"."user_id" = "auth"."uid"()))))));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: scheduled_messages scheduled_messages_select_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'scheduled_messages_select_own'
      AND n.nspname = 'public'
      AND c.relname = 'scheduled_messages'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "scheduled_messages_select_own" ON "public"."scheduled_messages" FOR SELECT TO "authenticated" USING (("sender_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: scheduled_messages scheduled_messages_update_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'scheduled_messages_update_own'
      AND n.nspname = 'public'
      AND c.relname = 'scheduled_messages'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "scheduled_messages_update_own" ON "public"."scheduled_messages" FOR UPDATE TO "authenticated" USING ((("sender_id" = "auth"."uid"()) AND ("status" = 'pending'::"text"))) WITH CHECK ((("sender_id" = "auth"."uid"()) AND ("status" = ANY (ARRAY['pending'::"text", 'cancelled'::"text"]))));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: secret_chat_lockouts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."secret_chat_lockouts" ENABLE ROW LEVEL SECURITY;

--
-- Name: secret_chat_settings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."secret_chat_settings" ENABLE ROW LEVEL SECURITY;

--
-- Name: secret_chat_settings secret_chat_settings_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'secret_chat_settings_own'
      AND n.nspname = 'public'
      AND c.relname = 'secret_chat_settings'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "secret_chat_settings_own" ON "public"."secret_chat_settings" TO "authenticated" USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: secret_chats; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."secret_chats" ENABLE ROW LEVEL SECURITY;

--
-- Name: secret_chats secret_chats_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'secret_chats_own'
      AND n.nspname = 'public'
      AND c.relname = 'secret_chats'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "secret_chats_own" ON "public"."secret_chats" TO "authenticated" USING (("user_id" = "auth"."uid"())) WITH CHECK ((("user_id" = "auth"."uid"()) AND (EXISTS ( SELECT 1
   FROM "public"."conversation_members" "m"
  WHERE (("m"."conversation_id" = "secret_chats"."conversation_id") AND ("m"."user_id" = "auth"."uid"()))))));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: security_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."security_logs" ENABLE ROW LEVEL SECURITY;

--
-- Name: security_logs security_logs_delete_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'security_logs_delete_admin'
      AND n.nspname = 'public'
      AND c.relname = 'security_logs'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "security_logs_delete_admin" ON "public"."security_logs" FOR DELETE TO "authenticated" USING ("public"."is_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: security_logs security_logs_insert_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'security_logs_insert_own'
      AND n.nspname = 'public'
      AND c.relname = 'security_logs'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "security_logs_insert_own" ON "public"."security_logs" FOR INSERT TO "authenticated" WITH CHECK (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: security_logs security_logs_select_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'security_logs_select_admin'
      AND n.nspname = 'public'
      AND c.relname = 'security_logs'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "security_logs_select_admin" ON "public"."security_logs" FOR SELECT TO "authenticated" USING ("public"."is_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: security_logs security_logs_select_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'security_logs_select_own'
      AND n.nspname = 'public'
      AND c.relname = 'security_logs'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "security_logs_select_own" ON "public"."security_logs" FOR SELECT TO "authenticated" USING (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: platform_settings settings_delete_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'settings_delete_admin'
      AND n.nspname = 'public'
      AND c.relname = 'platform_settings'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "settings_delete_admin" ON "public"."platform_settings" FOR DELETE TO "authenticated" USING ("public"."is_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: platform_settings settings_insert_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'settings_insert_admin'
      AND n.nspname = 'public'
      AND c.relname = 'platform_settings'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "settings_insert_admin" ON "public"."platform_settings" FOR INSERT TO "authenticated" WITH CHECK ("public"."is_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: platform_settings settings_select_authenticated; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'settings_select_authenticated'
      AND n.nspname = 'public'
      AND c.relname = 'platform_settings'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "settings_select_authenticated" ON "public"."platform_settings" FOR SELECT TO "authenticated" USING (true);
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: platform_settings settings_update_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'settings_update_admin'
      AND n.nspname = 'public'
      AND c.relname = 'platform_settings'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "settings_update_admin" ON "public"."platform_settings" FOR UPDATE TO "authenticated" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: stories; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."stories" ENABLE ROW LEVEL SECURITY;

--
-- Name: stories stories_delete_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'stories_delete_own'
      AND n.nspname = 'public'
      AND c.relname = 'stories'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "stories_delete_own" ON "public"."stories" FOR DELETE TO "authenticated" USING ((("user_id" = "auth"."uid"()) OR "public"."is_admin"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: stories stories_insert_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'stories_insert_own'
      AND n.nspname = 'public'
      AND c.relname = 'stories'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "stories_insert_own" ON "public"."stories" FOR INSERT TO "authenticated" WITH CHECK (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: stories stories_select_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'stories_select_admin'
      AND n.nspname = 'public'
      AND c.relname = 'stories'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "stories_select_admin" ON "public"."stories" FOR SELECT TO "authenticated" USING ("public"."is_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: stories stories_select_connected; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'stories_select_connected'
      AND n.nspname = 'public'
      AND c.relname = 'stories'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "stories_select_connected" ON "public"."stories" FOR SELECT USING ((("user_id" = "auth"."uid"()) OR ("public"."shares_conversation"("user_id", "auth"."uid"()) AND "public"."story_can_view"("id", "auth"."uid"()))));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: stories stories_update_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'stories_update_own'
      AND n.nspname = 'public'
      AND c.relname = 'stories'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "stories_update_own" ON "public"."stories" FOR UPDATE TO "authenticated" USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_answers; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."story_answers" ENABLE ROW LEVEL SECURITY;

--
-- Name: story_answers story_answers_insert; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'story_answers_insert'
      AND n.nspname = 'public'
      AND c.relname = 'story_answers'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "story_answers_insert" ON "public"."story_answers" FOR INSERT WITH CHECK ((("user_id" = "auth"."uid"()) AND (EXISTS ( SELECT 1
   FROM "public"."stories" "s"
  WHERE (("s"."id" = "story_answers"."story_id") AND ("s"."user_id" <> "auth"."uid"()) AND ("s"."expires_at" > "now"()))))));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_answers story_answers_read; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'story_answers_read'
      AND n.nspname = 'public'
      AND c.relname = 'story_answers'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "story_answers_read" ON "public"."story_answers" FOR SELECT USING ((("user_id" = "auth"."uid"()) OR (EXISTS ( SELECT 1
   FROM "public"."stories" "s"
  WHERE (("s"."id" = "story_answers"."story_id") AND ("s"."user_id" = "auth"."uid"()))))));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_answers story_answers_update; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'story_answers_update'
      AND n.nspname = 'public'
      AND c.relname = 'story_answers'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "story_answers_update" ON "public"."story_answers" FOR UPDATE USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_likes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."story_likes" ENABLE ROW LEVEL SECURITY;

--
-- Name: story_likes story_likes_read; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'story_likes_read'
      AND n.nspname = 'public'
      AND c.relname = 'story_likes'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "story_likes_read" ON "public"."story_likes" FOR SELECT TO "authenticated" USING ((("user_id" = "auth"."uid"()) OR (EXISTS ( SELECT 1
   FROM "public"."stories" "s"
  WHERE (("s"."id" = "story_likes"."story_id") AND ("s"."user_id" = "auth"."uid"()))))));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_likes story_likes_write; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'story_likes_write'
      AND n.nspname = 'public'
      AND c.relname = 'story_likes'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "story_likes_write" ON "public"."story_likes" TO "authenticated" USING (("user_id" = "auth"."uid"())) WITH CHECK ((("user_id" = "auth"."uid"()) AND "public"."movement_can_like"("public"."movement_story_owner"("story_id"), "auth"."uid"())));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_poll_votes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."story_poll_votes" ENABLE ROW LEVEL SECURITY;

--
-- Name: story_poll_votes story_poll_votes_insert; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'story_poll_votes_insert'
      AND n.nspname = 'public'
      AND c.relname = 'story_poll_votes'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "story_poll_votes_insert" ON "public"."story_poll_votes" FOR INSERT WITH CHECK ((("user_id" = "auth"."uid"()) AND (EXISTS ( SELECT 1
   FROM "public"."stories" "s"
  WHERE (("s"."id" = "story_poll_votes"."story_id") AND ("s"."user_id" <> "auth"."uid"()) AND ("s"."expires_at" > "now"()))))));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_poll_votes story_poll_votes_read; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'story_poll_votes_read'
      AND n.nspname = 'public'
      AND c.relname = 'story_poll_votes'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "story_poll_votes_read" ON "public"."story_poll_votes" FOR SELECT USING ((("user_id" = "auth"."uid"()) OR (EXISTS ( SELECT 1
   FROM "public"."stories" "s"
  WHERE (("s"."id" = "story_poll_votes"."story_id") AND ("s"."user_id" = "auth"."uid"()))))));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_poll_votes story_poll_votes_update; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'story_poll_votes_update'
      AND n.nspname = 'public'
      AND c.relname = 'story_poll_votes'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "story_poll_votes_update" ON "public"."story_poll_votes" FOR UPDATE USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_polls; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."story_polls" ENABLE ROW LEVEL SECURITY;

--
-- Name: story_polls story_polls_owner_delete; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'story_polls_owner_delete'
      AND n.nspname = 'public'
      AND c.relname = 'story_polls'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "story_polls_owner_delete" ON "public"."story_polls" FOR DELETE USING ((EXISTS ( SELECT 1
   FROM "public"."stories" "s"
  WHERE (("s"."id" = "story_polls"."story_id") AND ("s"."user_id" = "auth"."uid"())))));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_polls story_polls_owner_write; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'story_polls_owner_write'
      AND n.nspname = 'public'
      AND c.relname = 'story_polls'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "story_polls_owner_write" ON "public"."story_polls" FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."stories" "s"
  WHERE (("s"."id" = "story_polls"."story_id") AND ("s"."user_id" = "auth"."uid"())))));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_polls story_polls_read; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'story_polls_read'
      AND n.nspname = 'public'
      AND c.relname = 'story_polls'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "story_polls_read" ON "public"."story_polls" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."stories" "s"
  WHERE (("s"."id" = "story_polls"."story_id") AND ("s"."expires_at" > "now"())))));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_questions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."story_questions" ENABLE ROW LEVEL SECURITY;

--
-- Name: story_questions story_questions_owner_delete; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'story_questions_owner_delete'
      AND n.nspname = 'public'
      AND c.relname = 'story_questions'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "story_questions_owner_delete" ON "public"."story_questions" FOR DELETE USING ((EXISTS ( SELECT 1
   FROM "public"."stories" "s"
  WHERE (("s"."id" = "story_questions"."story_id") AND ("s"."user_id" = "auth"."uid"())))));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_questions story_questions_owner_write; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'story_questions_owner_write'
      AND n.nspname = 'public'
      AND c.relname = 'story_questions'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "story_questions_owner_write" ON "public"."story_questions" FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."stories" "s"
  WHERE (("s"."id" = "story_questions"."story_id") AND ("s"."user_id" = "auth"."uid"())))));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_questions story_questions_read; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'story_questions_read'
      AND n.nspname = 'public'
      AND c.relname = 'story_questions'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "story_questions_read" ON "public"."story_questions" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."stories" "s"
  WHERE (("s"."id" = "story_questions"."story_id") AND ("s"."expires_at" > "now"())))));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_views; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."story_views" ENABLE ROW LEVEL SECURITY;

--
-- Name: story_views story_views_delete_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'story_views_delete_admin'
      AND n.nspname = 'public'
      AND c.relname = 'story_views'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "story_views_delete_admin" ON "public"."story_views" FOR DELETE TO "authenticated" USING ("public"."is_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_views story_views_insert; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'story_views_insert'
      AND n.nspname = 'public'
      AND c.relname = 'story_views'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "story_views_insert" ON "public"."story_views" FOR INSERT TO "authenticated" WITH CHECK ((("viewer_id" = "auth"."uid"()) AND "public"."movement_can_view_story"("story_id")));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_views story_views_read; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'story_views_read'
      AND n.nspname = 'public'
      AND c.relname = 'story_views'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "story_views_read" ON "public"."story_views" FOR SELECT TO "authenticated" USING ((("viewer_id" = "auth"."uid"()) OR (EXISTS ( SELECT 1
   FROM "public"."stories" "s"
  WHERE (("s"."id" = "story_views"."story_id") AND ("s"."user_id" = "auth"."uid"()))))));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_views story_views_select_admin; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'story_views_select_admin'
      AND n.nspname = 'public'
      AND c.relname = 'story_views'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "story_views_select_admin" ON "public"."story_views" FOR SELECT TO "authenticated" USING ("public"."is_admin"());
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_views story_views_select_author; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'story_views_select_author'
      AND n.nspname = 'public'
      AND c.relname = 'story_views'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "story_views_select_author" ON "public"."story_views" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."stories" "s"
  WHERE (("s"."id" = "story_views"."story_id") AND ("s"."user_id" = "auth"."uid"())))));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: story_views story_views_select_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'story_views_select_own'
      AND n.nspname = 'public'
      AND c.relname = 'story_views'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "story_views_select_own" ON "public"."story_views" FOR SELECT TO "authenticated" USING (("viewer_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: user_sessions us_own; Type: POLICY; Schema: public; Owner: -
--

DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'us_own'
      AND n.nspname = 'public'
      AND c.relname = 'user_sessions'
  ) THEN
    EXECUTE $pg_schema_sql$
CREATE POLICY "us_own" ON "public"."user_sessions" TO "authenticated" USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));
$pg_schema_sql$;
  END IF;
END
$pg_schema_restore$;


--
-- Name: user_sessions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE "public"."user_sessions" ENABLE ROW LEVEL SECURITY;

--
-- PostgreSQL database dump complete
--




-- ============================================================
-- SECTION: DIFF FILTER OBJECTS
-- ============================================================
-- Objects that match diff-filter.json but cannot be represented
-- precisely by pg_dump --filter.

-- auth.users trigger: on_auth_user_created
DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger t
    JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE NOT t.tgisinternal
      AND t.tgname = 'on_auth_user_created'
      AND n.nspname = 'auth'
      AND c.relname = 'users'
  ) THEN
    EXECUTE 'CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();';
  END IF;
END
$pg_schema_restore$;
-- policy: avatars_owner_delete on storage.objects
DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'avatars_owner_delete'
      AND n.nspname = 'storage'
      AND c.relname = 'objects'
  ) THEN
    EXECUTE 'CREATE POLICY avatars_owner_delete ON storage.objects AS PERMISSIVE FOR DELETE TO authenticated USING (((bucket_id = ''avatars''::text) AND (owner = auth.uid())));';
  END IF;
END
$pg_schema_restore$;
-- policy: avatars_owner_or_permitted_read on storage.objects
DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'avatars_owner_or_permitted_read'
      AND n.nspname = 'storage'
      AND c.relname = 'objects'
  ) THEN
    EXECUTE 'CREATE POLICY avatars_owner_or_permitted_read ON storage.objects AS PERMISSIVE FOR SELECT TO authenticated USING (((bucket_id = ''avatars''::text) AND (((storage.foldername(name))[1] = (auth.uid())::text) OR (((storage.foldername(name))[1] ~ ''^[0-9a-fA-F-]{36}$''::text) AND public.can_view_field(((storage.foldername(name))[1])::uuid, auth.uid(), ''profile_photo''::text)))));';
  END IF;
END
$pg_schema_restore$;
-- policy: avatars_owner_update on storage.objects
DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'avatars_owner_update'
      AND n.nspname = 'storage'
      AND c.relname = 'objects'
  ) THEN
    EXECUTE 'CREATE POLICY avatars_owner_update ON storage.objects AS PERMISSIVE FOR UPDATE TO authenticated USING (((bucket_id = ''avatars''::text) AND (owner = auth.uid())));';
  END IF;
END
$pg_schema_restore$;
-- policy: avatars_owner_write on storage.objects
DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'avatars_owner_write'
      AND n.nspname = 'storage'
      AND c.relname = 'objects'
  ) THEN
    EXECUTE 'CREATE POLICY avatars_owner_write ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((bucket_id = ''avatars''::text) AND (owner = auth.uid())));';
  END IF;
END
$pg_schema_restore$;
-- policy: call_signal_read on realtime.messages
DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'call_signal_read'
      AND n.nspname = 'realtime'
      AND c.relname = 'messages'
  ) THEN
    EXECUTE 'CREATE POLICY call_signal_read ON realtime.messages AS PERMISSIVE FOR SELECT TO authenticated USING (((extension = ''broadcast''::text) AND public.realtime_topic_allowed(topic, auth.uid())));';
  END IF;
END
$pg_schema_restore$;
-- policy: call_signal_write on realtime.messages
DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'call_signal_write'
      AND n.nspname = 'realtime'
      AND c.relname = 'messages'
  ) THEN
    EXECUTE 'CREATE POLICY call_signal_write ON realtime.messages AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((extension = ''broadcast''::text) AND public.realtime_topic_allowed(topic, auth.uid())));';
  END IF;
END
$pg_schema_restore$;
-- policy: media_owner_delete on storage.objects
DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'media_owner_delete'
      AND n.nspname = 'storage'
      AND c.relname = 'objects'
  ) THEN
    EXECUTE 'CREATE POLICY media_owner_delete ON storage.objects AS PERMISSIVE FOR DELETE TO authenticated USING (((bucket_id = ''media''::text) AND (owner = auth.uid())));';
  END IF;
END
$pg_schema_restore$;
-- policy: media_owner_update on storage.objects
DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'media_owner_update'
      AND n.nspname = 'storage'
      AND c.relname = 'objects'
  ) THEN
    EXECUTE 'CREATE POLICY media_owner_update ON storage.objects AS PERMISSIVE FOR UPDATE TO authenticated USING (((bucket_id = ''media''::text) AND (owner = auth.uid())));';
  END IF;
END
$pg_schema_restore$;
-- policy: media_owner_write on storage.objects
DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'media_owner_write'
      AND n.nspname = 'storage'
      AND c.relname = 'objects'
  ) THEN
    EXECUTE 'CREATE POLICY media_owner_write ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((bucket_id = ''media''::text) AND (owner = auth.uid())));';
  END IF;
END
$pg_schema_restore$;
-- policy: media_public_read on storage.objects
DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'media_public_read'
      AND n.nspname = 'storage'
      AND c.relname = 'objects'
  ) THEN
    EXECUTE 'CREATE POLICY media_public_read ON storage.objects AS PERMISSIVE FOR SELECT TO PUBLIC USING ((bucket_id = ''media''::text));';
  END IF;
END
$pg_schema_restore$;
-- policy: peek_media_owner_delete on storage.objects
DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'peek_media_owner_delete'
      AND n.nspname = 'storage'
      AND c.relname = 'objects'
  ) THEN
    EXECUTE 'CREATE POLICY peek_media_owner_delete ON storage.objects AS PERMISSIVE FOR DELETE TO authenticated USING (((bucket_id = ''peek_media''::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));';
  END IF;
END
$pg_schema_restore$;
-- policy: peek_media_owner_write on storage.objects
DO $pg_schema_restore$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE pol.polname = 'peek_media_owner_write'
      AND n.nspname = 'storage'
      AND c.relname = 'objects'
  ) THEN
    EXECUTE 'CREATE POLICY peek_media_owner_write ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((bucket_id = ''peek_media''::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));';
  END IF;
END
$pg_schema_restore$;
-- publication table: supabase_realtime -> public.call_participants
DO $pg_schema_restore$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') AND NOT EXISTS (
    SELECT 1 FROM pg_publication_rel pr
    JOIN pg_publication p ON p.oid = pr.prpubid
    WHERE p.pubname = 'supabase_realtime'
      AND pr.prrelid = to_regclass('public.call_participants')
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.call_participants;';
  END IF;
END
$pg_schema_restore$;
-- publication table: supabase_realtime -> public.calls
DO $pg_schema_restore$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') AND NOT EXISTS (
    SELECT 1 FROM pg_publication_rel pr
    JOIN pg_publication p ON p.oid = pr.prpubid
    WHERE p.pubname = 'supabase_realtime'
      AND pr.prrelid = to_regclass('public.calls')
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.calls;';
  END IF;
END
$pg_schema_restore$;
-- publication table: supabase_realtime -> public.conversation_members
DO $pg_schema_restore$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') AND NOT EXISTS (
    SELECT 1 FROM pg_publication_rel pr
    JOIN pg_publication p ON p.oid = pr.prpubid
    WHERE p.pubname = 'supabase_realtime'
      AND pr.prrelid = to_regclass('public.conversation_members')
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.conversation_members;';
  END IF;
END
$pg_schema_restore$;
-- publication table: supabase_realtime -> public.conversations
DO $pg_schema_restore$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') AND NOT EXISTS (
    SELECT 1 FROM pg_publication_rel pr
    JOIN pg_publication p ON p.oid = pr.prpubid
    WHERE p.pubname = 'supabase_realtime'
      AND pr.prrelid = to_regclass('public.conversations')
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.conversations;';
  END IF;
END
$pg_schema_restore$;
-- publication table: supabase_realtime -> public.file_transfers
DO $pg_schema_restore$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') AND NOT EXISTS (
    SELECT 1 FROM pg_publication_rel pr
    JOIN pg_publication p ON p.oid = pr.prpubid
    WHERE p.pubname = 'supabase_realtime'
      AND pr.prrelid = to_regclass('public.file_transfers')
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.file_transfers;';
  END IF;
END
$pg_schema_restore$;
-- publication table: supabase_realtime -> public.group_call_participants
DO $pg_schema_restore$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') AND NOT EXISTS (
    SELECT 1 FROM pg_publication_rel pr
    JOIN pg_publication p ON p.oid = pr.prpubid
    WHERE p.pubname = 'supabase_realtime'
      AND pr.prrelid = to_regclass('public.group_call_participants')
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.group_call_participants;';
  END IF;
END
$pg_schema_restore$;
-- publication table: supabase_realtime -> public.group_calls
DO $pg_schema_restore$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') AND NOT EXISTS (
    SELECT 1 FROM pg_publication_rel pr
    JOIN pg_publication p ON p.oid = pr.prpubid
    WHERE p.pubname = 'supabase_realtime'
      AND pr.prrelid = to_regclass('public.group_calls')
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.group_calls;';
  END IF;
END
$pg_schema_restore$;
-- publication table: supabase_realtime -> public.message_deletions
DO $pg_schema_restore$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') AND NOT EXISTS (
    SELECT 1 FROM pg_publication_rel pr
    JOIN pg_publication p ON p.oid = pr.prpubid
    WHERE p.pubname = 'supabase_realtime'
      AND pr.prrelid = to_regclass('public.message_deletions')
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.message_deletions;';
  END IF;
END
$pg_schema_restore$;
-- publication table: supabase_realtime -> public.message_reactions
DO $pg_schema_restore$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') AND NOT EXISTS (
    SELECT 1 FROM pg_publication_rel pr
    JOIN pg_publication p ON p.oid = pr.prpubid
    WHERE p.pubname = 'supabase_realtime'
      AND pr.prrelid = to_regclass('public.message_reactions')
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.message_reactions;';
  END IF;
END
$pg_schema_restore$;
-- publication table: supabase_realtime -> public.message_receipts
DO $pg_schema_restore$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') AND NOT EXISTS (
    SELECT 1 FROM pg_publication_rel pr
    JOIN pg_publication p ON p.oid = pr.prpubid
    WHERE p.pubname = 'supabase_realtime'
      AND pr.prrelid = to_regclass('public.message_receipts')
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.message_receipts;';
  END IF;
END
$pg_schema_restore$;
-- publication table: supabase_realtime -> public.messages
DO $pg_schema_restore$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') AND NOT EXISTS (
    SELECT 1 FROM pg_publication_rel pr
    JOIN pg_publication p ON p.oid = pr.prpubid
    WHERE p.pubname = 'supabase_realtime'
      AND pr.prrelid = to_regclass('public.messages')
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;';
  END IF;
END
$pg_schema_restore$;
-- publication table: supabase_realtime -> public.notification_events
DO $pg_schema_restore$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') AND NOT EXISTS (
    SELECT 1 FROM pg_publication_rel pr
    JOIN pg_publication p ON p.oid = pr.prpubid
    WHERE p.pubname = 'supabase_realtime'
      AND pr.prrelid = to_regclass('public.notification_events')
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.notification_events;';
  END IF;
END
$pg_schema_restore$;
-- publication table: supabase_realtime -> public.peek_views
DO $pg_schema_restore$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') AND NOT EXISTS (
    SELECT 1 FROM pg_publication_rel pr
    JOIN pg_publication p ON p.oid = pr.prpubid
    WHERE p.pubname = 'supabase_realtime'
      AND pr.prrelid = to_regclass('public.peek_views')
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.peek_views;';
  END IF;
END
$pg_schema_restore$;
-- publication table: supabase_realtime -> public.profiles
DO $pg_schema_restore$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') AND NOT EXISTS (
    SELECT 1 FROM pg_publication_rel pr
    JOIN pg_publication p ON p.oid = pr.prpubid
    WHERE p.pubname = 'supabase_realtime'
      AND pr.prrelid = to_regclass('public.profiles')
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;';
  END IF;
END
$pg_schema_restore$;
-- publication table: supabase_realtime -> public.stories
DO $pg_schema_restore$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') AND NOT EXISTS (
    SELECT 1 FROM pg_publication_rel pr
    JOIN pg_publication p ON p.oid = pr.prpubid
    WHERE p.pubname = 'supabase_realtime'
      AND pr.prrelid = to_regclass('public.stories')
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.stories;';
  END IF;
END
$pg_schema_restore$;
-- publication table: supabase_realtime -> public.story_answers
DO $pg_schema_restore$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') AND NOT EXISTS (
    SELECT 1 FROM pg_publication_rel pr
    JOIN pg_publication p ON p.oid = pr.prpubid
    WHERE p.pubname = 'supabase_realtime'
      AND pr.prrelid = to_regclass('public.story_answers')
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.story_answers;';
  END IF;
END
$pg_schema_restore$;
-- publication table: supabase_realtime -> public.story_likes
DO $pg_schema_restore$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') AND NOT EXISTS (
    SELECT 1 FROM pg_publication_rel pr
    JOIN pg_publication p ON p.oid = pr.prpubid
    WHERE p.pubname = 'supabase_realtime'
      AND pr.prrelid = to_regclass('public.story_likes')
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.story_likes;';
  END IF;
END
$pg_schema_restore$;
-- publication table: supabase_realtime -> public.story_poll_votes
DO $pg_schema_restore$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') AND NOT EXISTS (
    SELECT 1 FROM pg_publication_rel pr
    JOIN pg_publication p ON p.oid = pr.prpubid
    WHERE p.pubname = 'supabase_realtime'
      AND pr.prrelid = to_regclass('public.story_poll_votes')
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.story_poll_votes;';
  END IF;
END
$pg_schema_restore$;
-- publication table: supabase_realtime -> public.story_views
DO $pg_schema_restore$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') AND NOT EXISTS (
    SELECT 1 FROM pg_publication_rel pr
    JOIN pg_publication p ON p.oid = pr.prpubid
    WHERE p.pubname = 'supabase_realtime'
      AND pr.prrelid = to_regclass('public.story_views')
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.story_views;';
  END IF;
END
$pg_schema_restore$;

-- ============================================================
-- SECTION: STORAGE BUCKETS DATA
-- ============================================================

INSERT INTO "storage"."buckets" ("id", "name", "owner", "created_at", "updated_at", "public", "avif_autodetection", "file_size_limit", "allowed_mime_types", "owner_id", "type") VALUES ('avatars', 'avatars', NULL, '2026-12-16 07:18:03.53436+00', '2026-12-16 07:18:03.53436+00', 'true', 'false', '2097152', '{image/png,image/jpeg,image/webp}', NULL, 'STANDARD') ON CONFLICT ("id") DO UPDATE SET "name" = EXCLUDED."name", "owner" = EXCLUDED."owner", "created_at" = EXCLUDED."created_at", "updated_at" = EXCLUDED."updated_at", "public" = EXCLUDED."public", "avif_autodetection" = EXCLUDED."avif_autodetection", "file_size_limit" = EXCLUDED."file_size_limit", "allowed_mime_types" = EXCLUDED."allowed_mime_types", "owner_id" = EXCLUDED."owner_id", "type" = EXCLUDED."type";
INSERT INTO "storage"."buckets" ("id", "name", "owner", "created_at", "updated_at", "public", "avif_autodetection", "file_size_limit", "allowed_mime_types", "owner_id", "type") VALUES ('media', 'media', NULL, '2026-12-16 07:18:03.53436+00', '2026-12-16 07:18:03.53436+00', 'true', 'false', '26214400', NULL, NULL, 'STANDARD') ON CONFLICT ("id") DO UPDATE SET "name" = EXCLUDED."name", "owner" = EXCLUDED."owner", "created_at" = EXCLUDED."created_at", "updated_at" = EXCLUDED."updated_at", "public" = EXCLUDED."public", "avif_autodetection" = EXCLUDED."avif_autodetection", "file_size_limit" = EXCLUDED."file_size_limit", "allowed_mime_types" = EXCLUDED."allowed_mime_types", "owner_id" = EXCLUDED."owner_id", "type" = EXCLUDED."type";
INSERT INTO "storage"."buckets" ("id", "name", "owner", "created_at", "updated_at", "public", "avif_autodetection", "file_size_limit", "allowed_mime_types", "owner_id", "type") VALUES ('peek_media', 'peek_media', NULL, '2026-12-24 13:00:10.132389+00', '2026-12-24 13:00:10.132389+00', 'false', 'false', '26214400', NULL, NULL, 'STANDARD') ON CONFLICT ("id") DO UPDATE SET "name" = EXCLUDED."name", "owner" = EXCLUDED."owner", "created_at" = EXCLUDED."created_at", "updated_at" = EXCLUDED."updated_at", "public" = EXCLUDED."public", "avif_autodetection" = EXCLUDED."avif_autodetection", "file_size_limit" = EXCLUDED."file_size_limit", "allowed_mime_types" = EXCLUDED."allowed_mime_types", "owner_id" = EXCLUDED."owner_id", "type" = EXCLUDED."type";

-- ============================================================
-- SECTION: CRON JOBS
-- ============================================================

DO $pg_cron_restore$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'mesta-message-deletion-sweep') THEN
    PERFORM cron.alter_job(
      job_id := (SELECT jobid FROM cron.job WHERE jobname = 'mesta-message-deletion-sweep'),
      schedule := '5 seconds',
      command := 'select public.execute_due_message_deletions();',
      active := true
    );
  ELSE
    PERFORM cron.schedule('mesta-message-deletion-sweep', '5 seconds', 'select public.execute_due_message_deletions();');
  END IF;
END
$pg_cron_restore$;

reset search_path;
set search_path = public, extensions;
set check_function_bodies = true;
set row_security = on;

-- ============ PERMISSIONS ============
-- pg_dump left these out. Rules for objects that no longer exist are skipped.
create or replace function pg_temp.rule(q text) returns void language plpgsql as $f$ begin execute q; exception when undefined_function or undefined_table or undefined_object then null; end $f$;
select pg_temp.rule($q$GRANT SELECT ON public.public_profiles TO authenticated$q$);
select pg_temp.rule($q$GRANT SELECT ON public.device_public_keys TO authenticated$q$);
select pg_temp.rule($q$GRANT SELECT ON public.admin_profiles TO authenticated$q$);
select pg_temp.rule($q$GRANT EXECUTE ON FUNCTION public.is_username_available(text) TO anon, authenticated$q$);
select pg_temp.rule($q$GRANT EXECUTE ON FUNCTION public.search_users(text) TO authenticated$q$);
select pg_temp.rule($q$GRANT EXECUTE ON FUNCTION public.create_conversation(public.conversation_type, text, uuid[]) TO authenticated$q$);
select pg_temp.rule($q$GRANT EXECUTE ON FUNCTION public.add_group_members(uuid, uuid[]) TO authenticated$q$);
select pg_temp.rule($q$GRANT EXECUTE ON FUNCTION public.leave_conversation(uuid) TO authenticated$q$);
select pg_temp.rule($q$GRANT EXECUTE ON FUNCTION public.conversation_summaries() TO authenticated$q$);
select pg_temp.rule($q$GRANT EXECUTE ON FUNCTION public.mark_conversation_read(uuid) TO authenticated$q$);
select pg_temp.rule($q$GRANT EXECUTE ON FUNCTION public.acknowledge_delivery(uuid) TO authenticated$q$);
select pg_temp.rule($q$GRANT EXECUTE ON FUNCTION public.sync_my_verification() TO authenticated$q$);
select pg_temp.rule($q$GRANT EXECUTE ON FUNCTION public.log_security_event(text, text, jsonb) TO anon, authenticated$q$);
select pg_temp.rule($q$GRANT EXECUTE ON FUNCTION public.check_login_throttle(text) TO anon, authenticated$q$);
select pg_temp.rule($q$GRANT EXECUTE ON FUNCTION public.admin_set_user_status(uuid, public.account_status) TO authenticated$q$);
select pg_temp.rule($q$GRANT EXECUTE ON FUNCTION public.admin_set_user_role(uuid, public.user_role) TO authenticated$q$);
select pg_temp.rule($q$GRANT EXECUTE ON FUNCTION public.admin_reveal_email(uuid) TO authenticated$q$);
select pg_temp.rule($q$GRANT EXECUTE ON FUNCTION public.admin_list_users(text, integer, integer) TO authenticated$q$);
select pg_temp.rule($q$GRANT EXECUTE ON FUNCTION public.admin_dashboard_stats() TO authenticated$q$);
select pg_temp.rule($q$GRANT EXECUTE ON FUNCTION public.admin_database_health() TO authenticated$q$);
select pg_temp.rule($q$GRANT EXECUTE ON FUNCTION public.purge_expired_messages() TO authenticated$q$);
select pg_temp.rule($q$GRANT EXECUTE ON FUNCTION public.touch_last_seen() TO authenticated$q$);
select pg_temp.rule($q$GRANT SELECT ON public.public_profiles TO authenticated$q$);
select pg_temp.rule($q$GRANT EXECUTE ON FUNCTION public.admin_reveal_email(uuid) TO authenticated$q$);
select pg_temp.rule($q$grant execute on function public.start_call(uuid, text) to authenticated$q$);
select pg_temp.rule($q$grant execute on function public.answer_call(uuid) to authenticated$q$);
select pg_temp.rule($q$grant execute on function public.end_call(uuid) to authenticated$q$);
select pg_temp.rule($q$grant execute on function public.my_active_call() to authenticated$q$);
select pg_temp.rule($q$grant execute on function public.start_group_call(uuid, public.call_type) to authenticated$q$);
select pg_temp.rule($q$grant execute on function public.join_group_call(uuid) to authenticated$q$);
select pg_temp.rule($q$grant execute on function public.leave_group_call(uuid) to authenticated$q$);
select pg_temp.rule($q$grant execute on function public.end_group_call_for_all(uuid) to authenticated$q$);
select pg_temp.rule($q$grant execute on function public.set_group_participant_media(uuid, boolean, boolean) to authenticated$q$);
select pg_temp.rule($q$grant execute on function public.heartbeat_group_call(uuid) to authenticated$q$);
select pg_temp.rule($q$grant execute on function public.mark_group_participant_reconnecting(uuid) to authenticated$q$);
select pg_temp.rule($q$grant execute on function public.active_group_call(uuid) to authenticated$q$);
select pg_temp.rule($q$revoke all on function public.acknowledge_delivery(uuid) from public, anon, authenticated$q$);
select pg_temp.rule($q$revoke all on function public.mark_conversation_read(uuid) from public, anon, authenticated$q$);
select pg_temp.rule($q$grant execute on function public.acknowledge_delivery(uuid) to authenticated$q$);
select pg_temp.rule($q$grant execute on function public.mark_conversation_read(uuid) to authenticated$q$);
select pg_temp.rule($q$revoke all on function public.realtime_topic_allowed(text, uuid) from public, anon, authenticated$q$);
select pg_temp.rule($q$grant execute on function public.realtime_topic_allowed(text, uuid) to authenticated$q$);
select pg_temp.rule($q$revoke all on function public.push_dispatch(jsonb) from public, anon, authenticated$q$);
select pg_temp.rule($q$revoke all on function public.edit_message(uuid, text, text) from public, anon, authenticated$q$);
select pg_temp.rule($q$grant execute on function public.edit_message(uuid, text, text) to authenticated$q$);
select pg_temp.rule($q$revoke all on function public.check_username_available(text) from public, anon, authenticated$q$);
select pg_temp.rule($q$grant execute on function public.check_username_available(text) to anon, authenticated$q$);
select pg_temp.rule($q$grant execute on function public.mark_notification_read(uuid, uuid) to authenticated$q$);
select pg_temp.rule($q$revoke all on function public.lookup_username(text) from public, anon, authenticated$q$);
select pg_temp.rule($q$grant execute on function public.lookup_username(text) to authenticated$q$);
select pg_temp.rule($q$revoke all on function public.deliver_due_scheduled_messages() from public, anon, authenticated$q$);
select pg_temp.rule($q$grant execute on function public.deliver_due_scheduled_messages() to service_role$q$);
select pg_temp.rule($q$revoke all on function public.secret_auth_status() from public, anon, authenticated$q$);
select pg_temp.rule($q$revoke all on function public.record_secret_auth_failure() from public, anon, authenticated$q$);
select pg_temp.rule($q$revoke all on function public.clear_secret_auth_failures() from public, anon, authenticated$q$);
select pg_temp.rule($q$grant execute on function public.secret_auth_status() to authenticated$q$);
select pg_temp.rule($q$grant execute on function public.record_secret_auth_failure() to authenticated$q$);
select pg_temp.rule($q$grant execute on function public.clear_secret_auth_failures() to authenticated$q$);
select pg_temp.rule($q$revoke all on function public.secret_auth_status() from public, anon, authenticated$q$);
select pg_temp.rule($q$revoke all on function public.record_secret_auth_failure() from public, anon, authenticated$q$);
select pg_temp.rule($q$revoke all on function public.clear_secret_auth_failures() from public, anon, authenticated$q$);
select pg_temp.rule($q$grant execute on function public.secret_auth_status() to authenticated$q$);
select pg_temp.rule($q$grant execute on function public.record_secret_auth_failure() to authenticated$q$);
select pg_temp.rule($q$grant execute on function public.clear_secret_auth_failures() to authenticated$q$);
select pg_temp.rule($q$revoke all on function public.log_policy_action(uuid, text, text, jsonb) from public, anon, authenticated$q$);
select pg_temp.rule($q$revoke all on function public.publish_policy(uuid, text) from public, anon, authenticated$q$);
select pg_temp.rule($q$revoke all on function public.accept_policy(uuid, integer) from public, anon, authenticated$q$);
select pg_temp.rule($q$revoke all on function public.pending_policy_acceptances() from public, anon, authenticated$q$);
select pg_temp.rule($q$grant execute on function public.publish_policy(uuid, text) to authenticated$q$);
select pg_temp.rule($q$grant execute on function public.accept_policy(uuid, integer) to authenticated$q$);
select pg_temp.rule($q$grant execute on function public.pending_policy_acceptances() to authenticated$q$);
select pg_temp.rule($q$grant execute on function public.is_conversation_owner(uuid) to authenticated$q$);
select pg_temp.rule($q$revoke all on function public.deliver_due_scheduled_messages(text, integer) from public, anon, authenticated$q$);
select pg_temp.rule($q$revoke all on function public.deliver_due_scheduled_messages(text, integer) from anon$q$);
select pg_temp.rule($q$revoke all on function public.deliver_due_scheduled_messages(text, integer) from authenticated$q$);
select pg_temp.rule($q$revoke all on function public.conversation_permission(uuid, text) from public, anon, authenticated$q$);
select pg_temp.rule($q$grant execute on function public.conversation_permission(uuid, text) to authenticated$q$);
select pg_temp.rule($q$grant select on public.public_profiles to authenticated$q$);
select pg_temp.rule($q$grant select on public.visible_profiles to authenticated$q$);
select pg_temp.rule($q$REVOKE ALL ON FUNCTION public.count_unseen_movements() FROM PUBLIC, anon, authenticated$q$);
select pg_temp.rule($q$GRANT EXECUTE ON FUNCTION public.count_unseen_movements() TO authenticated$q$);
select pg_temp.rule($q$REVOKE ALL ON FUNCTION public.story_like_count(uuid) FROM PUBLIC, anon, authenticated$q$);
select pg_temp.rule($q$GRANT EXECUTE ON FUNCTION public.story_like_count(uuid) TO authenticated$q$);
select pg_temp.rule($q$GRANT EXECUTE ON FUNCTION public.movement_settings_get() TO authenticated$q$);
select pg_temp.rule($q$GRANT EXECUTE ON FUNCTION public.movement_settings_set(public.visibility_level, boolean, public.visibility_level, boolean, public.visibility_level, boolean, uuid[], uuid[]) TO authenticated$q$);
select pg_temp.rule($q$GRANT EXECUTE ON FUNCTION public.movement_interaction_flags(uuid) TO authenticated$q$);
select pg_temp.rule($q$GRANT EXECUTE ON FUNCTION public.send_movement_reply(uuid, uuid, text, text) TO authenticated$q$);
select pg_temp.rule($q$GRANT EXECUTE ON FUNCTION public.movement_settings_set( public.visibility_level, boolean, public.visibility_level, boolean, public.visibility_level, boolean, uuid[], uuid[], uuid[] ) TO authenticated$q$);
select pg_temp.rule($q$GRANT EXECUTE ON FUNCTION public.send_movement_reply(uuid, uuid, text, text, uuid) TO authenticated$q$);
select pg_temp.rule($q$revoke execute on function public.feedback_prompt_due() from anon, public$q$);
select pg_temp.rule($q$revoke execute on function public.feedback_admin_list() from anon, public$q$);
select pg_temp.rule($q$grant execute on function public.feedback_prompt_due() to authenticated$q$);
select pg_temp.rule($q$grant execute on function public.feedback_admin_list() to authenticated$q$);
select pg_temp.rule($q$revoke execute on function public.ensure_referral_code() from anon, public$q$);
select pg_temp.rule($q$revoke execute on function public.claim_referral(text) from anon, public$q$);
select pg_temp.rule($q$revoke execute on function public.my_referral_stats() from anon, public$q$);
select pg_temp.rule($q$grant execute on function public.ensure_referral_code() to authenticated$q$);
select pg_temp.rule($q$grant execute on function public.claim_referral(text) to authenticated$q$);
select pg_temp.rule($q$grant execute on function public.my_referral_stats() to authenticated$q$);
select pg_temp.rule($q$revoke all on public.push_devices from anon$q$);
select pg_temp.rule($q$grant select, insert, update, delete on public.push_devices to authenticated$q$);
select pg_temp.rule($q$revoke all on public.app_links from anon$q$);
select pg_temp.rule($q$grant select, insert, update, delete on public.app_links to authenticated$q$);
select pg_temp.rule($q$grant all on public.app_links to service_role$q$);
select pg_temp.rule($q$revoke all on function public.delete_message_for_everyone(uuid) from public, anon$q$);
select pg_temp.rule($q$revoke all on function public.delete_message_for_me(uuid) from public, anon$q$);
select pg_temp.rule($q$revoke all on function public.fetch_hidden_message_ids(uuid) from public, anon$q$);
select pg_temp.rule($q$grant execute on function public.delete_message_for_everyone(uuid) to authenticated$q$);
select pg_temp.rule($q$grant execute on function public.delete_message_for_me(uuid) to authenticated$q$);
select pg_temp.rule($q$grant execute on function public.fetch_hidden_message_ids(uuid) to authenticated$q$);
select pg_temp.rule($q$revoke all on function public.delete_message_for_everyone(uuid) from public, anon$q$);
select pg_temp.rule($q$grant execute on function public.delete_message_for_everyone(uuid) to authenticated$q$);
select pg_temp.rule($q$grant select on public.message_deletion_requests to authenticated$q$);
select pg_temp.rule($q$grant all on public.message_deletion_requests to service_role$q$);
select pg_temp.rule($q$revoke all on function public.apply_message_tombstone(uuid) from public, anon, authenticated$q$);
select pg_temp.rule($q$grant execute on function public.request_message_deletion(uuid, integer) to authenticated$q$);
select pg_temp.rule($q$grant execute on function public.cancel_message_deletion(uuid) to authenticated$q$);
select pg_temp.rule($q$grant execute on function public.execute_due_message_deletions() to authenticated, service_role$q$);
select pg_temp.rule($q$revoke all on public.email_dedupe from anon, authenticated$q$);
select pg_temp.rule($q$grant select, insert, update, delete on public.email_templates to authenticated$q$);
select pg_temp.rule($q$grant select, insert, update, delete on public.email_logs to authenticated$q$);
select pg_temp.rule($q$revoke all on function public.peek_is_sender(uuid) from public, anon$q$);
select pg_temp.rule($q$revoke all on function public.peek_send(uuid, public.message_type, text, text, text, text, text, jsonb, jsonb, uuid, text) from public, anon$q$);
select pg_temp.rule($q$revoke all on function public.peek_open(uuid) from public, anon$q$);
select pg_temp.rule($q$revoke all on function public.peek_revoke(uuid) from public, anon$q$);
select pg_temp.rule($q$revoke all on function public.peek_status(uuid) from public, anon$q$);
select pg_temp.rule($q$grant execute on function public.peek_is_sender(uuid) to authenticated$q$);
select pg_temp.rule($q$grant execute on function public.peek_send(uuid, public.message_type, text, text, text, text, text, jsonb, jsonb, uuid, text) to authenticated$q$);
select pg_temp.rule($q$grant execute on function public.peek_open(uuid) to authenticated$q$);
select pg_temp.rule($q$grant execute on function public.peek_revoke(uuid) to authenticated$q$);
select pg_temp.rule($q$grant execute on function public.peek_status(uuid) to authenticated$q$);
select pg_temp.rule($q$revoke all on function public.peek_send(uuid, public.message_type, text, text, text, text, text, jsonb, jsonb, uuid, text) from public, anon$q$);
select pg_temp.rule($q$grant execute on function public.peek_send(uuid, public.message_type, text, text, text, text, text, jsonb, jsonb, uuid, text) to authenticated$q$);
select pg_temp.rule($q$revoke all on function public.peek_send( uuid, public.message_type, text, text, text, text, text, jsonb, jsonb, uuid, text, timestamptz ) from public, anon$q$);
select pg_temp.rule($q$grant execute on function public.peek_send( uuid, public.message_type, text, text, text, text, text, jsonb, jsonb, uuid, text, timestamptz ) to authenticated$q$);
select pg_temp.rule($q$revoke all on function public.peek_purge_expired() from public, anon, authenticated$q$);
select pg_temp.rule($q$grant execute on function public.peek_purge_expired() to service_role$q$);
select pg_temp.rule($q$revoke all on function public.peek_open(uuid) from public, anon$q$);
select pg_temp.rule($q$grant execute on function public.peek_open(uuid) to authenticated$q$);

-- Signed-out visitors need four checks and the public policies, nothing else.
do $h$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig, p.proname from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
  loop
    if f.proname in ('check_username_available', 'is_username_available', 'check_login_throttle', 'log_security_event') then
      execute format('grant execute on function %s to anon', f.sig);
    else
      -- Signed-in users keep what they already had through PUBLIC.
      if has_function_privilege('authenticated', f.sig, 'execute') then
        execute format('grant execute on function %s to authenticated', f.sig);
      end if;
      execute format('revoke execute on function %s from public, anon', f.sig);
    end if;
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $h$;
revoke all on all tables in schema public from anon;
grant select on public.policies to anon;
-- These views run as their owner, so writing through them would skip row security.
revoke all on public.admin_profiles, public.public_profiles, public.visible_profiles, public.device_public_keys from authenticated;
grant select on public.admin_profiles, public.public_profiles, public.visible_profiles, public.device_public_keys to authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from public, anon;
alter default privileges for role postgres in schema public revoke all on tables from anon;
-- The settings table also holds server keys. It used to be readable in full by
-- every signed-in user.
drop policy if exists settings_select_authenticated on public.platform_settings;
create policy settings_select_authenticated on public.platform_settings
  for select to authenticated
  using (public.is_admin() or key !~ '(secret|private_key|api_key)');



-- ============ SETTINGS ============

INSERT INTO public.platform_settings (key, value, description) VALUES
  ('registration_open', 'true'::jsonb, 'Allow new accounts to register'),
  ('email_verification_required', 'true'::jsonb, 'Accounts must verify email before messaging'),
  ('max_group_members', '256'::jsonb, 'Maximum members per group conversation'),
  ('disappearing_default_seconds', '0'::jsonb, 'Default disappearing message timer in seconds'),
  ('story_ttl_hours', '24'::jsonb, 'Lifetime of a Movement in hours'),
  ('login_max_attempts', '5'::jsonb, 'Failed login attempts before temporary lockout'),
  ('login_lockout_minutes', '15'::jsonb, 'Lockout duration in minutes'),
  ('turn_servers', '[]'::jsonb, 'TURN relay servers for WebRTC fallback'),
  ('google_drive_enabled', 'false'::jsonb, 'Route encrypted media to Google Drive instead of platform storage')
on conflict (key) do nothing;

INSERT INTO public.platform_settings (key, value, description) VALUES
  ('email_delivery_mode', '"provider"'::jsonb, 'Email transport: provider (Resend) or development (code shown in-app)'),
  ('verification_code_ttl_minutes', '10'::jsonb, 'Lifetime of an email verification code'),
  ('verification_max_attempts', '5'::jsonb, 'Wrong code attempts before the code is invalidated')
on conflict (key) do nothing;

insert into public.platform_settings (key, value, description)
values (
  'push_dispatch_secret',
  to_jsonb(
    replace(gen_random_uuid()::text, '-', '') ||
    replace(gen_random_uuid()::text, '-', '')
  ),
  'Shared secret the database uses to call push-send without a user session.'
)
on conflict (key) do nothing;


insert into public.platform_settings (key, value, description)
values
  (
    'turn_servers',
    '[]'::jsonb,
    'Primary ICE relay list. JSON array of { urls, username, credential }. TURN entries without credentials are ignored.'
  ),
  (
    'ice_fallback_servers',
    '[]'::jsonb,
    'Fallback ICE relay list, used when the primary list is empty or fails, and preferred first on cellular networks. Same shape as turn_servers.'
  )
on conflict (key) do update
  set description = excluded.description;


-- OneSignal replaces the direct-FCM band for the Android app.
--
-- The REST API key is stored here rather than in code or in the client, the same
-- way `push_dispatch_secret` and the VAPID keys are held. The value is left empty
-- on purpose: sending stays disabled until the key is filled in, and the send
-- path reports `onesignal_not_configured` instead of failing silently.
insert into platform_settings (key, value)
values
  ('onesignal_app_id', to_jsonb('a9af1d13-d1e4-4b1b-9ce8-951e26ce37ac'::text)),
  ('onesignal_rest_api_key', to_jsonb(''::text))
on conflict (key) do update
  set value = excluded.value
  where platform_settings.value is null or platform_settings.value = '""'::jsonb;


insert into public.fcm_credentials (id, enabled)
values (true, false)
on conflict (id) do nothing;


insert into public.policies (policy_key, title, category, description, content, status, requires_acceptance, mandatory)
values
  ('terms-of-service', 'Terms of Service', 'Legal & Corporate', 'The contract between Mesta Chat and each user.', '', 'draft', true, true),
  ('privacy-policy', 'Privacy Policy', 'Legal & Corporate', 'What data Mesta Chat collects and how it is used.', '', 'draft', true, true),
  ('user-agreement', 'User Agreement', 'Legal & Corporate', 'Rules a user accepts when creating an account.', '', 'draft', true, true),
  ('acceptable-use-policy', 'Acceptable Use Policy', 'Legal & Corporate', 'Permitted and prohibited uses of the service.', '', 'draft', false, false),
  ('legal-compliance-policy', 'Legal Compliance Policy', 'Legal & Corporate', 'How Mesta Chat responds to applicable legal obligations.', '', 'draft', false, false),
  ('copyright-policy', 'Copyright Policy', 'Legal & Corporate', 'Copyright ownership and takedown handling.', '', 'draft', false, false),
  ('intellectual-property-policy', 'Intellectual Property Policy', 'Legal & Corporate', 'Ownership of the Mesta Chat name, marks and software.', '', 'draft', false, false),
  ('law-enforcement-request-policy', 'Law Enforcement Request Policy', 'Legal & Corporate', 'How requests from authorities are reviewed and answered.', '', 'draft', false, false),
  ('disclaimer-policy', 'Disclaimer Policy', 'Legal & Corporate', 'Limits of the service and of any statements made about it.', '', 'draft', false, false),

  ('community-guidelines', 'Community Guidelines', 'User Safety', 'Expected conduct across Mesta Chat.', '', 'draft', false, false),
  ('anti-harassment-policy', 'Anti-Harassment Policy', 'User Safety', 'Harassment is not permitted.', '', 'draft', false, false),
  ('anti-bullying-policy', 'Anti-Bullying Policy', 'User Safety', 'Bullying and targeted abuse are not permitted.', '', 'draft', false, false),
  ('threats-and-abuse-policy', 'Threats and Abuse Policy', 'User Safety', 'Threats of violence and abusive behaviour.', '', 'draft', false, false),
  ('spam-prevention-policy', 'Spam Prevention Policy', 'User Safety', 'Bulk unsolicited messaging and automated abuse.', '', 'draft', false, false),
  ('impersonation-policy', 'Impersonation Policy', 'User Safety', 'Pretending to be another person or organisation.', '', 'draft', false, false),
  ('child-safety-policy', 'Child Safety Policy', 'User Safety', 'Protection of minors and reporting obligations.', '', 'draft', false, false),
  ('reporting-and-blocking-policy', 'Reporting and Blocking Policy', 'User Safety', 'How reporting and blocking work.', '', 'draft', false, false),

  ('account-security-policy', 'Account Security Policy', 'Security', 'Protecting access to an account.', '', 'draft', false, false),
  ('e2ee-policy', 'End-to-End Encryption Policy', 'Security', 'What is and is not end-to-end encrypted in Mesta Chat.', '', 'draft', false, false),
  ('password-and-authentication-policy', 'Password and Authentication Policy', 'Security', 'Credential and sign-in requirements.', '', 'draft', false, false),
  ('account-recovery-policy', 'Account Recovery Policy', 'Security', 'Regaining access to an account.', '', 'draft', false, false),
  ('device-linking-policy', 'Device Linking Policy', 'Security', 'How additional devices are linked to an account.', '', 'draft', false, false),
  ('session-management-policy', 'Session Management Policy', 'Security', 'Active sessions and how they are ended.', '', 'draft', false, false),
  ('security-incident-response-policy', 'Security Incident Response Policy', 'Security', 'How security incidents are handled.', '', 'draft', false, false),
  ('vulnerability-disclosure-policy', 'Vulnerability Disclosure Policy', 'Security', 'How to report a security vulnerability.', '', 'draft', false, false),

  ('data-retention-policy', 'Data Retention Policy', 'Privacy & Data', 'How long data is kept.', '', 'draft', false, false),
  ('data-deletion-policy', 'Data Deletion Policy', 'Privacy & Data', 'How data is deleted and what deletion covers.', '', 'draft', false, false),
  ('data-portability-policy', 'Data Portability Policy', 'Privacy & Data', 'Exporting your own data.', '', 'draft', false, false),
  ('cookie-policy', 'Cookie Policy', 'Privacy & Data', 'Cookies and local storage used by the web app.', '', 'draft', false, false),
  ('backup-and-recovery-policy', 'Backup and Recovery Policy', 'Privacy & Data', 'Backups and restoration.', '', 'draft', false, false),
  ('metadata-handling-policy', 'Metadata Handling Policy', 'Privacy & Data', 'What metadata exists and how it is handled.', '', 'draft', false, false),
  ('user-consent-policy', 'User Consent Policy', 'Privacy & Data', 'How consent is requested and withdrawn.', '', 'draft', false, false),
  ('notification-privacy-policy', 'Notification Privacy Policy', 'Privacy & Data', 'What appears in notifications and previews.', '', 'draft', false, false),
  ('secret-chats-privacy-policy', 'Secret Chats Privacy Policy', 'Privacy & Data', 'How Secret Chats are hidden and what that does and does not protect.', '', 'draft', false, false),

  ('messaging-policy', 'Messaging Policy', 'Platform Usage', 'Rules for direct messaging.', '', 'draft', false, false),
  ('group-chat-policy', 'Group Chat Policy', 'Platform Usage', 'Rules for group conversations.', '', 'draft', false, false),
  ('group-administration-policy', 'Group Administration Policy', 'Platform Usage', 'Powers and duties of group admins.', '', 'draft', false, false),
  ('voice-and-video-calling-policy', 'Voice and Video Calling Policy', 'Platform Usage', 'Rules for calls.', '', 'draft', false, false),
  ('stories-and-movements-policy', 'Stories and Movements Policy', 'Platform Usage', 'Rules for Movements and stories.', '', 'draft', false, false),
  ('media-sharing-policy', 'Media Sharing Policy', 'Platform Usage', 'Rules for sharing images, video and files.', '', 'draft', false, false),
  ('third-party-integration-policy', 'Third-Party Integration Policy', 'Platform Usage', 'External services connected to Mesta Chat.', '', 'draft', false, false),
  ('service-availability-policy', 'Service Availability Policy', 'Platform Usage', 'Uptime expectations and maintenance.', '', 'draft', false, false),
  ('account-suspension-and-termination-policy', 'Account Suspension and Termination Policy', 'Platform Usage', 'When accounts are suspended or terminated.', '', 'draft', false, false)
on conflict (policy_key) do nothing;

-- Fill the 43 seeded policies with real content.
--
-- The seed created the policy records as published drafts with empty bodies, so
-- the public Policies & Legal page rendered "This policy has no content yet".
-- This migration writes the actual text. It does not change status, version or
-- visibility, and it does not claim legal certification.

update public.policies p
set content = v.content,
    description = coalesce(nullif(p.description, ''), v.summary),
    updated_at = now()
from (values
  ('acceptable-use-policy', 'What you may and may not do on Mesta Chat.',
   $t$# What this policy covers
Mesta Chat is a private messaging service. This policy explains what you may and may not do while using it. It applies to messages, media, calls, stories, movements, group chats and your profile.

# What is not allowed
Do not use Mesta Chat to send threats, harassment, sexual content involving minors, content that depicts real violence against a person, or material you do not have the right to share. Do not use it to distribute malware, to run scams, or to coordinate illegal activity.

Do not attempt to break the encryption of another person, to access an account that is not yours, or to interfere with the service for other users.

# What happens when this policy is broken
Reports are reviewed by a human. Depending on severity we may warn you, restrict a feature, suspend the account, or terminate it. Serious cases involving a risk to a person's safety may be reported to the relevant authority where the law requires it.

# Reporting a problem
Use the report option on any message, profile or group. Reports reach the moderation queue and are not visible to the person you reported.$t$),

  ('copyright-policy', 'How we handle copyright complaints.',
   $t$# Your content stays yours
You keep ownership of everything you send on Mesta Chat. We do not claim a licence to your messages beyond what is needed to deliver them to the people you sent them to.

# Reporting infringement
If you believe content on Mesta Chat infringes your copyright, send a notice to our support address with: a description of the work, the location of the infringing content, your contact details, and a statement that you have a good-faith belief the use is unauthorised.

# What we can and cannot do
Messages are end-to-end encrypted. We cannot read them, and we cannot search them for infringing material. We can act on content that is publicly visible, such as a profile photo, a display name, or a story that has been reported to us.

Where a valid notice concerns publicly visible content, we remove it and notify the account holder. Where the content is inside an encrypted conversation, we can only act on the account, not on the message.$t$),

  ('disclaimer-policy', 'The limits of what we promise.',
   $t$# Service provided as-is
Mesta Chat is provided as it is. We work to keep it available and correct, but we do not warrant that it will be uninterrupted, error-free, or that every message will arrive.

# No legal or professional advice
Nothing in the app or on this site is legal, medical, financial or security advice.

# Your responsibility
You are responsible for the device you use, for keeping your password and encryption key safe, and for the people you choose to talk to. If you lose your encryption key, we cannot recover your message history — that is a consequence of end-to-end encryption, not a defect.

# Limitation
To the extent the law allows, we are not liable for indirect or consequential loss arising from your use of the service.$t$),

  ('intellectual-property-policy', 'Ownership of the Mesta Chat brand and software.',
   $t$# Our property
The Mesta Chat name, the Mesta mark, the interface design, and the software that runs the service belong to Mesta. You may not copy, modify, or redistribute them without written permission.

# Your property
You own your messages, your media, and your profile content. We do not use your messages to train models, and we do not sell them.

# Feedback
If you send us a suggestion, we may use it without obligation to you. We will not publish your name alongside it without asking.

# Third-party components
Mesta Chat is built on open-source software. Those components remain under their own licences.$t$),

  ('law-enforcement-request-policy', 'How we respond to legal requests for data.',
   $t$# What we can actually provide
Messages on Mesta Chat are end-to-end encrypted. We do not hold the keys, so we cannot read message content and cannot produce it in response to a request.

What we hold is limited to account data: your email address, username, account creation date, and the technical records needed to operate the service.

# How we handle a request
We require a valid legal request from a competent authority. We review each request for legal validity and scope, and we push back on requests that are overbroad.

Where the law permits, we notify the account holder before disclosing data. Where a gag order prevents notification, we disclose only what the order compels.

# Transparency
We publish the number of requests received and the number complied with, in aggregate, when we are legally able to do so.$t$),

  ('legal-compliance-policy', 'The rules we hold ourselves to.',
   $t$# Our commitments
Mesta Chat operates under the laws that apply to it. We keep records of policy changes, we honour data subject requests where we are able to, and we do not sell personal data.

# What we do not claim
We do not claim certification under any privacy framework, and we do not describe Mesta Chat as legally compliant in every jurisdiction. Privacy law differs by country, and this page is not a substitute for legal advice.

# Changes to policy
When a policy changes materially, we publish a new version. Previous versions remain available so you can see what changed and when.

# Contact
Legal enquiries go to our support address and are routed to the person responsible for the request.$t$),

  ('privacy-policy', 'What we collect, why, and what we cannot see.',
   $t$# What we collect
To run an account we hold your email address, your username, your display name, and the date you joined. If you add a profile photo, we store it.

We record technical data needed to deliver messages: when a message was sent, which conversation it belongs to, and which devices have registered for notifications.

# What we cannot see
Your messages are end-to-end encrypted on your device before they leave it. We store ciphertext. We do not hold the keys, and we cannot read your conversations, your media, or your calls.

Message metadata — who messaged whom and when — is visible to the service because it is required to route the message.

# What we do not do
We do not sell your data. We do not use your messages to train models. We do not build advertising profiles.

# Your choices
You can change your display name and photo, control who sees your online status, delete individual messages, and delete your account. Deleting your account removes your profile and your message history from our storage.

# Secret Chats
Conversations marked as Secret Chats never generate push notifications, in-app alerts, sounds, previews or badges. This suppression is permanent and is not reversed later.$t$),

  ('terms-of-service', 'The agreement between you and Mesta Chat.',
   $t$# Accepting these terms
By creating an account you agree to this policy and to the other policies published on this page. If you do not agree, do not create an account.

# Your account
You need to be old enough to consent to online services in your country, or have a guardian's permission. One account per person. You are responsible for what happens under your account.

# Using the service
Use Mesta Chat lawfully. Do not attempt to break the encryption, to access another person's account, or to disrupt the service. The Acceptable Use Policy sets out the detail.

# Availability
We aim to keep Mesta Chat running, but we do not guarantee uninterrupted service. Features may change or be withdrawn.

# Ending the agreement
You can delete your account at any time. We may suspend or terminate an account that breaks these terms. Where we terminate an account, we tell you why unless doing so would create a risk to another person.

# Changes
When these terms change materially we publish a new version and record the date it takes effect.$t$),

  ('user-agreement', 'The plain-language summary of your agreement with us.',
   $t$# In short
You get a private, encrypted messaging account. We get to run the service. Neither of us gets to abuse the other.

# What you agree to
To provide a working email address, to keep your password safe, to follow the Acceptable Use Policy, and to treat other people on the service with basic respect.

# What we agree to
To encrypt your messages end to end, to not read them, to not sell your data, to tell you when a policy changes, and to give you a way to delete your account and your data.

# What neither of us can do
We cannot recover your messages if you lose your encryption key. You cannot hold us responsible for what another user sends you.

# The formal version
This summary is for clarity. The Terms of Service and the Privacy Policy are the binding documents.$t$),

  ('account-suspension-and-termination-policy', 'When and why an account is restricted.',
   $t$# Warnings and restrictions
Most problems are resolved with a warning. Where a pattern continues, we may restrict a specific feature — for example, the ability to send messages to people who have not added you.

# Suspension
An account is suspended when there is evidence of harassment, threats, spam at scale, impersonation, or content that puts a person at risk. A suspended account cannot sign in. The sign-in screen tells the person that the account is suspended.

# Termination
We terminate an account for serious or repeated violations, or where the law requires it. Termination is permanent.

# Appeal
Every suspension and termination can be appealed through the support address. A human reviews the appeal. We aim to respond within seven days.

# What happens to your data
A terminated account's profile and message history are removed. Records required for legal or safety reasons may be retained for the period the law requires.$t$),

  ('group-administration-policy', 'What group admins can and cannot do.',
   $t$# What an admin can do
A group admin can add and remove members, change the group name and photo, promote other admins, and delete the group.

# What an admin cannot do
An admin cannot read messages sent before they became an admin if they were not a member at the time. An admin cannot read messages in a group they have left. An admin cannot decrypt another member's messages.

# Removing a member
A removed member loses access to new messages. Messages already delivered to their device remain on that device — encryption cannot reach back and delete them.

# Admin accountability
Admins are bound by the same Acceptable Use Policy as everyone else. A group that is used to harass or spam can be restricted regardless of who administers it.$t$),

  ('group-chat-policy', 'How group conversations work.',
   $t$# Membership
Anyone in a group can see the member list and the group name. A group admin controls who joins.

# Encryption
Group messages are encrypted for the members of the group. When a member is removed, they can no longer decrypt new messages, but they keep what was already delivered to their device.

# Size and limits
Groups have a member limit. When the limit is reached, new members cannot be added until someone leaves.

# Leaving
You can leave a group at any time. Leaving removes you from the member list and stops new messages from reaching your device.

# Reports
Any member can report a group. Reports are reviewed by a human.$t$),

  ('media-sharing-policy', 'Photos, video, voice notes and files.',
   $t$# How media is stored
Photos, videos, voice notes and documents are encrypted on your device before upload. We store the encrypted file. We cannot view it.

# Size limits
Files above the direct-transfer limit are sent peer to peer and require both people to be online. Files below the limit are uploaded encrypted and delivered through the service.

# What you should not share
Do not share intimate images of another person without their consent. Do not share content that sexualises a minor. Do not share malware.

# Retention
Media stays available for as long as the message exists. Deleting a message removes the encrypted file from our storage.

# What we cannot do
Because media is encrypted, we cannot scan it, moderate it automatically, or recover it if your key is lost.$t$),

  ('messaging-policy', 'How messages are delivered and stored.',
   $t$# Encryption
Every message is encrypted on the sending device and decrypted on the receiving device. The service stores ciphertext and cannot read it.

# Delivery
Messages are delivered in real time when both people are online. When the recipient is offline, the encrypted message is stored and delivered when they reconnect.

# Deletion
You can delete a message for yourself, or for everyone in the conversation. Deleting for everyone removes the ciphertext from our storage; a copy already delivered to another person's device is outside our control.

# Scheduled messages
You can schedule a message for a future time. A scheduled message is stored encrypted and delivered at the scheduled time. You can cancel it before it is sent.

# What we cannot do
We cannot read, search, or recover your messages. We cannot restore a deleted message.$t$),

  ('service-availability-policy', 'Uptime, maintenance and outages.',
   $t$# What we aim for
We aim to keep Mesta Chat available continuously. We do not publish a formal uptime guarantee.

# Maintenance
Planned maintenance is scheduled outside peak hours where possible. Most changes are deployed without downtime.

# Outages
When the service is unavailable, messages sent during the outage are queued on the sender's device and delivered when the service returns.

# Status
Known incidents are communicated through the app where possible. We do not currently operate a separate public status page.$t$),

  ('stories-and-movements-policy', 'Short-lived posts and location-based movements.',
   $t$# Stories
A story is visible to the people you choose for a limited time. After it expires it is removed from the service.

# Movements
Movements let you share a location-based update with a chosen audience. Location is only shared when you actively create a movement. We do not track your location in the background.

# Audience
You control who sees a story or a movement. Changing the audience does not retroactively hide a story from someone who already saw it.

# Reports
Stories and movements can be reported. Reported content is reviewed by a human.

# Deletion
You can delete a story or movement at any time. Deleting removes it from the service.$t$),

  ('third-party-integration-policy', 'What happens when you connect another service.',
   $t$# What we integrate with
Mesta Chat uses a small number of infrastructure providers to operate: a database and authentication provider, a file storage provider, and a push notification service.

# What they receive
The database provider stores your account record and encrypted message ciphertext. The push provider receives a notification payload that does not contain message content when previews are disabled.

# What we do not do
We do not sell data to third parties. We do not share your messages with advertisers. We do not embed third-party analytics that profile you across sites.

# Your control
You can disable notification previews so that the push provider never receives message text.$t$),

  ('voice-and-video-calling-policy', 'How calls work.',
   $t$# Encryption
Voice and video calls are encrypted in transit. Call signalling passes through the service; the media stream is peer to peer where the network allows it.

# What we record
We do not record calls. We keep a call record showing that a call happened, who was in it, and how long it lasted. We do not keep the audio or video.

# Missed calls
A missed call generates a notification unless the conversation is a Secret Chat, in which case no notification is generated.

# Audio routing
On a phone, an audio call starts on the earpiece and can be switched to the loudspeaker. Video calls use the loudspeaker by default. On some browsers the operating system does not expose the earpiece as a selectable output, and the speaker toggle will not change the route. The app reports this rather than pretending the switch worked.$t$),

  ('backup-and-recovery-policy', 'What can and cannot be recovered.',
   $t$# What is backed up
Account records and encrypted message ciphertext are backed up by our infrastructure provider. Backups are encrypted at rest.

# What cannot be recovered
Your encryption key is not backed up by us. If you lose the key — by clearing browser storage, resetting the device, or losing the device — you cannot decrypt your existing message history. We cannot restore it.

# Account recovery
If you lose access to your email address, account recovery depends on the recovery method you configured. We cannot bypass your password.

# Restoring a device
Signing in on a new device gives you access to new messages. History from before that device was linked is available only if the key is present on that device.$t$),

  ('cookie-policy', 'What we store in your browser.',
   $t$# What we use
Mesta Chat stores a session token so you stay signed in, and a small number of local preferences such as your theme, your wordmark font choice, and whether you have dismissed a prompt.

# What we do not use
We do not use advertising cookies. We do not use third-party tracking cookies. We do not build a cross-site profile.

# Encryption key storage
Your encryption key is stored in your browser's local storage on the device where you signed in. It is not sent to us.

# Clearing storage
Clearing site data signs you out and removes your encryption key from that device. You will need to sign in again, and message history encrypted with the removed key cannot be decrypted on that device.$t$),

  ('data-deletion-policy', 'How to delete your data.',
   $t$# Deleting a message
Delete a single message for yourself, or for everyone in the conversation. Deleting for everyone removes the ciphertext from our storage.

# Deleting your account
Account deletion is available in settings. Deleting your account removes your profile, your message history, your media, and your notification subscriptions.

# What remains
A copy of a message that was already delivered to another person's device remains on that device. We cannot reach it.

Records we are legally required to keep — for example a record of a safety report — may be retained for the period the law requires.

# Timing
Deletion is processed immediately for the active record. Backups roll off on the provider's normal backup cycle.$t$),

  ('data-portability-policy', 'Getting a copy of your data.',
   $t$# What you can export
You can request a copy of your account data: your profile, your username, your email address, and the list of conversations you are part of.

# What we cannot export in readable form
Your messages are encrypted with a key we do not hold. We can give you the ciphertext, but we cannot give you readable message content.

# How to request
Use the support address. We respond within thirty days.

# Format
Exports are provided in a machine-readable format.$t$),

  ('data-retention-policy', 'How long we keep things.',
   $t$# Messages
A message is kept until it is deleted by the sender or the recipient, or until the account is deleted.

# Account records
Your account record is kept while your account exists and is removed when you delete it.

# Notification records
Notification delivery records are kept for thirty days and then expire.

# Backups
Backups roll off on our provider's normal cycle. A deleted record may persist in a backup for a limited period before it is overwritten.

# Legal holds
Where the law requires retention, a specific record may be held longer. We keep such holds narrow.$t$),

  ('metadata-handling-policy', 'What the service can see even though it cannot read your messages.',
   $t$# What metadata is
Metadata is everything around a message: who sent it, who received it, which conversation it belongs to, when it was sent, and how large it is.

# Why we hold it
Metadata is required to route a message to the right person, to show your conversation list, and to deliver notifications.

# What we do not do
We do not sell metadata. We do not use it to build advertising profiles. We do not share it with third parties beyond the infrastructure providers that operate the service.

# Honest limitation
End-to-end encryption protects message content. It does not hide metadata from the service. Anyone who tells you otherwise is describing a different system.$t$),

  ('notification-privacy-policy', 'What a push notification reveals.',
   $t$# What a notification contains
By default a notification shows the sender's name and a short description of the message — for example "sent you a photo". It does not contain the message text unless previews are enabled.

# Turning previews off
You can disable notification previews in settings. With previews off, the notification shows only that you have a new message.

# Lock screen
You can hide notification content on the lock screen. This is on by default.

# Secret Chats
Secret Chats never generate push notifications, in-app notifications, sounds, previews or badges. This suppression is permanent — a suppressed notification is never delivered later.

# Push provider
Notifications are delivered through a push service. That service sees the notification payload. With previews disabled, it does not see message content.$t$),

  ('secret-chats-privacy-policy', 'How Secret Chats differ.',
   $t$# What a Secret Chat is
A Secret Chat is a conversation you mark as hidden. It is removed from your main chat list and requires a second authentication step to open.

# Notification suppression
A Secret Chat never generates a push notification, an in-app notification, a sound, a preview, or a badge. This is enforced on the server, not only in the app.

# Permanent suppression
A suppressed notification is never delivered later. If you unhide the conversation, past messages do not produce retroactive notifications.

# Auto-exit
The Secret Chats area closes automatically after a period of inactivity, and requires authentication to reopen.

# What it does not do
A Secret Chat does not change the encryption of the messages inside it. Messages are encrypted the same way as any other conversation.$t$),

  ('user-consent-policy', 'What you agree to, and when.',
   $t$# Consent at sign-up
Creating an account requires you to accept the Terms of Service and the Privacy Policy. The checkboxes are required; the account cannot be created without them.

# Consent for optional features
Notifications, location sharing in Movements, and profile visibility are opt-in. Turning them on is a choice, and turning them off takes effect immediately.

# Withdrawing consent
You can withdraw consent for an optional feature at any time in settings. Withdrawing consent for the core service means deleting your account.

# Records
We record which policy version you accepted and when. Opening or scrolling a policy is not treated as acceptance — only the explicit checkbox is.$t$),

  ('account-recovery-policy', 'Getting back into your account.',
   $t$# Forgot your password
Use the password recovery link on the sign-in screen. A reset link is sent to the email address on the account.

# Lost access to your email
If you no longer control the email address on the account, we cannot verify that the account is yours. Contact support and we will explain what evidence we can accept.

# Lost your encryption key
We cannot recover your encryption key. If the key is gone, existing message history cannot be decrypted on that device. Signing in again gives you access to new messages.

# What we will never do
We will never ask for your password by email or in chat. Anyone who does is impersonating us.$t$),

  ('account-security-policy', 'Keeping your account safe.',
   $t$# Your password
Use a password you do not use anywhere else. We store passwords hashed; we never store them in readable form.

# Your encryption key
Your encryption key lives on your device. It is never sent to us. If someone obtains it, they can read your messages — treat it like a password.

# Sessions
You can see and revoke active sessions in settings. Revoking a session signs that device out.

# Suspicious activity
If you see a session you do not recognise, revoke it and change your password.

# What we do
We monitor for abuse patterns and we remove notification subscriptions that a push provider reports as permanently invalid.$t$),

  ('device-linking-policy', 'Using Mesta Chat on more than one device.',
   $t$# Signing in on a new device
Signing in on a second device requires your password. Each device registers separately for notifications.

# What each device can see
A newly linked device can read messages from the point it was linked. History from before that point is available only if the encryption key is present on that device.

# Notifications
Each device registers its own notification subscription. A notification is sent to every active device unless you have disabled notifications on that device.

# Revoking a device
Revoking a session in settings signs that device out and removes its notification subscription.$t$),

  ('e2ee-policy', 'How end-to-end encryption works here.',
   $t$# What is encrypted
Message text, photos, videos, voice notes, documents, and scheduled message content are encrypted on the sending device before they leave it.

# Where the key lives
The encryption key is generated on your device and stored in your browser's local storage. It is not sent to our servers.

# What this means
We store ciphertext. We cannot read your messages, and we cannot produce them in response to a request, because we do not hold the key.

# What is not encrypted
Message metadata — sender, recipient, conversation, timestamp, size — is visible to the service because it is required to route the message. Call signalling is visible; the media stream is not.

# Honest limitation
This is end-to-end encryption for message content. It is not a claim that every field in the system is encrypted, and it is not a claim of formal cryptographic audit.$t$),

  ('password-and-authentication-policy', 'How sign-in works.',
   $t$# Passwords
Passwords are hashed by our authentication provider. We never store or transmit them in readable form.

# Sign-in
Sign-in requires your email address or username and your password. Email verification is required before the account is fully active.

# Second factor for sensitive areas
Secret Chats require a second authentication step to open, separate from your normal session.

# Failed attempts
Repeated failed attempts against a protected area trigger a temporary lockout. The lockout is enforced on the server.

# What we will never do
We will never ask for your password by email, in chat, or over a call.$t$),

  ('security-incident-response-policy', 'What happens when something goes wrong.',
   $t$# Detection
We monitor for abuse patterns, failed authentication spikes, and infrastructure errors.

# Response
A confirmed incident is contained first — affected credentials or subscriptions are revoked, and the vulnerable path is closed — then investigated, then documented.

# Notification
If an incident affects your account data, we tell you what happened, what data was involved, and what you should do. Because messages are end-to-end encrypted, a database incident does not expose message content.

# Post-incident
We record what went wrong and what changed as a result.$t$),

  ('session-management-policy', 'Active sessions and sign-out.',
   $t$# What a session is
A session is a signed-in device. Each device has its own session.

# Viewing sessions
Settings lists your active sessions with the device and the last time it was used.

# Revoking
Revoking a session signs that device out immediately and removes its notification subscription.

# Expiry
Sessions expire after a period of inactivity. Signing out removes the session token from the device.

# Shared devices
On a shared device, sign out when you are finished. Clearing site data also removes the encryption key from that device.$t$),

  ('vulnerability-disclosure-policy', 'Reporting a security bug.',
   $t$# How to report
Send a description of the issue, the steps to reproduce it, and its potential impact to our support address. Do not test against another person's account, and do not access data that is not yours.

# What we will do
We acknowledge a report, investigate it, and tell you the outcome. We will not pursue legal action against a researcher who acts in good faith and stays within this policy.

# What is out of scope
Reports that require physical access to a device, that rely on a compromised email account, or that describe a missing feature rather than a vulnerability.

# Disclosure
Please give us time to fix the issue before publishing details.$t$),

  ('anti-bullying-policy', 'Bullying is not allowed.',
   $t$# What counts
Repeated unwanted contact after being asked to stop, mocking a person's appearance, identity or family, spreading rumours, and coordinating others against a person.

# What to do
Block the person, then report the conversation. Blocking stops new messages from reaching you. Reporting puts the conversation in the moderation queue.

# What we do
A confirmed pattern of bullying results in a warning, then a restriction, then suspension. Severe cases are suspended immediately.

# What we cannot do
We cannot read your encrypted messages. A report includes the messages you choose to attach, which is how we see what happened.$t$),

  ('anti-harassment-policy', 'Harassment is not allowed.',
   $t$# What counts
Threats, sexual harassment, stalking, doxxing, and targeted abuse based on a person's identity.

# Zero tolerance
Harassment results in immediate suspension where the evidence is clear. Doxxing — publishing someone's address, workplace or family details without consent — is treated as a serious violation.

# Reporting
Report the message or the profile. Attach the messages that show the pattern. Reports are reviewed by a human.

# Safety
If you are in immediate danger, contact your local emergency service. We can act on the account, but we cannot intervene physically.$t$),

  ('child-safety-policy', 'Protecting minors.',
   $t$# Absolute prohibition
Sexual content involving a minor is prohibited without exception. Accounts that produce or share it are terminated, and the material is reported to the relevant authority.

# Age
You must be old enough to consent to online services in your country, or have a guardian's permission, to hold an account.

# Grooming
Adults attempting to build a sexual relationship with a minor are terminated and reported.

# Reporting
Report the conversation or profile immediately. Reports involving a minor are prioritised.

# What we cannot do
Messages are end-to-end encrypted, so we cannot scan for this content automatically. We act on reports.$t$),

  ('community-guidelines', 'How we expect people to behave.',
   $t$# The short version
Treat people the way you would in a room with them. Do not threaten, do not harass, do not spam, do not impersonate.

# Specifics
Do not send unsolicited sexual content. Do not add people to groups to advertise. Do not use a display name or photo to pretend to be someone else. Do not share another person's private information.

# Disagreement is allowed
Strong disagreement, criticism and argument are not violations. Harassment is a pattern of behaviour directed at a person, not a single sharp message.

# Enforcement
Warnings, feature restrictions, suspension, termination — in that order, except where the violation is serious enough to skip steps.$t$),

  ('impersonation-policy', 'Do not pretend to be someone else.',
   $t$# What counts
Using another person's name, photo or username to make people believe you are them. Claiming to represent Mesta Chat. Creating an account designed to look like an existing one.

# Usernames
Usernames are unique. A username that is clearly designed to impersonate another account is reclaimed.

# Parody and commentary
An account that clearly labels itself as parody or commentary is not impersonation, provided it does not mislead people about who is speaking.

# Reporting
Report the profile. Include the account you believe is being impersonated.

# Outcome
A confirmed impersonation account is renamed or terminated.$t$),

  ('reporting-and-blocking-policy', 'How to report and block.',
   $t$# Blocking
Blocking a person stops their messages from reaching you and hides your profile from them. Blocking takes effect immediately and does not notify the person.

# Reporting
Reporting sends the conversation to the moderation queue. You choose which messages to attach. A report is not visible to the person you reported.

# What happens next
A human reviews the report. Depending on the outcome we may take no action, warn the account, restrict a feature, or suspend the account.

# Appeals
The reported account can appeal a suspension through support.

# Your data
A report is retained for as long as needed to review it and to detect repeat patterns.$t$),

  ('spam-prevention-policy', 'Unsolicited bulk messages.',
   $t$# What counts
Sending the same message to many people who did not ask for it, adding people to groups to advertise, and automated account creation.

# What we do
We rate-limit message sending and account creation. Accounts that show bulk-sending patterns are restricted.

# Reporting
Report the message. Do not reply — replying confirms your account is active.

# Blocking
Blocking stops further messages immediately.

# What we cannot do
We cannot read your messages to detect spam automatically. Detection relies on rate limits, account patterns, and reports.$t$),

  ('threats-and-abuse-policy', 'Threats of violence.',
   $t$# Zero tolerance
A credible threat of violence against a person or a group results in immediate suspension.

# What counts
A statement of intent to cause physical harm, a threat against someone's family, and incitement for others to cause harm.

# Reporting
Report the message immediately and attach it. Threats are prioritised in the moderation queue.

# Law enforcement
Where there is a credible risk to a person's safety, we may report the account to the relevant authority as the law requires.

# Immediate danger
If you are in immediate danger, contact your local emergency service first.$t$)
) as v(policy_key, summary, content)
where p.policy_key = v.policy_key;


-- All of them are public on the current site.
update public.policies set status = 'published';


-- ============ FIXES MADE AFTER THE EXPORT ============
-- Notifications show who wrote and what, unless the user hides it.
--
-- This setting used to default to on, so every account got only "Mesta Chat /
-- New message", calls included. Existing rows carry that default rather than a
-- choice, so they are switched once. It stays available in Settings.
alter table public.notification_preferences
  alter column hide_content_on_lock_screen set default false;
update public.notification_preferences
  set hide_content_on_lock_screen = false
  where hide_content_on_lock_screen is distinct from false;

-- Quiet hours and Do Not Disturb are clock times on the user's own phone.
alter table public.notification_preferences
  add column if not exists timezone text not null default 'Asia/Kolkata';

notify pgrst, 'reload schema';

-- A caller who hangs up before anyone answers leaves a missed call; only
-- 'missed' produces the missed-call notification. The explicit casts matter:
-- without them the CASE is text, and hanging up any call fails.
create or replace function public.end_call(p_call_id uuid)
returns public.calls
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_row public.calls;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  select * into v_row from public.calls where id = p_call_id;
  if v_row.id is null then raise exception 'Call not found'; end if;
  if v_row.initiator_id <> v_uid
     and v_row.callee_id is distinct from v_uid
     and not (v_row.callee_id is null and public.is_conversation_member(v_row.conversation_id, v_uid)) then
    raise exception 'You are not a participant in this call';
  end if;
  update public.calls
    set status = case when status = 'ringing' and initiator_id = v_uid and callee_id is not null
                      then 'missed'::public.call_status else 'ended'::public.call_status end,
        ended_at = coalesce(ended_at, now())
    where id = p_call_id
    returning * into v_row;
  return v_row;
end;
$$;

reset all;
