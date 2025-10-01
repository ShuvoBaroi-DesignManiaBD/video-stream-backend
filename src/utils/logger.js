/**
 * Logger Utility Module
 * 
 * Provides centralized logging functionality with different log levels,
 * timestamps, and debug mode support for the video streaming server.
 * 
 * @module Logger
 * @author Video Streaming Server
 * @version 1.0.0
 */

const config = require('../config');

/**
 * Logger class for centralized logging
 */
class Logger {
  /**
   * Create a new Logger instance
   * @param {string} module - Module name for logging context
   */
  constructor(module = 'APP') {
    this.module = module;
    this.debugMode = config.security.debugMode;
  }

  /**
   * Format log message with timestamp and level
   * @param {string} message - Message to log
   * @param {string} level - Log level
   * @returns {string} Formatted log message
   */
  formatMessage(message, level) {
    const timestamp = new Date().toISOString();
    const prefix = level.toUpperCase();
    return `[${timestamp}] [${prefix}] [${this.module}] ${message}`;
  }

  /**
   * Log info level message
   * @param {string} message - Message to log
   */
  info(message) {
    console.log(this.formatMessage(message, 'info'));
  }

  /**
   * Log warning level message
   * @param {string} message - Message to log
   */
  warn(message) {
    console.warn(this.formatMessage(message, 'warn'));
  }

  /**
   * Log error level message
   * @param {string} message - Message to log
   */
  error(message) {
    console.error(this.formatMessage(message, 'error'));
  }

  /**
   * Log debug level message (only when debug mode is enabled)
   * @param {string} message - Debug message
   */
  debug(message) {
    if (this.debugMode) {
      console.log(this.formatMessage(message, 'debug'));
    }
  }

  /**
   * Log request information
   * @param {Object} req - Express request object
   * @param {string} action - Action being performed
   */
  logRequest(req, action = 'REQUEST') {
    const clientIP = req.ip || req.connection.remoteAddress;
    const userAgent = req.get('User-Agent') || 'Unknown';
    this.info(`${action} ${req.method} ${req.url} - ${clientIP} - ${userAgent}`);
  }

  /**
   * Log authentication attempt
   * @param {string} username - Username attempting authentication
   * @param {boolean} success - Whether authentication was successful
   * @param {string} clientIP - Client IP address
   */
  logAuth(username, success, clientIP) {
    const status = success ? 'SUCCESS' : 'FAILED';
    const level = success ? 'info' : 'warn';
    this[level](`AUTH ${status} - User: ${username} - IP: ${clientIP}`);
  }

  /**
   * Log file operation
   * @param {string} operation - Operation type (stream, list, etc.)
   * @param {string} filename - File being operated on
   * @param {Object} details - Additional details
   */
  logFileOperation(operation, filename, details = {}) {
    const detailsStr = Object.keys(details).length > 0 
      ? ` - ${JSON.stringify(details)}` 
      : '';
    this.info(`FILE ${operation.toUpperCase()} - ${filename}${detailsStr}`);
  }

  /**
   * Log rate limit event
   * @param {string} clientIP - Client IP address
   * @param {string} type - Rate limit type
   * @param {number} retryAfter - Retry after seconds
   */
  logRateLimit(clientIP, type, retryAfter) {
    this.warn(`RATE LIMIT ${type.toUpperCase()} - IP: ${clientIP} - Retry after: ${retryAfter}s`);
  }

  /**
   * Log server startup information
   * @param {Object} config - Server configuration
   */
  logStartup(config) {
    this.info('🚀 Video Streaming Server started successfully!');
    this.info(`📍 Server URL: http://${config.server.host}:${config.server.port}`);
    this.info(`📁 Video Directory: ${config.video.directory}`);
    this.info(`🔐 Authentication: ${config.auth.username} (Basic Auth)`);
    this.info(`📹 Supported formats: ${config.video.allowedExtensions.join(', ')}`);
    this.info(`🐛 Debug mode: ${config.security.debugMode ? 'enabled' : 'disabled'}`);
  }
}

/**
 * Create default logger instance
 */
const defaultLogger = new Logger();

/**
 * Create logger for specific module
 * @param {string} module - Module name
 * @returns {Logger} Logger instance for the module
 */
function createLogger(module) {
  return new Logger(module);
}

module.exports = {
  Logger,
  createLogger,
  // Export default logger methods for backward compatibility
  info: defaultLogger.info.bind(defaultLogger),
  warn: defaultLogger.warn.bind(defaultLogger),
  error: defaultLogger.error.bind(defaultLogger),
  debug: defaultLogger.debug.bind(defaultLogger),
  logRequest: defaultLogger.logRequest.bind(defaultLogger),
  logAuth: defaultLogger.logAuth.bind(defaultLogger),
  logFileOperation: defaultLogger.logFileOperation.bind(defaultLogger),
  logRateLimit: defaultLogger.logRateLimit.bind(defaultLogger),
  logStartup: defaultLogger.logStartup.bind(defaultLogger)
};