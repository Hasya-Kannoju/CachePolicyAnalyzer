/**
 * Validation error representing an HTTP 400 Bad Request failure.
 */
class ValidationError extends Error {
  /**
   * @param {string} message
   */
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
    this.statusCode = 400;
  }
}

/**
 * Respond with JSON 404 for unmatched routes.
 */
function notFoundHandler(req, res) {
  res.status(404).json({ error: 'Route not found' });
}

/**
 * Central Express error handler mapping malformed JSON and validation/algorithm
 * errors to HTTP 400, and unexpected errors to HTTP 500 without stack traces.
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (
    err &&
    (err.type === 'entity.parse.failed' ||
      (err instanceof SyntaxError && err.status === 400 && 'body' in err))
  ) {
    return res.status(400).json({ error: 'Invalid JSON payload' });
  }

  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request payload too large' });
  }

  if (
    err instanceof ValidationError ||
    err instanceof TypeError ||
    err instanceof RangeError ||
    (err && (err.statusCode === 400 || err.status === 400))
  ) {
    return res.status(400).json({ error: err.message });
  }

  return res.status(500).json({ error: 'Internal server error' });
}

module.exports = {
  ValidationError,
  notFoundHandler,
  errorHandler,
};