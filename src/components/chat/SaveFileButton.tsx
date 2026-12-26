import { useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { saveWithStatus } from '@/lib/saveWithStatus';

interface Props {
  blob: Blob | null;
  name: string;
  mime: string;
}

/** The download button under a video or an audio file in a chat. */
export function SaveFileButton({ blob, name, mime }: Props) {
  const [percent, setPercent] = useState<number | null>(null);

  const save = async () => {
    if (!blob) return;
    setPercent(0);
    await saveWithStatus(blob, name, mime, setPercent);
    setPercent(null);
  };

  return (
    <Button
      type="button"
      size="sm"
      variant="secondary"
      className="mt-1.5 h-8 gap-1.5 px-2.5 text-xs"
      onClick={() => void save()}
      disabled={percent !== null}
    >
      {percent !== null ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <Download className="h-3.5 w-3.5" />
      )}
      {percent !== null ? `Saving ${percent}%` : 'Download'}
    </Button>
  );
}
