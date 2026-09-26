import { useEffect, useState } from 'react';
import { GlobeIcon, Loader2Icon, PlusIcon } from 'lucide-react';
import type { BookmarkGroup } from '../../types/bookmarks';
import { Panel } from '../ui/Panel';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { fetchUrlMeta, hostOf, normalizeUrl } from '../../utils/url';
import { useAsyncTask } from '../../utils/useAsyncTask';

export interface AddBookmarkFormProps {
  groups: BookmarkGroup[];
  defaultGroupId: string;
  onSave: (groupId: string, url: string, title: string, favicon: string) => Promise<unknown>;
}

const LOOKS_LIKE_URL = /\.[a-z]{2,}/i;

export function AddBookmarkForm({ groups, defaultGroupId, onSave }: AddBookmarkFormProps) {
  const [url, setUrl] = useState('');
  const task = useAsyncTask();
  const [groupId, setGroupId] = useState(defaultGroupId);
  const [title, setTitle] = useState('');
  const [autoTitle, setAutoTitle] = useState('');
  const [favicon, setFavicon] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready'>('idle');

  useEffect(() => {
    setGroupId(defaultGroupId);
  }, [defaultGroupId]);

  useEffect(() => {
    if (!LOOKS_LIKE_URL.test(url)) {
      setStatus('idle');
      setAutoTitle('');
      setFavicon('');
      return undefined;
    }
    setStatus('loading');
    let cancelled = false;
    const timer = window.setTimeout(() => {
      fetchUrlMeta(url).then((meta) => {
        if (cancelled) return;
        setAutoTitle(meta.title);
        setFavicon(meta.favicon);
        setStatus('ready');
        setTitle((current) => current ? current : meta.title);
      });
    }, 320);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [url]);

  const submit = () => {
    if (status !== 'ready') return;
    void task.run(async () => {
      await onSave(groupId, normalizeUrl(url), title.trim() || autoTitle, favicon);
      setUrl(''); setTitle(''); setAutoTitle(''); setFavicon(''); setStatus('idle');
    });
  };

  return (
    <Panel>
      <fieldset disabled={task.busy}>
      {task.error && <p role="alert" className="text-danger">{task.error}</p>}
      <h2 className="text-[14px] font-semibold text-ink">Save a link</h2>
      <p className="mt-0.5 text-[12.5px] text-ink-muted">
        Paste a URL — Cove reads the icon and a title straight away. Rename it to whatever you will
        recognise later.
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto]">
        <Field label="URL" htmlFor="bookmark-url">
          <Input
            id="bookmark-url"
            value={url}
            placeholder="https://example.com/article"
            inputMode="url"
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submit();
            }} />
          
        </Field>
        <Field label="Group" htmlFor="bookmark-group">
          <Select id="bookmark-group" value={groupId} onChange={(e) => setGroupId(e.target.value)}>
            {groups.map((group) =>
            <option key={group.id} value={group.id}>
                {group.name}
              </option>
            )}
          </Select>
        </Field>
        <div className="flex items-end">
          <Button variant="primary" onClick={submit} disabled={task.busy || status !== 'ready'} className="w-full sm:w-auto">
            <PlusIcon className="h-4 w-4" />
            Save link
          </Button>
        </div>
      </div>

      {status !== 'idle' &&
      <div className="mt-3 flex items-start gap-3 rounded-lg border border-line bg-surface-alt p-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-surface">
            {status === 'loading' ?
          <Loader2Icon className="h-4 w-4 animate-spin text-ink-subtle" aria-hidden="true" /> :
          favicon ?
          <img src={favicon} alt="" className="h-5 w-5" /> :

          <GlobeIcon className="h-4 w-4 text-ink-subtle" aria-hidden="true" />
          }
          </span>
          <div className="min-w-0 flex-1">
            {status === 'loading' ?
          <p className="py-2 text-[12.5px] text-ink-muted" role="status">
                Fetching the icon and title…
              </p> :

          <Field label="Title" htmlFor="bookmark-title" hint={`Detected: ${autoTitle}`}>
                <Input
              id="bookmark-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') submit();
              }}
              className="h-9" />
            
              </Field>
          }
            {status === 'ready' &&
          <p className="mt-1 truncate text-[11.5px] text-ink-subtle">{hostOf(url)}</p>
          }
          </div>
        </div>
      }
      </fieldset>
    </Panel>);

}
