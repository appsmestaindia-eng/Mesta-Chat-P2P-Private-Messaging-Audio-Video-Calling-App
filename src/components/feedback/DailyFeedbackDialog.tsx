import { useEffect, useState } from 'react';
import { Loader2, MessageSquareHeart } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/contexts/AuthContext';
import {
  FEEDBACK_CATEGORIES,
  FEEDBACK_RATINGS,
  dismissFeedbackPrompt,
  isFeedbackPromptDue,
  submitFeedback,
  type FeedbackCategory,
} from '@/services/feedback';

const COMMENT_LIMIT = 2000;

interface Props {
  forceOpen?: boolean;
  onClose?: () => void;
}

export default function DailyFeedbackDialog({ forceOpen = false, onClose }: Props = {}) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [checked, setChecked] = useState(false);
  const [rating, setRating] = useState<number | null>(null);
  const [category, setCategory] = useState<FeedbackCategory>('performance');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (forceOpen) setOpen(true);
  }, [forceOpen]);

  useEffect(() => {
    if (!user || checked) return;
    let cancelled = false;
    setChecked(true);
    isFeedbackPromptDue()
      .then((due) => {
        if (!cancelled && due) setOpen(true);
      })
      .catch(() => {
        // A failed check must never block the app; the prompt simply stays closed.
      });
    return () => {
      cancelled = true;
    };
  }, [user, checked]);

  const close = () => {
    setOpen(false);
    setRating(null);
    setComment('');
    onClose?.();
  };

  const handleNotNow = async () => {
    close();
    try {
      await dismissFeedbackPrompt();
    } catch {
      // Dismissal is best-effort; the server still blocks a second submission today.
    }
  };

  const handleSubmit = async () => {
    if (rating === null || submitting) return;
    setSubmitting(true);
    try {
      await submitFeedback({ rating, category, comment });
      toast.success('Thanks for the feedback');
      close();
    } catch {
      toast.error('Could not send your feedback. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? setOpen(true) : void handleNotNow())}>
      <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
        <DialogHeader>
          <div className="mb-2 flex size-11 items-center justify-center rounded-full bg-primary/10">
            <MessageSquareHeart className="size-5 text-primary" />
          </div>
          <DialogTitle className="text-balance">How&apos;s your Mesta Chat experience today?</DialogTitle>
          <DialogDescription className="text-pretty">
            One quick question a day. Your answer goes straight to the team.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div className="flex items-center justify-between gap-1">
            {FEEDBACK_RATINGS.map((option) => {
              const active = rating === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setRating(option.value)}
                  aria-label={option.label}
                  aria-pressed={active}
                  className={`flex min-h-12 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 transition-transform duration-200 ${
                    active ? 'scale-110 bg-primary/10' : 'hover:scale-105'
                  }`}
                >
                  <span
                    className={`text-2xl transition-transform duration-200 md:text-3xl ${
                      active ? 'scale-110' : ''
                    }`}
                  >
                    {option.emoji}
                  </span>
                  <span
                    className={`text-[10px] leading-tight ${
                      active ? 'font-medium text-primary' : 'text-muted-foreground'
                    }`}
                  >
                    {option.label}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium">What is this about?</p>
            <div className="flex flex-wrap gap-2">
              {FEEDBACK_CATEGORIES.map((option) => {
                const active = category === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setCategory(option.value)}
                    aria-pressed={active}
                    className={`min-h-9 rounded-full border px-3 text-xs font-medium transition-colors ${
                      active
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border text-muted-foreground hover:bg-muted'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="feedback-comment" className="text-sm font-medium">
              Suggestions or a bug? <span className="text-muted-foreground">(optional)</span>
            </label>
            <Textarea
              id="feedback-comment"
              value={comment}
              onChange={(event) => setComment(event.target.value.slice(0, COMMENT_LIMIT))}
              placeholder="Tell us what would make Mesta Chat better…"
              rows={3}
              className="resize-none"
            />
          </div>

          <div className="flex flex-col gap-2 md:flex-row-reverse">
            <Button
              onClick={() => void handleSubmit()}
              disabled={rating === null || submitting}
              className="w-full md:w-auto"
            >
              {submitting && <Loader2 className="mr-2 size-4 animate-spin" />}
              Submit
            </Button>
            <Button
              variant="outline"
              onClick={() => void handleNotNow()}
              disabled={submitting}
              className="w-full md:w-auto"
            >
              Not now
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
