/**
 * Health check handler returning service status.
 */
function getHealth(req, res) {
  res.status(200).json({ status: 'ok' });
}

module.exports = { getHealth };