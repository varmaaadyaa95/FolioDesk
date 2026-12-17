const { roundPercent } = require('../utils/portfolioMath');

const MS_PER_DAY = 1000 * 60 * 60 * 24;
const DAYS_PER_YEAR = 365;

function toUtcDate(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

/**
 * Calculates CAGR = (Ending Value / Beginning Value)^(1 / Years) - 1
 */
function calculateCagr({ beginningValue, endingValue, startDate, endDate }) {
  const begin = Number(beginningValue);
  const end = Number(endingValue);
  const start = toUtcDate(startDate);
  const endDt = toUtcDate(endDate);

  if (!Number.isFinite(begin) || begin <= 0) {
    return {
      applicable: false,
      cagr: null,
      cagrPercent: null,
      years: null,
      reason: 'Beginning value must be greater than zero.',
    };
  }

  if (!Number.isFinite(end) || end < 0) {
    return {
      applicable: false,
      cagr: null,
      cagrPercent: null,
      years: null,
      reason: 'Ending value must be a valid non-negative number.',
    };
  }

  if (!start || !endDt || endDt <= start) {
    return {
      applicable: false,
      cagr: null,
      cagrPercent: null,
      years: null,
      reason: 'Valuation date must be after the investment start date to compute CAGR.',
    };
  }

  const days = (endDt.getTime() - start.getTime()) / MS_PER_DAY;
  const years = days / DAYS_PER_YEAR;
  const cagr = Math.pow(end / begin, 1 / years) - 1;

  if (!Number.isFinite(cagr)) {
    return {
      applicable: false,
      cagr: null,
      cagrPercent: null,
      years: null,
      reason: 'Unable to compute finite CAGR for the given period.',
    };
  }

  const roundedPercent = roundPercent(cagr * 100);
  return {
    applicable: true,
    cagr,
    cagrPercent: Math.abs(roundedPercent) === 0 ? 0 : roundedPercent,
    years: roundPercent(years),
    reason: null,
  };
}

/**
 * Simple CAGR is only appropriate for a single lump-sum investment without redemptions or multiple dated cash flows.
 */
function evaluatePortfolioCagr(transactions = [], endingValue, valuationDate = new Date()) {
  if (!Array.isArray(transactions) || transactions.length === 0) {
    return {
      applicable: false,
      cagr: null,
      cagrPercent: null,
      years: null,
      reason: 'No transactions available to calculate CAGR.',
    };
  }

  const hasRedemption = transactions.some((tx) => tx.transactionType === 'REDEMPTION');
  if (hasRedemption) {
    return {
      applicable: false,
      cagr: null,
      cagrPercent: null,
      years: null,
      reason: 'Simple CAGR is not appropriate when redemptions exist; use XIRR instead.',
    };
  }

  const uniqueDates = new Set(
    transactions
      .map((tx) => toUtcDate(tx.transactionDate))
      .filter(Boolean)
      .map((d) => d.toISOString().slice(0, 10))
  );

  if (uniqueDates.size > 1) {
    return {
      applicable: false,
      cagr: null,
      cagrPercent: null,
      years: null,
      reason:
        'Simple CAGR is not appropriate for multiple investments made on different dates; use XIRR instead.',
    };
  }

  const totalBeginningValue = transactions.reduce((sum, tx) => sum + Number(tx.amount), 0);
  const startDate = transactions[0].transactionDate;

  return calculateCagr({
    beginningValue: totalBeginningValue,
    endingValue,
    startDate,
    endDate: valuationDate,
  });
}

module.exports = {
  calculateCagr,
  evaluatePortfolioCagr,
};
