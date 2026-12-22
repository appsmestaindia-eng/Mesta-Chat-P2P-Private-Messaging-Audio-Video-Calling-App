import { useEffect, useState, type ReactNode } from 'react';
import { Accessibility, Info, MessageSquare } from 'lucide-react';
import { Switch } from '@/components/ui/switch';

function useStoredToggle(key: string, initial: boolean) {
  const [value, setValue] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? initial : raw === 'true';
    } catch {
      return initial;
    }
  });

  const update = (next: boolean) => {
    setValue(next);
    try {
      localStorage.setItem(key, String(next));
    } catch {
      // Storage can be unavailable in private mode.
    }
  };

  return [value, update] as const;
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="mt-7">
      <h2 className="font-serif text-xl font-bold">{title}</h2>
      {description && (
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</p>
      )}
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

function Row({
  icon,
  title,
  description,
  checked,
  onChange,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-border bg-card p-4">
      <span className="mt-0.5 shrink-0 text-muted-foreground">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="font-serif text-base font-bold">{title}</p>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</p>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} aria-label={title} />
    </div>
  );
}

export function AdvancedSettings() {
  const [enterToSend, setEnterToSend] = useStoredToggle('mesta:enter-to-send', true);
  const [reduceMotion, setReduceMotion] = useStoredToggle('mesta:reduce-motion', false);
  const [highContrast, setHighContrast] = useStoredToggle('mesta:high-contrast', false);

  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', reduceMotion);
  }, [reduceMotion]);

  useEffect(() => {
    document.documentElement.classList.toggle('high-contrast', highContrast);
  }, [highContrast]);

  return (
    <>
      <Section title="Chats" description="How the composer behaves while you write.">
        <Row
          icon={<MessageSquare className="h-4 w-4" />}
          title="Send with Enter"
          description="Press Enter to send. Shift and Enter starts a new line."
          checked={enterToSend}
          onChange={setEnterToSend}
        />
      </Section>

      <Section title="Accessibility" description="Adjust the interface to how you read it.">
        <Row
          icon={<Accessibility className="h-4 w-4" />}
          title="Reduce motion"
          description="Turns off transitions and animations across the app."
          checked={reduceMotion}
          onChange={setReduceMotion}
        />
        <Row
          icon={<Accessibility className="h-4 w-4" />}
          title="High contrast"
          description="Strengthens borders and secondary text for easier reading."
          checked={highContrast}
          onChange={setHighContrast}
        />
      </Section>

      <Section title="About" description="What you are running.">
        <div className="rounded-lg border border-border bg-card p-4">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 shrink-0 text-muted-foreground">
              <Info className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-serif text-base font-bold">MestaChat</p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                An Mesta Company. Messages and calls are end-to-end encrypted, and the server never
                holds your plaintext.
              </p>
            </div>
          </div>
        </div>
      </Section>
    </>
  );
}
