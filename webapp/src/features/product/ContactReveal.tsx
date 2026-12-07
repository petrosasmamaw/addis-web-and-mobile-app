import { Copy, MapPin, Phone, Send } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { useToast } from '@/app/toast';
import { Button, buttonClass, cn } from '@/components/ui';
import { errorMessage } from '@/lib/errors';
import { formatPhone } from '@/lib/format';
import {
  useContactClickMutation,
  usePrefetchContactQuery,
  useRevealContactMutation,
  type ContactTarget,
} from './api';

/**
 * "Show contact" button that turns into an inline panel. Open to everyone, signed in or not;
 * every click is recorded for the owner's stats. The contact is loaded with the page, so the
 * click opens it instantly; if that preload failed, the click fetches it. `?contact=1` opens it.
 */
export function ContactReveal({ target }: { target: ContactTarget }) {
  const { t } = useTranslation();
  const [sp, setSp] = useSearchParams();
  const toast = useToast();
  const pre = usePrefetchContactQuery(target);
  const [reveal, revealed] = useRevealContactMutation();
  const [click] = useContactClickMutation();
  const [shown, setShown] = useState(false);
  const started = useRef(false);

  const show = () => {
    setShown(true);
    if (!pre.isError) void click(target);
  };

  // Preload failed: fetch it now (this request also counts the click).
  useEffect(() => {
    if (shown && pre.isError && revealed.isUninitialized) void reveal(target);
  }, [shown, pre.isError, revealed.isUninitialized, reveal, target]);

  useEffect(() => {
    if (sp.get('contact') !== '1' || started.current) return;
    started.current = true;
    show();
    setSp(
      (prev) => {
        const n = new URLSearchParams(prev);
        n.delete('contact');
        return n;
      },
      { replace: true },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sp, setSp]);

  const data = shown ? (revealed.data ?? pre.data) : undefined;
  const error = revealed.error;
  const isLoading = shown && !data && !error;

  if (!data)
    return (
      <div className="flex flex-col gap-2">
        <Button
          variant="accent"
          size="lg"
          className="w-full"
          loading={isLoading}
          icon={<Phone size={18} strokeWidth={1.75} />}
          onClick={show}
        >
          {t('contact.show')}
        </Button>
        {error && (
          <p role="alert" className="text-small text-danger">
            {errorMessage(error)}
          </p>
        )}
      </div>
    );

  const copy = (text: string) =>
    navigator.clipboard.writeText(text).then(
      () => toast(t('contact.copiedClipboard', 'Copied to clipboard'), 'success'),
      () => toast(t('contact.copyFailed'), 'danger'),
    );

  const handle = data.telegramUsername ? `@${data.telegramUsername.replace(/^@/, '')}` : null;

  return (
    <div
      className="flex flex-col gap-2 rounded-panel border border-line bg-surface p-3"
      aria-live="polite"
    >
      <p className="px-1 pb-1 text-label text-ink">{data.name}</p>
      <CopyRow
        icon={<Phone size={16} strokeWidth={1.75} />}
        value={formatPhone(data.phone)}
        label={t('contact.copyPhone', 'Copy phone number')}
        onCopy={() => void copy(data.phone)}
        tabular
      />
      {handle && (
        <CopyRow
          icon={<Send size={16} strokeWidth={1.75} />}
          value={handle}
          label={t('contact.copyTelegram', 'Copy Telegram username')}
          onCopy={() => void copy(handle)}
        />
      )}
      {data.address && (
        <CopyRow
          icon={<MapPin size={16} strokeWidth={1.75} />}
          value={data.address}
          label={t('contact.copyAddress', 'Copy address')}
          onCopy={() => void copy(data.address!)}
        />
      )}
      <div className="flex gap-2 pt-1">
        <a href={`tel:${data.phone}`} className={cn(buttonClass('primary', 'md'), 'flex-1')}>
          <Phone size={16} strokeWidth={1.75} aria-hidden /> {t('contact.call')}
        </a>
        {handle && (
          <a
            href={`https://t.me/${handle.slice(1)}`}
            target="_blank"
            rel="noreferrer"
            className={cn(buttonClass('secondary', 'md'), 'flex-1')}
          >
            <Send size={16} strokeWidth={1.75} aria-hidden /> {t('contact.telegram')}
          </a>
        )}
      </div>
    </div>
  );
}

/** A contact line: tap anywhere on it to copy the value. */
function CopyRow({
  icon,
  value,
  label,
  onCopy,
  tabular,
}: {
  icon: ReactNode;
  value: string;
  label: string;
  onCopy: () => void;
  tabular?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={onCopy}
      title={label}
      aria-label={`${label}: ${value}`}
      className="group flex w-full items-center gap-3 rounded-xl border border-line bg-canvas px-3 py-2.5 text-left transition-colors hover:border-ink-soft"
    >
      <span className="shrink-0 text-muted">{icon}</span>
      <span className={cn('min-w-0 flex-1 break-words text-ink', tabular && 'tabular')}>
        {value}
      </span>
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-volt-ink px-2.5 py-1 text-small font-medium text-white">
        <Copy size={14} strokeWidth={2} aria-hidden /> {t('contact.copy', 'Copy')}
      </span>
    </button>
  );
}
