import type { ThemeOption } from '../types/account';

export const THEMES: ThemeOption[] = [
{
  id: 'harbor',
  name: 'Harbor',
  mode: 'light',
  description: 'Cool neutral greys with a steady blue accent.',
  swatch: { canvas: '#f3f5f8', surface: '#ffffff', border: '#e2e7ee', accent: '#2563c9', ink: '#131a24' }
},
{
  id: 'sand',
  name: 'Sand',
  mode: 'light',
  description: 'Warm paper tones and a terracotta accent.',
  swatch: { canvas: '#f7f3ed', surface: '#fffdfa', border: '#e7ddcf', accent: '#a9502a', ink: '#251c14' }
},
{
  id: 'sage',
  name: 'Sage',
  mode: 'light',
  description: 'Soft green neutrals for a calmer workspace.',
  swatch: { canvas: '#f1f5f2', surface: '#ffffff', border: '#dce7e0', accent: '#22765a', ink: '#10211a' }
},
{
  id: 'midnight',
  name: 'Midnight',
  mode: 'dark',
  description: 'Deep slate panels with a clear blue accent.',
  swatch: { canvas: '#0d1117', surface: '#161c25', border: '#262f3c', accent: '#5b91f5', ink: '#e9eef6' }
},
{
  id: 'plum',
  name: 'Plum',
  mode: 'dark',
  description: 'Dark violet surfaces, softer contrast at night.',
  swatch: { canvas: '#130f1a', surface: '#1c1626', border: '#2f2740', accent: '#a97cf5', ink: '#ece7f6' }
},
{
  id: 'deepsea',
  name: 'Deep Sea',
  mode: 'dark',
  description: 'Teal-tinted dark mode with a bright cove accent.',
  swatch: { canvas: '#091416', surface: '#101e21', border: '#1e353a', accent: '#38bfae', ink: '#e2efef' }
}];


export function themeById(id: string): ThemeOption {
  return THEMES.find((theme) => theme.id === id) ?? THEMES[0];
}