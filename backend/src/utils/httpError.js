/**
 * Create an Error instance annotated with an HTTP statusCode.
 * @param {number} statusCode
 * @param {string} message
 * @returns {Error}
 */
function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

module.exports = { createHttpError };
