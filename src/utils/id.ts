let counter = 0;

/** Short, stable-enough identifier for locally created records. */
export function uid(prefix = 'id'): string {
  counter += 1;
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}`;
}