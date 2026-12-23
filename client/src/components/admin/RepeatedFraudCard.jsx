import { useCallback, useEffect, useState } from 'react';
import api, { apiError } from '@/api';
import { formatBdt, formatDate, formatNumber } from '@/format';
import { notify } from '@/lib/notify';
import { useI18n } from '@/i18n';
import { EmptyState, ErrorAlert, Field, Spinner, Tone } from '@/components/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const statusTone = { approved: 'red', dismissed: 'muted' };

// A wrong warning can harm a real person, so a contact warns others only after an administrator approves it with a
// reason, and only once two different accounts reported it.
function Review({ contact, onSaved, onCancel }) {
  const { t } = useI18n();
  const [status, setStatus] = useState(contact.status === 'approved' ? 'dismissed' : 'approved');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function submit(event) {
    event.preventDefault();
    if (reason.trim().length < 10) return setError({ message: t('licence.reasonShort') });
    setBusy(true);
    try {
      await api.patch(`/admin/scam-contacts/${contact.id}`, { status, reason: reason.trim() });
      notify({ variant: 'success', title: t('repeat.saved', { hint: contact.hint, status: t(`repeat.status.${status}`) }) });
      onSaved();
    } catch (failure) {
      setError(apiError(failure));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-lg border border-gold/35 bg-gold/6 p-4" aria-label={t('repeat.reviewTitle', { hint: contact.hint })}>
      <p className="text-sm font-semibold">{t('repeat.reviewTitle', { hint: contact.hint })}</p>
      <div className="grid gap-3 sm:grid-cols-[12rem_minmax(0,1fr)]">
        <Field id="contact-status" label={t('repeat.decision')}>
          <NativeSelect id="contact-status" className="w-full" value={status} onChange={event => setStatus(event.target.value)}>
            {['approved', 'dismissed', 'pending'].map(value => <NativeSelectOption key={value} value={value}>{t(`repeat.status.${value}`)}</NativeSelectOption>)}
          </NativeSelect>
        </Field>
        <Field id="contact-reason" label={t('repeat.reason')}>
          <Input id="contact-reason" value={reason} maxLength={500} onChange={event => setReason(event.target.value)} />
        </Field>
      </div>
      <ErrorAlert error={error} className="mb-0" />
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={busy}>{busy && <Spinner />}{t('repeat.save')}</Button>
        <Button type="button" size="sm" variant="outline" onClick={onCancel}>{t('common.cancel')}</Button>
      </div>
    </form>
  );
}

export default function RepeatedFraudCard() {
  const { t } = useI18n();
  const [data, setData] = useState(null);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      const [contacts, routes] = await Promise.all([api.get('/admin/scam-contacts'), api.get('/admin/route-fees')]);
      setData({ ...contacts.data, routes: routes.data.routes });
      setError(null);
    } catch (failure) {
      setError(apiError(failure));
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const editingContact = data?.contacts.find(contact => contact.id === editing);

  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle>{t('repeat.title')}</CardTitle>
        <CardDescription>{t('repeat.description', { count: data?.threshold ?? 2 })}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <ErrorAlert error={error} />
        {!data && !error && <div className="flex justify-center py-6"><Spinner className="size-5" /></div>}
        {data && (
          <section className="space-y-3">
            <h3 className="text-sm font-semibold">{t('repeat.contacts')}</h3>
            {data.contacts.length === 0 ? <EmptyState title={t('repeat.none')} /> : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('repeat.contact')}</TableHead><TableHead className="text-right">{t('repeat.reporters')}</TableHead>
                    <TableHead>{t('repeat.decision')}</TableHead><TableHead><span className="sr-only">{t('repeat.review')}</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.contacts.map(contact => (
                    <TableRow key={contact.id}>
                      <TableCell className="text-sm">
                        <code>{contact.hint}</code>
                        <span className="block text-xs text-muted-foreground">{t(`scam.reported.kind.${contact.kind}`)} · {formatDate(contact.last_reported_at, true)}</span>
                      </TableCell>
                      <TableCell className="text-right text-sm tabular-nums">{contact.reporters}</TableCell>
                      <TableCell>
                        <Tone tone={statusTone[contact.status]}>{t(`repeat.status.${contact.status ?? 'pending'}`)}</Tone>
                        {contact.status === 'approved' && contact.reporters < data.threshold && <span className="block text-xs text-muted-foreground">{t('repeat.waiting', { count: data.threshold })}</span>}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button size="sm" variant="outline" onClick={() => setEditing(contact.id)} aria-label={t('repeat.reviewTitle', { hint: contact.hint })}>{t('repeat.review')}</Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
            {editingContact && <Review key={editingContact.id} contact={editingContact} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
          </section>
        )}
        {data && (
          <section className="space-y-3">
            <h3 className="text-sm font-semibold">{t('repeat.routes')}</h3>
            <p className="text-xs text-muted-foreground">{t('repeat.routesHint')}</p>
            {data.routes.length === 0 ? <EmptyState title={t('repeat.noRoutes')} /> : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('repeat.route')}</TableHead><TableHead className="text-right">{t('admin.audits')}</TableHead>
                    <TableHead className="text-right">{t('repeat.recentFee')}</TableHead><TableHead className="text-right">{t('repeat.earlierFee')}</TableHead>
                    <TableHead className="text-right">{t('admin.avg')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.routes.map(route => (
                    <TableRow key={`${route.country}-${route.licence}`}>
                      <TableCell className="text-sm">
                        {route.country} · <code className="text-xs">{route.licence ?? '—'}</code>
                        {route.rising && <Tone tone="red" className="ml-2">{t('repeat.rising')}</Tone>}
                      </TableCell>
                      <TableCell className="text-right text-sm tabular-nums">{route.audits}</TableCell>
                      <TableCell className="text-right text-sm tabular-nums">{route.recent_avg_fee == null ? '—' : formatBdt(route.recent_avg_fee)}</TableCell>
                      <TableCell className="text-right text-sm tabular-nums">{route.earlier_avg_fee == null ? '—' : formatBdt(route.earlier_avg_fee)}</TableCell>
                      <TableCell className="text-right text-sm tabular-nums">{route.avg_multiple == null ? '—' : `${formatNumber(route.avg_multiple)}×`}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </section>
        )}
      </CardContent>
    </Card>
  );
}
