/**
 * Error Handler Middleware Module
 * 
 * Provides centralized error handling for the video streaming server,
 * including logging, formatting, and appropriate response generation.
 * 
 * @module ErrorHandlerMiddleware
 * @author Video Streaming Server
 * @version 1.0.0
 */

const config = require('../config');
const { createLogger } = require('../utils/logger');
const { ERROR_MESSAGES, HTTP_STATUS } = require('../utils/constants');

const logger = createLogger('ERROR_HANDLER');

/**
 * Custom error class for application errors
 */
class AppError extends Error {
  constructor(message, statusCode = HTTP_STATUS.INTERNAL_SERVER_ERROR, code = null) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
    
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Custom error class for validation errors
 */
class ValidationError extends AppError {
  constructor(message, details = []) {
    super(message, HTTP_STATUS.BAD_REQUEST, 'VALIDATION_ERROR');
    this.name = 'ValidationError';
    this.details = details;
  }
}

/**
 * Custom error class for authentication errors
 */
class AuthenticationError extends AppError {
  constructor(message = ERROR_MESSAGES.AUTHENTICATION_REQUIRED) {
    super(message, HTTP_STATUS.UNAUTHORIZED, 'AUTHENTICATION_ERROR');
    this.name = 'AuthenticationError';
  }
}

/**
 * Custom error class for authorization errors
 */
class AuthorizationError extends AppError {
  constructor(message = ERROR_MESSAGES.INSUFFICIENT_PERMISSIONS) {
    super(message, HTTP_STATUS.FORBIDDEN, 'AUTHORIZATION_ERROR');
    this.name = 'AuthorizationError';
  }
}

/**
 * Custom error class for not found errors
 */
class NotFoundError extends AppError {
  constructor(message = ERROR_MESSAGES.FILE_NOT_FOUND) {
    super(message, HTTP_STATUS.NOT_FOUND, 'NOT_FOUND_ERROR');
    this.name = 'NotFoundError';
  }
}

/**
 * Custom error class for rate limit errors
 */
class RateLimitError extends AppError {
  constructor(message = ERROR_MESSAGES.RATE_LIMIT_EXCEEDED, retryAfter = null) {
    super(message, HTTP_STATUS.TOO_MANY_REQUESTS, 'RATE_LIMIT_ERROR');
    this.name = 'RateLimitError';
    this.retryAfter = retryAfter;
  }
}

/**
 * Main error handler middleware
 * @param {Error} err - Error object
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Next middleware function
 */
function errorHandler(err, req, res, next) {
  try {
    // Log the error
    logError(err, req);
    
    // Don't handle if response already sent
    if (res.headersSent) {
      return next(err);
    }
    
    // Determine error details
    const errorDetails = getErrorDetails(err);
    
    // Set error response headers
    setErrorHeaders(res, errorDetails);
    
    // Send error response
    res.status(errorDetails.statusCode).json(formatErrorResponse(errorDetails, req));
    
  } catch (handlerError) {
    logger.error(`Error in error handler: ${handlerError.message}`);
    
    // Fallback error response
    if (!res.headersSent) {
      res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
        error: 'Internal server error',
        message: 'An unexpected error occurred'
      });
    }
  }
}

/**
 * Log error with appropriate level and context
 * @param {Error} err - Error object
 * @param {Object} req - Express request object
 */
function logError(err, req) {
  const context = {
    method: req.method,
    url: req.url,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    timestamp: new Date().toISOString()
  };
  
  if (req.user) {
    context.user = req.user.username;
  }
  
  // Log based on error type and severity
  if (err.statusCode && err.statusCode < 500) {
    // Client errors (4xx) - log as warning
    logger.warn(`Client error: ${err.message}`, {
      error: err.name,
      statusCode: err.statusCode,
      code: err.code,
      context: context
    });
  } else {
    // Server errors (5xx) - log as error with stack trace
    logger.error(`Server error: ${err.message}`, {
      error: err.name,
      statusCode: err.statusCode || HTTP_STATUS.INTERNAL_SERVER_ERROR,
      code: err.code,
      stack: err.stack,
      context: context
    });
  }
}

/**
 * Get error details from error object
 * @param {Error} err - Error object
 * @returns {Object} Error details
 */
function getErrorDetails(err) {
  // Handle known application errors
  if (err.isOperational) {
    return {
      statusCode: err.statusCode,
      code: err.code,
      message: err.message,
      details: err.details || null,
      retryAfter: err.retryAfter || null
    };
  }
  
  // Handle specific Node.js errors
  if (err.code === 'ENOENT') {
    return {
      statusCode: HTTP_STATUS.NOT_FOUND,
      code: 'FILE_NOT_FOUND',
      message: ERROR_MESSAGES.FILE_NOT_FOUND
    };
  }
  
  if (err.code === 'EACCES') {
    return {
      statusCode: HTTP_STATUS.FORBIDDEN,
      code: 'ACCESS_DENIED',
      message: 'Access denied to the requested resource'
    };
  }
  
  if (err.code === 'EMFILE' || err.code === 'ENFILE') {
    return {
      statusCode: HTTP_STATUS.SERVICE_UNAVAILABLE,
      code: 'TOO_MANY_FILES',
      message: 'Server is temporarily unable to handle the request'
    };
  }
  
  // Handle validation errors
  if (err.name === 'ValidationError') {
    return {
      statusCode: HTTP_STATUS.BAD_REQUEST,
      code: 'VALIDATION_ERROR',
      message: err.message,
      details: err.details
    };
  }
  
  // Handle JSON parsing errors
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return {
      statusCode: HTTP_STATUS.BAD_REQUEST,
      code: 'INVALID_JSON',
      message: 'Invalid JSON in request body'
    };
  }
  
  // Handle range request errors
  if (err.message && err.message.includes('Range')) {
    return {
      statusCode: HTTP_STATUS.RANGE_NOT_SATISFIABLE,
      code: 'INVALID_RANGE',
      message: ERROR_MESSAGES.RANGE_NOT_SATISFIABLE
    };
  }
  
  // Default to internal server error
  return {
    statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    code: 'INTERNAL_ERROR',
    message: config.DEBUG_MODE ? err.message : ERROR_MESSAGES.INTERNAL_ERROR
  };
}

/**
 * Set appropriate error response headers
 * @param {Object} res - Express response object
 * @param {Object} errorDetails - Error details
 */
function setErrorHeaders(res, errorDetails) {
  // Set content type
  res.set('Content-Type', 'application/json');
  
  // Set retry-after header for rate limit errors
  if (errorDetails.retryAfter) {
    res.set('Retry-After', errorDetails.retryAfter);
  }
  
  // Set cache control for error responses
  res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
}

/**
 * Format error response object
 * @param {Object} errorDetails - Error details
 * @param {Object} req - Express request object
 * @returns {Object} Formatted error response
 */
function formatErrorResponse(errorDetails, req) {
  const response = {
    error: getErrorTitle(errorDetails.statusCode),
    message: errorDetails.message,
    statusCode: errorDetails.statusCode,
    timestamp: new Date().toISOString(),
    path: req.url
  };
  
  // Add error code if available
  if (errorDetails.code) {
    response.code = errorDetails.code;
  }
  
  // Add validation details if available
  if (errorDetails.details) {
    response.details = errorDetails.details;
  }
  
  // Add retry after if available
  if (errorDetails.retryAfter) {
    response.retryAfter = errorDetails.retryAfter;
  }
  
  // Add request ID if available
  if (req.id) {
    response.requestId = req.id;
  }
  
  // Add debug information in debug mode
  if (config.DEBUG_MODE && errorDetails.stack) {
    response.stack = errorDetails.stack;
  }
  
  return response;
}

/**
 * Get error title based on status code
 * @param {number} statusCode - HTTP status code
 * @returns {string} Error title
 */
function getErrorTitle(statusCode) {
  const titles = {
    400: 'Bad Request',
    401: 'Unauthorized',
    403: 'Forbidden',
    404: 'Not Found',
    405: 'Method Not Allowed',
    406: 'Not Acceptable',
    408: 'Request Timeout',
    409: 'Conflict',
    410: 'Gone',
    413: 'Payload Too Large',
    414: 'URI Too Long',
    415: 'Unsupported Media Type',
    416: 'Range Not Satisfiable',
    422: 'Unprocessable Entity',
    429: 'Too Many Requests',
    500: 'Internal Server Error',
    501: 'Not Implemented',
    502: 'Bad Gateway',
    503: 'Service Unavailable',
    504: 'Gateway Timeout'
  };
  
  return titles[statusCode] || 'Unknown Error';
}

/**
 * 404 Not Found handler
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Next middleware function
 */
function notFoundHandler(req, res, next) {
  const error = new NotFoundError(`Route not found: ${req.method} ${req.url}`);
  next(error);
}

/**
 * Async error wrapper for route handlers
 * @param {Function} fn - Async route handler function
 * @returns {Function} Wrapped function
 */
function asyncErrorHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * Create error with specific type
 * @param {string} type - Error type
 * @param {string} message - Error message
 * @param {*} extra - Extra error data
 * @returns {Error} Created error
 */
function createError(type, message, extra = {}) {
  switch (type) {
    case 'validation':
      return new ValidationError(message, extra.details);
    case 'authentication':
      return new AuthenticationError(message);
    case 'authorization':
      return new AuthorizationError(message);
    case 'notFound':
      return new NotFoundError(message);
    case 'rateLimit':
      return new RateLimitError(message, extra.retryAfter);
    default:
      return new AppError(message, extra.statusCode, extra.code);
  }
}

module.exports = {
  errorHandler,
  notFoundHandler,
  asyncErrorHandler,
  createError,
  AppError,
  ValidationError,
  AuthenticationError,
  AuthorizationError,
  NotFoundError,
  RateLimitError,
  logError,
  getErrorDetails,
  formatErrorResponse
};