import { cn } from '@/lib/utils';
import type { MovementAudience } from '@/services/movementSettings';

export interface AudienceOption {
  value: MovementAudience;
  label: string;
  hint: string;
}

const EVERYONE: AudienceOption = {
  value: 'everyone',
  label: 'Everyone',
  hint: 'Anyone you share a chat with',
};
const FAVOURITES: AudienceOption = {
  value: 'fav_friends',
  label: 'Favourite Friends',
  hint: 'Only the accounts on your Favourite Friends list',
};
const CONTACTS: AudienceOption = {
  value: 'contacts',
  label: 'Contacts',
  hint: 'People in your contacts',
};
const SELECTED: AudienceOption = {
  value: 'selected',
  label: 'Selected Contacts',
  hint: 'Only the contacts you picked',
};
const NOBODY: AudienceOption = {
  value: 'nobody',
  label: 'Only Me',
  hint: 'Nobody else can see this Movement',
};

/**
 * The choices a Movement may be published to, derived from the owner's account
 * level privacy. A restricted account setting can never be widened per
 * Movement: if the account only allows Favourite Friends, Everyone is not
 * offered at all.
 */
export function audienceOptionsFor(viewAudience: MovementAudience): AudienceOption[] {
  switch (viewAudience) {
    case 'everyone':
      return [EVERYONE, FAVOURITES];
    case 'contacts':
      return [CONTACTS, FAVOURITES];
    case 'selected':
      return [SELECTED, FAVOURITES];
    case 'fav_friends':
      return [FAVOURITES];
    default:
      return [NOBODY];
  }
}

export function defaultAudienceFor(viewAudience: MovementAudience): MovementAudience {
  return audienceOptionsFor(viewAudience)[0].value;
}

/** Keeps a stale selection from surviving a privacy change. */
export function resolveAudience(
  selected: MovementAudience | null,
  viewAudience: MovementAudience,
): MovementAudience {
  const options = audienceOptionsFor(viewAudience);
  if (selected && options.some((option) => option.value === selected)) return selected;
  return options[0].value;
}

interface Props {
  value: MovementAudience;
  options: AudienceOption[];
  onChange: (next: MovementAudience) => void;
  disabled?: boolean;
  className?: string;
}

export default function AudiencePicker({
  value,
  options,
  onChange,
  disabled,
  className,
}: Props) {
  const active = options.find((option) => option.value === value) ?? options[0];
  return (
    <div className={cn('space-y-1.5', className)}>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            disabled={disabled}
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
            className={cn(
              'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-60',
              option.value === value
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-background text-foreground hover:bg-muted',
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
      {active && <p className="text-[11px] text-muted-foreground">{active.hint}</p>}
    </div>
  );
}
