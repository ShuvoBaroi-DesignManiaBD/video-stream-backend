/**
 * Video Controller Module
 * 
 * Handles HTTP requests related to video operations including
 * listing videos, retrieving video information, and managing video metadata.
 * 
 * @module VideoController
 * @author Video Streaming Server
 * @version 1.0.0
 */

const VideoService = require('../services/VideoService');
const { createLogger } = require('../utils/logger');
const { asyncErrorHandler, createError } = require('../middleware/errorHandler');
const { SUCCESS_MESSAGES, HTTP_STATUS } = require('../utils/constants');

const logger = createLogger('VIDEO_CONTROLLER');

/**
 * Video Controller class
 */
class VideoController {
  /**
   * Get list of available videos
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   * @returns {Promise<void>}
   */
  static async getVideoList(req, res) {
    try {
      const { search, sort, limit, offset } = req.query;
      
      // Parse query parameters
      const options = {
        search: search || undefined,
        sort: sort || 'name',
        limit: limit ? parseInt(limit) : undefined,
        offset: offset ? parseInt(offset) : 0
      };
      
      // Validate pagination parameters
      if (options.limit && (options.limit < 1 || options.limit > 100)) {
        throw createError('validation', 'Limit must be between 1 and 100');
      }
      
      if (options.offset < 0) {
        throw createError('validation', 'Offset must be non-negative');
      }
      
      // Validate sort parameter
      const validSortOptions = ['name', 'size', 'date'];
      if (options.sort && !validSortOptions.includes(options.sort)) {
        throw createError('validation', `Sort must be one of: ${validSortOptions.join(', ')}`);
      }
      
      logger.info(`Getting video list with options: ${JSON.stringify(options)}`);
      
      // Get videos from service
      const result = await VideoService.getVideoList(options);
      
      if (!result.success) {
        throw createError('app', result.error, { statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR });
      }
      
      // Log successful request
      logger.info(`Retrieved ${result.videos.length} videos (total: ${result.total})`);
      
      // Send response
      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: SUCCESS_MESSAGES.VIDEOS_RETRIEVED,
        data: {
          videos: result.videos,
          pagination: {
            total: result.total,
            page: result.page,
            limit: result.limit,
            totalPages: result.totalPages,
            hasNext: result.hasNext,
            hasPrev: result.hasPrev
          }
        }
      });
      
    } catch (error) {
      logger.error(`Error in getVideoList: ${error.message}`);
      throw error;
    }
  }

  /**
   * Get video information by filename
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   * @returns {Promise<void>}
   */
  static async getVideoInfo(req, res) {
    try {
      const { filename } = req.params;
      
      if (!filename) {
        throw createError('validation', 'Filename parameter is required');
      }
      
      logger.debug(`Getting video info for: ${filename}`);
      
      // Get video info from service
      const result = await VideoService.getVideoInfo(filename);
      
      if (!result.success) {
        if (result.error.includes('not found')) {
          throw createError('notFound', result.error);
        } else if (result.error.includes('invalid') || result.error.includes('unsupported')) {
          throw createError('validation', result.error);
        } else {
          throw createError('app', result.error, { statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR });
        }
      }
      
      logger.debug(`Retrieved video info for: ${filename}`);
      
      // Send response
      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: SUCCESS_MESSAGES.VIDEO_INFO_RETRIEVED,
        data: {
          video: result.video
        }
      });
      
    } catch (error) {
      logger.error(`Error in getVideoInfo for ${req.params.filename}: ${error.message}`);
      throw error;
    }
  }

  /**
   * Search videos by criteria
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   * @returns {Promise<void>}
   */
  static async searchVideos(req, res) {
    try {
      const { query, type, minSize, maxSize } = req.query;
      
      // Build search criteria
      const criteria = {};
      
      if (query) {
        criteria.query = query.trim();
      }
      
      if (type) {
        criteria.type = type.toLowerCase();
      }
      
      if (minSize) {
        const parsedMinSize = parseInt(minSize);
        if (isNaN(parsedMinSize) || parsedMinSize < 0) {
          throw createError('validation', 'minSize must be a non-negative number');
        }
        criteria.minSize = parsedMinSize;
      }
      
      if (maxSize) {
        const parsedMaxSize = parseInt(maxSize);
        if (isNaN(parsedMaxSize) || parsedMaxSize < 0) {
          throw createError('validation', 'maxSize must be a non-negative number');
        }
        criteria.maxSize = parsedMaxSize;
      }
      
      // Validate size range
      if (criteria.minSize && criteria.maxSize && criteria.minSize > criteria.maxSize) {
        throw createError('validation', 'minSize cannot be greater than maxSize');
      }
      
      logger.info(`Searching videos with criteria: ${JSON.stringify(criteria)}`);
      
      // Search videos using service
      const result = await VideoService.searchVideos(criteria.query || '', {
        limit: 50,
        sortBy: 'name'
      });
      
      if (!result.success) {
        throw createError('app', result.error, { statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR });
      }
      
      logger.info(`Search completed: ${result.total} videos found`);
      
      // Send response
      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: SUCCESS_MESSAGES.SEARCH_COMPLETED,
        data: {
          videos: result.results,
          searchCriteria: criteria,
          totalResults: result.total
        }
      });
      
    } catch (error) {
      logger.error(`Error in searchVideos: ${error.message}`);
      throw error;
    }
  }

  /**
   * Get video statistics
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   * @returns {Promise<void>}
   */
  static async getVideoStatistics(req, res) {
    try {
      logger.debug('Getting video statistics');
      
      // Get statistics from service
      const result = await VideoService.getVideoStatistics();
      
      if (!result.success) {
        throw createError('app', result.error, { statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR });
      }
      
      logger.debug('Retrieved video statistics');
      
      // Send response
      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: SUCCESS_MESSAGES.STATISTICS_RETRIEVED,
        data: {
          statistics: result.statistics
        }
      });
      
    } catch (error) {
      logger.error(`Error in getVideoStatistics: ${error.message}`);
      throw error;
    }
  }

  /**
   * Get video metadata (extended information)
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   * @returns {Promise<void>}
   */
  static async getVideoMetadata(req, res) {
    try {
      const { filename } = req.params;
      
      if (!filename) {
        throw createError('validation', 'Filename parameter is required');
      }
      
      logger.debug(`Getting video metadata for: ${filename}`);
      
      // Get basic video info first
      const videoResult = await VideoService.getVideoInfo(filename);
      
      if (!videoResult.success) {
        if (videoResult.error.includes('not found')) {
          throw createError('notFound', videoResult.error);
        } else {
          throw createError('app', videoResult.error, { statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR });
        }
      }
      
      // Build metadata response
      const metadata = {
        ...videoResult.video,
        metadata: {
          accessible: true,
          streamable: true,
          downloadable: false, // Based on server configuration
          lastAccessed: new Date().toISOString(),
          contentType: videoResult.video.mimeType,
          encoding: 'binary',
          checksum: null // Could be calculated if needed
        }
      };
      
      logger.debug(`Retrieved video metadata for: ${filename}`);
      
      // Send response
      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: SUCCESS_MESSAGES.METADATA_RETRIEVED,
        data: {
          metadata: metadata
        }
      });
      
    } catch (error) {
      logger.error(`Error in getVideoMetadata for ${req.params.filename}: ${error.message}`);
      throw error;
    }
  }

  /**
   * Check if video exists
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   * @returns {Promise<void>}
   */
  static async checkVideoExists(req, res) {
    try {
      const { filename } = req.params;
      
      if (!filename) {
        throw createError('validation', 'Filename parameter is required');
      }
      
      logger.debug(`Checking if video exists: ${filename}`);
      
      // Check video existence using service
      const result = await VideoService.getVideoInfo(filename);
      
      const exists = result.success;
      const statusCode = exists ? HTTP_STATUS.OK : HTTP_STATUS.NOT_FOUND;
      
      logger.debug(`Video ${filename} exists: ${exists}`);
      
      // Send response
      res.status(statusCode).json({
        success: exists,
        message: exists ? SUCCESS_MESSAGES.VIDEO_EXISTS : 'Video not found',
        data: {
          filename: filename,
          exists: exists,
          ...(exists && { video: result.video })
        }
      });
      
    } catch (error) {
      logger.error(`Error in checkVideoExists for ${req.params.filename}: ${error.message}`);
      throw error;
    }
  }

  /**
   * Get newly added videos with optional quantity limit
   * @param {Object} req - Express request
   * @param {Object} res - Express response
   */
  static async getNewlyAdded(req, res) {
    try {
      const { quantity } = req.query;
      let qty = null;
      if (typeof quantity !== 'undefined') {
        if (typeof quantity === 'string' && quantity.toLowerCase() === 'all') {
          qty = null;
        } else {
          const n = Number(quantity);
          if (!Number.isFinite(n) || n <= 0 || !Number.isInteger(n)) {
            throw createError('validation', 'quantity must be a positive integer or "all"');
          }
          qty = n;
        }
      }

      const result = await VideoService.getNewlyAddedVideos(qty);
      if (!result.success) {
        throw createError('app', result.error, { statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR });
      }

      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: SUCCESS_MESSAGES.VIDEOS_RETRIEVED,
        data: {
          total: result.total,
          videos: result.videos
        }
      });
    } catch (error) {
      throw error;
    }
  }

  /**
   * Refresh tracker for newly added videos
   * @param {Object} _req - Express request
   * @param {Object} res - Express response
   */
  static async refreshNewlyAdded(_req, res) {
    try {
      const VideoTrackerService = require('../services/VideoTrackerService');
      const result = VideoTrackerService.refreshNewVideos();
      if (!result.success) {
        throw createError('app', result.error, { statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR });
      }
      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: SUCCESS_MESSAGES.VIDEOS_RETRIEVED,
        data: { total: result.videos.length }
      });
    } catch (error) {
      throw error;
    }
  }
}

// Wrap all methods with async error handler
const wrappedController = {};
Object.getOwnPropertyNames(VideoController).forEach(methodName => {
  if (typeof VideoController[methodName] === 'function' && methodName !== 'constructor') {
    wrappedController[methodName] = asyncErrorHandler(VideoController[methodName]);
  }
});

module.exports = wrappedController;
