import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/db/supabase';

/**
 * Untyped handle for the privacy tables added after the generated schema types.
 * Results are cast to the interfaces in `@/types/privacy.types`.
 */
export const db = supabase as unknown as SupabaseClient;
