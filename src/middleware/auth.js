/**
 * Authentication Middleware Module
 * 
 * Provides authentication middleware for protecting routes
 * and validating user credentials.
 * 
 * @module AuthMiddleware
 * @author Video Streaming Server
 * @version 1.0.0
 */

const AuthService = require('../services/AuthService');
const { createLogger } = require('../utils/logger');
const { ERROR_MESSAGES, HTTP_STATUS } = require('../utils/constants');

const logger = createLogger('AUTH_MIDDLEWARE');

/**
 * Authentication middleware factory
 * @param {Object} options - Authentication options
 * @param {boolean} options.required - Whether authentication is required
 * @param {string} options.realm - Authentication realm
 * @returns {Function} Express middleware function
 */
function createAuthMiddleware(options = {}) {
  const { required = true, realm = 'Video Streaming Server' } = options;
  
  return async (req, res, next) => {
    try {
      // Skip authentication if not required (for testing/development)
      if (!required) {
        logger.debug('Authentication skipped (not required)');
        return next();
      }
      
      // Extract authorization header
      const authHeader = req.headers.authorization;
      
      if (!authHeader) {
        logger.warn(`Authentication required but no authorization header provided for ${req.method} ${req.path}`);
        return sendAuthenticationRequired(res, realm);
      }
      
      // Authenticate request
      const authResult = await AuthService.authenticateRequest(req);
      
      if (!authResult.success) {
        logger.warn(`Authentication failed for ${req.method} ${req.path}: ${authResult.error}`);
        return sendAuthenticationRequired(res, realm);
      }
      
      // Add user information to request
      req.user = authResult.user;
      req.authenticated = true;
      
      logger.debug(`Authentication successful for user: ${authResult.user.username}`);
      next();
      
    } catch (error) {
      logger.error(`Authentication middleware error: ${error.message}`);
      return res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
        error: 'Authentication error',
        message: ERROR_MESSAGES.INTERNAL_ERROR
      });
    }
  };
}

/**
 * Send authentication required response
 * @param {Object} res - Express response object
 * @param {string} realm - Authentication realm
 */
function sendAuthenticationRequired(res, realm) {
  res.set('WWW-Authenticate', `Basic realm="${realm}"`);
  res.status(HTTP_STATUS.UNAUTHORIZED).json({
    error: 'Authentication required',
    message: ERROR_MESSAGES.AUTHENTICATION_REQUIRED
  });
}

/**
 * Basic authentication middleware (always required)
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Next middleware function
 */
async function requireAuth(req, res, next) {
  const authMiddleware = createAuthMiddleware({ required: true });
  return authMiddleware(req, res, next);
}

/**
 * Optional authentication middleware
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Next middleware function
 */
async function optionalAuth(req, res, next) {
  const authMiddleware = createAuthMiddleware({ required: false });
  return authMiddleware(req, res, next);
}

/**
 * Role-based authorization middleware
 * @param {string|Array} allowedRoles - Allowed roles
 * @returns {Function} Express middleware function
 */
function requireRole(allowedRoles) {
  const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
  
  return (req, res, next) => {
    try {
      // Check if user is authenticated
      if (!req.authenticated || !req.user) {
        logger.warn('Role check failed: User not authenticated');
        return res.status(HTTP_STATUS.UNAUTHORIZED).json({
          error: 'Authentication required',
          message: ERROR_MESSAGES.AUTHENTICATION_REQUIRED
        });
      }
      
      // Check if user has required role
      const userRole = req.user.role || 'user';
      
      if (!roles.includes(userRole)) {
        logger.warn(`Role check failed: User ${req.user.username} has role '${userRole}', required: ${roles.join(', ')}`);
        return res.status(HTTP_STATUS.FORBIDDEN).json({
          error: 'Insufficient permissions',
          message: ERROR_MESSAGES.INSUFFICIENT_PERMISSIONS
        });
      }
      
      logger.debug(`Role check passed: User ${req.user.username} has role '${userRole}'`);
      next();
      
    } catch (error) {
      logger.error(`Role authorization error: ${error.message}`);
      return res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
        error: 'Authorization error',
        message: ERROR_MESSAGES.INTERNAL_ERROR
      });
    }
  };
}

/**
 * IP-based access control middleware
 * @param {Object} options - IP access options
 * @param {Array} options.allowedIPs - List of allowed IP addresses
 * @param {Array} options.blockedIPs - List of blocked IP addresses
 * @returns {Function} Express middleware function
 */
function ipAccessControl(options = {}) {
  const { allowedIPs = [], blockedIPs = [] } = options;
  
  return (req, res, next) => {
    try {
      const clientIP = AuthService.getClientIP(req);
      
      // Check if IP is blocked
      if (blockedIPs.length > 0 && blockedIPs.includes(clientIP)) {
        logger.warn(`Access denied for blocked IP: ${clientIP}`);
        return res.status(HTTP_STATUS.FORBIDDEN).json({
          error: 'Access denied',
          message: 'Your IP address is not allowed to access this resource'
        });
      }
      
      // Check if IP is in allowed list (if allowedIPs is specified)
      if (allowedIPs.length > 0 && !allowedIPs.includes(clientIP)) {
        logger.warn(`Access denied for non-whitelisted IP: ${clientIP}`);
        return res.status(HTTP_STATUS.FORBIDDEN).json({
          error: 'Access denied',
          message: 'Your IP address is not allowed to access this resource'
        });
      }
      
      logger.debug(`IP access granted for: ${clientIP}`);
      next();
      
    } catch (error) {
      logger.error(`IP access control error: ${error.message}`);
      return res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
        error: 'Access control error',
        message: ERROR_MESSAGES.INTERNAL_ERROR
      });
    }
  };
}

/**
 * Session-based authentication middleware
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Next middleware function
 */
function sessionAuth(req, res, next) {
  try {
    // Check for session token in headers or cookies
    const sessionToken = req.headers['x-session-token'] || req.cookies?.sessionToken;
    
    if (!sessionToken) {
      logger.debug('No session token provided');
      return next(); // Continue without authentication
    }
    
    // Validate session token (implement session validation logic here)
    // This is a placeholder for session-based authentication
    logger.debug('Session authentication not implemented');
    next();
    
  } catch (error) {
    logger.error(`Session authentication error: ${error.message}`);
    next(); // Continue without authentication on error
  }
}

module.exports = {
  createAuthMiddleware,
  requireAuth,
  optionalAuth,
  requireRole,
  ipAccessControl,
  sessionAuth,
  sendAuthenticationRequired
};