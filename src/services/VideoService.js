/**
 * Video Service Module - Ultra Performance Optimized
 * 
 * Handles video-related operations with minimal overhead
 * and reduced abstraction layers for maximum performance
 * 
 * @module VideoService
 * @author Video Streaming Server
 * @version 3.0.0 (Ultra Performance Optimized)
 */

// Pre-load and cache all dependencies
const fs = require('fs');
const path = require('path');
const config = require('../config');
const CacheService = require('./CacheService');
const VideoTrackerService = require('./VideoTrackerService');
const VideoMetadataService = require('./VideoMetadataService');
const { createLogger } = require('../utils/logger');
const { ERROR_MESSAGES, MIME_TYPES, VIDEO_EXTENSIONS } = require('../utils/constants');

const logger = createLogger('VIDEO_SERVICE');

// Cache frequently used values
const VIDEO_DIRECTORY = config.VIDEO_DIRECTORY;
const CACHE_TTL = 300000; // 5 minutes

// Pre-allocated objects to reduce garbage collection
let fileStats = { size: 0, mtime: null, isFile: false };
let videoInfo = { filename: '', size: 0, mimeType: '', path: '', sizeFormatted: '' };
let listResult = { success: false, videos: [], total: 0, page: 1, limit: 50 };

/**
 * Video Service class with ultra performance optimizations
 */
class VideoService {
  /**
   * Get newly added videos, optionally limited to last N.
   * Combines core video info with extracted title/description.
   * @param {number|null} quantity - Positive number or null for all
   * @returns {Promise<{success:boolean, videos:Array, total:number}>}
   */
  static async getNewlyAddedVideos(quantity = null) {
    try {
      const tracker = VideoTrackerService.getNewVideos();
      if (!tracker.success) {
        return { success: false, error: tracker.error, videos: [], total: 0 };
      }
      let list = tracker.videos;
      // Limit to last N if quantity provided
      if (typeof quantity === 'number' && quantity > 0) {
        list = list.slice(0, quantity);
      }

      const results = [];
      for (const item of list) {
        const info = this.getVideoInfo(item.filename);
        if (!info.success) continue;
        const titleDesc = await VideoMetadataService.extractTitleDescription(info.video.path);
        results.push({
          title: titleDesc.title,
          description: titleDesc.description,
          ...info.video,
          addedAt: item.addedAt
        });
      }

      return { success: true, videos: results, total: results.length };
    } catch (error) {
      logger.error(`Error in getNewlyAddedVideos: ${error.message}`);
      return { success: false, error: 'Failed to get newly added videos', videos: [], total: 0 };
    }
  }
  /**
   * Get video list with aggressive caching and minimal allocations
   * @param {Object} options - Query options
   * @returns {Object} Video list result
   */
  static async getVideoList(options = {}) {
    try {
      const {
        page = 1,
        limit = 50,
        sortBy = 'name',
        sortOrder = 'asc',
        search = '',
        type = ''
      } = options;
      
      // Create cache key for this specific query
      const cacheKey = `videos:${page}:${limit}:${sortBy}:${sortOrder}:${search}:${type}`;
      
      // Try to get from cache first
      const cached = CacheService.get(cacheKey);
      if (cached) {
        return cached;
      }
      
      // Read directory directly for performance
      let files;
      try {
        files = fs.readdirSync(VIDEO_DIRECTORY);
      } catch (error) {
        logger.error(`Failed to read video directory: ${error.message}`);
        return {
          success: false,
          error: 'Failed to access video directory',
          videos: [],
          total: 0,
          page: 1,
          limit: 50
        };
      }
      
      // Filter and process files with minimal allocations
      const videos = [];
      const searchLower = search.toLowerCase();
      
      for (const filename of files) {
        // Quick extension check
        const ext = path.extname(filename).toLowerCase();
        if (!VIDEO_EXTENSIONS.includes(ext)) continue;
        
        // Quick search filter
        if (search && !filename.toLowerCase().includes(searchLower)) continue;
        
        // Quick type filter
        if (type && !filename.toLowerCase().includes(type.toLowerCase())) continue;
        
        // Get file stats directly
        const filePath = path.join(VIDEO_DIRECTORY, filename);
        try {
          const stats = fs.statSync(filePath);
          if (!stats.isFile()) continue;
          
          // Reuse video info object
          videoInfo.filename = filename;
          videoInfo.size = stats.size;
          videoInfo.mimeType = MIME_TYPES[ext] || 'application/octet-stream';
          videoInfo.path = filePath;
          videoInfo.sizeFormatted = this.formatFileSize(stats.size);
          videoInfo.lastModified = stats.mtime;
          
          // Create minimal video object
          videos.push({
            id: this.generateVideoId(videoInfo.filename, ext, videoInfo.size),
            filename: videoInfo.filename,
            displayName: videoInfo.filename.replace(/\.[^/.]+$/, ''),
            size: videoInfo.size,
            sizeFormatted: videoInfo.sizeFormatted,
            mimeType: videoInfo.mimeType,
            extension: ext,
            lastModified: videoInfo.lastModified,
            url: `/videos/${encodeURIComponent(videoInfo.filename)}`
          });
        } catch (error) {
          // Skip files that can't be accessed
          continue;
        }
      }
      
      // Sort videos in place for performance
      this.sortVideos(videos, sortBy, sortOrder);
      
      // Calculate pagination
      const total = videos.length;
      const startIndex = (page - 1) * limit;
      const endIndex = startIndex + limit;
      const paginatedVideos = videos.slice(startIndex, endIndex);
      
      // Reuse result object
      listResult.success = true;
      listResult.videos = paginatedVideos;
      listResult.total = total;
      listResult.page = page;
      listResult.limit = limit;
      listResult.totalPages = Math.ceil(total / limit);
      listResult.hasNext = page < listResult.totalPages;
      listResult.hasPrev = page > 1;
      
      // Cache the result
      CacheService.set(cacheKey, { ...listResult }, CACHE_TTL);
      
      return listResult;
      
    } catch (error) {
      logger.error(`Error in getVideoList: ${error.message}`);
      return {
        success: false,
        error: 'Failed to retrieve video list',
        videos: [],
        total: 0,
        page: 1,
        limit: 50
      };
    }
  }

  /**
   * Get video information with minimal overhead
   * @param {string} filename - Video filename
   * @returns {Object} Video information result
   */
  static getVideoInfo(filename) {
    try {
      // Quick filename validation
      if (!filename || typeof filename !== 'string') {
        return {
          success: false,
          error: 'Invalid filename'
        };
      }
      
      // Quick extension check
      const ext = path.extname(filename).toLowerCase();
      if (!VIDEO_EXTENSIONS.includes(ext)) {
        return {
          success: false,
          error: 'Unsupported file type'
        };
      }
      
      // Construct file path
      const filePath = path.join(VIDEO_DIRECTORY, filename);
      
      // Quick file existence and stats check
      try {
        const stats = fs.statSync(filePath);
        if (!stats.isFile()) {
          return {
            success: false,
            error: 'File not found'
          };
        }
        
        // Reuse file stats object
        fileStats.size = stats.size;
        fileStats.mtime = stats.mtime;
        fileStats.isFile = true;
        
        // Create minimal video info
        const video = {
          id: this.generateVideoId(filename, ext, fileStats.size),
          filename: filename,
          displayName: filename.replace(/\.[^/.]+$/, ''),
          size: fileStats.size,
          sizeFormatted: this.formatFileSize(fileStats.size),
          mimeType: MIME_TYPES[ext] || 'application/octet-stream',
          extension: ext,
          path: filePath,
          url: `/videos/${encodeURIComponent(filename)}`
        };
        
        const fileInfo = {
          size: fileStats.size,
          modified: fileStats.mtime,
          isFile: fileStats.isFile
        };
        
        return {
          success: true,
          video: video,
          fileInfo: fileInfo
        };
        
      } catch (error) {
        return {
          success: false,
          error: 'File not found'
        };
      }
      
    } catch (error) {
      logger.error(`Error in getVideoInfo for ${filename}: ${error.message}`);
      return {
        success: false,
        error: 'Failed to get video information'
      };
    }
  }

  /**
   * Search videos with minimal overhead
   * @param {string} query - Search query
   * @param {Object} options - Search options
   * @returns {Object} Search results
   */
  static async searchVideos(query, options = {}) {
    try {
      if (!query || typeof query !== 'string') {
        return {
          success: false,
          error: 'Invalid search query',
          results: []
        };
      }
      
      const {
        limit = 20,
        sortBy = 'relevance'
      } = options;
      
      // Use getVideoList with search parameter for efficiency
      const listResult = await this.getVideoList({
        search: query,
        limit: limit,
        sortBy: sortBy === 'relevance' ? 'name' : sortBy
      });
      
      if (!listResult.success) {
        return {
          success: false,
          error: listResult.error,
          results: []
        };
      }
      
      return {
        success: true,
        query: query,
        results: listResult.videos,
        total: listResult.total
      };
      
    } catch (error) {
      logger.error(`Error in searchVideos: ${error.message}`);
      return {
        success: false,
        error: 'Search failed',
        results: []
      };
    }
  }

  /**
   * Get video statistics with caching
   * @returns {Object} Video statistics
   */
  static async getVideoStats() {
    try {
      const cacheKey = 'video:stats';
      const cached = CacheService.get(cacheKey);
      if (cached) {
        return cached;
      }
      
      // Read directory directly
      let files;
      try {
        files = fs.readdirSync(VIDEO_DIRECTORY);
      } catch (error) {
        return {
          success: false,
          error: 'Failed to access video directory'
        };
      }
      
      let totalSize = 0;
      let videoCount = 0;
      const typeCount = {};
      
      for (const filename of files) {
        const ext = path.extname(filename).toLowerCase();
        if (!VIDEO_EXTENSIONS.includes(ext)) continue;
        
        try {
          const filePath = path.join(VIDEO_DIRECTORY, filename);
          const stats = fs.statSync(filePath);
          if (stats.isFile()) {
            videoCount++;
            totalSize += stats.size;
            typeCount[ext] = (typeCount[ext] || 0) + 1;
          }
        } catch (error) {
          // Skip files that can't be accessed
          continue;
        }
      }
      
      const result = {
        success: true,
        stats: {
          totalVideos: videoCount,
          totalSize: totalSize,
          totalSizeFormatted: this.formatFileSize(totalSize),
          averageSize: videoCount > 0 ? Math.round(totalSize / videoCount) : 0,
          averageSizeFormatted: videoCount > 0 ? this.formatFileSize(Math.round(totalSize / videoCount)) : '0 Bytes',
          typeDistribution: typeCount,
          lastUpdated: new Date().toISOString()
        }
      };
      
      // Cache for 10 minutes
      CacheService.set(cacheKey, result, 600000);
      
      return result;
      
    } catch (error) {
      logger.error(`Error in getVideoStats: ${error.message}`);
      return {
        success: false,
        error: 'Failed to get video statistics'
      };
    }
  }

  /**
   * In-place sorting for better performance
   * @param {Array} videos - Videos array to sort
   * @param {string} sortBy - Sort field
   * @param {string} sortOrder - Sort order
   */
  static sortVideos(videos, sortBy, sortOrder) {
    const ascending = sortOrder === 'asc';
    
    videos.sort((a, b) => {
      let aVal, bVal;
      
      switch (sortBy) {
        case 'size':
          aVal = a.size;
          bVal = b.size;
          break;
        case 'date':
        case 'lastModified':
          aVal = new Date(a.lastModified);
          bVal = new Date(b.lastModified);
          break;
        case 'type':
        case 'extension':
          aVal = a.extension;
          bVal = b.extension;
          break;
        default: // name
          aVal = a.filename.toLowerCase();
          bVal = b.filename.toLowerCase();
      }
      
      if (aVal < bVal) return ascending ? -1 : 1;
      if (aVal > bVal) return ascending ? 1 : -1;
      return 0;
    });
  }

  /**
   * Format file size - optimized utility method
   * @param {number} bytes - File size in bytes
   * @returns {string} Formatted file size
   */
  static formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  /**
   * Generate unique video ID combining size, extension, and last three digits of filename
   * @param {string} filename - Video filename
   * @param {string} ext - File extension (with leading dot)
   * @param {number} size - File size in bytes
   * @returns {string} Generated unique ID
   */
  static generateVideoId(filename, ext, size) {
    const baseName = filename.replace(/\.[^/.]+$/, '');
    const digits = (baseName.match(/\d+/g) || []).join('');
    const lastThreeRaw = digits.length > 0 ? digits.slice(-3) : '';
    const lastThree = lastThreeRaw.padStart(3, '0');

    // Normalize extension to 4 alphanumeric characters (pad/truncate), uppercase
    const cleanExt = (ext.startsWith('.') ? ext.slice(1) : ext)
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
    const extFixed = (cleanExt.length >= 4 ? cleanExt.slice(0, 4) : cleanExt.padEnd(4, '0')).toUpperCase();

    // Encode size to base36 for compactness, fixed 8 chars, uppercase
    let size36 = Math.max(0, Number(size || 0)).toString(36).toUpperCase();
    if (size36.length < 8) size36 = size36.padStart(8, '0');
    else if (size36.length > 8) size36 = size36.slice(-8);

    // Compose 15-char alphanumeric ID: 8 (size) + 4 (ext) + 3 (digits)
    return `${size36}${extFixed}${lastThree}`;
  }

  /**
   * Clear video cache
   */
  static clearCache() {
    CacheService.clear('videos:');
    CacheService.clear('video:stats');
  }
}

module.exports = VideoService;