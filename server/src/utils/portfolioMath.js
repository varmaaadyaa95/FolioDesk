function roundCurrency(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function roundUnits(value) {
  return Math.round((Number(value) + Number.EPSILON) * 1000000) / 1000000;
}

function roundPercent(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

/**
 * Computes holding metrics from chronological transactions using average cost basis.
 * Redemptions reduce units and proportionally reduce cost basis.
 */
function calculateInvestmentMetrics(transactions = [], latestAssetPrice = null) {
  const chronological = [...transactions].sort(
    (a, b) => new Date(a.transactionDate).getTime() - new Date(b.transactionDate).getTime()
  );

  let totalUnits = 0;
  let costBasis = 0;
  let grossInvested = 0;
  let totalRedeemed = 0;

  for (const tx of chronological) {
    const amount = Number(tx.amount);
    const units = Number(tx.units);

    if (tx.transactionType === 'REDEMPTION') {
      totalRedeemed += amount;
      if (totalUnits > 0) {
        const avgCostPerUnit = costBasis / totalUnits;
        const unitsToDeduct = Math.min(units, totalUnits);
        costBasis -= unitsToDeduct * avgCostPerUnit;
        totalUnits -= unitsToDeduct;
      }
      if (totalUnits <= 1e-8) {
        totalUnits = 0;
        costBasis = 0;
      }
    } else {
      grossInvested += amount;
      costBasis += amount;
      totalUnits += units;
    }
  }

  const clampedUnits = Math.max(0, roundUnits(totalUnits));
  const totalInvestedAmount = clampedUnits > 0 ? Math.max(0, roundCurrency(costBasis)) : 0;

  const lastChronologicalTx =
    chronological.length > 0 ? chronological[chronological.length - 1] : null;

  const currentPrice =
    latestAssetPrice !== null && latestAssetPrice !== undefined
      ? Number(latestAssetPrice)
      : lastChronologicalTx
        ? Number(lastChronologicalTx.pricePerUnit)
        : 0;

  const currentValue = roundCurrency(clampedUnits * currentPrice);
  const gainLoss = roundCurrency(currentValue - totalInvestedAmount);
  const gainLossPercent =
    totalInvestedAmount > 0 ? roundPercent((gainLoss / totalInvestedAmount) * 100) : 0;

  return {
    totalUnits: clampedUnits,
    totalInvestedAmount,
    grossInvested: roundCurrency(grossInvested),
    totalRedeemed: roundCurrency(totalRedeemed),
    currentPrice,
    currentValue,
    gainLoss,
    gainLossPercent,
  };
}

function calculateAbsoluteReturn(currentValue, netInvestedAmount) {
  if (
    currentValue === null ||
    currentValue === undefined ||
    !Number.isFinite(Number(currentValue))
  ) {
    return {
      calculable: false,
      percentage: null,
      error: 'Current portfolio value is unavailable due to missing asset price.',
    };
  }

  const netInvested = Number(netInvestedAmount);
  if (!Number.isFinite(netInvested) || netInvested <= 0) {
    return {
      calculable: false,
      percentage: null,
      error: 'Cannot calculate absolute return when net invested amount is zero.',
    };
  }

  const pct = roundPercent(((Number(currentValue) - netInvested) / netInvested) * 100);
  return {
    calculable: true,
    percentage: Math.abs(pct) === 0 ? 0 : pct,
    error: null,
  };
}

/**
 * Evaluates a holding strictly using AssetPrice records.
 * Active holdings without a latest AssetPrice return currentValue: null and priceAvailable: false.
 */
function evaluateHoldingStrict(investment) {
  const transactions = [...(investment.transactions || [])].sort(
    (a, b) => new Date(a.transactionDate).getTime() - new Date(b.transactionDate).getTime()
  );

  let totalUnits = 0;
  let costBasis = 0;
  let grossInvested = 0;
  let totalRedeemed = 0;

  for (const tx of transactions) {
    const amount = Number(tx.amount);
    const units = Number(tx.units);

    if (tx.transactionType === 'REDEMPTION') {
      totalRedeemed += amount;
      if (totalUnits > 0) {
        const avgCostPerUnit = costBasis / totalUnits;
        const unitsToDeduct = Math.min(units, totalUnits);
        costBasis -= unitsToDeduct * avgCostPerUnit;
        totalUnits -= unitsToDeduct;
      }
      if (totalUnits <= 1e-8) {
        totalUnits = 0;
        costBasis = 0;
      }
    } else {
      grossInvested += amount;
      costBasis += amount;
      totalUnits += units;
    }
  }

  const netUnits = Math.max(0, roundUnits(totalUnits));
  const netInvestedAmount = netUnits > 0 ? Math.max(0, roundCurrency(costBasis)) : 0;

  const latestPriceRecord = investment.asset?.prices?.[0] || null;
  const latestPrice =
    latestPriceRecord && latestPriceRecord.price !== null && latestPriceRecord.price !== undefined
      ? Number(latestPriceRecord.price)
      : null;

  const priceAvailable =
    netUnits === 0 || (latestPrice !== null && Number.isFinite(latestPrice) && latestPrice > 0);
  const currentValue =
    netUnits === 0
      ? 0
      : priceAvailable
        ? roundCurrency(netUnits * latestPrice)
        : null;

  const gainLoss =
    currentValue !== null ? roundCurrency(currentValue - netInvestedAmount) : null;

  return {
    id: investment.id,
    clientId: investment.clientId ?? investment.client?.id ?? null,
    clientName: investment.client?.name ?? null,
    investmentName: investment.investmentName,
    folioNumber: investment.folioNumber || null,
    assetId: investment.assetId,
    assetName: investment.asset?.name || investment.investmentName,
    category: investment.asset?.category || 'EQUITY',
    assetType: investment.asset?.assetType || 'Unknown',
    netUnits,
    netInvestedAmount,
    grossInvestedAmount: roundCurrency(grossInvested),
    totalRedeemedAmount: roundCurrency(totalRedeemed),
    latestPrice,
    latestPriceDate: latestPriceRecord?.priceDate || null,
    priceAvailable,
    currentValue,
    gainLoss,
    transactions,
    transactionCount: transactions.length,
  };
}

module.exports = {
  roundCurrency,
  roundUnits,
  roundPercent,
  calculateInvestmentMetrics,
  calculateAbsoluteReturn,
  evaluateHoldingStrict,
};
