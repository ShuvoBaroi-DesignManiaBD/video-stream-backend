/**
 * Authentication Service Module
 * 
 * Handles all authentication-related business logic including
 * credential validation, authentication attempts tracking, and
 * security-related operations.
 * 
 * @module AuthService
 * @author Video Streaming Server
 * @version 1.0.0
 */

const config = require('../config');
const Validator = require('../utils/validator');
const { createLogger } = require('../utils/logger');
const { ERROR_MESSAGES, AUTH_REALMS } = require('../utils/constants');

const logger = createLogger('AUTH_SERVICE');

/**
 * Authentication Service class for handling authentication operations
 */
class AuthService {
  /**
   * Validate user credentials
   * @param {string} username - Username to validate
   * @param {string} password - Password to validate
   * @returns {boolean} True if credentials are valid
   */
  static validateCredentials(username, password) {
    try {
      // Basic validation
      if (!username || !password) {
        logger.debug('Missing username or password');
        return false;
      }
      
      // Check against configured credentials
      const isValid = username === config.auth.username && password === config.auth.password;
      
      if (isValid) {
        logger.debug(`Successful credential validation for user: ${username}`);
      } else {
        logger.warn(`Failed credential validation for user: ${username}`);
      }
      
      return isValid;
    } catch (error) {
      logger.error(`Error validating credentials: ${error.message}`);
      return false;
    }
  }

  /**
   * Parse and validate authorization header
   * @param {string} authHeader - Authorization header value
   * @returns {Object} Parsed authentication result
   */
  static parseAuthHeader(authHeader) {
    try {
      // Validate header format
      const credentials = Validator.validateAuthHeader(authHeader);
      
      if (!credentials) {
        logger.debug('Invalid authorization header format');
        return {
          valid: false,
          error: ERROR_MESSAGES.AUTH_INVALID_FORMAT,
          statusCode: 401
        };
      }
      
      // Validate credentials
      const isValid = this.validateCredentials(credentials.username, credentials.password);
      
      if (isValid) {
        return {
          valid: true,
          username: credentials.username
        };
      } else {
        return {
          valid: false,
          error: ERROR_MESSAGES.AUTH_INVALID_CREDENTIALS,
          statusCode: 401,
          username: credentials.username
        };
      }
      
    } catch (error) {
      logger.error(`Error parsing auth header: ${error.message}`);
      return {
        valid: false,
        error: ERROR_MESSAGES.AUTH_FAILED,
        statusCode: 401
      };
    }
  }

  /**
   * Authenticate request
   * @param {Object} req - Express request object
   * @returns {Object} Authentication result
   */
  static authenticateRequest(req) {
    try {
      const authHeader = req.headers.authorization;
      const clientIP = req.ip || req.connection.remoteAddress;
      
      // Check if authorization header is present
      if (!authHeader) {
        logger.debug('Missing authorization header');
        return {
          authenticated: false,
          error: ERROR_MESSAGES.AUTH_MISSING_HEADER,
          statusCode: 401,
          headers: {
            'WWW-Authenticate': `Basic realm="${AUTH_REALMS.VIDEO_SERVER}"`
          }
        };
      }
      
      // Parse and validate authorization header
      const authResult = this.parseAuthHeader(authHeader);
      
      if (authResult.valid) {
        logger.info(`Successful authentication for user: ${authResult.username} from IP: ${clientIP}`);
        return {
          authenticated: true,
          username: authResult.username,
          clientIP: clientIP
        };
      } else {
        logger.warn(`Failed authentication attempt from IP: ${clientIP}`);
        return {
          authenticated: false,
          error: authResult.error,
          statusCode: authResult.statusCode,
          username: authResult.username,
          clientIP: clientIP,
          headers: {
            'WWW-Authenticate': `Basic realm="${AUTH_REALMS.VIDEO_SERVER}"`
          }
        };
      }
      
    } catch (error) {
      logger.error(`Authentication error: ${error.message}`);
      return {
        authenticated: false,
        error: ERROR_MESSAGES.AUTH_FAILED,
        statusCode: 401,
        headers: {
          'WWW-Authenticate': `Basic realm="${AUTH_REALMS.VIDEO_SERVER}"`
        }
      };
    }
  }

  /**
   * Generate authentication challenge response
   * @param {string} realm - Authentication realm
   * @returns {Object} Challenge response headers
   */
  static generateAuthChallenge(realm = AUTH_REALMS.VIDEO_SERVER) {
    return {
      'WWW-Authenticate': `Basic realm="${realm}"`
    };
  }

  /**
   * Check if authentication is enabled
   * @returns {boolean} True if authentication is enabled
   */
  static isAuthEnabled() {
    return !!(config.auth.username && config.auth.password);
  }

  /**
   * Get authentication configuration (without sensitive data)
   * @returns {Object} Authentication configuration summary
   */
  static getAuthConfig() {
    return {
      enabled: this.isAuthEnabled(),
      username: config.auth.username,
      realm: AUTH_REALMS.VIDEO_SERVER,
      // Don't expose password
      passwordConfigured: !!config.auth.password
    };
  }

  /**
   * Validate client IP address
   * @param {string} clientIP - Client IP address
   * @returns {boolean} True if IP is valid
   */
  static isValidClientIP(clientIP) {
    return Validator.isValidIP(clientIP);
  }

  /**
   * Log authentication event
   * @param {string} event - Event type (success, failure, attempt)
   * @param {string} username - Username
   * @param {string} clientIP - Client IP address
   * @param {Object} details - Additional details
   */
  static logAuthEvent(event, username, clientIP, details = {}) {
    const logData = {
      event: event,
      username: username || 'unknown',
      clientIP: clientIP || 'unknown',
      timestamp: new Date().toISOString(),
      ...details
    };
    
    switch (event) {
      case 'success':
        logger.info(`AUTH SUCCESS - ${JSON.stringify(logData)}`);
        break;
      case 'failure':
        logger.warn(`AUTH FAILURE - ${JSON.stringify(logData)}`);
        break;
      case 'attempt':
        logger.debug(`AUTH ATTEMPT - ${JSON.stringify(logData)}`);
        break;
      default:
        logger.info(`AUTH EVENT - ${JSON.stringify(logData)}`);
    }
  }

  /**
   * Create authentication middleware function
   * @param {Object} options - Middleware options
   * @returns {Function} Express middleware function
   */
  static createAuthMiddleware(options = {}) {
    return (req, res, next) => {
      const authResult = this.authenticateRequest(req);
      
      if (authResult.authenticated) {
        // Add user info to request
        req.user = {
          username: authResult.username,
          clientIP: authResult.clientIP
        };
        
        // Log successful authentication
        this.logAuthEvent('success', authResult.username, authResult.clientIP);
        
        next();
      } else {
        // Set authentication headers
        if (authResult.headers) {
          Object.keys(authResult.headers).forEach(header => {
            res.setHeader(header, authResult.headers[header]);
          });
        }
        
        // Log failed authentication
        this.logAuthEvent('failure', authResult.username, authResult.clientIP, {
          error: authResult.error
        });
        
        res.status(authResult.statusCode).json({
          error: 'Authentication failed',
          message: authResult.error
        });
      }
    };
  }
}

module.exports = AuthService;