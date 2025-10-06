/**
 * Constants Utility Module
 * 
 * Defines all constants, error messages, and static values
 * used throughout the video streaming server application.
 * 
 * @module Constants
 * @author Video Streaming Server
 * @version 1.0.0
 */

/**
 * HTTP Status Codes
 */
const HTTP_STATUS = {
  OK: 200,
  PARTIAL_CONTENT: 206,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  PAYLOAD_TOO_LARGE: 413,
  RANGE_NOT_SATISFIABLE: 416,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_SERVER_ERROR: 500,
  SERVICE_UNAVAILABLE: 503
};

/**
 * Error Messages
 */
const ERROR_MESSAGES = {
  // Authentication errors
  AUTH_MISSING_HEADER: 'Missing or invalid authorization header',
  AUTH_INVALID_FORMAT: 'Invalid authentication format',
  AUTH_INVALID_CREDENTIALS: 'Invalid credentials',
  AUTH_FAILED: 'Authentication failed',
  
  // File errors
  FILE_NOT_FOUND: 'The requested video file does not exist',
  FILE_INVALID_PATH: 'The requested filename is not valid',
  FILE_TYPE_NOT_ALLOWED: 'Only video files are allowed for streaming',
  FILE_TOO_LARGE: 'The requested file exceeds the maximum allowed size',
  FILE_NOT_ACCESSIBLE: 'The requested file cannot be accessed',
  
  // Directory errors
  DIR_NOT_FOUND: 'The configured video directory does not exist',
  DIR_READ_ERROR: 'An error occurred while reading the video directory',
  
  // Rate limiting errors
  RATE_LIMIT_EXCEEDED: 'Rate limit exceeded',
  
  // Range request errors
  RANGE_NOT_SATISFIABLE: 'The requested range is not valid',
  
  // General errors
  INTERNAL_ERROR: 'An unexpected error occurred',
  STREAMING_FAILED: 'An error occurred while streaming the video',
  ENDPOINT_NOT_FOUND: 'The requested endpoint does not exist'
};

/**
 * Success Messages
 */
const SUCCESS_MESSAGES = {
  SERVER_HEALTHY: 'Server is healthy and operational',
  VIDEO_LIST_SUCCESS: 'Video list retrieved successfully',
  VIDEOS_RETRIEVED: 'Videos retrieved successfully',
  VIDEO_INFO_RETRIEVED: 'Video information retrieved successfully',
  SEARCH_COMPLETED: 'Search completed successfully',
  STATISTICS_RETRIEVED: 'Statistics retrieved successfully',
  METADATA_RETRIEVED: 'Metadata retrieved successfully',
  VIDEO_EXISTS: 'Video exists',
  STREAM_SUCCESS: 'Video streaming initiated successfully'
};

/**
 * Log Messages
 */
const LOG_MESSAGES = {
  SERVER_STARTING: 'Starting video streaming server...',
  SERVER_STARTED: 'Video streaming server started successfully',
  SERVER_STOPPING: 'Shutting down server gracefully...',
  DIR_CHECK_SUCCESS: 'Video directory found and accessible',
  DIR_CHECK_WARNING: 'Warning: Video directory does not exist',
  CONFIG_LOADED: 'Configuration loaded successfully',
  CONFIG_ERROR: 'Configuration validation failed'
};

/**
 * Cache Control Headers
 */
const CACHE_CONTROL = {
  VIDEO_STREAM: 'public, max-age=3600',
  API_RESPONSE: 'no-cache, no-store, must-revalidate',
  STATIC_CONTENT: 'public, max-age=86400'
};

/**
 * Security Headers
 */
const SECURITY_HEADERS = {
  FRAME_OPTIONS: 'DENY',
  CONTENT_TYPE_OPTIONS: 'nosniff',
  XSS_PROTECTION: '1; mode=block',
  REFERRER_POLICY: 'strict-origin-when-cross-origin',
  CONTENT_SECURITY_POLICY: "default-src 'self'; media-src 'self'; script-src 'none'; object-src 'none';"
};

/**
 * Rate Limiting Types
 */
const RATE_LIMIT_TYPES = {
  GENERAL: 'general',
  AUTH: 'auth',
  STREAMING: 'streaming'
};

/**
 * File Operation Types
 */
const FILE_OPERATIONS = {
  LIST: 'list',
  STREAM: 'stream',
  VALIDATE: 'validate',
  ACCESS: 'access'
};

/**
 * Authentication Realms
 */
const AUTH_REALMS = {
  VIDEO_SERVER: 'Video Streaming Server'
};

/**
 * Server Information
 */
const SERVER_INFO = {
  NAME: 'Video Streaming Server',
  VERSION: '1.1.0',
  DESCRIPTION: 'Secure Express.js video streaming server with authentication and range request support',
  AUTHOR: 'Video Streaming Server Team'
};

/**
 * API Endpoints Documentation
 */
const API_ENDPOINTS = {
  ROOT: {
    path: '/',
    method: 'GET',
    description: 'Server information and API documentation'
  },
  VIDEOS: {
    path: '/videos',
    method: 'GET',
    description: 'List all video files with optional filtering'
  },
  STREAM: {
    path: '/videos/:filename',
    method: 'GET',
    description: 'Stream a specific video file'
  },
  HEALTH: {
    path: '/health',
    method: 'GET',
    description: 'Server health check'
  }
  ,
  NEWLY_ADDED: {
    path: '/videos/newly-added',
    method: 'GET',
    description: 'Return newly added videos with optional quantity limit'
  },
  REFRESH_NEWLY_ADDED: {
    path: '/videos/maintenance/refresh-new',
    method: 'POST',
    description: 'Refresh tracker cache for newly added videos'
  }
};

/**
 * Default Configuration Values
 */
const DEFAULTS = {
  PORT: 3000,
  HOST: 'localhost',
  VIDEO_DIRECTORY: 'D:/ftp',
  AUTH_USER: 'admin',
  AUTH_PASS: 'password',
  MAX_FILE_SIZE: 2147483648, // 2GB
  DEBUG_MODE: false,
  RATE_LIMIT_WINDOW: 15 * 60 * 1000, // 15 minutes
  RATE_LIMIT_MAX_REQUESTS: 100,
  AUTH_RATE_LIMIT_MAX: 5
};

/**
 * Video File Extensions
 */
const VIDEO_EXTENSIONS = [
  '.mp4', '.avi', '.mkv', '.mov', '.wmv', '.flv', '.webm', '.m4v', '.3gp', '.ogv'
];

/**
 * MIME Types for Video Files
 */
const MIME_TYPES = {
  '.mp4': 'video/mp4',
  '.avi': 'video/x-msvideo',
  '.mkv': 'video/x-matroska',
  '.mov': 'video/quicktime',
  '.wmv': 'video/x-ms-wmv',
  '.flv': 'video/x-flv',
  '.webm': 'video/webm',
  '.m4v': 'video/x-m4v',
  '.3gp': 'video/3gpp',
  '.ogv': 'video/ogg'
};

/**
 * Regular Expressions for Validation
 */
const REGEX_PATTERNS = {
  FILENAME_SAFE: /^[a-zA-Z0-9._-]+$/,
  EXTENSION: /^\.[a-z0-9]+$/,
  IPV4: /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/,
  IPV6: /^(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$/
};

module.exports = {
  HTTP_STATUS,
  ERROR_MESSAGES,
  SUCCESS_MESSAGES,
  LOG_MESSAGES,
  CACHE_CONTROL,
  SECURITY_HEADERS,
  RATE_LIMIT_TYPES,
  FILE_OPERATIONS,
  AUTH_REALMS,
  SERVER_INFO,
  API_ENDPOINTS,
  DEFAULTS,
  VIDEO_EXTENSIONS,
  MIME_TYPES,
  REGEX_PATTERNS
};