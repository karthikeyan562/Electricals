export class AppError extends Error {
  constructor(message, statusCode = 400, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    this.isOperational = true;
  }
}

export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  const statusCode = err?.statusCode || 500;
  if (statusCode >= 500) {
    console.error('Server error:', err);
  }

  const message =
    statusCode >= 500 && !err?.isOperational
      ? 'Something went wrong. Please try again.'
      : err?.message || 'Unexpected error occurred.';

  return res.status(statusCode).json({
    success: false,
    message,
    ...(err?.details ? { details: err.details } : {}),
  });
}
