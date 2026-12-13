import { useRef, useState, type ReactNode } from 'react';
import { Icon } from '../components/Icon';
import { TermStrip } from '../components/Term';
import {
  Alert,
  Button,
  Card,
  DemoNotice,
  EmptyState,
  Field,
  PageHeader,
  Spinner,
  StatusBadge,
  Stepper,
  useToast,
} from '../components/ui';
import { banks, student, UNIVERSITY } from '../data/mockData';
import { dueLabel, formatDate, formatDateTime, formatMoney, makeReference, wait } from '../lib/format';
import { downloadReceipt, printReceipt } from '../lib/receipt';
import { useStore, type PaymentOutcome } from '../state/store';
import type { Fee, PaymentMethod, Transaction } from '../types';

const STEPS = ['Select fee', 'Payment details', 'Payment method', 'Review', 'Result'];

const METHODS: { id: PaymentMethod; title: string; icon: string; text: string }[] = [
  { id: 'card', title: 'Credit / Debit Card', icon: 'creditCard', text: 'Instant' },
  { id: 'bank-transfer', title: 'Bank Transfer', icon: 'bank', text: '1–2 working days' },
  { id: 'online-banking', title: 'Online Banking', icon: 'globe', text: 'Within minutes' },
];

const DEMO_CARDS = ['Demo Visa card ending 4242', 'Demo Mastercard ending 5100'];

function focusStep() {
  requestAnimationFrame(() => {
    const el = document.getElementById('pay-step-heading');
    el?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    el?.focus({ preventScroll: true });
  });
}

function methodDetailFor(method: PaymentMethod, card: string, bank: string) {
  if (method === 'card') return card;
  if (method === 'online-banking') return `Online banking – ${bank}`;
  return 'Bank transfer (simulated)';
}

/* ---------- Overview ---------- */

function Overview({ onPay, onCheckPending }: { onPay: (fee: Fee) => void; onCheckPending: (ref: string) => void }) {
  const { state } = useStore();
  const total = state.fees.reduce((s, f) => s + f.amount, 0);
  const paid = state.fees.filter((f) => f.status === 'paid').reduce((s, f) => s + f.amount, 0);
  const outstanding = state.fees.filter((f) => f.status === 'outstanding');
  const pending = state.fees.filter((f) => f.status === 'pending');
  const balance = outstanding.reduce((s, f) => s + f.amount, 0);
  const nextDue = [...outstanding].sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];

  return (
    <>
      <ul className="stat-grid" aria-label="Fee summary">
        <li className="stat stat-emph">
          <span className="stat-label">Outstanding balance</span>
          <span className="stat-value stat-value-money">{formatMoney(balance)}</span>
          <span className="stat-foot muted-sm">
            {outstanding.length} to pay
          </span>
        </li>
        <li className="stat">
          <span className="stat-label">Total fees</span>
          <span className="stat-value stat-value-money">{formatMoney(total)}</span>
        </li>
        <li className="stat">
          <span className="stat-label">Paid</span>
          <span className="stat-value stat-value-money">{formatMoney(paid)}</span>
        </li>
        <li className="stat">
          <span className="stat-label">Next due</span>
          <span className="stat-value stat-value-money">{nextDue ? formatDate(nextDue.dueDate) : '—'}</span>
          <span className="stat-foot muted-sm">{nextDue ? dueLabel(nextDue.dueDate) : 'Nothing due'}</span>
        </li>
      </ul>

      {pending.map((f) => (
        <Alert
          key={f.id}
          tone="warning"
          icon="hourglass"
          title={`Pending: ${f.description}`}
          action={
            <Button size="sm" variant="secondary" icon="refresh" onClick={() => onCheckPending(f.transactionRef!)}>
              Check status
            </Button>
          }
        >
          <strong>Don't pay again</strong> until {f.transactionRef} is confirmed.
        </Alert>
      ))}

      <Card title="Fee breakdown" icon="list">
        <div className="table-wrap">
          <table className="table">
            <caption className="sr-only">Fees for {UNIVERSITY.academicYear}</caption>
            <thead>
              <tr>
                <th scope="col">Fee</th>
                <th scope="col">Due date</th>
                <th scope="col" className="num">
                  Amount
                </th>
                <th scope="col">Status</th>
                <th scope="col">
                  <span className="sr-only">Action</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {state.fees.map((f) => (
                <tr key={f.id}>
                  <td>
                    {f.description}
                    <span className="muted-sm block">
                      {f.category} · {f.id}
                    </span>
                  </td>
                  <td>
                    {formatDate(f.dueDate)}
                    {f.status === 'outstanding' && <span className="muted-sm block">{dueLabel(f.dueDate)}</span>}
                  </td>
                  <td className="num">{formatMoney(f.amount)}</td>
                  <td>
                    <StatusBadge
                      status={f.status}
                      label={f.status === 'paid' ? 'Paid' : f.status === 'pending' ? 'Pending' : 'Outstanding'}
                    />
                    {f.status === 'paid' && f.paidOn && <span className="muted-sm block">on {formatDate(f.paidOn)}</span>}
                  </td>
                  <td className="num">
                    {f.status === 'outstanding' ? (
                      <Button size="sm" onClick={() => onPay(f)} aria-label={`Pay ${f.description}`}>
                        Pay
                      </Button>
                    ) : f.status === 'pending' ? (
                      <span className="muted-sm">Awaiting</span>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}

/* ---------- Transaction history ---------- */

function History() {
  const { state } = useStore();
  return (
    <Card title="Transaction history" icon="activity">
      {state.transactions.length ? (
        <div className="table-wrap">
          <table className="table">
            <caption className="sr-only">Payment transactions</caption>
            <thead>
              <tr>
                <th scope="col">Reference</th>
                <th scope="col">Date</th>
                <th scope="col">Description</th>
                <th scope="col" className="num">
                  Amount
                </th>
                <th scope="col">Status</th>
                <th scope="col">
                  <span className="sr-only">Receipt</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {state.transactions.map((t) => (
                <tr key={t.ref}>
                  <td className="mono">
                    {t.ref}
                    {t.simulated && <span className="muted-sm block">Simulated</span>}
                  </td>
                  <td>{formatDateTime(t.date)}</td>
                  <td>
                    {t.description}
                    <span className="muted-sm block">{t.methodDetail}</span>
                  </td>
                  <td className="num">{formatMoney(t.amount)}</td>
                  <td>
                    <StatusBadge status={t.status} />
                  </td>
                  <td className="num">
                    {t.status === 'Paid' && (
                      <Button variant="ghost" size="sm" icon="download" onClick={() => downloadReceipt(t)} aria-label={`Download receipt for ${t.ref}`}>
                        Receipt
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState icon="wallet" title="No transactions yet" />
      )}
    </Card>
  );
}

/* ---------- Result screens ---------- */

function DetailList({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="detail-list">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function PaymentResult({
  txn,
  onRetry,
  onChangeMethod,
  onDone,
}: {
  txn: Transaction;
  onRetry: () => void;
  onChangeMethod: () => void;
  onDone: () => void;
}) {
  const { resolvePending, state } = useStore();
  const toast = useToast();
  const [checking, setChecking] = useState(false);
  const live = state.transactions.find((t) => t.ref === txn.ref) ?? txn;

  const check = async () => {
    setChecking(true);
    await wait(1600);
    const r = resolvePending(live.ref);
    setChecking(false);
    if (r?.status === 'Paid') toast({ tone: 'success', title: 'Payment confirmed', message: `${live.ref} paid (simulated).` });
  };

  const rows: [string, ReactNode][] = [
    ['Reference', <span key="v" className="mono">{live.ref}</span>],
    ['Date', formatDateTime(live.date)],
    ['Fee', live.description],
    ['Amount', <strong key="v">{formatMoney(live.amount)}</strong>],
    ['Method', live.methodDetail],
    ['Student no.', student.regNo],
  ];

  if (live.status === 'Paid') {
    return (
      <div className="result result-success" role="status">
        <span className="result-icon">
          <Icon name="check" size={34} strokeWidth={3} />
        </span>
        <h2 className="result-title" id="pay-step-heading" tabIndex={-1}>
          Payment successful (simulated)
        </h2>
        <p>
          <StatusBadge status="Paid" label="Status: Paid" />
        </p>
        <DetailList rows={[...rows.slice(0, 3), ['Amount paid', <strong key="v">{formatMoney(live.amount)}</strong>], ...rows.slice(4)]} />
        <div className="row-gap center-row">
          <Button icon="download" onClick={() => downloadReceipt(live)}>
            Download receipt
          </Button>
          <Button variant="secondary" icon="printer" onClick={() => printReceipt(live)}>
            Print receipt
          </Button>
          <Button variant="ghost" onClick={onDone}>
            Back to fees
          </Button>
        </div>
      </div>
    );
  }

  if (live.status === 'Failed') {
    return (
      <div className="result result-failed" role="alert">
        <span className="result-icon">
          <Icon name="x" size={34} strokeWidth={3} />
        </span>
        <h2 className="result-title" id="pay-step-heading" tabIndex={-1}>
          Payment failed
        </h2>
        <p>
          <StatusBadge status="Failed" label="Status: Not paid" />
        </p>
        <div className="plain-explain">
          <p>Your bank declined it. <strong>No money was taken.</strong></p>
        </div>
        <DetailList rows={rows} />
        <div className="row-gap center-row">
          <Button icon="refresh" onClick={onRetry}>
            Retry payment
          </Button>
          <Button variant="secondary" onClick={onChangeMethod}>
            Change method
          </Button>
          <Button variant="ghost" onClick={onDone}>
            Back to fees
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="result result-pending" role="status">
      <span className="result-icon">
        <Icon name="hourglass" size={32} />
      </span>
      <h2 className="result-title" id="pay-step-heading" tabIndex={-1}>
        Payment pending
      </h2>
      <p>
        <StatusBadge status="Pending" label="Status: Pending" />
      </p>
      <Alert tone="warning" title="Don't pay again">
        Waiting for your bank. Check status first.
      </Alert>
      <DetailList rows={rows} />
      <div className="row-gap center-row">
        <Button icon="refresh" onClick={check} loading={checking}>
          {checking ? 'Checking…' : 'Check status'}
        </Button>
        <Button variant="ghost" onClick={onDone}>
          Back to fees
        </Button>
      </div>
      {checking && (
        <p className="sr-only" role="status">
          Checking payment status, please wait.
        </p>
      )}
    </div>
  );
}

/* ---------- Page ---------- */

export default function Fees() {
  const { state, recordPayment, resolvePending } = useStore();
  const toast = useToast();
  const [step, setStep] = useState<number | null>(null); // null = overview
  const [feeId, setFeeId] = useState<string>('');
  const [feeError, setFeeError] = useState('');
  const [method, setMethod] = useState<PaymentMethod | ''>('');
  const [methodError, setMethodError] = useState('');
  const [card, setCard] = useState(DEMO_CARDS[0]);
  const [bank, setBank] = useState('');
  const [bankError, setBankError] = useState('');
  const [outcome, setOutcome] = useState<PaymentOutcome>('success');
  const [processing, setProcessing] = useState(false);
  const [pendingRef, setPendingRef] = useState('');
  const [txn, setTxn] = useState<Transaction | null>(null);
  const [checkingRef, setCheckingRef] = useState<string | null>(null);
  const lock = useRef(false);

  const outstanding = state.fees.filter((f) => f.status === 'outstanding');
  const fee = state.fees.find((f) => f.id === feeId);

  const go = (n: number | null) => {
    setStep(n);
    if (n !== null) focusStep();
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const startWith = (f?: Fee) => {
    setTxn(null);
    setFeeId(f?.id ?? '');
    setFeeError('');
    go(f ? 1 : 0);
  };

  const checkPending = async (ref: string) => {
    setCheckingRef(ref);
    await wait(1600);
    resolvePending(ref);
    setCheckingRef(null);
    toast({ tone: 'success', title: 'Payment confirmed', message: `${ref} paid (simulated).` });
  };

  const payNow = async () => {
    if (lock.current || !fee || !method) return; // prevents duplicate submissions
    lock.current = true;
    // The reference exists before the "bank" responds, so an interrupted payment can still be traced (idempotency key).
    const ref = makeReference('TXN', 7);
    setPendingRef(ref);
    setProcessing(true);
    await wait(2800);
    const t = recordPayment({ ref, feeId: fee.id, method, methodDetail: methodDetailFor(method, card, bank), outcome });
    setTxn(t);
    setProcessing(false);
    lock.current = false;
    if (t.status === 'Paid') toast({ tone: 'success', title: 'Payment successful (simulated)', message: `${formatMoney(t.amount)} · ${t.ref}` });
    if (t.status === 'Failed') toast({ tone: 'danger', title: 'Payment not completed', message: 'No money was taken.' });
    if (t.status === 'Pending') toast({ tone: 'warning', title: 'Payment pending', message: 'Do not pay again until confirmed.' });
    go(4);
  };

  const validateMethod = () => {
    let ok = true;
    if (!method) {
      setMethodError('Choose a method.');
      ok = false;
    }
    if (method === 'online-banking' && !bank) {
      setBankError('Choose your bank.');
      ok = false;
    }
    if (ok) go(3);
    else requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"], .field-error input, .field-error select')?.focus());
  };

  return (
    <div className="page">
      <PageHeader
        eyebrow={UNIVERSITY.academicYear}
        title="Fees & Payments"
        actions={
          step === null && outstanding.length > 0 ? (
            <Button icon="wallet" onClick={() => startWith()}>
              Make a payment
            </Button>
          ) : undefined
        }
      />
      <DemoNotice>
        Demo only – payments are <strong>simulated</strong>. No real money moves.
      </DemoNotice>
      {step === null && <TermStrip keys={['pending', 'reference']} />}

      {checkingRef && (
        <Alert tone="info" icon="refresh" title={`Checking ${checkingRef}…`} role="status" />
      )}

      {step === null ? (
        <>
          <Overview onPay={(f) => startWith(f)} onCheckPending={checkPending} />
          <History />
        </>
      ) : (
        <section className="pay-flow" aria-labelledby="pay-step-heading">
          <Stepper steps={STEPS} current={step} label="Payment progress" />

          {processing ? (
            <div className="processing" role="status" aria-live="assertive">
              <Spinner size={48} />
              <h2 className="processing-title" id="pay-step-heading" tabIndex={-1}>
                Payment processing. Please do not submit again.
              </h2>
              <p>
                Reference <strong className="mono">{pendingRef}</strong>
              </p>
              <p className="processing-warn">
                <Icon name="alert" size={18} /> Don't refresh or go back.
              </p>
            </div>
          ) : step === 0 ? (
            <div className="narrow">
              <h2 className="step-heading" id="pay-step-heading" tabIndex={-1}>
                Step 1: Select a fee
              </h2>
              {outstanding.length ? (
                <fieldset className={`fieldset${feeError ? ' field-error' : ''}`} aria-describedby={feeError ? 'fee-error' : undefined}>
                  <legend className="sr-only">Outstanding fees</legend>
                  <div className="radio-cards">
                    {outstanding.map((f) => (
                      <label key={f.id} className={`radio-card${feeId === f.id ? ' radio-card-on' : ''}`}>
                        <input
                          type="radio"
                          name="fee"
                          value={f.id}
                          checked={feeId === f.id}
                          onChange={() => {
                            setFeeId(f.id);
                            setFeeError('');
                          }}
                        />
                        <span className="radio-card-body">
                          <span className="radio-card-title">{f.description}</span>
                          <span className="muted-sm">
                            Due {formatDate(f.dueDate)} · {dueLabel(f.dueDate)}
                          </span>
                        </span>
                        <span className="radio-card-amt">{formatMoney(f.amount)}</span>
                      </label>
                    ))}
                  </div>
                  {feeError && (
                    <p className="field-error-text" id="fee-error" role="alert">
                      <Icon name="alertCircle" size={16} /> {feeError}
                    </p>
                  )}
                </fieldset>
              ) : (
                <EmptyState icon="checkCircle" title="Nothing to pay" />
              )}
              <div className="step-actions">
                <Button variant="secondary" icon="arrowLeft" onClick={() => go(null)}>
                  Cancel
                </Button>
                <Button
                  iconRight="arrowRight"
                  disabled={!outstanding.length}
                  onClick={() => (feeId ? go(1) : setFeeError('Select a fee.'))}
                >
                  Continue
                </Button>
              </div>
            </div>
          ) : step === 1 && fee ? (
            <div className="narrow">
              <h2 className="step-heading" id="pay-step-heading" tabIndex={-1}>
                Step 2: Payment details
              </h2>
              <Card>
                <DetailList
                  rows={[
                    ['Fee', fee.description],
                    ['Amount', <strong key="v" className="big-amt">{formatMoney(fee.amount)}</strong>],
                    ['Student no.', <span key="v" className="mono">{student.regNo}</span>],
                    ['Due', `${formatDate(fee.dueDate)} (${dueLabel(fee.dueDate)})`],
                    ['Paid to', `${UNIVERSITY.name} Bursar`],
                  ]}
                />
              </Card>
              <div className="step-actions">
                <Button variant="secondary" icon="arrowLeft" onClick={() => go(0)}>
                  Back
                </Button>
                <Button iconRight="arrowRight" onClick={() => go(2)}>
                  Continue
                </Button>
              </div>
            </div>
          ) : step === 2 && fee ? (
            <div className="narrow">
              <h2 className="step-heading" id="pay-step-heading" tabIndex={-1}>
                Step 3: Payment method
              </h2>
              <p className="muted">
                Paying <strong>{formatMoney(fee.amount)}</strong> for {fee.description}.
              </p>
              <fieldset className={`fieldset${methodError ? ' field-error' : ''}`} aria-describedby={methodError ? 'method-error' : undefined}>
                <legend className="sr-only">Payment method</legend>
                <div className="radio-cards">
                  {METHODS.map((m) => (
                    <label key={m.id} className={`radio-card${method === m.id ? ' radio-card-on' : ''}`}>
                      <input
                        type="radio"
                        name="method"
                        value={m.id}
                        checked={method === m.id}
                        aria-invalid={methodError ? true : undefined}
                        onChange={() => {
                          setMethod(m.id);
                          setMethodError('');
                        }}
                      />
                      <span className="method-icon">
                        <Icon name={m.icon} size={22} />
                      </span>
                      <span className="radio-card-body">
                        <span className="radio-card-title">{m.title}</span>
                        <span className="muted-sm">{m.text}</span>
                      </span>
                    </label>
                  ))}
                </div>
                {methodError && (
                  <p className="field-error-text" id="method-error" role="alert">
                    <Icon name="alertCircle" size={16} /> {methodError}
                  </p>
                )}
              </fieldset>

              {method === 'card' && (
                <Card>
                  <Field label="Card" htmlFor="demo-card" hint="Demo card – no card numbers are entered.">
                    <select id="demo-card" value={card} onChange={(e) => setCard(e.target.value)} aria-describedby="demo-card-hint">
                      {DEMO_CARDS.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </Field>
                </Card>
              )}
              {method === 'online-banking' && (
                <Card>
                  <Field label="Your bank" htmlFor="demo-bank" required error={bankError} hint="A real portal would redirect to your bank.">
                    <select
                      id="demo-bank"
                      value={bank}
                      aria-invalid={bankError ? true : undefined}
                      aria-describedby={`demo-bank-hint${bankError ? ' demo-bank-error' : ''}`}
                      onChange={(e) => {
                        setBank(e.target.value);
                        setBankError('');
                      }}
                    >
                      <option value="">Select your bank</option>
                      {banks.map((b) => (
                        <option key={b}>{b}</option>
                      ))}
                    </select>
                  </Field>
                </Card>
              )}
              {method === 'bank-transfer' && (
                <Alert tone="info" title="Bank transfer">
                  Reference: <strong className="mono">{student.regNo}</strong>. May show <em>Pending</em> for 1–2 days.
                </Alert>
              )}
              <div className="step-actions">
                <Button variant="secondary" icon="arrowLeft" onClick={() => go(1)}>
                  Back
                </Button>
                <Button iconRight="arrowRight" onClick={validateMethod}>
                  Review payment
                </Button>
              </div>
            </div>
          ) : step === 3 && fee && method ? (
            <div className="narrow">
              <h2 className="step-heading" id="pay-step-heading" tabIndex={-1}>
                Step 4: Review and pay
              </h2>
              <Card className="review-pay">
                <div className="review-amount">
                  <span className="muted-sm">Amount</span>
                  <span className="review-amount-value">{formatMoney(fee.amount)}</span>
                </div>
                <DetailList
                  rows={[
                    ['Fee', fee.description],
                    ['Method', `${METHODS.find((m) => m.id === method)!.title} – ${methodDetailFor(method, card, bank)}`],
                    ['Student no.', <span key="v" className="mono">{student.regNo}</span>],
                  ]}
                />
                <div className="row-gap">
                  <Button variant="ghost" size="sm" icon="edit" onClick={() => go(2)}>
                    Change method
                  </Button>
                  <Button variant="ghost" size="sm" icon="edit" onClick={() => go(0)}>
                    Change fee
                  </Button>
                </div>
              </Card>

              <details className="demo-controls">
                <summary>
                  <Icon name="settings" size={16} /> Demo controls
                </summary>
                <fieldset>
                  <legend>Outcome</legend>
                  {(
                    [
                      ['success', 'Success'],
                      ['failed', 'Failed'],
                      ['pending', 'Pending (connection lost)'],
                    ] as [PaymentOutcome, string][]
                  ).map(([v, l]) => (
                    <label key={v} className="radio-inline">
                      <input type="radio" name="outcome" value={v} checked={outcome === v} onChange={() => setOutcome(v)} />
                      {l}
                    </label>
                  ))}
                </fieldset>
              </details>

              <div className="step-actions">
                <Button variant="secondary" icon="arrowLeft" onClick={() => go(2)}>
                  Back
                </Button>
                <Button size="lg" icon="lock" onClick={payNow} disabled={processing}>
                  Pay {formatMoney(fee.amount)} now
                </Button>
              </div>
            </div>
          ) : step === 4 && txn ? (
            <div className="narrow">
              <PaymentResult
                txn={txn}
                onRetry={() => {
                  setTxn(null);
                  go(3);
                }}
                onChangeMethod={() => {
                  setTxn(null);
                  go(2);
                }}
                onDone={() => {
                  setTxn(null);
                  go(null);
                }}
              />
            </div>
          ) : (
            <EmptyState icon="info" title="Step not available" action={<Button onClick={() => go(null)}>Back to fees</Button>} />
          )}
        </section>
      )}
    </div>
  );
}

