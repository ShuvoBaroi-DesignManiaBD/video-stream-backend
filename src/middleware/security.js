/**
 * Security Middleware Module - Ultra Performance Optimized
 * 
 * Provides security-related middleware with minimal overhead
 * 
 * @module SecurityMiddleware
 * @author Video Streaming Server
 * @version 3.0.0 (Ultra Performance Optimized)
 */

const config = require('../config');
const { createLogger } = require('../utils/logger');
const { ERROR_MESSAGES, HTTP_STATUS } = require('../utils/constants');

const logger = createLogger('SECURITY_MIDDLEWARE');

// Pre-computed security headers for maximum performance
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-XSS-Protection': '1; mode=block',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Server': 'Video-Streaming-Server'
};

/**
 * Ultra-fast security headers middleware
 * Applies essential security headers in one operation
 */
function securityHeaders(req, res, next) {
  // Apply all security headers in one operation
  res.set(SECURITY_HEADERS);
  next();
}

/**
 * Ultra-fast CORS middleware with pre-computed headers
 * @param {Object} options - CORS options
 * @returns {Function} Express middleware function
 */
function cors(options = {}) {
  const {
    allowedOrigins = ['*'],
    allowedMethods = ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders = ['Content-Type', 'Authorization', 'Range'],
    credentials = false
  } = options;
  
  // Pre-compute static headers for performance
  const staticHeaders = {
    'Access-Control-Allow-Methods': allowedMethods.join(', '),
    'Access-Control-Allow-Headers': allowedHeaders.join(', ')
  };
  
  if (credentials) {
    staticHeaders['Access-Control-Allow-Credentials'] = 'true';
  }
  
  const allowAll = allowedOrigins.includes('*');
  
  return (req, res, next) => {
    const origin = req.headers.origin;
    
    // Set origin header
    if (allowAll) {
      res.setHeader('Access-Control-Allow-Origin', '*');
    } else if (origin && allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
    }
    
    // Set static headers in one operation
    res.set(staticHeaders);
    
    // Handle preflight requests quickly
    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Max-Age', '86400');
      return res.status(204).end();
    }
    
    next();
  };
}

/**
 * Minimal input validation middleware
 * @param {Object} validationRules - Validation rules
 * @returns {Function} Express middleware function
 */
function validateInput(validationRules = {}) {
  return (req, res, next) => {
    // Skip validation if no rules provided for performance
    if (!validationRules || Object.keys(validationRules).length === 0) {
      return next();
    }
    
    const errors = [];
    
    // Fast query parameter validation
    if (validationRules.query) {
      for (const [param, rules] of Object.entries(validationRules.query)) {
        const value = req.query[param];
        if (rules.required && !value) {
          errors.push(`Query parameter '${param}' is required`);
        }
      }
    }
    
    // Fast body validation
    if (validationRules.body && req.body) {
      for (const [field, rules] of Object.entries(validationRules.body)) {
        const value = req.body[field];
        if (rules.required && !value) {
          errors.push(`Body field '${field}' is required`);
        }
      }
    }
    
    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors
      });
    }
    
    next();
  };
}

/**
 * Ultra-fast rate limiting middleware
 * @param {Object} options - Rate limiting options
 * @returns {Function} Express middleware function
 */
function rateLimit(options = {}) {
  const {
    windowMs = 15 * 60 * 1000, // 15 minutes
    max = 100, // limit each IP to 100 requests per windowMs
    message = 'Too many requests from this IP',
    skipSuccessfulRequests = false,
    skipFailedRequests = false
  } = options;
  
  // Use Map for better performance than object
  const clients = new Map();
  
  // Cleanup old entries periodically
  setInterval(() => {
    const now = Date.now();
    for (const [ip, data] of clients.entries()) {
      if (now - data.resetTime > windowMs) {
        clients.delete(ip);
      }
    }
  }, windowMs);
  
  return (req, res, next) => {
    const ip = req.ip || req.connection.remoteAddress;
    const now = Date.now();
    
    let clientData = clients.get(ip);
    
    if (!clientData || now - clientData.resetTime > windowMs) {
      clientData = {
        count: 1,
        resetTime: now
      };
      clients.set(ip, clientData);
    } else {
      clientData.count++;
    }
    
    // Set rate limit headers
    res.set({
      'X-RateLimit-Limit': max.toString(),
      'X-RateLimit-Remaining': Math.max(0, max - clientData.count).toString(),
      'X-RateLimit-Reset': new Date(clientData.resetTime + windowMs).toISOString()
    });
    
    if (clientData.count > max) {
      return res.status(429).json({
        success: false,
        error: message,
        retryAfter: Math.ceil((clientData.resetTime + windowMs - now) / 1000)
      });
    }
    
    next();
  };
}

/**
 * Content Security Policy middleware - minimal
 * @param {Object} options - CSP options
 * @returns {Function} Express middleware function
 */
function contentSecurityPolicy(options = {}) {
  const {
    directives = {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
      mediaSrc: ["'self'"],
      connectSrc: ["'self'"]
    }
  } = options;
  
  // Pre-compute CSP header value
  const cspValue = Object.entries(directives)
    .map(([directive, sources]) => {
      const kebabDirective = directive.replace(/([A-Z])/g, '-$1').toLowerCase();
      return `${kebabDirective} ${sources.join(' ')}`;
    })
    .join('; ');
  
  return (req, res, next) => {
    res.setHeader('Content-Security-Policy', cspValue);
    next();
  };
}

/**
 * Request sanitization middleware - minimal
 * @returns {Function} Express middleware function
 */
function sanitizeRequest() {
  return (req, res, next) => {
    // Basic XSS protection for query parameters
    if (req.query) {
      for (const [key, value] of Object.entries(req.query)) {
        if (typeof value === 'string') {
          req.query[key] = value.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
        }
      }
    }
    
    next();
  };
}

/**
 * IP whitelist middleware - ultra fast
 * @param {Array} allowedIPs - Array of allowed IP addresses
 * @returns {Function} Express middleware function
 */
function ipWhitelist(allowedIPs = []) {
  // Convert to Set for O(1) lookup
  const allowedSet = new Set(allowedIPs);
  
  return (req, res, next) => {
    if (allowedIPs.length === 0) {
      return next(); // No restrictions
    }
    
    const clientIP = req.ip || req.connection.remoteAddress;
    
    if (!allowedSet.has(clientIP)) {
      return res.status(403).json({
        success: false,
        error: 'Access denied',
        message: 'Your IP address is not allowed'
      });
    }
    
    next();
  };
}

/**
 * Request size limiter - minimal overhead
 * @param {Object} options - Size limit options
 * @returns {Function} Express middleware function
 */
function requestSizeLimit(options = {}) {
  const {
    maxSize = 10 * 1024 * 1024, // 10MB default
    message = 'Request entity too large'
  } = options;
  
  return (req, res, next) => {
    const contentLength = parseInt(req.headers['content-length'] || '0');
    
    if (contentLength > maxSize) {
      return res.status(413).json({
        success: false,
        error: message,
        maxSize: maxSize
      });
    }
    
    next();
  };
}

/**
 * Security middleware factory - combines multiple security measures
 * @param {Object} options - Security options
 * @returns {Array} Array of middleware functions
 */
function createSecurityMiddleware(options = {}) {
  const middleware = [];
  
  // Always include security headers
  middleware.push(securityHeaders);
  
  // Add CORS if specified
  if (options.cors !== false) {
    middleware.push(cors(options.cors || {}));
  }
  
  // Add CSP if specified
  if (options.csp) {
    middleware.push(contentSecurityPolicy(options.csp));
  }
  
  // Add rate limiting if specified
  if (options.rateLimit) {
    middleware.push(rateLimit(options.rateLimit));
  }
  
  // Add request sanitization if specified
  if (options.sanitize !== false) {
    middleware.push(sanitizeRequest());
  }
  
  // Add IP whitelist if specified
  if (options.ipWhitelist && options.ipWhitelist.length > 0) {
    middleware.push(ipWhitelist(options.ipWhitelist));
  }
  
  // Add request size limit if specified
  if (options.requestSizeLimit) {
    middleware.push(requestSizeLimit(options.requestSizeLimit));
  }
  
  return middleware;
}

module.exports = {
  securityHeaders,
  cors,
  validateInput,
  rateLimit,
  contentSecurityPolicy,
  sanitizeRequest,
  ipWhitelist,
  requestSizeLimit,
  createSecurityMiddleware
};