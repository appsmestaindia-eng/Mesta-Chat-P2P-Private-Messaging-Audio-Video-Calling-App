import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { Switch } from '@/components/ui/switch';
import {
  NOTIFICATION_CATEGORIES,
  fetchCategorySettings,
  saveCategorySetting,
  type CategorySetting,
  type NotificationCategory,
} from '@/services/notifications';

type ToggleKey = 'enabled' | 'sound_enabled' | 'vibration_enabled' | 'preview_enabled';

const TOGGLES: { key: ToggleKey; label: string }[] = [
  { key: 'enabled', label: 'Alerts' },
  { key: 'sound_enabled', label: 'Sound' },
  { key: 'vibration_enabled', label: 'Vibration' },
  { key: 'preview_enabled', label: 'Preview' },
];

const DEFAULTS = {
  enabled: true,
  sound_enabled: true,
  vibration_enabled: true,
  preview_enabled: true,
};

/**
 * Eleven independent notification categories.
 *
 * Each one carries its own alert, sound, vibration and preview switches, so
 * silencing Movement likes never silences a direct message.
 */
export function NotificationCategoryGrid() {
  const { user } = useAuth();
  const [rows, setRows] = useState<Record<string, CategorySetting>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const settings = await fetchCategorySettings(user.id);
      setRows(Object.fromEntries(settings.map((row) => [row.category, row])));
    } catch {
      // A missing row falls back to the defaults below.
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const valueOf = (category: NotificationCategory, key: ToggleKey): boolean => {
    const row = rows[category];
    if (!row) return DEFAULTS[key];
    return row[key];
  };

  const toggle = async (category: NotificationCategory, key: ToggleKey) => {
    if (!user) return;
    const next = !valueOf(category, key);
    const previous = rows[category];
    setRows((prev) => ({
      ...prev,
      [category]: {
        ...(previous ?? {
          user_id: user.id,
          category,
          sound_id: 'chime',
          updated_at: new Date().toISOString(),
          ...DEFAULTS,
        }),
        [key]: next,
      } as CategorySetting,
    }));
    setSaving(`${category}:${key}`);
    try {
      await saveCategorySetting(user.id, category, { [key]: next });
    } catch (error) {
      setRows((prev) => {
        const copy = { ...prev };
        if (previous) copy[category] = previous;
        else delete copy[category];
        return copy;
      });
      toast.error(error instanceof Error ? error.message : 'The setting could not be saved.');
    } finally {
      setSaving(null);
    }
  };

  return (
    <section className="rounded-xl border border-border bg-card">
      <header className="border-b border-border px-4 py-3">
        <h2 className="text-balance text-base font-bold text-foreground">Notification categories</h2>
        <p className="text-pretty text-sm text-muted-foreground">
          Each category has its own alerts, sound, vibration and preview.
        </p>
      </header>

      {loading ? (
        <div className="space-y-2 p-4">
          {[0, 1, 2].map((key) => (
            <div key={key} className="h-16 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {NOTIFICATION_CATEGORIES.map((category) => (
            <li key={category.id} className="px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">{category.label}</p>
                <p className="text-pretty text-xs text-muted-foreground">{category.description}</p>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-4">
                {TOGGLES.map((toggleDef) => {
                  const checked = valueOf(category.id, toggleDef.key);
                  const disabled =
                    saving === `${category.id}:${toggleDef.key}` ||
                    (toggleDef.key !== 'enabled' && !valueOf(category.id, 'enabled'));
                  return (
                    <label
                      key={toggleDef.key}
                      className="flex min-h-12 items-center justify-between gap-2 rounded-lg border border-border px-3"
                    >
                      <span className="truncate text-xs font-medium text-muted-foreground">
                        {toggleDef.label}
                      </span>
                      <Switch
                        checked={checked}
                        disabled={disabled}
                        onCheckedChange={() => void toggle(category.id, toggleDef.key)}
                        aria-label={`${category.label} ${toggleDef.label}`}
                      />
                    </label>
                  );
                })}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
