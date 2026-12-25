import { useEffect, useRef, useState } from 'react';
import { FileUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useI18n } from '@/i18n';

// A file picker in the page's language. The browser's own one says "Choose file / No file chosen" in the
// browser's language, whatever the page is in. The real input stays (visually hidden) for forms and tests.
export function FileInput({ id, ref, className, onChange, ...props }) {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const inner = useRef(null);

  // form.reset() fires no change event, so clear the shown name with the form.
  useEffect(() => {
    const form = inner.current?.form;
    if (!form) return undefined;
    const clear = () => setName('');
    form.addEventListener('reset', clear);
    return () => form.removeEventListener('reset', clear);
  }, []);

  const attach = (node) => {
    inner.current = node;
    if (typeof ref === 'function') ref(node);
    else if (ref) ref.current = node;
  };

  return (
    <div className={cn('flex min-w-0 items-center gap-3', className)}>
      <input
        id={id} ref={attach} type="file" className="peer sr-only"
        onChange={(event) => { setName(event.target.files?.[0]?.name ?? ''); onChange?.(event); }}
        {...props}
      />
      <label
        htmlFor={id}
        className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-[9px] border border-foreground/20 bg-card px-3 text-sm font-medium transition-colors hover:bg-foreground/4 peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50"
      >
        <FileUp className="size-4" aria-hidden="true" />{t('file.choose')}
      </label>
      <span className="min-w-0 truncate text-sm text-muted-foreground" aria-hidden="true">{name || t('file.none')}</span>
    </div>
  );
}
