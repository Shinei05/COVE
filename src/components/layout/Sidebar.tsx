import { NavLink } from 'react-router-dom';
import {
  BookmarkIcon,
  CalendarIcon,
  KanbanSquareIcon,
  LayoutDashboardIcon,
  LibraryIcon,
  LogOutIcon,
  NotebookPenIcon,
  SettingsIcon,
  ShellIcon } from
'lucide-react';
import { useSession } from '../../contexts/SessionContext';
import { useToast } from '../../contexts/ToastContext';
import { useConfirm } from '../../contexts/ConfirmContext';
import { Avatar } from '../ui/Avatar';
import { cn } from '../../utils/cn';

const PRIMARY_NAV = [
{ to: '/', label: 'Dashboard', icon: LayoutDashboardIcon, end: true },
{ to: '/calendar', label: 'Calendar', icon: CalendarIcon, end: false },
{ to: '/boards', label: 'Boards', icon: KanbanSquareIcon, end: false },
{ to: '/notes', label: 'Notes', icon: NotebookPenIcon, end: false },
{ to: '/bookmarks', label: 'Bookmarks', icon: BookmarkIcon, end: false },
{ to: '/library', label: 'Library', icon: LibraryIcon, end: false }];


const linkClasses = ({ isActive }: {isActive: boolean;}) =>
cn(
  'flex items-center gap-2.5 rounded-lg border px-3 py-2 text-[13.5px] font-medium transition-colors duration-150 ease-out',
  isActive ?
  'border-line bg-surface text-ink shadow-soft' :
  'border-transparent text-ink-muted hover:bg-surface hover:text-ink'
);

export function Sidebar({ onNavigate }: {onNavigate?: () => void;}) {
  const { user, signOut } = useSession();
  const { success, error } = useToast();
  const { confirm } = useConfirm();

  const handleSignOut = async () => {
    const ok = await confirm({
      title: 'Sign Out',
      message: 'Are you sure you want to sign out of your account?',
      variant: 'danger',
      confirmLabel: 'Sign Out',
      cancelLabel: 'Cancel',
    });
    if (!ok) return;
    try {
      await signOut();
      success('Signed out', 'See you next time!');
    } catch {
      error('Not signed out', 'Some changes could not be confirmed. Review the workspace errors and retry unsaved notes before signing out.');
    }
  };

  return (
    <div className="flex h-full flex-col bg-surface-alt">
      <div className="flex items-center gap-2.5 px-5 py-5">
        <span className="grid h-9 w-9 place-items-center rounded-lg border border-accent/25 bg-accent-soft text-accent">
          <ShellIcon className="h-[18px] w-[18px]" aria-hidden="true" />
        </span>
        <div className="leading-tight">
          <p className="text-[15px] font-semibold tracking-tight text-ink">Cove</p>
          <p className="text-[11.5px] text-ink-subtle">Personal workspace</p>
        </div>
      </div>

      <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 pb-2">
        <ul className="flex flex-col gap-0.5">
          {PRIMARY_NAV.map((item) =>
          <li key={item.to}>
              <NavLink to={item.to} end={item.end} className={linkClasses} onClick={onNavigate}>
                <item.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {item.label}
              </NavLink>
            </li>
          )}
        </ul>

        <p className="px-3 pb-1.5 pt-6 text-[11px] font-semibold uppercase tracking-wide text-ink-subtle">
          Account
        </p>
        <ul>
          <li>
            <NavLink to="/settings" className={linkClasses} onClick={onNavigate}>
              <SettingsIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              Settings
            </NavLink>
          </li>
        </ul>
      </nav>

      {user &&
      <div className="border-t border-line px-3 py-3">
          <div className="flex items-center gap-2.5 rounded-lg px-2 py-1.5">
            <Avatar initials={user.avatarInitials} size="sm" />
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-[13px] font-medium text-ink">{user.name}</p>
              <p className="truncate text-[11.5px] text-ink-subtle">{user.email}</p>
            </div>
            <button
            type="button"
            onClick={handleSignOut}
            aria-label="Sign out"
            title="Sign out"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-ink-subtle transition-colors duration-150 ease-out hover:bg-sunken hover:text-ink">
            
              <LogOutIcon className="h-4 w-4" />
            </button>
          </div>
        </div>
      }
    </div>);

}
