import type { User } from '../types/account';
import { LOCAL_ZONE } from './calendars';

/** The returning demo account — already onboarded, so it goes straight to the app. */
export const demoUser: User = {
  id: 'usr_alex',
  name: 'Alex Rivera',
  email: 'alex@cove.app',
  avatarInitials: 'AR',
  timeZone: LOCAL_ZONE,
  weekStartsOn: 1,
  onboarded: true,
  emailVerified: true,
};

// Legacy demo fixture only; real authentication uses the server.
export const DEMO_CREDENTIALS = { email: demoUser.email, password: 'covedemo' };

export function initialsFrom(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'C';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function nameFromEmail(email: string): string {
  const local = email.split('@')[0] ?? 'there';
  return local.
  split(/[._-]+/).
  filter(Boolean).
  map((part) => part[0].toUpperCase() + part.slice(1)).
  join(' ');
}
