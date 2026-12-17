const env = require('../config/env');

function errorHandler(err, req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let details = err.details || undefined;

  if (err.code === 'P2002') {
    statusCode = 409;
    message = 'A record with this unique value already exists.';
  } else if (err.code === 'P2025') {
    statusCode = 404;
    message = 'Requested record was not found.';
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Invalid or expired authentication token.';
  }

  const isProduction = env.nodeEnv === 'production';
  const safeMessage =
    isProduction && statusCode >= 500 ? 'Internal server error' : message;

  const response = {
    status: 'error',
    message: safeMessage,
  };

  if (details && (!isProduction || statusCode < 500)) {
    response.details = details;
  }

  if (env.nodeEnv === 'development' && statusCode >= 500 && err.stack) {
    response.stack = err.stack;
  }

  res.status(statusCode).json(response);
}

module.exports = errorHandler;
