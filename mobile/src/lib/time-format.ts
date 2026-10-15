export function formatTime12(value: string) {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return 'Select time';
  const hour = Number(match[1]), minute = Number(match[2]);
  if (hour > 23 || minute > 59) return 'Select time';
  return `${hour % 12 || 12}:${match[2]} ${hour < 12 ? 'AM' : 'PM'}`;
}
