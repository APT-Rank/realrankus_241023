import type { RiskTier } from './types.ts';
import { TOTAL_PERIODS } from './economy.ts';

export const RISK_SPREAD: Record<RiskTier, number> = {
  LOW: 0.0,
  NORMAL: 0.002,
  HIGH: 0.005,
};

export function getLoanInterestRate(baseRate: number, riskTier: RiskTier = 'NORMAL'): number {
  return Number((baseRate + 0.015 + RISK_SPREAD[riskTier]).toFixed(6));
}

export function getDynamicLoanTermMonths(currentPeriod: number): number {
  return Math.max(12, Math.min(TOTAL_PERIODS, TOTAL_PERIODS - Math.floor(currentPeriod)));
}

/**
 * Equal principal & interest monthly payment (원리금균등상환)
 */
export function calculateMonthlyMortgagePayment(
  principal: number,
  annualRate: number,
  termMonths: number
): number {
  if (principal <= 0 || termMonths <= 0) return 0;
  const r = annualRate / 12;
  if (r <= 0) return Math.round(principal / termMonths);
  const pow = Math.pow(1 + r, termMonths);
  return Math.round((principal * (r * pow)) / (pow - 1));
}

/**
 * Inverse: maximum principal supportable for a given max monthly debt service
 */
export function calculateMaxPrincipalForMonthlyPayment(
  maxMonthlyPayment: number,
  annualRate: number,
  termMonths: number
): number {
  if (maxMonthlyPayment <= 0 || termMonths <= 0) return 0;
  const r = annualRate / 12;
  if (r <= 0) return Math.floor(maxMonthlyPayment * termMonths);
  const pow = Math.pow(1 + r, termMonths);
  return Math.floor((maxMonthlyPayment * (pow - 1)) / (r * pow));
}

export interface MaxLoanCalculation {
  ltv_limit: number;
  dsr_limit: number;
  max_loan: number;
  interest_rate: number;
  term_months: number;
  existing_annual_debt_service: number;
  annual_income: number;
}

export function calculateMaxLoan(params: {
  propertyPrice: number;
  transactionFee: number;
  annualIncome: number;
  existingAnnualDebtService: number;
  baseRate: number;
  currentPeriod: number;
  ltvRatio?: number;
  dsrLimitRatio?: number;
  riskTier?: RiskTier;
}): MaxLoanCalculation {
  const ltvRatio = params.ltvRatio ?? 0.7;
  const dsrLimitRatio = params.dsrLimitRatio ?? 0.5;
  const interestRate = getLoanInterestRate(params.baseRate, params.riskTier ?? 'NORMAL');
  const termMonths = getDynamicLoanTermMonths(params.currentPeriod);

  const ltvLimit = Math.floor(params.propertyPrice * ltvRatio);
  const maxTotalAnnualDebtService = Math.floor(params.annualIncome * dsrLimitRatio);
  const availableAnnualDebtService = Math.max(
    0,
    maxTotalAnnualDebtService - params.existingAnnualDebtService
  );
  const availableMonthlyDebtService = availableAnnualDebtService / 12;
  const dsrLimit = calculateMaxPrincipalForMonthlyPayment(
    availableMonthlyDebtService,
    interestRate,
    termMonths
  );

  const maxLoan = Math.max(
    0,
    Math.min(ltvLimit, dsrLimit, params.propertyPrice + params.transactionFee)
  );

  return {
    ltv_limit: ltvLimit,
    dsr_limit: dsrLimit,
    max_loan: maxLoan,
    interest_rate: interestRate,
    term_months: termMonths,
    existing_annual_debt_service: params.existingAnnualDebtService,
    annual_income: params.annualIncome,
  };
}

export function calculateDsrPercent(
  annualDebtService: number,
  annualIncome: number
): number {
  if (annualIncome <= 0) return 100;
  return Number(((annualDebtService / annualIncome) * 100).toFixed(1));
}
