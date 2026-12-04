export class AppError extends Error {
  constructor(message, statusCode = 400, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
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

  // Handle Mongoose duplicate key errors cleanly
  if (err?.code === 11000) {
    const fields = Object.keys(err.keyPattern || {});
    let message = 'A record with this value already exists.';
    if (fields.includes('phone')) {
      message = 'A record with this phone number already exists.';
    } else if (fields.includes('registrationNumber')) {
      message = 'A vehicle with this registration number already exists.';
    }
    return res.status(409).json({
      success: false,
      message,
    });
  }

  // Handle Mongoose validation errors cleanly
  if (err?.name === 'ValidationError') {
    const messages = Object.values(err.errors || {}).map((e) => e.message);
    return res.status(400).json({
      success: false,
      message: messages[0] || 'Validation failed.',
      errors: messages,
    });
  }

  // Handle invalid Mongo ObjectId errors
  if (err?.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: 'Invalid record identifier.',
    });
  }

  // Handle database connectivity failures cleanly
  if (
    err?.name === 'MongoNetworkError' ||
    err?.name === 'MongoServerSelectionError' ||
    err?.name === 'MongooseServerSelectionError'
  ) {
    console.error('Database connection error:', err.message);
    return res.status(503).json({
      success: false,
      message: 'Unable to connect to the database.',
    });
  }

  const statusCode = err?.statusCode || 500;
  if (statusCode >= 500) {
    console.error('Server error:', err);
  }

  const message =
    statusCode >= 500
      ? 'Something went wrong. Please try again.'
      : err?.message || 'Unexpected error occurred.';

  return res.status(statusCode).json({
    success: false,
    message,
    ...(err?.details ? { details: err.details } : {}),
  });
}

