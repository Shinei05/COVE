import type { ReactNode } from 'react';

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g).filter(Boolean).map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={index} className="font-semibold text-ink">{part.slice(2, -2)}</strong>;
    if (part.startsWith('`') && part.endsWith('`')) return <code key={index} className="rounded bg-sunken px-1 py-0.5 font-mono text-[0.9em] text-ink">{part.slice(1, -1)}</code>;
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (link) {
      try {
        const url = new URL(link[2]);
        if (['https:', 'http:', 'mailto:'].includes(url.protocol)) return <a key={index} href={url.href} target="_blank" rel="noopener noreferrer" className="font-medium text-accent underline underline-offset-2">{link[1]}</a>;
      } catch { /* Display invalid links as text. */ }
    }
    return part;
  });
}

/** Small, safe Markdown view for AI answers. Text is rendered by React, never inserted as HTML. */
export function AiMessageContent({ text }: { text: string }) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index].trim();
    if (!line) { index++; continue; }
    if (line.startsWith('```')) {
      const code: string[] = [];
      index++;
      while (index < lines.length && !lines[index].trim().startsWith('```')) code.push(lines[index++]);
      if (index < lines.length) index++;
      blocks.push(<pre key={blocks.length} className="overflow-x-auto rounded-xl border border-line bg-sunken p-3 text-[12px] leading-relaxed text-ink"><code>{code.join('\n')}</code></pre>);
      continue;
    }
    const heading = /^(#{1,3})\s+(.+)$/.exec(line);
    if (heading) {
      const content = inline(heading[2]);
      blocks.push(heading[1].length === 1
        ? <h2 key={blocks.length} className="text-[17px] font-semibold text-ink">{content}</h2>
        : <h3 key={blocks.length} className="text-[14px] font-semibold text-ink">{content}</h3>);
      index++; continue;
    }
    if (/^[-*•]\s+/.test(line) || /^\d+\.\s+/.test(line)) {
      const ordered = /^\d+\.\s+/.test(line);
      const items: ReactNode[] = [];
      while (index < lines.length) {
        const item = lines[index].trim();
        if (!(ordered ? /^\d+\.\s+/.test(item) : /^[-*•]\s+/.test(item))) break;
        items.push(<li key={items.length} className="pl-0.5">{inline(item.replace(ordered ? /^\d+\.\s+/ : /^[-*•]\s+/, ''))}</li>);
        index++;
      }
      blocks.push(ordered
        ? <ol key={blocks.length} className="list-decimal space-y-1 pl-5 text-ink-muted marker:text-ink-subtle">{items}</ol>
        : <ul key={blocks.length} className="list-disc space-y-1 pl-5 text-ink-muted marker:text-accent">{items}</ul>);
      continue;
    }
    if (line.startsWith('> ')) {
      blocks.push(<blockquote key={blocks.length} className="border-l-2 border-accent/50 pl-3 text-ink-muted">{inline(line.slice(2))}</blockquote>);
      index++; continue;
    }
    const paragraph = [line];
    index++;
    while (index < lines.length && lines[index].trim() && !/^(#{1,3}\s|```|[-*•]\s|\d+\.\s|>\s)/.test(lines[index].trim())) paragraph.push(lines[index++].trim());
    blocks.push(<p key={blocks.length} className="leading-[1.7] text-ink-muted">{inline(paragraph.join(' '))}</p>);
  }
  return <div className="space-y-3 text-[13.5px]">{blocks}</div>;
}
