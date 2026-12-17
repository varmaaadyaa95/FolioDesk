const AppError = require('./AppError');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+\d\s()-]{7,20}$/;

function normalizeString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function validateEmail(email) {
  const normalized = normalizeString(email).toLowerCase();
  if (!normalized || !EMAIL_REGEX.test(normalized)) {
    return null;
  }
  return normalized;
}

function validateDateOfBirth(rawDate) {
  if (typeof rawDate !== 'string' && !(rawDate instanceof Date)) {
    return null;
  }
  const str = rawDate instanceof Date ? rawDate.toISOString().slice(0, 10) : rawDate.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day));

  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return null;
  }

  const todayUtc = new Date();
  todayUtc.setUTCHours(23, 59, 59, 999);
  if (parsed > todayUtc || year < 1900) {
    return null;
  }

  return parsed;
}

function validateRegistrationInput(body = {}) {
  const errors = {};
  const name = normalizeString(body.name);
  const email = validateEmail(body.email);
  const password = typeof body.password === 'string' ? body.password : '';

  if (name.length < 2 || name.length > 100) {
    errors.name = 'Full name must be between 2 and 100 characters.';
  }
  if (!email) {
    errors.email = 'Please provide a valid email address.';
  }
  if (password.length < 8) {
    errors.password = 'Password must be at least 8 characters long.';
  } else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    errors.password = 'Password must contain at least one letter and one number.';
  }

  if (Object.keys(errors).length > 0) {
    throw new AppError('Validation failed. Please check your registration inputs.', 400, errors);
  }

  return { name, email, password };
}

function validateLoginInput(body = {}) {
  const errors = {};
  const email = validateEmail(body.email);
  const password = typeof body.password === 'string' ? body.password : '';

  if (!email) {
    errors.email = 'Please provide a valid email address.';
  }
  if (!password) {
    errors.password = 'Password is required.';
  }

  if (Object.keys(errors).length > 0) {
    throw new AppError('Validation failed. Please provide email and password.', 400, errors);
  }

  return { email, password };
}

function validateClientInput(body = {}) {
  const errors = {};
  const name = normalizeString(body.name);
  const email = validateEmail(body.email);
  const phone = normalizeString(body.phone);
  const dateOfBirth = validateDateOfBirth(body.dateOfBirth);

  if (name.length < 2 || name.length > 120) {
    errors.name = 'Full name must be between 2 and 120 characters.';
  }
  if (!email) {
    errors.email = 'Please provide a valid email address.';
  }
  if (!phone || !PHONE_REGEX.test(phone)) {
    errors.phone = 'Please provide a valid phone number (7 to 20 characters).';
  }
  if (!dateOfBirth) {
    errors.dateOfBirth = 'Please provide a valid date of birth in YYYY-MM-DD format.';
  }

  if (Object.keys(errors).length > 0) {
    throw new AppError('Client validation failed. Please review the highlighted fields.', 400, errors);
  }

  return { name, email, phone, dateOfBirth };
}

function parsePositiveIntId(rawId, label = 'ID') {
  const parsed = Number(rawId);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new AppError(`Invalid ${label}.`, 400);
  }
  return parsed;
}

function parsePositiveDecimal(value, maxDecimals) {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const str = String(value).trim();
  const decimalPattern = new RegExp(`^\\d+(?:\\.\\d{1,${maxDecimals}})?$`);
  if (!decimalPattern.test(str)) {
    return null;
  }
  const num = Number(str);
  if (!Number.isFinite(num) || num <= 0) {
    return null;
  }
  return str;
}

function validateTransactionDate(rawDate) {
  if (typeof rawDate !== 'string' && !(rawDate instanceof Date)) {
    return null;
  }
  const str = rawDate instanceof Date ? rawDate.toISOString() : rawDate.trim();
  if (!str) return null;

  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  const year = parsed.getUTCFullYear();
  const maxAllowed = new Date();
  maxAllowed.setUTCDate(maxAllowed.getUTCDate() + 1);
  if (year < 1970 || parsed > maxAllowed) {
    return null;
  }

  return parsed;
}

function validateInvestmentInput(body = {}, { requireClientId = true } = {}) {
  const errors = {};
  const investmentName = normalizeString(body.investmentName);
  const category = normalizeString(body.category).toUpperCase();
  const assetType = normalizeString(body.assetType);
  const rawFolio = normalizeString(body.folioNumber);
  const folioNumber = rawFolio ? rawFolio : null;
  const rawPlanType = normalizeString(body.planType).toUpperCase();
  const planType = rawPlanType || 'DIRECT';

  let trailCommissionRate = 0;
  if (planType === 'REGULAR') {
    const rawRate = body.trailCommissionRate;
    if (rawRate === undefined || rawRate === null || String(rawRate).trim() === '') {
      trailCommissionRate = 0;
    } else {
      const parsedRate = Number(rawRate);
      if (!Number.isFinite(parsedRate) || parsedRate < 0 || parsedRate > 10) {
        errors.trailCommissionRate = 'Trail commission rate must be between 0% and 10% p.a.';
      } else {
        trailCommissionRate = Math.round(parsedRate * 10000) / 10000;
      }
    }
  }

  let clientId = null;
  if (requireClientId) {
    const parsedClientId = Number(body.clientId);
    if (!Number.isInteger(parsedClientId) || parsedClientId <= 0) {
      errors.clientId = 'Please select a valid client.';
    } else {
      clientId = parsedClientId;
    }
  }

  if (investmentName.length < 2 || investmentName.length > 150) {
    errors.investmentName = 'Investment name must be between 2 and 150 characters.';
  }
  if (category !== 'EQUITY' && category !== 'DEBT') {
    errors.category = 'Asset category must be EQUITY or DEBT.';
  }
  if (assetType.length < 2 || assetType.length > 80) {
    errors.assetType = 'Investment type must be between 2 and 80 characters.';
  }
  if (folioNumber && folioNumber.length > 50) {
    errors.folioNumber = 'Folio number must be at most 50 characters.';
  }
  if (planType !== 'DIRECT' && planType !== 'REGULAR') {
    errors.planType = 'Plan type must be DIRECT or REGULAR.';
  }

  if (Object.keys(errors).length > 0) {
    throw new AppError('Investment validation failed. Please review the highlighted fields.', 400, errors);
  }

  return {
    ...(requireClientId ? { clientId } : {}),
    investmentName,
    category,
    assetType,
    folioNumber,
    planType,
    trailCommissionRate: planType === 'DIRECT' ? 0 : trailCommissionRate,
  };
}

function validateTransactionInput(body = {}, { requireInvestmentId = true } = {}) {
  const errors = {};
  const transactionType = normalizeString(body.transactionType).toUpperCase();
  const transactionDate = validateTransactionDate(body.transactionDate);
  const amount = parsePositiveDecimal(body.amount, 2);
  const units = parsePositiveDecimal(body.units, 6);
  const pricePerUnit = parsePositiveDecimal(body.pricePerUnit, 4);

  let clientId = null;
  if (body.clientId !== undefined && body.clientId !== null && body.clientId !== '') {
    const parsedClientId = Number(body.clientId);
    if (!Number.isInteger(parsedClientId) || parsedClientId <= 0) {
      errors.clientId = 'Please select a valid client.';
    } else {
      clientId = parsedClientId;
    }
  }

  let investmentId = null;
  if (requireInvestmentId) {
    const parsedInvId = Number(body.investmentId);
    if (!Number.isInteger(parsedInvId) || parsedInvId <= 0) {
      errors.investmentId = 'Please select a valid investment.';
    } else {
      investmentId = parsedInvId;
    }
  }

  if (!['PURCHASE', 'SIP', 'REDEMPTION'].includes(transactionType)) {
    errors.transactionType = 'Transaction type must be PURCHASE, SIP, or REDEMPTION.';
  }
  if (!transactionDate) {
    errors.transactionDate = 'Please provide a valid transaction date (not in the future).';
  }
  if (!amount) {
    errors.amount = 'Amount must be a positive number with up to 2 decimal places.';
  }
  if (!units) {
    errors.units = 'Units must be a positive number with up to 6 decimal places.';
  }
  if (!pricePerUnit) {
    errors.pricePerUnit = 'Price per unit must be a positive number with up to 4 decimal places.';
  }

  if (Object.keys(errors).length > 0) {
    throw new AppError('Transaction validation failed. Please review the highlighted fields.', 400, errors);
  }

  return {
    ...(clientId ? { clientId } : {}),
    ...(requireInvestmentId ? { investmentId } : {}),
    transactionType,
    transactionDate,
    amount,
    units,
    pricePerUnit,
  };
}

function parseIsoDateOnly(rawDate) {
  if (typeof rawDate !== 'string' && !(rawDate instanceof Date)) {
    return null;
  }
  const str = rawDate instanceof Date ? rawDate.toISOString().slice(0, 10) : rawDate.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day));

  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return null;
  }

  if (year < 1970 || year > 2100) {
    return null;
  }

  return parsed;
}

function validateSipInput(body = {}, { requireClientAndInvestment = true } = {}) {
  const errors = {};
  const installmentAmount = parsePositiveDecimal(body.installmentAmount, 2);
  const frequency = normalizeString(body.frequency).toUpperCase();
  const startDate = parseIsoDateOnly(body.startDate);
  const hasEndDate = body.endDate !== undefined && body.endDate !== null && String(body.endDate).trim() !== '';
  const endDate = hasEndDate ? parseIsoDateOnly(body.endDate) : null;
  const rawStatus = normalizeString(body.status).toUpperCase();
  const status = rawStatus || 'ACTIVE';

  let clientId = null;
  let investmentId = null;

  if (requireClientAndInvestment) {
    const parsedClientId = Number(body.clientId);
    if (!Number.isInteger(parsedClientId) || parsedClientId <= 0) {
      errors.clientId = 'Please select a valid client.';
    } else {
      clientId = parsedClientId;
    }

    const parsedInvId = Number(body.investmentId);
    if (!Number.isInteger(parsedInvId) || parsedInvId <= 0) {
      errors.investmentId = 'Please select a valid investment.';
    } else {
      investmentId = parsedInvId;
    }
  }

  if (!installmentAmount) {
    errors.installmentAmount = 'SIP amount must be a positive number with up to 2 decimal places.';
  }
  if (!['WEEKLY', 'MONTHLY', 'QUARTERLY'].includes(frequency)) {
    errors.frequency = 'Frequency must be WEEKLY, MONTHLY, or QUARTERLY.';
  }
  if (!startDate) {
    errors.startDate = 'Please provide a valid start date in YYYY-MM-DD format.';
  }
  if (hasEndDate && !endDate) {
    errors.endDate = 'Please provide a valid end date in YYYY-MM-DD format.';
  } else if (startDate && endDate && endDate < startDate) {
    errors.endDate = 'End date must be on or after the start date.';
  }
  if (!['ACTIVE', 'PAUSED', 'COMPLETED'].includes(status)) {
    errors.status = 'Status must be ACTIVE, PAUSED, or COMPLETED.';
  }

  if (Object.keys(errors).length > 0) {
    throw new AppError('SIP validation failed. Please review the highlighted fields.', 400, errors);
  }

  return {
    ...(requireClientAndInvestment ? { clientId, investmentId } : {}),
    installmentAmount,
    frequency,
    startDate,
    endDate,
    status,
  };
}

function validateSipStatusInput(body = {}) {
  const status = normalizeString(body.status).toUpperCase();
  if (!['ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED'].includes(status)) {
    throw new AppError('Invalid SIP status. Must be ACTIVE, PAUSED, COMPLETED, or CANCELLED.', 400, {
      status: 'Select a valid status.',
    });
  }
  return status;
}

module.exports = {
  validateRegistrationInput,
  validateLoginInput,
  validateClientInput,
  validateInvestmentInput,
  validateTransactionInput,
  validateSipInput,
  validateSipStatusInput,
  parsePositiveIntId,
};
