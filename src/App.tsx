import {
  useLayoutEffect,
  useReducer,
  useRef,
  type ChangeEvent,
  type FormEvent,
} from 'react'
import './App.css'
import {
  calculateEmi,
  DEFAULTS,
  describeMonths,
  formatDigits,
  formatINR,
  formatRate,
  LIMITS,
  parseLoan,
  type Loan,
  type LoanErrors,
  type RawLoan,
} from './lib/emi'

type Field = keyof RawLoan
type Touched = Record<Field, boolean>

type CalcState = {
  raw: RawLoan
  touched: Touched
  loan: Loan | null
  errors: LoanErrors
  fallback: Loan
}

type CalcAction =
  | { type: 'edit'; field: Field; value: string }
  | { type: 'touch'; field: Field }
  | { type: 'reset' }

function parseState(
  raw: RawLoan,
  touched: Touched,
  fallback: Loan,
): CalcState {
  const { loan, errors } = parseLoan(raw)
  return { raw, touched, loan, errors, fallback }
}

function calcReducer(state: CalcState, action: CalcAction): CalcState {
  switch (action.type) {
    case 'edit': {
      const raw = { ...state.raw, [action.field]: action.value }
      return parseState(raw, state.touched, state.fallback)
    }
    case 'touch': {
      const touched = state.touched[action.field]
        ? state.touched
        : { ...state.touched, [action.field]: true }

      // Settle the result when a field is committed, not on every keystroke:
      // typing "40" briefly passes through a valid "4".
      return { ...state, touched, fallback: state.loan ?? state.fallback }
    }
    case 'reset':
      return INITIAL_STATE
  }
}

const INITIAL_LOAN = parseLoan(DEFAULTS).loan as Loan

const UNTOUCHED: Touched = {
  amount: false,
  rate: false,
  months: false,
}

const INITIAL_STATE = parseState(DEFAULTS, UNTOUCHED, INITIAL_LOAN)

const QUICK_AMOUNTS = [
  { label: '₹10L', spoken: '10 lakh', value: 1_000_000 },
  { label: '₹25L', spoken: '25 lakh', value: 2_500_000 },
  { label: '₹50L', spoken: '50 lakh', value: 5_000_000 },
  { label: '₹1Cr', spoken: '1 crore', value: 10_000_000 },
]

/** Places the caret so exactly `digitsAfter` digits sit to its right. */
function caretFor(formatted: string, digitsAfter: number) {
  let index = formatted.length
  let seen = 0

  while (index > 0 && seen < digitsAfter) {
    index -= 1
    if (/\d/.test(formatted[index])) seen += 1
  }

  return index
}

function App() {
  const [state, dispatch] = useReducer(calcReducer, INITIAL_STATE)
  const { raw, touched, loan, errors, fallback } = state

  const amountRef = useRef<HTMLInputElement>(null)
  const caretRef = useRef<number | null>(null)

  // While a field is mid-edit, keep the last complete result on screen.
  const shownLoan = loan ?? fallback
  const result = calculateEmi(shownLoan)

  const interestPercent = Math.min(
    100,
    Math.max(0, Math.round(result.interestShare * 100)),
  )
  const principalPercent = 100 - interestPercent

  const amountError = touched.amount ? errors.amount : undefined
  const rateError = touched.rate ? errors.rate : undefined
  const monthsError = touched.months ? errors.months : undefined
  const isStale = loan === null

  useLayoutEffect(() => {
    const input = amountRef.current
    if (!input || caretRef.current === null) return

    input.setSelectionRange(caretRef.current, caretRef.current)
    caretRef.current = null
  })

  function updateField(field: Field, value: string) {
    dispatch({ type: 'edit', field, value })
  }

  function markTouched(field: Field) {
    dispatch({ type: 'touch', field })
  }

  function handleAmountChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const caret = input.selectionStart ?? input.value.length
    const digitsAfter = input.value.slice(caret).replace(/\D/g, '').length

    const digits = input.value
      .replace(/\D/g, '')
      .replace(/^0+(?=\d)/, '')
      .slice(0, 10)

    const formatted = formatDigits(digits)
    const target = caretFor(formatted, Math.min(digitsAfter, digits.length))

    if (digits === raw.amount) {
      input.value = formatted
      input.setSelectionRange(target, target)
      return
    }

    caretRef.current = target
    updateField('amount', digits)
  }

  function handleRateChange(event: ChangeEvent<HTMLInputElement>) {
    const cleaned = event.target.value.replace(/[^\d.]/g, '')
    const match = cleaned.match(/^\d{0,3}(?:\.\d{0,2})?/)
    updateField('rate', match ? match[0] : '')
  }

  function handleRateBlur() {
    markTouched('rate')

    let value = raw.rate
    if (value.endsWith('.')) value = value.slice(0, -1)
    if (value.startsWith('.')) value = `0${value}`
    if (value !== '' && Number.isFinite(Number(value))) {
      value = String(Number(value))
    }

    if (value !== raw.rate) updateField('rate', value)
  }

  function handleMonthsChange(event: ChangeEvent<HTMLInputElement>) {
    updateField('months', event.target.value.replace(/\D/g, '').slice(0, 3))
  }

  function handleMonthsBlur() {
    markTouched('months')

    const normalized = raw.months.replace(/^0+(?=\d)/, '')
    if (normalized !== raw.months) updateField('months', normalized)
  }

  function handleReset() {
    dispatch({ type: 'reset' })
    caretRef.current = null
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur()
    }
  }

  return (
    <>
      <a className="skip-link" href="#calculator">
        Skip to calculator
      </a>

      <header className="topbar">
        <div className="topbar__inner">
          <div className="brand">
            <span className="brand__mark" aria-hidden="true">
              ₹
            </span>
            <span className="brand__name">EMI Ledger</span>
          </div>
          <p className="topbar__meta">India · INR</p>
        </div>
      </header>

      <main className="page" id="calculator" tabIndex={-1}>
        <div className="layout">
          <section aria-labelledby="page-title">
            <div className="intro">
              <p className="eyebrow">Loan repayment</p>
              <h1 id="page-title">
                Loan <em>EMI</em> calculator.
              </h1>
              <p className="lede">
                Work out your monthly payment, the total interest and the full
                amount you’ll repay.
              </p>
            </div>

            <form className="form" noValidate onSubmit={handleSubmit}>
              <div className="field">
                <div className="field__top field__top--presets">
                  <label className="field__label" htmlFor="amount">
                    Loan amount
                    <span className="sr-only"> in rupees</span>
                  </label>
                  <div
                    className="presets"
                    role="group"
                    aria-label="Quick amounts"
                  >
                    {QUICK_AMOUNTS.map((preset) => (
                      <button
                        key={preset.value}
                        type="button"
                        className="preset"
                        data-active={raw.amount === String(preset.value)}
                        onClick={() => {
                          updateField('amount', String(preset.value))
                        }}
                      >
                        {preset.label}
                        <span className="sr-only">
                          {' '}
                          — set loan amount to {preset.spoken}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div
                  className={`control control--amount${
                    amountError ? ' is-invalid' : ''
                  }`}
                >
                  <span className="control__prefix" aria-hidden="true">
                    ₹
                  </span>
                  <input
                    ref={amountRef}
                    id="amount"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={13}
                    value={formatDigits(raw.amount)}
                    onChange={handleAmountChange}
                    onBlur={() => markTouched('amount')}
                    aria-invalid={amountError ? true : undefined}
                    aria-describedby="amount-foot"
                  />
                </div>
                <p
                  className={`field__foot${amountError ? ' is-error' : ''}`}
                  id="amount-foot"
                  aria-live="polite"
                >
                  {amountError ?? (
                    <>
                      {formatINR(LIMITS.amount.min)} to{' '}
                      {formatINR(LIMITS.amount.max)}
                    </>
                  )}
                </p>
              </div>

              <div className="field-row">
                <div className="field">
                  <div className="field__top">
                    <label className="field__label" htmlFor="rate">
                      Interest rate
                      <span className="sr-only"> percent per year</span>
                    </label>
                  </div>
                  <div
                    className={`control control--short${
                      rateError ? ' is-invalid' : ''
                    }`}
                  >
                    <input
                      id="rate"
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      spellCheck={false}
                      value={raw.rate}
                      onChange={handleRateChange}
                      onBlur={handleRateBlur}
                      aria-invalid={rateError ? true : undefined}
                      aria-describedby="rate-foot"
                    />
                    <span className="control__suffix" aria-hidden="true">
                      % p.a.
                    </span>
                  </div>
                  <p
                    className={`field__foot${rateError ? ' is-error' : ''}`}
                    id="rate-foot"
                    aria-live="polite"
                  >
                    {rateError ?? 'Fixed for the full tenure'}
                  </p>
                </div>

                <div className="field">
                  <div className="field__top">
                    <label className="field__label" htmlFor="months">
                      Tenure
                      <span className="sr-only"> in months</span>
                    </label>
                  </div>
                  <div
                    className={`control control--short${
                      monthsError ? ' is-invalid' : ''
                    }`}
                  >
                    <input
                      id="months"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      spellCheck={false}
                      maxLength={3}
                      value={raw.months}
                      onChange={handleMonthsChange}
                      onBlur={handleMonthsBlur}
                      aria-invalid={monthsError ? true : undefined}
                      aria-describedby="months-foot"
                    />
                    <span className="control__suffix" aria-hidden="true">
                      months
                    </span>
                  </div>
                  <p
                    className={`field__foot${monthsError ? ' is-error' : ''}`}
                    id="months-foot"
                    aria-live="polite"
                  >
                    {monthsError ?? `= ${describeMonths(Number(raw.months))}`}
                  </p>
                </div>
              </div>

              <div className="form-actions">
                <button type="button" className="reset" onClick={handleReset}>
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                    <path d="M3 3v5h5" />
                  </svg>
                  Reset to defaults
                </button>
                <p className="form-actions__hint">
                  Nothing is stored or sent.
                </p>
              </div>
            </form>
          </section>

          <section className="statement" aria-labelledby="statement-title">
            <div className="statement__head">
              <h2 className="statement__label" id="statement-title">
                Monthly EMI
              </h2>
              <p className="statement__term">{shownLoan.months} months</p>
            </div>

            <output
              className="statement__emi"
              htmlFor="amount rate months"
              aria-atomic="true"
            >
              <span className="sr-only">Rupees </span>
              <span className="statement__currency" aria-hidden="true">
                ₹
              </span>
              <span className="statement__number">
                {formatDigits(String(result.emi))}
              </span>
            </output>

            <p className="statement__meta">
              {describeMonths(shownLoan.months)} at{' '}
              {formatRate(shownLoan.annualRate)}% per year
            </p>

            <div
              className="balance"
              role="img"
              aria-label={`Repayment split: ${principalPercent}% principal, ${interestPercent}% interest.`}
            >
              <div className="balance__track" aria-hidden="true">
                <span
                  className="balance__interest"
                  style={{ transform: `scaleX(${result.interestShare})` }}
                />
              </div>
              <div className="balance__legend" aria-hidden="true">
                <span className="balance__key">
                  <span className="balance__dot" />
                  Principal {principalPercent}%
                </span>
                <span className="balance__key">
                  <span className="balance__dot balance__dot--interest" />
                  Interest {interestPercent}%
                </span>
              </div>
            </div>

            <dl className="breakdown">
              <div className="breakdown__row">
                <dt>
                  <span
                    className="breakdown__dot"
                    aria-hidden="true"
                  />
                  Principal
                </dt>
                <dd>{formatINR(shownLoan.amount)}</dd>
              </div>
              <div className="breakdown__row breakdown__row--interest">
                <dt>
                  <span
                    className="breakdown__dot breakdown__dot--interest"
                    aria-hidden="true"
                  />
                  Total interest
                </dt>
                <dd>{formatINR(result.totalInterest)}</dd>
              </div>
              <div className="breakdown__row breakdown__row--total">
                <dt>Total payable</dt>
                <dd>{formatINR(result.totalPayment)}</dd>
              </div>
            </dl>

            <p
              className={`statement__note${isStale ? ' is-stale' : ''}`}
              aria-live="polite"
            >
              {isStale
                ? 'Showing your last valid result. Finish the loan details to update it.'
                : 'Estimate only. Fees, insurance and taxes are not included.'}
            </p>
          </section>
        </div>

        <footer className="footer">
          <p>An estimate, not an offer.</p>
          <p className="footer__meta">INR · rounded to the nearest rupee</p>
        </footer>
      </main>
    </>
  )
}

export default App
