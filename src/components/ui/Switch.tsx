import { cn } from '../../utils/cn';

export interface SwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  /** Hide the visible label but keep it for assistive tech. */
  hideLabel?: boolean;
  description?: string;
  disabled?: boolean;
}

export function Switch({ checked, onChange, label, hideLabel, description, disabled }: SwitchProps) {
  return (
    <div className="flex items-start gap-3">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={hideLabel ? label : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          // Track: 40×22px pill
          'relative mt-0.5 h-[22px] w-10 shrink-0 rounded-full border transition-colors duration-200 ease-out',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2',
          'disabled:cursor-not-allowed disabled:opacity-40',
          checked
            ? 'border-accent bg-accent'
            : 'border-line-strong bg-sunken hover:border-ink-muted/50'
        )}>

        {/* Thumb */}
        <span
          className={cn(
            'absolute left-0 top-1/2 h-4 w-4 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.2)]',
            'transition-transform duration-200 ease-out',
            '-translate-y-1/2',
            checked
              ? 'translate-x-[21px]'
              : 'translate-x-[3px]'
          )}
        />

      </button>

      {!hideLabel &&
        <div className="min-w-0">
          <p className="text-sm font-medium leading-snug text-ink">{label}</p>
          {description && <p className="mt-0.5 text-[12.5px] leading-snug text-ink-muted">{description}</p>}
        </div>
      }
    </div>
  );
}