const { roundPercent } = require('../utils/portfolioMath');

const MS_PER_DAY = 1000 * 60 * 60 * 24;
const DAYS_PER_YEAR = 365;
const MIN_RATE = -0.9999;
const MAX_RATE = 50.0;

function toUtcDate(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function normalizeAndAggregateCashFlows(rawCashFlows = []) {
  if (!Array.isArray(rawCashFlows) || rawCashFlows.length === 0) {
    return { valid: false, error: 'At least two cash flows are required to calculate XIRR.' };
  }

  const byDate = new Map();

  for (const flow of rawCashFlows) {
    if (!flow || flow.date === undefined || flow.date === null) {
      return { valid: false, error: 'All cash flows must include a valid date.' };
    }
    const dateObj = toUtcDate(flow.date);
    if (!dateObj) {
      return { valid: false, error: 'Cash flow contains an invalid date.' };
    }

    const amount = Number(flow.amount);
    if (!Number.isFinite(amount)) {
      return { valid: false, error: 'Cash flow contains a non-numeric or infinite amount.' };
    }

    if (Math.abs(amount) < 1e-9) {
      continue;
    }

    const key = dateObj.toISOString().slice(0, 10);
    const existing = byDate.get(key) || { date: dateObj, amount: 0 };
    existing.amount += amount;
    byDate.set(key, existing);
  }

  const aggregated = Array.from(byDate.values())
    .filter((f) => Math.abs(f.amount) >= 1e-6)
    .sort((a, b) => a.date.getTime() - b.date.getTime());

  if (aggregated.length < 2) {
    return {
      valid: false,
      error: 'At least two non-zero cash flows on different dates are required for XIRR.',
    };
  }

  const hasPositive = aggregated.some((f) => f.amount > 0);
  const hasNegative = aggregated.some((f) => f.amount < 0);
  if (!hasPositive || !hasNegative) {
    return {
      valid: false,
      error: 'XIRR requires at least one negative (investment) and one positive (inflow/value) cash flow.',
    };
  }

  const firstDate = aggregated[0].date;
  const lastDate = aggregated[aggregated.length - 1].date;
  const totalDays = (lastDate.getTime() - firstDate.getTime()) / MS_PER_DAY;

  if (totalDays <= 0) {
    return {
      valid: false,
      error: 'XIRR requires cash flows spanning more than zero days.',
    };
  }

  let signChanges = 0;
  for (let i = 1; i < aggregated.length; i += 1) {
    if (Math.sign(aggregated[i].amount) !== Math.sign(aggregated[i - 1].amount)) {
      signChanges += 1;
    }
  }

  const flowsWithYears = aggregated.map((f) => ({
    amount: f.amount,
    date: f.date,
    years: (f.date.getTime() - firstDate.getTime()) / (MS_PER_DAY * DAYS_PER_YEAR),
  }));

  return {
    valid: true,
    flows: flowsWithYears,
    signChanges,
    totalDays,
  };
}

function evaluateNpvAndDerivative(flows, rate) {
  const base = 1 + rate;
  if (base <= 0) {
    return { npv: Number.NaN, derivative: Number.NaN };
  }

  let npv = 0;
  let derivative = 0;

  for (const flow of flows) {
    const factor = Math.pow(base, -flow.years);
    npv += flow.amount * factor;
    if (flow.years > 0) {
      derivative -= flow.years * flow.amount * factor / base;
    }
  }

  return { npv, derivative };
}

function newtonRaphsonSolve(flows, initialGuess = 0.1) {
  let rate = initialGuess;
  const maxIterations = 100;
  const tolerance = 1e-7;

  for (let i = 0; i < maxIterations; i += 1) {
    const { npv, derivative } = evaluateNpvAndDerivative(flows, rate);
    if (!Number.isFinite(npv) || !Number.isFinite(derivative)) {
      return null;
    }
    if (Math.abs(npv) < tolerance) {
      return rate;
    }
    if (Math.abs(derivative) < 1e-12) {
      return null;
    }

    let step = npv / derivative;
    if (Math.abs(step) > 0.5) {
      step = Math.sign(step) * 0.5;
    }

    const nextRate = rate - step;
    if (nextRate <= MIN_RATE || nextRate > MAX_RATE) {
      return null;
    }

    if (Math.abs(nextRate - rate) < 1e-9) {
      const check = evaluateNpvAndDerivative(flows, nextRate);
      if (Number.isFinite(check.npv) && Math.abs(check.npv) < 1e-4) {
        return nextRate;
      }
      return null;
    }

    rate = nextRate;
  }

  return null;
}

function bisectionSolve(flows, lowInit, highInit) {
  let low = lowInit;
  let high = highInit;
  let fLow = evaluateNpvAndDerivative(flows, low).npv;
  let fHigh = evaluateNpvAndDerivative(flows, high).npv;

  if (!Number.isFinite(fLow) || !Number.isFinite(fHigh) || fLow * fHigh > 0) {
    return null;
  }

  for (let i = 0; i < 120; i += 1) {
    const mid = (low + high) / 2;
    const fMid = evaluateNpvAndDerivative(flows, mid).npv;

    if (!Number.isFinite(fMid)) {
      return null;
    }

    if (Math.abs(fMid) < 1e-7 || Math.abs(high - low) < 1e-10) {
      return mid;
    }

    if (fLow * fMid <= 0) {
      high = mid;
      fHigh = fMid;
    } else {
      low = mid;
      fLow = fMid;
    }
  }

  return (low + high) / 2;
}

function findBracketRoots(flows) {
  const grid = [];
  for (let r = -0.99; r < -0.5; r += 0.02) grid.push(Number(r.toFixed(4)));
  for (let r = -0.5; r < 1.5; r += 0.013) grid.push(Number(r.toFixed(4)));
  for (let r = 1.5; r <= 10.0; r += 0.25) grid.push(Number(r.toFixed(4)));
  grid.push(25.0, 50.0);

  const roots = [];

  for (let i = 0; i < grid.length - 1; i += 1) {
    const a = grid[i];
    const b = grid[i + 1];
    const fa = evaluateNpvAndDerivative(flows, a).npv;
    const fb = evaluateNpvAndDerivative(flows, b).npv;

    if (!Number.isFinite(fa) || !Number.isFinite(fb)) continue;

    if (Math.abs(fa) < 1e-7) {
      const isDuplicate = roots.some((existing) => Math.abs(existing - a) < 1e-3);
      if (!isDuplicate) roots.push(a);
      continue;
    }

    if (fa * fb < 0) {
      const root = bisectionSolve(flows, a, b);
      if (root !== null && Number.isFinite(root)) {
        const isDuplicate = roots.some((existing) => Math.abs(existing - root) < 1e-3);
        if (!isDuplicate) {
          roots.push(root);
        }
      }
    }
  }

  return roots;
}

/**
 * Calculates XIRR for dated cash flows.
 * Contributions are negative; redemptions & ending portfolio value are positive.
 */
function calculateXirr(rawCashFlows = []) {
  const prepared = normalizeAndAggregateCashFlows(rawCashFlows);
  if (!prepared.valid) {
    return {
      calculable: false,
      xirr: null,
      xirrPercent: null,
      signChanges: 0,
      error: prepared.error,
    };
  }

  const { flows, signChanges } = prepared;
  const bracketRoots = findBracketRoots(flows);

  if (bracketRoots.length > 1) {
    return {
      calculable: false,
      xirr: null,
      xirrPercent: null,
      signChanges,
      error: 'Cash flows have multiple sign changes producing multiple possible XIRR solutions.',
    };
  }

  let solvedRate = null;
  for (const guess of [0.1, 0.0, -0.2, 0.35, 0.75]) {
    const nrRoot = newtonRaphsonSolve(flows, guess);
    if (nrRoot !== null) {
      solvedRate = nrRoot;
      break;
    }
  }

  if (solvedRate === null && bracketRoots.length === 1) {
    solvedRate = bracketRoots[0];
  }

  if (solvedRate === null || !Number.isFinite(solvedRate)) {
    return {
      calculable: false,
      xirr: null,
      xirrPercent: null,
      signChanges,
      error: 'XIRR solver failed to converge for the provided cash flows.',
    };
  }

  const verification = evaluateNpvAndDerivative(flows, solvedRate);
  if (!Number.isFinite(verification.npv) || Math.abs(verification.npv) > 1e-2) {
    return {
      calculable: false,
      xirr: null,
      xirrPercent: null,
      signChanges,
      error: 'XIRR verification failed due to non-convergence.',
    };
  }

  const roundedPercent = roundPercent(solvedRate * 100);
  return {
    calculable: true,
    xirr: solvedRate,
    xirrPercent: Math.abs(roundedPercent) === 0 ? 0 : roundedPercent,
    signChanges,
    warning:
      signChanges > 1
        ? 'Cash flows contain multiple sign changes; unique root verified within [-99.9%, 5000%].'
        : null,
    error: null,
  };
}

/**
 * Builds cash flows from investment transactions and adds current value at valuationDate.
 */
function buildCashFlowsFromTransactions(
  transactions = [],
  currentPortfolioValue = 0,
  valuationDate = new Date()
) {
  const cashFlows = [];

  for (const tx of transactions) {
    if (!tx || !tx.transactionDate) {
      return { valid: false, error: 'Transaction is missing a transaction date.', cashFlows: [] };
    }
    const amount = Number(tx.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return { valid: false, error: 'Transaction has an invalid amount.', cashFlows: [] };
    }

    const signedAmount = tx.transactionType === 'REDEMPTION' ? amount : -amount;
    cashFlows.push({
      amount: signedAmount,
      date: tx.transactionDate,
    });
  }

  const endingVal = Number(currentPortfolioValue);
  if (!Number.isFinite(endingVal) || endingVal < 0) {
    return { valid: false, error: 'Current portfolio value is invalid.', cashFlows: [] };
  }

  if (endingVal > 0) {
    cashFlows.push({
      amount: endingVal,
      date: valuationDate,
    });
  }

  return { valid: true, cashFlows, error: null };
}

module.exports = {
  calculateXirr,
  buildCashFlowsFromTransactions,
};
