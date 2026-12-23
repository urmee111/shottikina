import { useI18n } from '@/i18n';
import { Tone } from '@/components/shared';

const tones = { match: 'green', switched: 'red', unclear: 'amber', not_found: 'muted' };

// The contract handed over abroad beside the paper signed in Bangladesh, row by row.
export default function ContractSwitch({ checks }) {
  const { t } = useI18n();
  return checks.map(check => (
    <section key={check.documentId}>
      <h3 className="mb-2 text-sm font-semibold">{t('switch.compare', { id: check.documentId })}</h3>
      {check.rows.length ? (
        <table className="w-full text-left text-[13px] sm:text-sm">
          <thead className="text-xs text-muted-foreground">
            <tr>{['point', 'signed', 'abroad', 'result'].map(key => <th key={key} scope="col" className="py-1 pr-2 font-medium">{t(`switch.${key}`)}</th>)}</tr>
          </thead>
          <tbody className="divide-y">
            {check.rows.map(row => (
              <tr key={row.field} className="align-top">
                <th scope="row" className="py-2 pr-2 font-normal break-words">{t(`field.${row.field}`)}</th>
                <td className="py-2 pr-2 font-medium break-words">{row.signed ? <>{row.signed} <span className="text-xs font-normal text-muted-foreground">#{row.documentId}</span></> : '—'}</td>
                <td className="py-2 pr-2 font-medium break-words">{row.abroad}</td>
                <td className="py-2"><Tone tone={tones[row.result]} className="h-auto whitespace-normal">{t(`switch.result.${row.result}`)}</Tone></td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="text-sm text-muted-foreground">{t('switch.noPoints')}</p>}
    </section>
  ));
}
