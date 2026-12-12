function errorHandler(err, _req, res, _next) {
  if (err.code === 'LIMIT_FILE_SIZE') {
    const maxMb = Number(process.env.MAX_UPLOAD_SIZE_MB || 2);
    return res.status(400).json({ message: `Uploaded file exceeds maximum allowed size (${maxMb} MB).` });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid resource identifier.' });
  }
  if (err.code === 11000) {
    return res.status(409).json({ message: 'An account with this email already exists.' });
  }
  if (err.response && err.response.data) {
    const detail = err.response.data.detail || err.response.data.message || 'ML service error';
    return res.status(err.response.status || 502).json({ message: detail });
  }
  const status = err.statusCode || 500;
  res.status(status).json({
    message: err.message || 'Internal server error',
  });
}

module.exports = { errorHandler };
