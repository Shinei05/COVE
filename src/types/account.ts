export type ThemeId = 'harbor' | 'sand' | 'sage' | 'midnight' | 'plum' | 'deepsea';

export type ThemeMode = 'light' | 'dark';

export interface ThemeOption {
  id: ThemeId;
  name: string;
  mode: ThemeMode;
  description: string;
  swatch: {
    canvas: string;
    surface: string;
    border: string;
    accent: string;
    ink: string;
  };
}

export interface User {
  id: string;
  name: string;
  email: string;
  avatarInitials: string; // derived on the frontend from name
  timeZone: string;
  weekStartsOn: 0 | 1;
  /** New accounts see the guided onboarding once. */
  onboarded: boolean;
  emailVerified: boolean;
  emailVerifiedAt?: string | null;
}