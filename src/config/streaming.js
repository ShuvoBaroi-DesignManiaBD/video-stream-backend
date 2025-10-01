/**
 * Streaming Configuration Module
 * 
 * Optimized configuration for video streaming performance
 * 
 * @module StreamingConfig
 * @author Video Streaming Server
 * @version 1.0.0
 */

/**
 * Streaming performance configuration
 */
const STREAMING_CONFIG = {
  // Buffer sizes for optimal streaming performance
  BUFFER_SIZE: {
    DEFAULT: 1024 * 1024,        // 1MB default buffer
    LARGE_FILE: 2 * 1024 * 1024, // 2MB for files > 100MB
    SMALL_FILE: 512 * 1024       // 512KB for files < 10MB
  },

  // Chunk sizes for range requests
  CHUNK_SIZE: {
    DEFAULT: 1024 * 1024,        // 1MB default chunk
    MOBILE: 512 * 1024,          // 512KB for mobile devices
    DESKTOP: 2 * 1024 * 1024,    // 2MB for desktop
    HIGH_BANDWIDTH: 4 * 1024 * 1024 // 4MB for high bandwidth
  },

  // File size thresholds
  FILE_SIZE_THRESHOLDS: {
    SMALL: 10 * 1024 * 1024,     // 10MB
    LARGE: 100 * 1024 * 1024     // 100MB
  },

  // Stream options
  STREAM_OPTIONS: {
    highWaterMark: 1024 * 1024,  // 1MB high water mark
    autoClose: true,
    emitClose: true
  },

  // Cache settings
  CACHE: {
    FILE_STATS_TTL: 5 * 60 * 1000,    // 5 minutes for file stats
    DIRECTORY_TTL: 2 * 60 * 1000,     // 2 minutes for directory listings
    METADATA_TTL: 10 * 60 * 1000,     // 10 minutes for video metadata
    MAX_ENTRIES: 1000                  // Maximum cache entries
  },

  // Performance monitoring
  PERFORMANCE: {
    ENABLE_METRICS: true,
    LOG_SLOW_REQUESTS: true,
    SLOW_REQUEST_THRESHOLD: 1000,      // 1 second
    ENABLE_COMPRESSION: true,
    COMPRESSION_THRESHOLD: 1024        // 1KB minimum for compression
  }
};

/**
 * Get optimal buffer size based on file size
 * @param {number} fileSize - File size in bytes
 * @returns {number} Optimal buffer size
 */
function getOptimalBufferSize(fileSize) {
  if (fileSize < STREAMING_CONFIG.FILE_SIZE_THRESHOLDS.SMALL) {
    return STREAMING_CONFIG.BUFFER_SIZE.SMALL_FILE;
  } else if (fileSize > STREAMING_CONFIG.FILE_SIZE_THRESHOLDS.LARGE) {
    return STREAMING_CONFIG.BUFFER_SIZE.LARGE_FILE;
  }
  return STREAMING_CONFIG.BUFFER_SIZE.DEFAULT;
}

/**
 * Get optimal chunk size based on user agent and bandwidth
 * @param {string} userAgent - User agent string
 * @param {number} fileSize - File size in bytes
 * @returns {number} Optimal chunk size
 */
function getOptimalChunkSize(userAgent = '', fileSize = 0) {
  // Detect mobile devices
  const isMobile = /Mobile|Android|iPhone|iPad/i.test(userAgent);
  
  if (isMobile) {
    return STREAMING_CONFIG.CHUNK_SIZE.MOBILE;
  }
  
  // For large files, use larger chunks
  if (fileSize > STREAMING_CONFIG.FILE_SIZE_THRESHOLDS.LARGE) {
    return STREAMING_CONFIG.CHUNK_SIZE.HIGH_BANDWIDTH;
  }
  
  return STREAMING_CONFIG.CHUNK_SIZE.DESKTOP;
}

/**
 * Get stream options optimized for file size
 * @param {number} fileSize - File size in bytes
 * @returns {Object} Stream options
 */
function getStreamOptions(fileSize) {
  const bufferSize = getOptimalBufferSize(fileSize);
  
  return {
    ...STREAMING_CONFIG.STREAM_OPTIONS,
    highWaterMark: bufferSize
  };
}

module.exports = {
  STREAMING_CONFIG,
  getOptimalBufferSize,
  getOptimalChunkSize,
  getStreamOptions
};