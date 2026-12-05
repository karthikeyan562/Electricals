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

function classifyDatabaseError(err) {
  const name = err?.name || '';
  const msg = String(err?.message || '');

  if (name === 'MongooseMissingUriError') {
    return 'Database is not configured: set MONGODB_URI in your Vercel environment variables.';
  }

  if (name === 'MongoParseError' || name === 'MongoAPIError') {
    return 'Database connection string (MONGODB_URI) is invalid. Check the format and URL-encode special characters in the password.';
  }

  if (
    name === 'MongoServerError' &&
    (err?.code === 8000 || err?.code === 18 || /auth|authentication failed/i.test(msg))
  ) {
    return 'MongoDB Atlas authentication failed. Check the database username and password in MONGODB_URI.';
  }

  if (
    name === 'MongoNetworkError' ||
    name === 'MongoNetworkTimeoutError' ||
    name === 'MongoServerSelectionError' ||
    name === 'MongooseServerSelectionError' ||
    name === 'MongoWaitQueueTimeoutError' ||
    (name === 'MongooseError' && /timed out|connection|uri/i.test(msg))
  ) {
    return 'Unable to connect to MongoDB Atlas. Verify MONGODB_URI and allow 0.0.0.0/0 in Atlas Network Access.';
  }

  return null;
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

  // Handle all MongoDB / Mongoose connectivity, auth, and URI configuration errors
  const dbMessage = classifyDatabaseError(err);
  if (dbMessage) {
    console.error('Database error:', err.name, err.message);
    return res.status(503).json({
      success: false,
      message: dbMessage,
    });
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
