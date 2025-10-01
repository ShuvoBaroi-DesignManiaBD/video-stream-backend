/**
 * Rate Limiting Middleware Module
 * 
 * Provides rate limiting functionality to prevent abuse
 * and ensure fair usage of the video streaming server.
 * 
 * @module RateLimitMiddleware
 * @author Video Streaming Server
 * @version 1.0.0
 */

const config = require('../config');
const { createLogger } = require('../utils/logger');
const { ERROR_MESSAGES, HTTP_STATUS, RATE_LIMIT_TYPES } = require('../utils/constants');

const logger = createLogger('RATE_LIMIT');

// In-memory store for rate limiting (in production, use Redis or similar)
const rateLimitStore = new Map();

/**
 * Rate limiting middleware factory
 * @param {Object} options - Rate limiting options
 * @param {number} options.windowMs - Time window in milliseconds
 * @param {number} options.maxRequests - Maximum requests per window
 * @param {string} options.keyGenerator - Function to generate rate limit key
 * @param {string} options.message - Custom error message
 * @param {boolean} options.skipSuccessfulRequests - Skip counting successful requests
 * @param {boolean} options.skipFailedRequests - Skip counting failed requests
 * @returns {Function} Express middleware function
 */
function createRateLimit(options = {}) {
  const {
    windowMs = config.RATE_LIMIT.WINDOW_MS,
    maxRequests = config.RATE_LIMIT.MAX_REQUESTS,
    keyGenerator = defaultKeyGenerator,
    message = ERROR_MESSAGES.RATE_LIMIT_EXCEEDED,
    skipSuccessfulRequests = false,
    skipFailedRequests = false
  } = options;
  
  return async (req, res, next) => {
    try {
      const key = keyGenerator(req);
      const now = Date.now();
      
      // Get or create rate limit entry
      let rateLimitEntry = rateLimitStore.get(key);
      
      if (!rateLimitEntry) {
        rateLimitEntry = {
          count: 0,
          resetTime: now + windowMs,
          firstRequest: now
        };
        rateLimitStore.set(key, rateLimitEntry);
      }
      
      // Reset if window has expired
      if (now > rateLimitEntry.resetTime) {
        rateLimitEntry.count = 0;
        rateLimitEntry.resetTime = now + windowMs;
        rateLimitEntry.firstRequest = now;
      }
      
      // Check if limit exceeded
      if (rateLimitEntry.count >= maxRequests) {
        const resetTimeSeconds = Math.ceil((rateLimitEntry.resetTime - now) / 1000);
        
        logger.warn(`Rate limit exceeded for key: ${key} (${rateLimitEntry.count}/${maxRequests})`);
        
        // Set rate limit headers
        res.set({
          'X-RateLimit-Limit': maxRequests,
          'X-RateLimit-Remaining': 0,
          'X-RateLimit-Reset': Math.ceil(rateLimitEntry.resetTime / 1000),
          'Retry-After': resetTimeSeconds
        });
        
        return res.status(HTTP_STATUS.TOO_MANY_REQUESTS).json({
          error: 'Rate limit exceeded',
          message: message,
          retryAfter: resetTimeSeconds
        });
      }
      
      // Increment counter (will be decremented if request should be skipped)
      rateLimitEntry.count++;
      
      // Set rate limit headers
      res.set({
        'X-RateLimit-Limit': maxRequests,
        'X-RateLimit-Remaining': Math.max(0, maxRequests - rateLimitEntry.count),
        'X-RateLimit-Reset': Math.ceil(rateLimitEntry.resetTime / 1000)
      });
      
      // Handle response to potentially skip counting
      if (skipSuccessfulRequests || skipFailedRequests) {
        const originalSend = res.send;
        const originalJson = res.json;
        
        res.send = function(body) {
          handleResponseForSkipping(res.statusCode, rateLimitEntry, skipSuccessfulRequests, skipFailedRequests);
          return originalSend.call(this, body);
        };
        
        res.json = function(obj) {
          handleResponseForSkipping(res.statusCode, rateLimitEntry, skipSuccessfulRequests, skipFailedRequests);
          return originalJson.call(this, obj);
        };
      }
      
      logger.debug(`Rate limit check passed for key: ${key} (${rateLimitEntry.count}/${maxRequests})`);
      next();
      
    } catch (error) {
      logger.error(`Rate limiting middleware error: ${error.message}`);
      next(error);
    }
  };
}

/**
 * Handle response for skipping rate limit counting
 * @param {number} statusCode - Response status code
 * @param {Object} rateLimitEntry - Rate limit entry
 * @param {boolean} skipSuccessfulRequests - Skip successful requests
 * @param {boolean} skipFailedRequests - Skip failed requests
 */
function handleResponseForSkipping(statusCode, rateLimitEntry, skipSuccessfulRequests, skipFailedRequests) {
  const isSuccessful = statusCode >= 200 && statusCode < 300;
  const isFailed = statusCode >= 400;
  
  if ((skipSuccessfulRequests && isSuccessful) || (skipFailedRequests && isFailed)) {
    rateLimitEntry.count = Math.max(0, rateLimitEntry.count - 1);
  }
}

/**
 * Default key generator for rate limiting
 * @param {Object} req - Express request object
 * @returns {string} Rate limit key
 */
function defaultKeyGenerator(req) {
  return req.ip || req.connection.remoteAddress || 'unknown';
}

/**
 * User-based key generator
 * @param {Object} req - Express request object
 * @returns {string} Rate limit key
 */
function userKeyGenerator(req) {
  if (req.user && req.user.username) {
    return `user:${req.user.username}`;
  }
  return defaultKeyGenerator(req);
}

/**
 * Endpoint-based key generator
 * @param {Object} req - Express request object
 * @returns {string} Rate limit key
 */
function endpointKeyGenerator(req) {
  const ip = req.ip || req.connection.remoteAddress || 'unknown';
  const endpoint = `${req.method}:${req.route?.path || req.path}`;
  return `${ip}:${endpoint}`;
}

/**
 * General rate limiting middleware
 */
const generalRateLimit = createRateLimit({
  windowMs: config.RATE_LIMIT.WINDOW_MS,
  maxRequests: config.RATE_LIMIT.MAX_REQUESTS,
  keyGenerator: defaultKeyGenerator
});

/**
 * Authentication rate limiting middleware
 */
const authRateLimit = createRateLimit({
  windowMs: config.RATE_LIMIT.AUTH_WINDOW_MS,
  maxRequests: config.RATE_LIMIT.AUTH_MAX_REQUESTS,
  keyGenerator: defaultKeyGenerator,
  message: 'Too many authentication attempts, please try again later',
  skipSuccessfulRequests: true // Only count failed auth attempts
});

/**
 * Video streaming rate limiting middleware
 */
const streamRateLimit = createRateLimit({
  windowMs: config.RATE_LIMIT.STREAM_WINDOW_MS,
  maxRequests: config.RATE_LIMIT.STREAM_MAX_REQUESTS,
  keyGenerator: userKeyGenerator,
  message: 'Too many streaming requests, please wait before requesting more videos'
});

/**
 * API rate limiting middleware
 */
const apiRateLimit = createRateLimit({
  windowMs: config.RATE_LIMIT.API_WINDOW_MS,
  maxRequests: config.RATE_LIMIT.API_MAX_REQUESTS,
  keyGenerator: endpointKeyGenerator,
  message: 'API rate limit exceeded, please slow down your requests'
});

/**
 * Strict rate limiting for sensitive operations
 */
const strictRateLimit = createRateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  maxRequests: 10,
  keyGenerator: defaultKeyGenerator,
  message: 'Too many requests for this sensitive operation'
});

/**
 * Clean up expired rate limit entries
 */
function cleanupExpiredEntries() {
  const now = Date.now();
  let cleanedCount = 0;
  
  for (const [key, entry] of rateLimitStore.entries()) {
    if (now > entry.resetTime + (5 * 60 * 1000)) { // Clean entries 5 minutes after expiry
      rateLimitStore.delete(key);
      cleanedCount++;
    }
  }
  
  if (cleanedCount > 0) {
    logger.debug(`Cleaned up ${cleanedCount} expired rate limit entries`);
  }
}

/**
 * Get rate limit statistics
 * @returns {Object} Rate limit statistics
 */
function getRateLimitStats() {
  const now = Date.now();
  const stats = {
    totalEntries: rateLimitStore.size,
    activeEntries: 0,
    expiredEntries: 0,
    topKeys: []
  };
  
  const keyStats = [];
  
  for (const [key, entry] of rateLimitStore.entries()) {
    if (now <= entry.resetTime) {
      stats.activeEntries++;
      keyStats.push({
        key: key,
        count: entry.count,
        resetTime: entry.resetTime,
        remaining: Math.ceil((entry.resetTime - now) / 1000)
      });
    } else {
      stats.expiredEntries++;
    }
  }
  
  // Sort by count and get top 10
  stats.topKeys = keyStats
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);
  
  return stats;
}

/**
 * Reset rate limit for a specific key
 * @param {string} key - Rate limit key to reset
 * @returns {boolean} Success status
 */
function resetRateLimit(key) {
  try {
    const deleted = rateLimitStore.delete(key);
    if (deleted) {
      logger.info(`Rate limit reset for key: ${key}`);
    }
    return deleted;
  } catch (error) {
    logger.error(`Error resetting rate limit for key ${key}: ${error.message}`);
    return false;
  }
}

// Start cleanup interval
setInterval(cleanupExpiredEntries, 5 * 60 * 1000); // Clean every 5 minutes

module.exports = {
  createRateLimit,
  generalRateLimit,
  authRateLimit,
  streamRateLimit,
  apiRateLimit,
  strictRateLimit,
  defaultKeyGenerator,
  userKeyGenerator,
  endpointKeyGenerator,
  cleanupExpiredEntries,
  getRateLimitStats,
  resetRateLimit
};