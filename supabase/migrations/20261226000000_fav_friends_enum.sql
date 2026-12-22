-- A named audience for the people you share private updates with most often.
-- Kept in its own migration because a new enum value cannot be referenced in
-- the same transaction that adds it.
ALTER TYPE public.visibility_level ADD VALUE 'fav_friends';
