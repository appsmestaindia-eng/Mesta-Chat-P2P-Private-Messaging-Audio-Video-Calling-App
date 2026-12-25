-- Transient plaintext preview for push notifications.
--
-- Mesta Chat stores only ciphertext in messages.ciphertext, so the notification
-- pipeline had no way to show real message content under Plain Text mode and
-- always fell back to "sent you a message". The sender's client now writes the
-- preview here at insert time; push-send reads it, builds the payload, and nulls
-- it in the same dispatch. It is never retained beyond that.
alter table public.messages
  add column if not exists preview_text text;

comment on column public.messages.preview_text is
  'Transient plaintext preview used only to build a push payload. Cleared by push-send immediately after dispatch.';
