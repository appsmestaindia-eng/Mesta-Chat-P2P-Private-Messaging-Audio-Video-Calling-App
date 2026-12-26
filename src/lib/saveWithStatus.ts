import { toast } from 'sonner';
import { saveLocalBlob, type SaveOutcome } from '@/lib/nativeBridge';

/** Saves a file to the device and says how it went. */
export async function saveWithStatus(
  blob: Blob,
  name: string,
  mime: string,
  onProgress?: (percent: number) => void,
): Promise<SaveOutcome> {
  let outcome: SaveOutcome;
  try {
    outcome = await saveLocalBlob(blob, name, mime, (sent, total) =>
      onProgress?.(total > 0 ? Math.round((sent / total) * 100) : 0),
    );
  } catch (err) {
    outcome = { kind: 'failed', message: err instanceof Error ? err.message : 'The download failed.' };
  }
  if (outcome.kind === 'native') toast.success(`Saved to ${outcome.location}`);
  if (outcome.kind === 'failed') toast.error(outcome.message);
  return outcome;
}
