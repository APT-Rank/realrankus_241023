export interface TransactionFeeResult {
  total_rate: number;
  total_fee: number;
  buyer_fee: number;
  seller_fee: number;
}

/**
 * Deterministic transaction fee calculator per spec section 3.5:
 * <= 6억: 1.1% (<=85m2) / 1.3% (>85m2)
 * 6억 < price <= 9억: 2.2% + ((price - 6억) / 3억) * 0.2%
 * > 9억: 3.3% (<=85m2) / 3.5% (>85m2)
 *
 * PRIMARY market: buyer 100%, seller 0%
 * SECONDARY market: seller 75%, buyer 25% (deterministic integer rounding)
 */
export function calculateTransactionFee(
  price: number,
  exclusiveAreaSqm: number,
  marketType: 'PRIMARY' | 'SECONDARY'
): TransactionFeeResult {
  const safePrice = Math.max(0, Math.round(price));
  const area = Number.isFinite(exclusiveAreaSqm) ? exclusiveAreaSqm : 84;
  let rate: number;

  if (safePrice <= 600_000_000) {
    rate = area <= 85 ? 0.011 : 0.013;
  } else if (safePrice <= 900_000_000) {
    rate = 0.022 + ((safePrice - 600_000_000) / 300_000_000) * 0.002;
  } else {
    rate = area <= 85 ? 0.033 : 0.035;
  }

  const totalFee = Math.round(safePrice * rate);
  if (marketType === 'PRIMARY') {
    return {
      total_rate: rate,
      total_fee: totalFee,
      buyer_fee: totalFee,
      seller_fee: 0,
    };
  }

  const sellerFee = Math.round(totalFee * 0.75);
  const buyerFee = totalFee - sellerFee;
  return {
    total_rate: rate,
    total_fee: totalFee,
    buyer_fee: buyerFee,
    seller_fee: sellerFee,
  };
}
