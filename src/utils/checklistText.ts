/** Remove a Markdown checkbox from an item's label; Cove renders its own checkbox. */
export function stripChecklistMarker(text: string): string {
  return text.replace(/^\s*(?:(?:[-*•]|\d+[.)])\s*)?\[[ xX]\]\s*/, '');
}

export function checklistMarkerIsChecked(text: string): boolean {
  return /^\s*(?:(?:[-*•]|\d+[.)])\s*)?\[[xX]\](?:\s|$)/.test(text);
}
