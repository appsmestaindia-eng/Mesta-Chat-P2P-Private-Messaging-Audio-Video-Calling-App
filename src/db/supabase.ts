import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

/**
 * Live connections must carry the sign-in from the start. One that is opened
 * while the saved session is still being read joins as an anonymous visitor.
 * The server then refuses it for good, and the screen gets no live updates
 * until it is opened again. So the first ones wait for the session.
 */
const openChannel = supabase.channel.bind(supabase);
supabase.channel = (name, params) => {
  const channel = openChannel(name, params);
  const subscribe = channel.subscribe.bind(channel);
  const unsubscribe = channel.unsubscribe.bind(channel);
  let closed = false;
  channel.subscribe = (callback, timeout) => {
    const token = supabase.realtime.accessTokenValue;
    if (token && token !== supabaseAnonKey) return subscribe(callback, timeout);
    void supabase.realtime
      .setAuth()
      .catch(() => undefined)
      .then(() => {
        if (!closed) subscribe(callback, timeout);
      });
    return channel;
  };
  channel.unsubscribe = (timeout) => {
    closed = true;
    return unsubscribe(timeout);
  };
  return channel;
};

export const MEDIA_BUCKET = 'media';
export const AVATAR_BUCKET = 'avatars';
/** Private bucket for View Once media. No read policy: signed URLs only. */
export const PEEK_BUCKET = 'peek_media';
