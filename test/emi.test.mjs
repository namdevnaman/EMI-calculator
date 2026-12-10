import assert from 'node:assert/strict'
import test from 'node:test'

import {
  calculateEmi,
  DEFAULTS,
  describeMonths,
  formatDigits,
  LIMITS,
  parseLoan,
} from '../src/lib/emi.ts'

test('default loan matches a reference calculation', () => {
  const { loan, errors } = parseLoan(DEFAULTS)
  assert.deepEqual(errors, {})
  assert.ok(loan)

  const result = calculateEmi(loan)

  assert.equal(result.emi, 52_505)
  assert.equal(result.totalPayment, 3_150_300)
  assert.equal(result.totalInterest, 650_300)
  assert.equal(result.totalPayment, loan.amount + result.totalInterest)
})

test('the rounded EMI nearly repays the loan', () => {
  const loan = { amount: 500_000, annualRate: 8.25, months: 84 }
  const result = calculateEmi(loan)

  let balance = loan.amount
  const monthlyRate = loan.annualRate / 1200
  for (let month = 0; month < loan.months; month += 1) {
    balance = balance * (1 + monthlyRate) - result.emi
  }

  // Rounding each payment to a rupee drifts by tens of rupees over seven years.
  assert.ok(Math.abs(balance) < loan.amount * 0.001, `balance: ${balance}`)
})

test('zero-interest loans never invent interest from rounding', () => {
  const even = calculateEmi({ amount: 1_200_000, annualRate: 0, months: 12 })
  assert.equal(even.emi, 100_000)
  assert.equal(even.totalPayment, 1_200_000)
  assert.equal(even.totalInterest, 0)

  // 2,500,000 / 12 = 208,333.33; the rounded EMI must not produce -₹4 interest.
  const uneven = calculateEmi({ amount: 2_500_000, annualRate: 0, months: 12 })
  assert.equal(uneven.totalPayment, 2_500_000)
  assert.equal(uneven.totalInterest, 0)
  assert.equal(uneven.interestShare, 0)
})

test('validation rejects values outside the supported range', () => {
  const belowMinimum = parseLoan({ ...DEFAULTS, amount: '9999' })
  assert.match(belowMinimum.errors.amount ?? '', /Minimum/)
  assert.equal(belowMinimum.loan, null)

  const aboveMaximum = parseLoan({ ...DEFAULTS, amount: '100000001' })
  assert.match(aboveMaximum.errors.amount ?? '', /Maximum/)

  const highRate = parseLoan({ ...DEFAULTS, rate: '36.5' })
  assert.match(highRate.errors.rate ?? '', /36%/)

  const longTenure = parseLoan({ ...DEFAULTS, months: '361' })
  assert.match(longTenure.errors.months ?? '', /360/)

  const empty = parseLoan({ amount: '', rate: '', months: '' })
  assert.equal(Object.keys(empty.errors).length, 3)
  assert.equal(empty.loan, null)
})

test('validation accepts the edges of every range', () => {
  const low = parseLoan({
    amount: String(LIMITS.amount.min),
    rate: String(LIMITS.rate.min),
    months: String(LIMITS.months.min),
  })
  assert.deepEqual(low.errors, {})
  assert.ok(low.loan)

  const high = parseLoan({
    amount: String(LIMITS.amount.max),
    rate: String(LIMITS.rate.max),
    months: String(LIMITS.months.max),
  })
  assert.deepEqual(high.errors, {})
  assert.ok(high.loan)
})

test('fractional months are rejected', () => {
  const { errors, loan } = parseLoan({ ...DEFAULTS, months: '60.5' })
  assert.match(errors.months ?? '', /whole number/)
  assert.equal(loan, null)
})

test('formatting helpers stay human', () => {
  assert.equal(formatDigits('2500000'), '25,00,000')
  assert.equal(formatDigits(''), '')
  assert.equal(describeMonths(60), '5 years')
  assert.equal(describeMonths(1), '1 month')
  assert.equal(describeMonths(18), '1 year 6 months')
  assert.equal(describeMonths(0), '')
})
