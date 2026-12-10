# EMI Ledger

A loan EMI calculator for Indian rupees. Enter the amount, interest rate and
tenure, and the monthly payment, total interest and total repayment update as you
type.

**Live site:** [namdevnaman.github.io/EMI-calculator](https://namdevnaman.github.io/EMI-calculator/)

![EMI Ledger desktop view](docs/preview.png)

## Features

- Reducing-balance EMI with a principal and interest split.
- Inline validation. When a field is invalid, the last valid result stays on
  screen and is labelled as such.
- Indian digit grouping (`25,00,000`), caret-preserving edits and quick amounts
  from ₹10 lakh to ₹1 crore.
- 0% interest supported, with no phantom interest from rounding.
- Keyboard and screen-reader support: skip link, labelled inputs, visible focus
  and polite error announcements.
- Responsive from 320 px, with 44 px touch targets and reduced-motion support.

### Example

₹25,00,000 at 9.5% over 60 months:

| Monthly EMI | Total interest | Total payable |
| ----------: | -------------: | ------------: |
|     ₹52,505 |       ₹6,50,300 |     ₹31,50,300 |

## How it works

For principal `P`, monthly rate `r = annualRate / 1200` and `n` months:

```
EMI = P · r · (1 + r)ⁿ / ((1 + r)ⁿ − 1)
```

At 0%, the EMI is `P / n` and the total is the principal. Otherwise the EMI is
rounded to the nearest rupee and the total is `EMI × n`. A lender's final
instalment can differ by a few rupees because of that rounding.

## Limits

| Input         | Range                  |
| ------------- | ---------------------- |
| Loan amount   | ₹10,000 to ₹10,00,00,000 |
| Interest rate | 0% to 36% per year     |
| Tenure        | 1 to 360 months        |

## Local setup

Node 22.18 or newer is required, because the tests import the TypeScript module
directly.

```bash
git clone git@github.com:namdevnaman/EMI-calculator.git
cd EMI-calculator
npm install
npm run dev
```

| Command           | Purpose                              |
| ----------------- | ------------------------------------ |
| `npm run dev`     | Start Vite at `localhost:5173`       |
| `npm test`        | Run the calculation and validation tests |
| `npm run build`   | Type-check and build to `dist/`      |
| `npm run preview` | Serve the production build           |
| `npm run lint`    | Run Oxlint                           |

## Tests

`test/emi.test.mjs` covers a reference loan (₹25,00,000 at 9.5% for 60 months),
amortisation to a near-zero balance, zero-interest totals, range boundaries,
fractional months and Indian rupee formatting.

The interface was checked in Chrome at 1440, 1024, 768, 390 and 320 px, including
keystroke formatting, comma deletion, validation recovery and the skip link. Axe
reports no accessibility violations.

## Deployment

Every push to `main` runs the tests, builds the site and publishes `dist/` to
GitHub Pages through `.github/workflows/deploy.yml`. Vite uses a relative `base`,
so the same build works at a project URL or any static host.

## Project layout

```
src/lib/emi.ts       calculation, validation and INR formatting
src/App.tsx          form state, caret handling and the result panel
src/App.css          layout and component styles
src/index.css        design tokens and reset
test/emi.test.mjs    calculation and validation tests
```

## Scope

This is an estimate, not a loan offer. It assumes a fixed rate for the whole
tenure and leaves out processing fees, insurance, taxes and prepayment charges.
Nothing you enter is stored or sent.

## Built with

React 19, TypeScript, Vite and hand-written CSS. Instrument Serif and Instrument
Sans are self-hosted through Fontsource, with no font CDN, UI kit or animation
library.

---

Built by [Naman Namdeo](https://github.com/namdevnaman).
