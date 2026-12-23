import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { apiError } from '@/api';
import { formatBdt, formatDate } from '@/format';
import { useI18n } from '@/i18n';
import { ErrorAlert } from '@/components/shared';
import { Button, buttonVariants } from '@/components/ui/button';

const ANSWERS = ['not_paid', 'paid', 'skipped'];

// "Did you end up paying?", a few days after a high-risk check the worker chose to be asked about (issue #34). Shown
// on any page until it is answered; the answers are counted, without names, on the method page.
export default function FollowUpPrompt() {
  const { t } = useI18n();
  const [due, setDue] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [answered, setAnswered] = useState(null);

  useEffect(() => {
    let live = true;
    // A missing prompt is better than an error on every page, so a failed load shows nothing.
    api.get('/scam/followups').then(({ data }) => { if (live) setDue(data.due); }).catch(() => {});
    return () => { live = false; };
  }, []);

  const [current] = due;
  async function answer(value) {
    setBusy(true);
    setError(null);
    try {
      await api.put(`/scam/followups/${current.id}`, { answer: value });
      setAnswered(value);
      setDue(rest => rest.slice(1));
    } catch (failure) {
      setError(apiError(failure));
    } finally {
      setBusy(false);
    }
  }

  if (!current && answered && answered !== 'skipped') {
    return (
      <section role="status" className="mb-6 rounded-[18px] border border-foreground/10 p-4 text-sm print:hidden">
        <p>{t(`followUp.thanks.${answered}`)}</p>
        {answered === 'paid' && (
          <div className="mt-3 flex flex-wrap gap-2">
            <Link className={buttonVariants({ size: 'sm', variant: 'outline' })} to="/risk">{t('scam.report')}</Link>
            <Link className={buttonVariants({ size: 'sm', variant: 'outline' })} to="/ask">{t('nav.ask')}</Link>
          </div>
        )}
      </section>
    );
  }
  if (!current) return null;
  return (
    <section aria-labelledby="follow-up-title" className="mb-6 rounded-[18px] border border-gold/40 bg-gold/10 p-4 text-sm print:hidden">
      <h2 id="follow-up-title" className="font-semibold">{t('followUp.question')}</h2>
      <p className="mt-1">{t('followUp.when', { date: formatDate(current.checkedAt) })}{current.feeBdt ? ` ${t('followUp.fee', { fee: formatBdt(current.feeBdt) })}` : ''}</p>
      <p className="mt-1">{t('followUp.why')}</p>
      <ErrorAlert error={error} className="mt-2 mb-0" />
      <div className="mt-3 flex flex-wrap gap-2">
        {ANSWERS.map(value => (
          <Button key={value} type="button" size="sm" variant={value === 'skipped' ? 'ghost' : 'outline'} className="min-h-9" disabled={busy} onClick={() => answer(value)}>
            {t(`followUp.answer.${value}`)}
          </Button>
        ))}
      </div>
    </section>
  );
}
