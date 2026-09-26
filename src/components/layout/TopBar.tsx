import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ClockIcon, MenuIcon, ShellIcon, SparklesIcon } from 'lucide-react';
import { useAi } from '../../contexts/AiContext';

interface TopBarProps {
  onOpenDrawer: () => void;
}

export function TopBar({ onOpenDrawer }: TopBarProps) {
  const { openCommandBar, isConfigured } = useAi();
  const location = useLocation();

  const [time, setTime] = useState<Date>(() => new Date());

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      setTime(new Date());
      timer = setTimeout(tick, 60_000 - Date.now() % 60_000);
    };
    timer = setTimeout(tick, 60_000 - Date.now() % 60_000);
    return () => clearTimeout(timer);
  }, []);

  const deviceTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  // Device-local time, refreshed at the next minute boundary.
  const timeFormatted = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(time);

  // Derive section title from route
  const path = location.pathname;
  const sectionTitle =
    path === '/'
      ? 'Dashboard'
      : path.startsWith('/calendar')
      ? 'Calendar'
      : path.startsWith('/boards')
      ? 'Boards'
      : path.startsWith('/notes')
      ? 'Notes'
      : path.startsWith('/bookmarks')
      ? 'Bookmarks'
      : path.startsWith('/library')
      ? 'Library'
      : path.startsWith('/settings')
      ? 'Settings'
      : 'Cove';

  return (
    <header className="sticky top-0 z-30 flex h-14 w-full shrink-0 items-center justify-between border-b border-line bg-surface/85 px-4 backdrop-blur-md transition-colors sm:px-6">
      {/* Left side: Navigation / Breadcrumb */}
      <div className="flex items-center gap-3">
        {/* Mobile drawer trigger */}
        <button
          type="button"
          onClick={onOpenDrawer}
          aria-label="Open navigation"
          className="grid h-9 w-9 place-items-center rounded-lg border border-line bg-surface text-ink-muted transition-colors hover:bg-sunken hover:text-ink lg:hidden"
        >
          <MenuIcon className="h-4 w-4" />
        </button>

        {/* Mobile brand icon */}
        <span className="flex items-center gap-2 lg:hidden">
          <ShellIcon className="h-4 w-4 text-accent" aria-hidden="true" />
          <span className="text-sm font-semibold text-ink">Cove</span>
        </span>

        {/* Desktop breadcrumb */}
        <div className="hidden items-center gap-2 lg:flex">
          <span className="text-[13px] font-medium text-ink-muted">Workspace</span>
          <span className="text-[12px] text-ink-subtle">/</span>
          <span className="text-[13px] font-semibold text-ink">{sectionTitle}</span>
        </div>
      </div>

      {/* Center: quiet device-local clock */}
      <div title={`Device time · ${deviceTimeZone}`} className="flex items-center gap-2 text-[12px] font-medium text-ink-muted">
        <ClockIcon className="h-3.5 w-3.5 text-ink-subtle" aria-hidden="true" />
        <span className="tabular-nums">
          {timeFormatted}
        </span>
      </div>

      {/* Right side: Quick AI Assistant trigger */}
      <div className="flex items-center gap-2">
        {isConfigured && (
          <button
            type="button"
            onClick={openCommandBar}
            aria-label="Open AI Assistant"
            className="flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-[12px] font-medium text-ink-muted shadow-sm transition-all duration-150 hover:border-line-strong hover:bg-surface-alt hover:text-ink"
          >
            <SparklesIcon className="h-3.5 w-3.5 text-accent" />
            <span className="hidden sm:inline">AI Assistant</span>
            <kbd className="hidden rounded border border-line bg-sunken px-1.5 py-0.5 text-[10px] font-mono text-ink-subtle sm:inline">
              Ctrl+K
            </kbd>
          </button>
        )}
      </div>
    </header>
  );
}
