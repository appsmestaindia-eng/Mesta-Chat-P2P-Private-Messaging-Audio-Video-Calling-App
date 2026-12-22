import { useCallback, useEffect, useState } from 'react';
import { BarChart3, HelpCircle, Loader2, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import {
  answerStoryQuestion,
  fetchStoryAnswers,
  fetchStoryPoll,
  fetchStoryPollVotes,
  fetchStoryQuestion,
  voteStoryPoll,
} from '@/services/api';
import type { StoryAnswer, StoryPoll, StoryPollVote, StoryQuestion } from '@/services/api';
import { cn } from '@/lib/utils';

interface Props {
  storyId: string;
  isOwner: boolean;
}

export default function StorySticker({ storyId, isOwner }: Props) {
  const { user } = useAuth();
  const [poll, setPoll] = useState<StoryPoll | null>(null);
  const [votes, setVotes] = useState<StoryPollVote[]>([]);
  const [question, setQuestion] = useState<StoryQuestion | null>(null);
  const [answers, setAnswers] = useState<StoryAnswer[]>([]);
  const [answerText, setAnswerText] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [nextPoll, nextQuestion] = await Promise.all([
        fetchStoryPoll(storyId),
        fetchStoryQuestion(storyId),
      ]);
      setPoll(nextPoll);
      setQuestion(nextQuestion);
      if (nextPoll) setVotes(await fetchStoryPollVotes(storyId));
      if (nextQuestion) setAnswers(await fetchStoryAnswers(storyId));
    } catch {
      /* stickers are optional; a failure must not break the viewer */
    }
  }, [storyId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!poll && !question) return null;

  const myVote = votes.find((vote) => vote.user_id === user?.id) ?? null;
  const myAnswer = answers.find((entry) => entry.user_id === user?.id) ?? null;
  const total = votes.length;

  const vote = async (index: number) => {
    if (busy) return;
    setBusy(true);
    try {
      await voteStoryPoll(storyId, index);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Your vote could not be saved.');
    } finally {
      setBusy(false);
    }
  };

  const submitAnswer = async () => {
    const text = answerText.trim();
    if (!text || busy) return;
    setBusy(true);
    try {
      await answerStoryQuestion(storyId, text);
      setAnswerText('');
      await load();
      toast.success('Answer sent to the author.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Your answer could not be sent.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      {poll && (
        <div className="rounded-lg border border-white/20 bg-black/50 p-3 backdrop-blur">
          <div className="flex items-center gap-1.5">
            <BarChart3 className="h-3.5 w-3.5 text-white/60" />
            <p className="text-[10px] font-semibold uppercase tracking-wider text-white/60">Poll</p>
          </div>
          <p className="mt-1 text-sm font-semibold text-white">{poll.question}</p>
          <div className="mt-2 space-y-1.5">
            {poll.options.map((option, index) => {
              const count = votes.filter((entry) => entry.option_index === index).length;
              const percent = total ? Math.round((count / total) * 100) : 0;
              const mine = myVote?.option_index === index;
              const showResults = isOwner || Boolean(myVote);
              return (
                <button
                  key={`${option}-${index}`}
                  type="button"
                  disabled={isOwner || Boolean(myVote) || busy}
                  onClick={() => void vote(index)}
                  className={cn(
                    'relative w-full overflow-hidden rounded-md border px-3 py-2 text-left text-sm transition-colors',
                    mine
                      ? 'border-white/70 text-white'
                      : 'border-white/25 text-white/85 hover:bg-white/10',
                    (isOwner || myVote) && 'cursor-default',
                  )}
                >
                  {showResults && (
                    <span
                      className="absolute inset-y-0 left-0 bg-white/15"
                      style={{ width: `${percent}%` }}
                      aria-hidden
                    />
                  )}
                  <span className="relative flex items-center justify-between gap-2">
                    <span className="truncate">{option}</span>
                    {showResults && (
                      <span className="shrink-0 text-xs text-white/70">{percent}%</span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[11px] text-white/50">
            {isOwner
              ? `${total} ${total === 1 ? 'vote' : 'votes'} · only you can see the results`
              : myVote
                ? 'Tap another option to change your vote'
                : 'One vote per person'}
          </p>
        </div>
      )}

      {question && (
        <div className="rounded-lg border border-white/20 bg-black/50 p-3 backdrop-blur">
          <div className="flex items-center gap-1.5">
            <HelpCircle className="h-3.5 w-3.5 text-white/60" />
            <p className="text-[10px] font-semibold uppercase tracking-wider text-white/60">Question</p>
          </div>
          <p className="mt-1 text-sm font-semibold text-white">{question.prompt}</p>

          {isOwner ? (
            <div className="mt-2 space-y-1.5">
              {answers.length === 0 ? (
                <p className="text-xs text-white/50">No answers yet.</p>
              ) : (
                answers.map((entry) => (
                  <p
                    key={entry.user_id}
                    className="rounded-md border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs text-white/85"
                  >
                    {entry.answer}
                  </p>
                ))
              )}
              <p className="text-[11px] text-white/50">
                {answers.length} {answers.length === 1 ? 'answer' : 'answers'} · only you can see these
              </p>
            </div>
          ) : myAnswer ? (
            <p className="mt-2 rounded-md border border-white/25 bg-white/10 px-2.5 py-1.5 text-xs text-white/85">
              You answered: {myAnswer.answer}
            </p>
          ) : (
            <form
              className="mt-2 flex items-center gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                void submitAnswer();
              }}
            >
              <Input
                value={answerText}
                onChange={(event) => setAnswerText(event.target.value)}
                placeholder="Type your answer…"
                maxLength={200}
                className="h-10 border-white/25 bg-white/10 text-white placeholder:text-white/50"
              />
              <Button
                type="submit"
                size="icon"
                className="h-10 w-10 shrink-0"
                disabled={!answerText.trim() || busy}
                aria-label="Send answer"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </Button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
