import { Trash2 } from 'lucide-react';
import { formatMoney, formatMonth } from '@/format';
import { useI18n } from '@/i18n';
import { Tone } from '@/components/shared';
import { Button } from '@/components/ui/button';

const tones = { paid: 'green', short: 'amber', unpaid: 'red', no_salary: 'muted' };

// Each month's pay against the salary signed for, with what the papers say is still owed.
export default function WageLogTable({ log, onDelete, busy }) {
  const { t } = useI18n();
  return (
    <div className="space-y-3">
      <table className="w-full text-left text-[13px] sm:text-sm">
        <thead className="text-xs text-muted-foreground">
          <tr>
            {['month', 'paid', 'signed', 'result'].map(key => <th key={key} scope="col" className="py-1 pr-2 font-medium">{t(`wage.${key}`)}</th>)}
            {onDelete && <th scope="col" className="py-1"><span className="sr-only">{t('wage.remove')}</span></th>}
          </tr>
        </thead>
        <tbody className="divide-y">
          {log.entries.map(entry => (
            <tr key={entry.month} className="align-top">
              <th scope="row" className="py-2 pr-2 font-normal">{formatMonth(entry.month)}{entry.note && <span className="block text-xs text-muted-foreground break-words">{entry.note}</span>}</th>
              <td className="py-2 pr-2 font-medium tabular-nums">{formatMoney(entry.amount, entry.currency)}</td>
              <td className="py-2 pr-2 tabular-nums">{entry.signed === null ? '—' : <>{formatMoney(entry.signed, entry.currency)} <span className="text-xs text-muted-foreground">#{entry.documentId}</span></>}</td>
              <td className="py-2 pr-2">
                <Tone tone={tones[entry.status]} className="h-auto whitespace-normal">{t(`wage.status.${entry.status}`)}</Tone>
                {entry.shortfall > 0 && <span className="block text-xs text-muted-foreground tabular-nums">{t('wage.short', { amount: formatMoney(entry.shortfall, entry.currency) })}</span>}
              </td>
              {onDelete && <td className="py-1 text-right">
                <Button type="button" variant="ghost" size="icon" disabled={busy} aria-label={t('wage.removeMonth', { month: formatMonth(entry.month) })} onClick={() => onDelete(entry.month)}><Trash2 /></Button>
              </td>}
            </tr>
          ))}
        </tbody>
      </table>
      {log.owed.map(({ currency, amount }) => (
        <p key={currency} className="text-sm font-semibold">{t('wage.owed', { amount: formatMoney(amount, currency) })}</p>
      ))}
    </div>
  );
}
