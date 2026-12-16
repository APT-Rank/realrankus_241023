import assert from 'node:assert/strict';
import {
  calculateMonthlyLaborIncome,
  calculateMonthlyLivingExpense,
  getInflationFactor,
  getMacroRegime,
  INITIAL_CASH,
  INITIAL_MONTHLY_BASE_INCOME,
} from '../economy.ts';
import { calculateTransactionFee } from '../feeCalculator.ts';
import {
  calculateDsrPercent,
  calculateMaxLoan,
  calculateMonthlyMortgagePayment,
} from '../loan.ts';
import { resolveInitialPrimarySupply } from '../supplyResolver.ts';

// 1. Fee calculator checks (Spec 3.5)
const f1 = calculateTransactionFee(500_000_000, 84, 'PRIMARY');
assert.equal(f1.total_rate, 0.011);
assert.equal(f1.buyer_fee, 5_500_000);
assert.equal(f1.seller_fee, 0);

const f2 = calculateTransactionFee(750_000_000, 84, 'SECONDARY');
assert.ok(Math.abs(f2.total_rate - 0.023) < 1e-9);
assert.equal(f2.total_fee, 17_250_000);
assert.equal(f2.buyer_fee + f2.seller_fee, f2.total_fee);
assert.equal(f2.seller_fee, Math.round(f2.total_fee * 0.75));

const f3 = calculateTransactionFee(1_200_000_000, 102, 'SECONDARY');
assert.equal(f3.total_rate, 0.035);
assert.equal(f3.total_fee, 42_000_000);

// 2. Loan engine checks (Spec 3.4)
const maxLoan = calculateMaxLoan({
  propertyPrice: 1_000_000_000,
  transactionFee: 33_000_000,
  annualIncome: 50_000_000,
  existingAnnualDebtService: 0,
  baseRate: 0.0275,
  currentPeriod: 0,
  ltvRatio: 0.7,
  dsrLimitRatio: 0.5,
  riskTier: 'NORMAL',
});
assert.equal(maxLoan.ltv_limit, 700_000_000);
assert.ok(maxLoan.max_loan > 0 && maxLoan.max_loan <= maxLoan.ltv_limit);
const monthlyPay = calculateMonthlyMortgagePayment(
  maxLoan.max_loan,
  maxLoan.interest_rate,
  maxLoan.term_months
);
const dsr = calculateDsrPercent(monthlyPay * 12, 50_000_000);
assert.ok(dsr <= 50.1, `Expected DSR <= 50%, got ${dsr}%`);

// 3. 360-period deterministic compound inflation & macro replay
let prevInf = 1.0;
for (let p = 0; p < 360; p++) {
  const inf = getInflationFactor(p);
  assert.ok(inf > prevInf, `Inflation should increase monotonically at period ${p}`);
  prevInf = inf;
  const reg = getMacroRegime(p, 144, 12);
  if (p >= 144 && p < 156) {
    assert.equal(reg.is_shock, true);
  } else {
    assert.equal(reg.is_shock, false);
  }
}

// 4. Career bonus & burnout check
const incLv1 = calculateMonthlyLaborIncome({
  period: 0,
  careerLevel: 1,
  isBurnout: false,
  isShock: false,
});
const incLv10 = calculateMonthlyLaborIncome({
  period: 0,
  careerLevel: 10,
  isBurnout: false,
  isShock: false,
});
assert.ok(Math.abs(incLv10 / incLv1 - 1.36) < 0.002);
assert.ok(incLv1 >= INITIAL_MONTHLY_BASE_INCOME);

const expStd = calculateMonthlyLivingExpense({
  period: 0,
  lifestyleTier: 'STANDARD',
  householdType: 'SINGLE',
  isBurnout: false,
  isHomeless: false,
});
const expFrugal = calculateMonthlyLivingExpense({
  period: 0,
  lifestyleTier: 'FRUGAL',
  householdType: 'SINGLE',
  isBurnout: false,
  isHomeless: false,
});
assert.ok(expFrugal < expStd);

// 5. Supply policy resolver
assert.equal(resolveInitialPrimarySupply('FIXED_ONE', 2000), 1);
assert.equal(resolveInitialPrimarySupply('HOUSEHOLD_BASED', 2000, 0.05), 100);
assert.equal(INITIAL_CASH, 700_000_000);

console.log('ALL ENGINE TESTS PASSED (360-period deterministic replay, fees, LTV/DSR, supply)');
