-- Location sharing reuses the existing E2EE message pipeline: the payload is
-- encrypted on the sender's device and stored in `ciphertext`, so no latitude,
-- longitude or place name ever reaches a plaintext column. Only the type label
-- is new, and `preview_text` stays a generic word so lock-screen previews and
-- notification fan-out never carry coordinates.
alter type message_type add value if not exists 'location';
