-- Account-based E2EE: the device private key is backed up wrapped with a
-- passphrase-derived key, so an authorised browser can restore the same
-- identity. The server only ever stores ciphertext.
ALTER TABLE public.devices
  ADD COLUMN IF NOT EXISTS wrapped_private_key text,
  ADD COLUMN IF NOT EXISTS kek_salt text,
  ADD COLUMN IF NOT EXISTS kek_iv text;
