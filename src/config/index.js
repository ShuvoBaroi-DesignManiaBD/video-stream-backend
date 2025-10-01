/**
 * Configuration Management Module
 * 
 * Centralizes all environment variable handling and configuration validation
 * for the video streaming server. Provides default values and validation
 * for all configuration parameters.
 * 
 * @module Config
 * @author Video Streaming Server
 * @version 1.0.0
 */

// Load environment variables
require('dotenv').config();

/**
 * Configuration schema for validation
 */
const configSchema = {
  PORT: {
    type: 'number',
    default: 3000,
    required: false,
    min: 1,
    max: 65535
  },
  HOST: {
    type: 'string',
    default: 'localhost',
    required: false
  },
  VIDEO_DIRECTORY: {
    type: 'string',
    default: 'D:/ftp',
    required: false
  },
  AUTH_USER: {
    type: 'string',
    default: 'admin',
    required: false,
    minLength: 3
  },
  AUTH_PASS: {
    type: 'string',
    default: 'password',
    required: false,
    minLength: 6
  },
  DEBUG_MODE: {
    type: 'boolean',
    default: false,
    required: false
  },
  MAX_FILE_SIZE: {
    type: 'number',
    default: 2147483648, // 2GB
    required: false,
    min: 1024 // 1KB minimum
  }
};

/**
 * Rate limiting configuration
 */
const rateLimitConfig = {
  RATE_LIMIT_WINDOW: 15 * 60 * 1000, // 15 minutes
  RATE_LIMIT_MAX_REQUESTS: 100, // Max requests per window
  AUTH_RATE_LIMIT_MAX: 5 // Max auth attempts per window
};

/**
 * Validate configuration value based on schema
 * @param {string} key - Configuration key
 * @param {any} value - Value to validate
 * @param {Object} schema - Schema definition
 * @returns {any} Validated and converted value
 * @throws {Error} If validation fails
 */
function validateConfigValue(key, value, schema) {
  if (value === undefined || value === null) {
    if (schema.required) {
      throw new Error(`Required configuration ${key} is missing`);
    }
    return schema.default;
  }

  // Convert string values to appropriate types
  let convertedValue = value;
  
  if (schema.type === 'number') {
    convertedValue = parseInt(value, 10);
    if (isNaN(convertedValue)) {
      throw new Error(`Configuration ${key} must be a valid number`);
    }
    if (schema.min !== undefined && convertedValue < schema.min) {
      throw new Error(`Configuration ${key} must be at least ${schema.min}`);
    }
    if (schema.max !== undefined && convertedValue > schema.max) {
      throw new Error(`Configuration ${key} must be at most ${schema.max}`);
    }
  } else if (schema.type === 'boolean') {
    convertedValue = value === 'true' || value === true;
  } else if (schema.type === 'string') {
    convertedValue = String(value);
    if (schema.minLength !== undefined && convertedValue.length < schema.minLength) {
      throw new Error(`Configuration ${key} must be at least ${schema.minLength} characters long`);
    }
  }

  return convertedValue;
}

/**
 * Load and validate all configuration
 * @returns {Object} Validated configuration object
 */
function loadConfig() {
  const config = {};
  const errors = [];

  // Validate each configuration parameter
  for (const [key, schema] of Object.entries(configSchema)) {
    try {
      config[key] = validateConfigValue(key, process.env[key], schema);
    } catch (error) {
      errors.push(error.message);
    }
  }

  // Throw error if any validation failed
  if (errors.length > 0) {
    throw new Error(`Configuration validation failed:\n${errors.join('\n')}`);
  }

  return config;
}

/**
 * Main configuration object
 */
let config;

try {
  config = loadConfig();
} catch (error) {
  console.error('Configuration Error:', error.message);
  process.exit(1);
}

/**
 * Server configuration
 */
const server = {
  port: config.PORT,
  host: config.HOST,
  environment: process.env.NODE_ENV || 'development'
};

/**
 * Authentication configuration
 */
const auth = {
  username: config.AUTH_USER,
  password: config.AUTH_PASS
};

/**
 * Video configuration
 */
const video = {
  directory: config.VIDEO_DIRECTORY,
  maxFileSize: config.MAX_FILE_SIZE,
  allowedExtensions: ['.mp4', '.avi', '.mkv', '.mov', '.wmv', '.flv', '.webm', '.m4v']
};

/**
 * Security configuration
 */
const security = {
  rateLimit: rateLimitConfig,
  debugMode: config.DEBUG_MODE
};

/**
 * MIME types mapping for video files
 */
const mimeTypes = {
  '.mp4': 'video/mp4',
  '.avi': 'video/x-msvideo',
  '.mkv': 'video/x-matroska',
  '.mov': 'video/quicktime',
  '.wmv': 'video/x-ms-wmv',
  '.flv': 'video/x-flv',
  '.webm': 'video/webm',
  '.m4v': 'video/x-m4v'
};

/**
 * Get configuration summary for logging
 * @returns {Object} Configuration summary (without sensitive data)
 */
function getConfigSummary() {
  return {
    server: {
      port: server.port,
      host: server.host,
      environment: server.environment
    },
    video: {
      directory: video.directory,
      maxFileSize: video.maxFileSize,
      allowedExtensions: video.allowedExtensions
    },
    security: {
      debugMode: security.debugMode,
      rateLimitWindow: security.rateLimit.RATE_LIMIT_WINDOW,
      rateLimitMaxRequests: security.rateLimit.RATE_LIMIT_MAX_REQUESTS
    },
    auth: {
      username: auth.username,
      // Don't expose password in summary
      passwordConfigured: !!auth.password
    }
  };
}

// Export flat configuration for backward compatibility
module.exports = {
  // Flat exports for easy access
  PORT: config.PORT,
  HOST: config.HOST,
  VIDEO_DIRECTORY: config.VIDEO_DIRECTORY,
  AUTH_USER: config.AUTH_USER,
  AUTH_PASS: config.AUTH_PASS,
  DEBUG_MODE: config.DEBUG_MODE,
  MAX_FILE_SIZE: config.MAX_FILE_SIZE,
  NODE_ENV: process.env.NODE_ENV || 'development',
  
  // Rate limiting configuration
  RATE_LIMIT: {
    WINDOW_MS: rateLimitConfig.RATE_LIMIT_WINDOW,
    MAX_REQUESTS: rateLimitConfig.RATE_LIMIT_MAX_REQUESTS,
    AUTH_MAX_REQUESTS: rateLimitConfig.AUTH_RATE_LIMIT_MAX
  },
  
  // Structured exports
  server,
  auth,
  video,
  security,
  mimeTypes,
  getConfigSummary,
  
  // MIME types for easy access
  MIME_TYPES: mimeTypes,
  ALLOWED_EXTENSIONS: video.allowedExtensions
};