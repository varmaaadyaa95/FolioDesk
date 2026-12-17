function advanceDateByFrequency(date, frequency) {
  const next = new Date(date.getTime());
  if (frequency === 'WEEKLY') {
    next.setUTCDate(next.getUTCDate() + 7);
  } else if (frequency === 'QUARTERLY') {
    next.setUTCMonth(next.getUTCMonth() + 3);
  } else {
    next.setUTCMonth(next.getUTCMonth() + 1);
  }
  return next;
}

function toUtcDateOnly(date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function computeNextSipDueDate(startDate, frequency, endDate = null, referenceDate = new Date()) {
  const todayUtc = toUtcDateOnly(referenceDate);
  let candidate = toUtcDateOnly(startDate);

  let guard = 0;
  while (candidate < todayUtc && guard < 1000) {
    candidate = advanceDateByFrequency(candidate, frequency);
    guard += 1;
  }

  if (endDate) {
    const endUtc = toUtcDateOnly(endDate);
    if (candidate > endUtc) {
      return null;
    }
  }

  const diffMs = candidate.getTime() - todayUtc.getTime();
  const daysUntilDue = Math.round(diffMs / (1000 * 60 * 60 * 24));

  return {
    nextDueDate: candidate.toISOString(),
    dueDateObj: candidate,
    daysUntilDue,
  };
}

function computeUpcomingSipDates(
  startDate,
  frequency,
  endDate = null,
  count = 6,
  referenceDate = new Date()
) {
  const first = computeNextSipDueDate(startDate, frequency, endDate, referenceDate);
  if (!first) return [];

  const endUtc = endDate ? toUtcDateOnly(endDate) : null;
  const dates = [first.nextDueDate];
  let current = first.dueDateObj;

  for (let i = 1; i < count; i += 1) {
    current = advanceDateByFrequency(current, frequency);
    if (endUtc && current > endUtc) {
      break;
    }
    dates.push(current.toISOString());
  }

  return dates;
}

function computeMonthlyEquivalent(installmentAmount, frequency) {
  const amount = Number(installmentAmount) || 0;
  if (frequency === 'WEEKLY') {
    return (amount * 52) / 12;
  }
  if (frequency === 'QUARTERLY') {
    return amount / 3;
  }
  return amount;
}

module.exports = {
  advanceDateByFrequency,
  toUtcDateOnly,
  computeNextSipDueDate,
  computeUpcomingSipDates,
  computeMonthlyEquivalent,
};
