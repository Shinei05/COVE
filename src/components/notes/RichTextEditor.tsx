import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BoldIcon,
  ItalicIcon,
  ListIcon,
  ListOrderedIcon,
  QuoteIcon,
  RemoveFormattingIcon,
  UnderlineIcon } from
'lucide-react';
import { cn } from '../../utils/cn';
import { escapeHtml, sanitizeHtml } from '../../utils/sanitizeHtml';

export interface RichTextEditorProps {
  /** Changes when a different note is loaded, so the DOM can be reset safely. */
  noteId: string;
  html: string;
  onChange: (html: string) => void;
}

type Command =
{kind: 'inline';command: 'bold' | 'italic' | 'underline';icon: typeof BoldIcon;label: string;} |
{kind: 'block';block: string;label: string;text: string;} |
{kind: 'list';command: 'insertUnorderedList' | 'insertOrderedList';icon: typeof ListIcon;label: string;} |
{kind: 'clear';label: string;};

const COMMANDS: Command[] = [
{ kind: 'inline', command: 'bold', icon: BoldIcon, label: 'Bold' },
{ kind: 'inline', command: 'italic', icon: ItalicIcon, label: 'Italic' },
{ kind: 'inline', command: 'underline', icon: UnderlineIcon, label: 'Underline' },
{ kind: 'block', block: 'h2', label: 'Heading', text: 'H2' },
{ kind: 'block', block: 'h3', label: 'Subheading', text: 'H3' },
{ kind: 'block', block: 'p', label: 'Body text', text: 'Body' },
{ kind: 'list', command: 'insertUnorderedList', icon: ListIcon, label: 'Bulleted list' },
{ kind: 'list', command: 'insertOrderedList', icon: ListOrderedIcon, label: 'Numbered list' },
{ kind: 'block', block: 'blockquote', label: 'Quote', text: '' },
{ kind: 'clear', label: 'Clear formatting' }];


const buttonClasses =
'grid h-8 min-w-8 place-items-center rounded-md border border-transparent px-1.5 text-[12px] font-semibold text-ink-muted transition-colors duration-150 ease-out hover:bg-sunken hover:text-ink';

export function RichTextEditor({ noteId, html, onChange }: RichTextEditorProps) {
  const editor = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const safe = sanitizeHtml(html);
    if (editor.current && editor.current.innerHTML !== safe) {
      editor.current.innerHTML = safe;
    }
  }, [noteId, html]);

  const syncActive = useCallback(() => {
    if (!document.queryCommandState) return;
    try {
      setActive({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
        insertUnorderedList: document.queryCommandState('insertUnorderedList'),
        insertOrderedList: document.queryCommandState('insertOrderedList')
      });
    } catch {

      /* queryCommandState can throw when there is no selection */}
  }, []);

  const run = (fn: () => void) => {
    editor.current?.focus();
    fn();
    syncActive();
    if (editor.current) onChange(sanitizeHtml(editor.current.innerHTML));
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-0.5 border-b border-line bg-surface px-2 py-1.5">
        {COMMANDS.map((command) => {
          if (command.kind === 'inline' || command.kind === 'list') {
            const Icon = command.icon;
            return (
              <button
                key={command.command}
                type="button"
                aria-label={command.label}
                aria-pressed={Boolean(active[command.command])}
                title={command.label}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => run(() => document.execCommand(command.command))}
                className={cn(buttonClasses, active[command.command] && 'bg-accent-soft text-accent')}>
                
                <Icon className="h-3.5 w-3.5" />
              </button>);

          }
          if (command.kind === 'block') {
            return (
              <button
                key={command.block}
                type="button"
                aria-label={command.label}
                title={command.label}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => run(() => document.execCommand('formatBlock', false, command.block))}
                className={buttonClasses}>
                
                {command.text || <QuoteIcon className="h-3.5 w-3.5" />}
              </button>);

          }
          return (
            <button
              key="clear"
              type="button"
              aria-label={command.label}
              title={command.label}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => run(() => document.execCommand('removeFormat'))}
              className={cn(buttonClasses, 'ml-auto')}>
              
              <RemoveFormattingIcon className="h-3.5 w-3.5" />
            </button>);

        })}
      </div>

      <div
        ref={editor}
        role="textbox"
        aria-multiline="true"
        aria-label="Note content"
        contentEditable
        suppressContentEditableWarning
        data-placeholder="Start writing, or paste in something you already have — formatting comes with it."
        className="cove-rte min-h-[22rem] flex-1 overflow-y-auto px-5 py-5 outline-none lg:min-h-0"
        onInput={(e) => onChange(sanitizeHtml((e.target as HTMLDivElement).innerHTML))}
        onPaste={(e) => {
          e.preventDefault();
          const html = e.clipboardData.getData('text/html');
          const safe = html ? sanitizeHtml(html) : escapeHtml(e.clipboardData.getData('text/plain')).replace(/\r?\n/g, '<br>');
          document.execCommand('insertHTML', false, safe);
          if (editor.current) onChange(sanitizeHtml(editor.current.innerHTML));
        }}
        onDrop={(e) => {
          e.preventDefault();
          const html = e.dataTransfer.getData('text/html');
          const safe = html ? sanitizeHtml(html) : escapeHtml(e.dataTransfer.getData('text/plain')).replace(/\r?\n/g, '<br>');
          document.execCommand('insertHTML', false, safe);
          if (editor.current) onChange(sanitizeHtml(editor.current.innerHTML));
        }}
        onKeyUp={syncActive}
        onMouseUp={syncActive}
        onFocus={syncActive} />
      
    </div>);

}
