import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';

interface Props {
  src: string | null;
  alt?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Full-size image popup used for group photos. */
export function ImageLightbox({ src, alt = '', open, onOpenChange }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[calc(100%-2rem)] border-none bg-transparent p-0 shadow-none md:max-w-lg">
        <DialogTitle className="sr-only">{alt || 'Photo'}</DialogTitle>
        {src && (
          <img
            src={src}
            alt={alt}
            className="max-h-[80dvh] w-full rounded-lg object-contain"
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
