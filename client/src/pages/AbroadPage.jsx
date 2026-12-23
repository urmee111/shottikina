import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { apiError } from '@/api';
import { formatMoney } from '@/format';
import { useI18n } from '@/i18n';
import { SALARY_CURRENCIES } from '@/components/forensics/fields';
import WageLogTable from '@/components/WageLogTable';
import { EmptyState, ErrorAlert, Field, PageHeader, Spinner } from '@/components/shared';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';

const CURRENCIES = ['BDT', ...SALARY_CURRENCIES];
const thisMonth = () => new Date().toLocaleDateString('en-CA').slice(0, 7);

// After arrival: whether the contract was switched, each month's pay against the salary signed for, and what to do
// when pay stops or the passport is taken. The wage log is saved to the worker's account.
export default function AbroadPage() {
  const { t } = useI18n();
  const [log, setLog] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ month: thisMonth(), amount: '', currency: '', note: '' });
  const set = key => event => setForm(current => ({ ...current, [key]: event.target.value }));
  // Until the worker picks one, the currency is the one the signed salary is in.
  const currency = form.currency || log?.salaries.find(salary => salary.currency !== 'BDT')?.currency || 'BDT';

  useEffect(() => {
    let live = true;
    api.get('/wages').then(({ data }) => { if (live) setLog(data); }, failure => { if (live) setError(apiError(failure)); });
    return () => { live = false; };
  }, []);

  async function send(request) {
    setBusy(true);
    setError(null);
    try {
      setLog((await request).data);
      return true;
    } catch (failure) {
      const problem = apiError(failure);
      setError({ ...problem, message: t(`wage.error.${problem.data?.code}`, {}, problem.message) });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function save(event) {
    event.preventDefault();
    const amount = form.amount.trim();
    if (!amount) return setError({ message: t('wage.error.wageAmount') });
    const saved = await send(api.put(`/wages/${form.month}`, { amount, currency, note: form.note.trim() }));
    if (saved) setForm(current => ({ ...current, amount: '', note: '' }));
  }

  return (
    <>
      <PageHeader title={t('abroad.title')} description={t('abroad.description')} />
      <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <Card>
          <CardHeader><CardTitle role="heading" aria-level={2}>{t('wage.title')}</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">{t('wage.intro')}</p>
            {log && (log.salaries.length
              ? <p className="text-sm">{t('wage.signedFor', { salary: log.salaries.map(salary => `${formatMoney(salary.amount, salary.currency)} (#${salary.documentId})`).join(', ') })}</p>
              : <p className="rounded-md bg-gold/10 px-3 py-2 text-sm text-amber-fg">{t('wage.noSalary')} <Link className="underline underline-offset-4" to="/forensics">{t('forensics.title')}</Link></p>)}
            <form onSubmit={save} className="grid items-end gap-3 sm:grid-cols-2">
              <Field id="wage-month" label={t('wage.month')}>
                <Input id="wage-month" type="month" required min="2000-01" max={thisMonth()} value={form.month} onChange={set('month')} />
              </Field>
              <div className="grid grid-cols-[1fr_auto] items-end gap-2">
                <Field id="wage-amount" label={t('wage.paid')} hint={t('wage.zero')}>
                  <Input id="wage-amount" inputMode="decimal" autoComplete="off" value={form.amount} onChange={set('amount')} />
                </Field>
                <Field id="wage-currency" label={t('field.salary_currency')} className="self-start">
                  <NativeSelect id="wage-currency" value={currency} onChange={set('currency')}>
                    {CURRENCIES.map(code => <NativeSelectOption key={code} value={code}>{code}</NativeSelectOption>)}
                  </NativeSelect>
                </Field>
              </div>
              <Field id="wage-note" label={t('wage.note')} className="sm:col-span-2">
                <Input id="wage-note" maxLength={200} value={form.note} placeholder={t('wage.notePlaceholder')} onChange={set('note')} />
              </Field>
              <Button type="submit" disabled={busy || !log} className="justify-self-start">{busy && <Spinner />}{t('wage.save')}</Button>
            </form>
            <ErrorAlert error={error} />
            {!log && !error && <Spinner className="size-6" />}
            {log && (log.entries.length
              ? <WageLogTable log={log} busy={busy} onDelete={month => send(api.delete(`/wages/${month}`))} />
              : <EmptyState title={t('wage.empty')} />)}
            {log?.entries.length > 0 && <p className="text-sm">{t('wage.inPack')} <Link className="underline underline-offset-4" to="/evidence">{t('pack.title')}</Link></p>}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle role="heading" aria-level={2}>{t('abroad.switchTitle')}</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p>{t('abroad.switchText')}</p>
              <Link className={buttonVariants({ variant: 'outline' })} to="/forensics">{t('abroad.switchAction')}</Link>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle role="heading" aria-level={2}>{t('abroad.helpTitle')}</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p>{t('abroad.helpText')}</p>
              <Link className={buttonVariants({ variant: 'outline' })} to="/guide#after-arrival">{t('abroad.helpAction')}</Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
