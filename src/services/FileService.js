/**
 * File Service Module - Ultra Performance Optimized
 * 
 * Handles file operations with minimal overhead and
 * aggressive performance optimizations
 * 
 * @module FileService
 * @author Video Streaming Server
 * @version 3.0.0 (Ultra Performance Optimized)
 */

// Pre-load and cache all dependencies
const fs = require('fs');
const path = require('path');
const { createReadStream } = require('fs');
const { createLogger } = require('../utils/logger');

const logger = createLogger('FILE_SERVICE');

// Pre-allocated objects to reduce garbage collection
let streamOptions = { highWaterMark: 0, start: 0, end: 0 };
let rangeResult = { start: 0, end: 0, chunkSize: 0, total: 0 };
let fileStats = { size: 0, mtime: null, isFile: false, exists: false };

// Cache for file existence checks to reduce fs.stat calls
const existsCache = new Map();
const CACHE_TTL = 30000; // 30 seconds

/**
 * File Service class with ultra performance optimizations
 */
class FileService {
  /**
   * Create optimized file stream with aggressive buffering
   * @param {string} filePath - Path to file
   * @param {Object} options - Stream options
   * @returns {Object} Stream result
   */
  static createFileStream(filePath, options = {}) {
    try {
      const { start, end, fileSize } = options;
      
      // Calculate optimal buffer size based on file size and range
      let bufferSize;
      if (fileSize) {
        if (fileSize > 100 * 1024 * 1024) { // > 100MB
          bufferSize = 2 * 1024 * 1024; // 2MB buffer
        } else if (fileSize > 10 * 1024 * 1024) { // > 10MB
          bufferSize = 1024 * 1024; // 1MB buffer
        } else if (fileSize > 1024 * 1024) { // > 1MB
          bufferSize = 512 * 1024; // 512KB buffer
        } else {
          bufferSize = 256 * 1024; // 256KB buffer
        }
      } else {
        bufferSize = 1024 * 1024; // Default 1MB
      }
      
      // Reuse stream options object
      streamOptions.highWaterMark = bufferSize;
      streamOptions.start = start;
      streamOptions.end = end;
      
      // Create stream with optimized options
      const stream = createReadStream(filePath, {
        highWaterMark: streamOptions.highWaterMark,
        start: streamOptions.start,
        end: streamOptions.end
      });
      
      return {
        success: true,
        stream: stream,
        bufferSize: bufferSize
      };
      
    } catch (error) {
      return {
        success: false,
        error: 'Failed to create file stream'
      };
    }
  }

  /**
   * Process range request with optimized chunk sizing
   * @param {string} range - Range header value
   * @param {number} fileSize - Total file size
   * @param {string} userAgent - User agent for optimization
   * @returns {Object} Range processing result
   */
  static processRangeRequest(range, fileSize, userAgent = '') {
    try {
      // Quick validation
      if (!range || !range.startsWith('bytes=')) {
        return {
          success: false,
          error: 'Invalid range header'
        };
      }
      
      // Parse range with minimal string operations
      const rangeMatch = range.match(/bytes=(\d*)-(\d*)/);
      if (!rangeMatch) {
        return {
          success: false,
          error: 'Invalid range format'
        };
      }
      
      let start = parseInt(rangeMatch[1]) || 0;
      let end = parseInt(rangeMatch[2]) || fileSize - 1;
      
      // Validate and adjust range
      if (start >= fileSize) {
        return {
          success: false,
          error: 'Range not satisfiable'
        };
      }
      
      if (end >= fileSize) {
        end = fileSize - 1;
      }
      
      if (start > end) {
        return {
          success: false,
          error: 'Invalid range'
        };
      }
      
      // Calculate optimal chunk size based on user agent and range
      let chunkSize = end - start + 1;
      
      // Optimize chunk size for different clients
      if (userAgent.includes('Chrome') || userAgent.includes('Firefox')) {
        // Modern browsers can handle larger chunks
        chunkSize = Math.min(chunkSize, 2 * 1024 * 1024); // Max 2MB
      } else if (userAgent.includes('Safari')) {
        // Safari prefers smaller chunks
        chunkSize = Math.min(chunkSize, 1024 * 1024); // Max 1MB
      } else {
        // Default for other clients
        chunkSize = Math.min(chunkSize, 1024 * 1024); // Max 1MB
      }
      
      // Reuse range result object
      rangeResult.start = start;
      rangeResult.end = end;
      rangeResult.chunkSize = chunkSize;
      rangeResult.total = fileSize;
      
      return {
        success: true,
        start: rangeResult.start,
        end: rangeResult.end,
        chunkSize: rangeResult.chunkSize,
        total: rangeResult.total,
        contentLength: rangeResult.end - rangeResult.start + 1
      };
      
    } catch (error) {
      return {
        success: false,
        error: 'Range processing failed'
      };
    }
  }

  /**
   * Fast file existence check with caching
   * @param {string} filePath - Path to check
   * @returns {Object} File existence result
   */
  static checkFileExists(filePath) {
    try {
      // Check cache first
      const now = Date.now();
      const cached = existsCache.get(filePath);
      if (cached && (now - cached.timestamp) < CACHE_TTL) {
        return cached.result;
      }
      
      // Get file stats
      let stats;
      try {
        stats = fs.statSync(filePath);
      } catch (error) {
        // File doesn't exist or can't be accessed
        const result = {
          exists: false,
          isFile: false,
          size: 0,
          modified: null
        };
        
        // Cache negative result for shorter time
        existsCache.set(filePath, {
          result: result,
          timestamp: now
        });
        
        return result;
      }
      
      // Reuse file stats object
      fileStats.exists = true;
      fileStats.isFile = stats.isFile();
      fileStats.size = stats.size;
      fileStats.mtime = stats.mtime;
      
      const result = {
        exists: fileStats.exists,
        isFile: fileStats.isFile,
        size: fileStats.size,
        modified: fileStats.mtime
      };
      
      // Cache positive result
      existsCache.set(filePath, {
        result: result,
        timestamp: now
      });
      
      return result;
      
    } catch (error) {
      return {
        exists: false,
        isFile: false,
        size: 0,
        modified: null
      };
    }
  }

  /**
   * Get file stats with caching
   * @param {string} filePath - Path to file
   * @returns {Object} File stats result
   */
  static getFileStats(filePath) {
    return this.checkFileExists(filePath);
  }

  /**
   * Get directory listing with minimal overhead
   * @param {string} dirPath - Directory path
   * @returns {Array} Directory listing
   */
  static getDirectoryListing(dirPath) {
    try {
      const files = fs.readdirSync(dirPath);
      const results = [];
      
      for (const filename of files) {
        const filePath = path.join(dirPath, filename);
        const fileCheck = this.checkFileExists(filePath);
        
        if (fileCheck.exists) {
          results.push({
            name: filename,
            path: filePath,
            size: fileCheck.size,
            modified: fileCheck.modified,
            isFile: fileCheck.isFile,
            success: true
          });
        }
      }
      
      return results;
      
    } catch (error) {
      logger.error(`Failed to read directory ${dirPath}: ${error.message}`);
      return [];
    }
  }

  /**
   * Validate file path with minimal overhead
   * @param {string} filePath - File path to validate
   * @param {string} basePath - Base path for validation
   * @returns {Object} Validation result
   */
  static validateFilePath(filePath, basePath) {
    try {
      // Quick path validation
      if (!filePath || !basePath) {
        return { valid: false, error: 'Invalid path parameters' };
      }
      
      // Resolve paths
      const resolvedFile = path.resolve(filePath);
      const resolvedBase = path.resolve(basePath);
      
      // Check if file path is within base path
      if (!resolvedFile.startsWith(resolvedBase)) {
        return { valid: false, error: 'Path outside allowed directory' };
      }
      
      return { valid: true };
      
    } catch (error) {
      return { valid: false, error: 'Path validation failed' };
    }
  }

  /**
   * Get MIME type from file extension
   * @param {string} filename - Filename
   * @returns {string} MIME type
   */
  static getMimeType(filename) {
    const ext = path.extname(filename).toLowerCase();
    
    // Common video MIME types for fast lookup
    switch (ext) {
      case '.mp4': return 'video/mp4';
      case '.webm': return 'video/webm';
      case '.ogg': return 'video/ogg';
      case '.avi': return 'video/x-msvideo';
      case '.mov': return 'video/quicktime';
      case '.wmv': return 'video/x-ms-wmv';
      case '.flv': return 'video/x-flv';
      case '.mkv': return 'video/x-matroska';
      case '.m4v': return 'video/x-m4v';
      case '.3gp': return 'video/3gpp';
      default: return 'application/octet-stream';
    }
  }

  /**
   * Clear file existence cache
   */
  static clearCache() {
    existsCache.clear();
  }

  /**
   * Clean expired cache entries
   */
  static cleanCache() {
    const now = Date.now();
    for (const [key, value] of existsCache.entries()) {
      if ((now - value.timestamp) >= CACHE_TTL) {
        existsCache.delete(key);
      }
    }
  }

  /**
   * Get cache statistics
   * @returns {Object} Cache stats
   */
  static getCacheStats() {
    return {
      size: existsCache.size,
      ttl: CACHE_TTL
    };
  }
}

// Clean cache periodically to prevent memory leaks
setInterval(() => {
  FileService.cleanCache();
}, CACHE_TTL);

module.exports = FileService;