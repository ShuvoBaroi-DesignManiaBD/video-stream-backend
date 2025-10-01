/**
 * Validator Utility Module
 * 
 * Provides validation functions for file paths, security checks,
 * and input sanitization for the video streaming server.
 * 
 * @module Validator
 * @author Video Streaming Server
 * @version 1.0.0
 */

const path = require('path');
const fs = require('fs');
const config = require('../config');
const { createLogger } = require('./logger');

const logger = createLogger('VALIDATOR');

/**
 * Validator class for input validation and security checks
 */
class Validator {
  /**
   * Validate and sanitize file path to prevent directory traversal
   * @param {string} filename - The filename to validate
   * @param {string} baseDirectory - Base directory to validate against
   * @returns {string|null} Sanitized file path or null if invalid
   */
  static validateFilePath(filename, baseDirectory = config.video.directory) {
    try {
      // Remove any path traversal attempts
      const sanitizedFilename = path.basename(filename);
      
      // Check for suspicious patterns
      if (sanitizedFilename.includes('..') || 
          sanitizedFilename.includes('\\') || 
          sanitizedFilename.includes('/')) {
        logger.debug(`Suspicious filename detected: ${filename}`);
        return null;
      }
      
      // Ensure the resolved path is within the base directory
      const filePath = path.resolve(baseDirectory, sanitizedFilename);
      const resolvedBaseDir = path.resolve(baseDirectory);
      
      if (!filePath.startsWith(resolvedBaseDir)) {
        logger.debug(`Path traversal attempt detected: ${filename}`);
        return null;
      }
      
      return filePath;
    } catch (error) {
      logger.debug(`File path validation error: ${error.message}`);
      return null;
    }
  }

  /**
   * Check if file is an allowed video file
   * @param {string} filename - The filename to check
   * @returns {boolean} True if allowed video file
   */
  static isAllowedVideoFile(filename) {
    const ext = path.extname(filename).toLowerCase();
    return config.video.allowedExtensions.includes(ext);
  }

  /**
   * Validate file size against maximum allowed size
   * @param {number} fileSize - File size in bytes
   * @returns {boolean} True if file size is within limits
   */
  static isValidFileSize(fileSize) {
    return fileSize > 0 && fileSize <= config.video.maxFileSize;
  }

  /**
   * Sanitize query parameters for video listing
   * @param {Object} query - Query parameters object
   * @returns {Object} Sanitized query parameters
   */
  static sanitizeVideoQuery(query) {
    const sanitized = {};
    
    // Sanitize extension filter
    if (query.ext && typeof query.ext === 'string') {
      const ext = query.ext.toLowerCase().trim();
      if (ext.length > 0 && ext.length <= 10 && /^[a-z0-9]+$/.test(ext)) {
        sanitized.ext = ext.startsWith('.') ? ext : `.${ext}`;
      }
    }
    
    // Sanitize search term
    if (query.search && typeof query.search === 'string') {
      const search = query.search.trim();
      if (search.length > 0 && search.length <= 100) {
        // Remove potentially dangerous characters
        sanitized.search = search.replace(/[<>:"\/\\|?*]/g, '');
      }
    }
    
    return sanitized;
  }

  /**
   * Validate HTTP range header
   * @param {string} rangeHeader - Range header value
   * @param {number} fileSize - Total file size
   * @returns {Object|null} Parsed range object or null if invalid
   */
  static validateRange(rangeHeader, fileSize) {
    if (!rangeHeader || !rangeHeader.startsWith('bytes=')) {
      return null;
    }
    
    try {
      const parts = rangeHeader.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      
      // Validate range values
      if (isNaN(start) || start < 0 || start >= fileSize) {
        return null;
      }
      
      if (isNaN(end) || end < start || end >= fileSize) {
        return null;
      }
      
      return { start, end };
    } catch (error) {
      logger.debug(`Range validation error: ${error.message}`);
      return null;
    }
  }

  /**
   * Validate basic authentication credentials format
   * @param {string} authHeader - Authorization header value
   * @returns {Object|null} Parsed credentials or null if invalid
   */
  static validateAuthHeader(authHeader) {
    if (!authHeader || !authHeader.startsWith('Basic ')) {
      return null;
    }
    
    try {
      const credentials = Buffer.from(authHeader.slice(6), 'base64').toString('utf-8');
      const [username, password] = credentials.split(':');
      
      if (!username || !password) {
        return null;
      }
      
      return { username, password };
    } catch (error) {
      logger.debug(`Auth header validation error: ${error.message}`);
      return null;
    }
  }

  /**
   * Validate client IP address format
   * @param {string} ip - IP address to validate
   * @returns {boolean} True if valid IP address
   */
  static isValidIP(ip) {
    if (!ip || typeof ip !== 'string') {
      return false;
    }
    
    // IPv4 regex
    const ipv4Regex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
    
    // IPv6 regex (simplified)
    const ipv6Regex = /^(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$/;
    
    return ipv4Regex.test(ip) || ipv6Regex.test(ip) || ip === '::1' || ip === 'localhost';
  }

  /**
   * Sanitize filename for safe display
   * @param {string} filename - Filename to sanitize
   * @returns {string} Sanitized filename
   */
  static sanitizeFilename(filename) {
    if (!filename || typeof filename !== 'string') {
      return '';
    }
    
    // Remove or replace dangerous characters
    return filename
      .replace(/[<>:"\/\\|?*]/g, '_')
      .replace(/\.\./g, '_')
      .trim()
      .substring(0, 255); // Limit length
  }

  /**
   * Validate directory exists and is accessible
   * @param {string} directoryPath - Directory path to validate
   * @returns {boolean} True if directory exists and is accessible
   */
  static isValidDirectory(directoryPath) {
    try {
      const stats = fs.statSync(directoryPath);
      return stats.isDirectory();
    } catch (error) {
      return false;
    }
  }

  /**
   * Validate file exists and is accessible
   * @param {string} filePath - File path to validate
   * @returns {boolean} True if file exists and is accessible
   */
  static isValidFile(filePath) {
    try {
      const stats = fs.statSync(filePath);
      return stats.isFile();
    } catch (error) {
      return false;
    }
  }
}

module.exports = Validator;