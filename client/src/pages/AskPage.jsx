import api from '@/api';
import { useAuth } from '@/auth';
import { formatBdt, formatDate } from '@/format';
import { useI18n } from '@/i18n';
import { SafetyFeedback, TextArea, useSafetyAction, useSafetyData } from '@/components/safety';
import { EmptyState, Field, PageHeader, Tone } from '@/components/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

// The evidence summary a worker chose to share, as the volunteer sees it.
function Pack({ pack }) {
  const { t } = useI18n();
  const { audit } = pack;
  return (
    <div className="rounded-lg bg-muted/50 p-3 text-xs">
      <p className="mb-1 font-semibold">{t('ask.pack')}</p>
      {audit ? (
        <p>
          {[audit.destinationCountry, audit.agencyLicence,
            audit.chargedFeeBdt != null && t('ask.packFee', { fee: formatBdt(audit.chargedFeeBdt), cap: audit.legalCapBdt == null ? '—' : formatBdt(audit.legalCapBdt) }),
            audit.feeVerdict && t(`audit.${audit.feeVerdict}`)].filter(Boolean).join(' · ')}
          {audit.findings.length > 0 && <span className="block">{audit.findings.map(code => t(`mismatch.${code}`, {}, code)).join(' · ')}</span>}
        </p>
      ) : <p>{t('ask.packNoAudit')}</p>}
      {pack.wagesOwed.length > 0 && <p>{t('ask.packOwed', { amount: pack.wagesOwed.map(({ amount, currency }) => `${amount} ${currency}`).join(', ') })}</p>}
    </div>
  );
}

function AnswerForm({ question, reload }) {
  const { t } = useI18n();
  const action = useSafetyAction();
  function submit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    action.run(async () => {
      await api.post(`/questions/${question.id}/answer`, { answer: values.answer, showName: values.showName === 'on', organisation: values.organisation ?? '' });
      await reload();
    }, 'answerSent');
  }
  return (
    <form onSubmit={submit} className="space-y-3 border-t pt-3">
      <Field id={`answer-${question.id}`} label={t('ask.answer')}>
        <TextArea id={`answer-${question.id}`} name="answer" minLength={10} maxLength={3000} required />
      </Field>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="showName" className="mt-1 size-4 shrink-0 accent-primary" />
        {t('ask.showName')}
      </label>
      <Field id={`org-${question.id}`} label={t('ask.organisation')}>
        <Input id={`org-${question.id}`} name="organisation" maxLength={120} />
      </Field>
      <Button type="submit" disabled={action.busy}>{t('ask.sendAnswer')}</Button>
      <SafetyFeedback loading={action.busy} error={action.error} notice={action.notice} />
    </form>
  );
}

const LABELS = ['scam', 'legit', 'unclear'];

// Messages people shared for the real test set (issue #30), for an NGO partner to label from the words alone. The
// app's own verdict is not shown, so it cannot steer the label.
function LabelQueue() {
  const { t } = useI18n();
  const { data, loading, error, reload } = useSafetyData('/scam/shared');
  const action = useSafetyAction();
  const label = (id, value) => action.run(async () => {
    await api.patch(`/scam/shared/${id}`, { label: value });
    await reload();
  });
  return (
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>{t('shared.queueTitle')}</CardTitle>
        <CardDescription>{t('shared.queueHint', { open: data?.open ?? 0, labelled: data?.labelled ?? 0 })}</CardDescription>
      </CardHeader>
      <CardContent>
        <SafetyFeedback loading={loading} error={error || action.error} />
        {data?.messages.length === 0 && <EmptyState title={t('shared.queueEmpty')} />}
        <ul className="divide-y">
          {data?.messages.map(message => (
            <li key={message.id} className="space-y-2 py-4 text-sm">
              <p className="text-xs text-muted-foreground">#{message.id} · {formatDate(message.createdAt, true)}</p>
              <p className="break-words whitespace-pre-wrap">{message.text}</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label={t('shared.labelFor', { id: message.id })}>
                {LABELS.map(value => (
                  <Button key={value} type="button" size="sm" variant="outline" disabled={action.busy} onClick={() => label(message.id, value)}>{t(`shared.label.${value}`)}</Button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function Question({ question, staff, reload }) {
  const { t } = useI18n();
  const answered = question.status === 'answered';
  return (
    <li className="space-y-3 py-4 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Tone tone={answered ? 'green' : 'amber'}>{t(`ask.status.${question.status}`)}</Tone>
        <span className="text-xs text-muted-foreground">{staff && `${question.worker} · `}{formatDate(question.createdAt, true)}</span>
      </div>
      <p className="font-medium break-words whitespace-pre-wrap">{question.question}</p>
      {question.pack && <Pack pack={question.pack} />}
      {answered && (
        <div className="rounded-lg border border-pass/30 bg-pass/6 p-3">
          <p className="break-words whitespace-pre-wrap">{question.answer}</p>
          <p className="mt-2 text-xs text-muted-foreground">
            {question.answerer
              ? t('ask.answeredBy', { name: [question.answerer.name, question.answerer.organisation].filter(Boolean).join(', ') })
              : t('ask.answeredByVolunteer')}
            {staff && !question.answererShown && ` (${t('ask.nameHidden')})`}
            {' · '}{formatDate(question.answeredAt, true)}
          </p>
        </div>
      )}
      {staff && !answered && <AnswerForm question={question} reload={reload} />}
    </li>
  );
}

function AskForm({ reload }) {
  const { t } = useI18n();
  const action = useSafetyAction();
  function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    action.run(async () => {
      await api.post('/questions', { question: values.question, sharePack: values.sharePack === 'on' });
      form.reset();
      await reload();
    }, 'questionSent');
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('ask.formTitle')}</CardTitle>
        <CardDescription>{t('ask.formHint')}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-3">
          <Field id="ask-question" label={t('ask.question')}>
            <TextArea id="ask-question" name="question" minLength={10} maxLength={1000} required />
          </Field>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="sharePack" className="mt-1 size-4 shrink-0 accent-primary" />
            {t('ask.sharePack')}
          </label>
          <Button type="submit" disabled={action.busy}>{t('ask.send')}</Button>
          <SafetyFeedback loading={action.busy} error={action.error} notice={action.notice} />
        </form>
      </CardContent>
    </Card>
  );
}

export default function AskPage() {
  const { user } = useAuth();
  const { t } = useI18n();
  const staff = user.role !== 'worker';
  const { data, loading, error, reload } = useSafetyData('/questions');
  return (
    <div className="space-y-6">
      <PageHeader title={t(staff ? 'ask.queueTitle' : 'ask.title')} description={t(staff ? 'ask.queueDescription' : 'ask.description')} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        {!staff && <AskForm reload={reload} />}
        <Card className={staff ? 'lg:col-span-2' : ''}>
          <CardHeader><CardTitle>{t(staff ? 'ask.queue' : 'ask.mine')}</CardTitle></CardHeader>
          <CardContent>
            <SafetyFeedback loading={loading} error={error} />
            {data?.questions.length === 0 && <EmptyState title={t(staff ? 'ask.queueEmpty' : 'ask.none')} />}
            <ul className="divide-y">{data?.questions.map(question => <Question key={question.id} question={question} staff={staff} reload={reload} />)}</ul>
          </CardContent>
        </Card>
      </div>
      {staff && <LabelQueue />}
    </div>
  );
}
