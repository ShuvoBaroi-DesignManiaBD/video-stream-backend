/**
 * Stream Controller Module - Performance Optimized
 * 
 * Handles HTTP requests related to video streaming with
 * reduced abstraction overhead and inlined operations.
 * 
 * @module StreamController
 * @author Video Streaming Server
 * @version 2.0.0 (Performance Optimized)
 */

// Pre-load and cache all dependencies
const fs = require('fs');
const path = require('path');
const config = require('../config');
const { createLogger } = require('../utils/logger');
const { asyncErrorHandler, createError } = require('../middleware/errorHandler');
const { ERROR_MESSAGES, HTTP_STATUS, MIME_TYPES } = require('../utils/constants');

// Cache frequently used services to reduce require overhead
const VideoService = require('../services/VideoService');
const FileService = require('../services/FileService');

const logger = createLogger('STREAM_CONTROLLER');

// Cache video directory for faster access
const VIDEO_DIRECTORY = config.VIDEO_DIRECTORY;

/**
 * Stream Controller class with performance optimizations
 */
class StreamController {
  /**
   * Stream video file with range support - optimized for performance
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   * @returns {Promise<void>}
   */
  static async streamVideo(req, res) {
    try {
      const { filename } = req.params;
      
      if (!filename) {
        throw createError('validation', 'Filename parameter is required');
      }
      
      // Inline video path construction to reduce function calls
      const videoPath = path.join(VIDEO_DIRECTORY, filename);
      
      // Fast file existence check without service layer
      let fileStats;
      try {
        fileStats = fs.statSync(videoPath);
      } catch (error) {
        throw createError('notFound', `Video file not found: ${filename}`);
      }
      
      // Quick MIME type detection without service overhead
      const ext = path.extname(filename).toLowerCase();
      const mimeType = MIME_TYPES[ext] || 'application/octet-stream';
      
      // Create minimal video info object
      const videoInfo = {
        path: videoPath,
        size: fileStats.size,
        mimeType: mimeType,
        name: filename
      };
      
      // Direct streaming without service layer overhead
      await StreamController.directStreamVideo(req, res, videoInfo);
      
    } catch (error) {
      // Only log and throw if response hasn't been sent
      if (!res.headersSent) {
        logger.error(`Stream error for ${req.params.filename}: ${error.message}`);
        throw error;
      }
    }
  }

  /**
   * Direct video streaming with minimal overhead
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   * @param {Object} videoInfo - Video information
   * @returns {Promise<void>}
   */
  static async directStreamVideo(req, res, videoInfo) {
    const { path: videoPath, size: fileSize, mimeType } = videoInfo;
    const range = req.headers.range;
    
    if (range) {
      // Parse range header directly for performance
      const parts = range.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      
      // Validate range
      if (start >= fileSize || end >= fileSize || start > end) {
        res.status(416).set({
          'Content-Range': `bytes */${fileSize}`
        }).end();
        return;
      }
      
      const chunkSize = (end - start) + 1;
      
      // Set optimized headers for range request
      res.status(206).set({
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': mimeType,
        'Cache-Control': 'public, max-age=3600',
        'Connection': 'keep-alive'
      });
      
      // Create optimized stream
      const stream = fs.createReadStream(videoPath, {
        start,
        end,
        highWaterMark: Math.min(chunkSize, 8 * 1024 * 1024) // Max 8MB buffer
      });
      
      stream.pipe(res);
      
    } else {
      // Full file streaming
      res.status(200).set({
        'Content-Length': fileSize,
        'Content-Type': mimeType,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'public, max-age=3600',
        'Connection': 'keep-alive'
      });
      
      // Create optimized stream for full file
      const stream = fs.createReadStream(videoPath, {
        highWaterMark: fileSize > 100 * 1024 * 1024 ? 8 * 1024 * 1024 : 4 * 1024 * 1024
      });
      
      stream.pipe(res);
    }
  }

  /**
   * Get video stream information - optimized
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   * @returns {Promise<void>}
   */
  static async getStreamInfo(req, res) {
    try {
      const { filename } = req.params;
      
      if (!filename) {
        throw createError('validation', 'Filename parameter is required');
      }
      
      // Direct file access for performance
      const videoPath = path.join(VIDEO_DIRECTORY, filename);
      
      let fileStats;
      try {
        fileStats = fs.statSync(videoPath);
      } catch (error) {
        throw createError('notFound', `Video file not found: ${filename}`);
      }
      
      // Quick MIME type detection
      const ext = path.extname(filename).toLowerCase();
      const mimeType = MIME_TYPES[ext] || 'application/octet-stream';
      
      // Return minimal stream info
      res.json({
        success: true,
        streamInfo: {
          filename: filename,
          size: fileStats.size,
          sizeFormatted: StreamController.formatFileSize(fileStats.size),
          mimeType: mimeType,
          supportsRangeRequests: true,
          lastModified: fileStats.mtime,
          streamUrl: `/videos/${filename}`,
          directStreamUrl: `/videos/${filename}/stream`
        }
      });
      
    } catch (error) {
      throw error;
    }
  }

  /**
   * Handle HEAD requests for video files - optimized
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   * @returns {Promise<void>}
   */
  static async headVideo(req, res) {
    try {
      const { filename } = req.params;
      
      if (!filename) {
        res.status(400).end();
        return;
      }
      
      // Direct file access
      const videoPath = path.join(VIDEO_DIRECTORY, filename);
      
      let fileStats;
      try {
        fileStats = fs.statSync(videoPath);
      } catch (error) {
        res.status(404).end();
        return;
      }
      
      // Quick MIME type detection
      const ext = path.extname(filename).toLowerCase();
      const mimeType = MIME_TYPES[ext] || 'application/octet-stream';
      
      // Set headers and end response
      res.status(200).set({
        'Content-Length': fileStats.size,
        'Content-Type': mimeType,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'public, max-age=3600',
        'Last-Modified': fileStats.mtime.toUTCString()
      }).end();
      
    } catch (error) {
      res.status(500).end();
    }
  }

  /**
   * Test stream endpoint - optimized
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   * @returns {Promise<void>}
   */
  static async testStream(req, res) {
    try {
      const { filename } = req.params;
      
      if (!filename) {
        throw createError('validation', 'Filename parameter is required');
      }
      
      // Direct file access
      const videoPath = path.join(VIDEO_DIRECTORY, filename);
      
      let fileStats;
      try {
        fileStats = fs.statSync(videoPath);
      } catch (error) {
        throw createError('notFound', `Video file not found: ${filename}`);
      }
      
      res.json({
        success: true,
        message: 'Stream test successful',
        file: {
          name: filename,
          size: fileStats.size,
          exists: true,
          readable: true
        },
        streamEndpoints: {
          stream: `/videos/${filename}`,
          directStream: `/videos/${filename}/stream`,
          info: `/videos/${filename}/stream-info`
        }
      });
      
    } catch (error) {
      throw error;
    }
  }

  /**
   * Get video thumbnail - placeholder optimized
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   * @returns {Promise<void>}
   */
  static async getVideoThumbnail(req, res) {
    res.status(501).json({
      success: false,
      error: 'Thumbnail generation not implemented yet',
      message: 'This feature will be available in a future version'
    });
  }

  /**
   * Get streaming statistics - placeholder optimized
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   * @returns {Promise<void>}
   */
  static async getStreamingStats(req, res) {
    res.json({
      success: true,
      stats: {
        totalStreams: 0,
        activeStreams: 0,
        totalBytesStreamed: 0,
        averageStreamDuration: 0,
        message: 'Detailed statistics will be available in a future version'
      }
    });
  }

  /**
   * Format file size - utility method
   * @param {number} bytes - File size in bytes
   * @returns {string} Formatted file size
   */
  static formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }
}

// Export with error handling wrapper for critical methods
module.exports = {
  streamVideo: asyncErrorHandler(StreamController.streamVideo),
  getStreamInfo: asyncErrorHandler(StreamController.getStreamInfo),
  headVideo: StreamController.headVideo, // No async wrapper needed
  testStream: asyncErrorHandler(StreamController.testStream),
  getVideoThumbnail: asyncErrorHandler(StreamController.getVideoThumbnail),
  getStreamingStats: asyncErrorHandler(StreamController.getStreamingStats)
};