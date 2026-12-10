export const LIMITS = {
  amount: { min: 10_000, max: 100_000_000 },
  rate: { min: 0, max: 36 },
  months: { min: 1, max: 360 },
} as const

export type RawLoan = {
  amount: string
  rate: string
  months: string
}

export type Loan = {
  amount: number
  annualRate: number
  months: number
}

export type LoanResult = {
  emi: number
  totalPayment: number
  totalInterest: number
  interestShare: number
}

export type LoanErrors = Partial<Record<keyof RawLoan, string>>

export const DEFAULTS: RawLoan = {
  amount: '2500000',
  rate: '9.5',
  months: '60',
}

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

const grouped = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })

const decimal = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })

export const formatINR = (value: number) => inr.format(value)

/** Groups a string of digits without ever turning "" into "0". */
export const formatDigits = (digits: string) =>
  digits ? grouped.format(Number(digits)) : ''

export const formatRate = (rate: number) => decimal.format(rate)

export function describeMonths(months: number) {
  if (!Number.isFinite(months) || months <= 0) return ''
  const years = Math.floor(months / 12)
  const rest = months % 12
  const parts: string[] = []

  if (years) parts.push(`${years} ${years === 1 ? 'year' : 'years'}`)
  if (rest) parts.push(`${rest} ${rest === 1 ? 'month' : 'months'}`)

  return parts.join(' ')
}

export function parseLoan(raw: RawLoan): {
  loan: Loan | null
  errors: LoanErrors
} {
  const errors: LoanErrors = {}

  const amount = raw.amount.trim() === '' ? NaN : Number(raw.amount)
  const rate = raw.rate.trim() === '' ? NaN : Number(raw.rate)
  const months = raw.months.trim() === '' ? NaN : Number(raw.months)

  if (raw.amount.trim() === '') {
    errors.amount = 'Enter a loan amount.'
  } else if (!Number.isFinite(amount)) {
    errors.amount = 'Enter a valid amount.'
  } else if (amount < LIMITS.amount.min) {
    errors.amount = `Minimum loan amount is ${formatINR(LIMITS.amount.min)}.`
  } else if (amount > LIMITS.amount.max) {
    errors.amount = `Maximum loan amount is ${formatINR(LIMITS.amount.max)}.`
  }

  if (raw.rate.trim() === '') {
    errors.rate = 'Enter an interest rate.'
  } else if (!Number.isFinite(rate)) {
    errors.rate = 'Enter a valid rate.'
  } else if (rate > LIMITS.rate.max) {
    errors.rate = `Keep the rate at ${LIMITS.rate.max}% or below.`
  } else if (rate < LIMITS.rate.min) {
    errors.rate = 'The rate cannot be negative.'
  }

  if (raw.months.trim() === '') {
    errors.months = 'Enter a tenure.'
  } else if (!Number.isFinite(months) || !Number.isInteger(months)) {
    errors.months = 'Enter a whole number of months.'
  } else if (months < LIMITS.months.min) {
    errors.months = `Tenure must be at least ${LIMITS.months.min} month.`
  } else if (months > LIMITS.months.max) {
    errors.months = `Keep the tenure at ${LIMITS.months.max} months or below.`
  }

  if (Object.keys(errors).length > 0) return { loan: null, errors }

  return { loan: { amount, annualRate: rate, months }, errors }
}

/**
 * Standard reducing-balance EMI, rounded to whole rupees so the EMI shown is
 * the EMI added up in the totals. Zero-interest loans are repaid evenly.
 */
export function calculateEmi({
  amount,
  annualRate,
  months,
}: Loan): LoanResult {
  const monthlyRate = annualRate / 1200
  const growth = (1 + monthlyRate) ** months

  const rawEmi =
    monthlyRate === 0
      ? amount / months
      : (amount * monthlyRate * growth) / (growth - 1)

  const emi = Math.round(rawEmi)
  // At 0% the total is the principal; a rounded EMI must not invent interest.
  const totalPayment = annualRate === 0 ? amount : emi * months
  const totalInterest = totalPayment - amount

  return {
    emi,
    totalPayment,
    totalInterest,
    interestShare: totalPayment > 0 ? totalInterest / totalPayment : 0,
  }
}
