import type { ChecklistItem, Note } from '../types/notes';
import { escapeHtml, sanitizeHtml } from './sanitizeHtml';
import { checklistMarkerIsChecked, stripChecklistMarker } from './checklistText';

/**
 * Extract plain text content from a Note (doc or checklist)
 */
export function extractPlainTextFromNote(note: Note): string {
  if (note.kind === 'checklist') {
    return note.items.map((i) => (i.done || checklistMarkerIsChecked(i.text) ? `[x] ` : `[ ] `) + stripChecklistMarker(i.text)).join('\n');
  }
  // Strip HTML tags and normalize whitespace
  return note.html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<\/li>/gi, '\n')
    .replace(/<\/h[1-6]>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

/**
 * Parse plain text or markdown checklist lines into ChecklistItem objects
 */
export function parseChecklistItems(text: string): ChecklistItem[] {
  const lines = text.split('\n');
  const items: ChecklistItem[] = [];

  for (const raw of lines) {
    let line = raw.trim();
    if (!line) continue;

    // Check if line was marked done or todo
    const isDone = checklistMarkerIsChecked(line);

    // Strip markdown bullets, numbered prefixes, and checkboxes
    line = stripChecklistMarker(line)
      .replace(/^[-*•]\s+/, '')
      .replace(/^\d+[.)]\s+/, '')
      .trim();

    if (line.length > 0) {
      items.push({
        id: `item_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        text: line,
        done: isDone,
      });
    }
  }

  return items;
}

/**
 * Convert basic Markdown into clean HTML compatible with Cove's RichTextEditor
 */
export function markdownToHtml(md: string): string {
  let cleaned = md.trim();
  // Strip markdown code fences if wrapped
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:html|markdown|md)?\s*/i, '').replace(/\s*```\s*$/, '');
  }

  // If already HTML (contains <p> or <ul> or <div> etc.), return sanitized version
  if (/<\/?(p|div|ul|ol|li|h[1-6]|blockquote)\b/i.test(cleaned)) {
    return sanitizeHtml(cleaned);
  }

  const lines = cleaned.split('\n');
  let html = '';
  let inList = false;
  let listType: 'ul' | 'ol' = 'ul';

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const line = rawLine.trim();

    if (!line) {
      if (inList) {
        html += listType === 'ul' ? '</ul>' : '</ol>';
        inList = false;
      }
      continue;
    }

    if (line.startsWith('### ')) {
      if (inList) { html += listType === 'ul' ? '</ul>' : '</ol>'; inList = false; }
      html += `<h3>${formatInline(line.slice(4))}</h3>`;
    } else if (line.startsWith('## ')) {
      if (inList) { html += listType === 'ul' ? '</ul>' : '</ol>'; inList = false; }
      html += `<h2>${formatInline(line.slice(3))}</h2>`;
    } else if (line.startsWith('# ')) {
      if (inList) { html += listType === 'ul' ? '</ul>' : '</ol>'; inList = false; }
      html += `<h2>${formatInline(line.slice(2))}</h2>`;
    } else if (line.startsWith('- ') || line.startsWith('* ') || line.startsWith('• ')) {
      if (!inList || listType !== 'ul') {
        if (inList) html += listType === 'ul' ? '</ul>' : '</ol>';
        html += '<ul>';
        inList = true;
        listType = 'ul';
      }
      const itemContent = line.replace(/^[-*•]\s+/, '').replace(/^\[[ xX]\]\s*/, '');
      html += `<li>${formatInline(itemContent)}</li>`;
    } else if (/^\d+\.\s/.test(line)) {
      if (!inList || listType !== 'ol') {
        if (inList) html += listType === 'ul' ? '</ul>' : '</ol>';
        html += '<ol>';
        inList = true;
        listType = 'ol';
      }
      const itemContent = line.replace(/^\d+\.\s+/, '');
      html += `<li>${formatInline(itemContent)}</li>`;
    } else if (line.startsWith('> ')) {
      if (inList) { html += listType === 'ul' ? '</ul>' : '</ol>'; inList = false; }
      html += `<blockquote>${formatInline(line.slice(2))}</blockquote>`;
    } else {
      if (inList) { html += listType === 'ul' ? '</ul>' : '</ol>'; inList = false; }
      html += `<p>${formatInline(line)}</p>`;
    }
  }

  if (inList) {
    html += listType === 'ul' ? '</ul>' : '</ol>';
  }

  return html;
}

function formatInline(str: string): string {
  return escapeHtml(str)
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
}
