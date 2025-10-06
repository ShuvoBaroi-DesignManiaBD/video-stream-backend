/**
 * Video Tracker Service
 *
 * Tracks newly added videos by scanning the video directory and
 * maintaining a cache of discovered files with their timestamps.
 *
 * @module VideoTrackerService
 */

const fs = require('fs');
const path = require('path');
const config = require('../config');
const CacheService = require('./CacheService');
const { createLogger } = require('../utils/logger');
const { VIDEO_EXTENSIONS } = require('../utils/constants');

const logger = createLogger('VIDEO_TRACKER_SERVICE');

const VIDEO_DIRECTORY = config.VIDEO_DIRECTORY;
const TRACKER_CACHE_KEY = 'tracker:newVideos';
const TRACKER_TTL = 3600000; // 1 hour

class VideoTrackerService {
  /**
   * Scan directory and update newly added videos list.
   * Stores a list of { filename, addedAt } in cache.
   */
  static refreshNewVideos() {
    try {
      let files = [];
      try {
        files = fs.readdirSync(VIDEO_DIRECTORY);
      } catch (err) {
        logger.error(`Failed to read video directory: ${err.message}`);
        return { success: false, error: 'Failed to access video directory' };
      }

      const newVideos = [];
      for (const filename of files) {
        const ext = path.extname(filename).toLowerCase();
        if (!VIDEO_EXTENSIONS.includes(ext)) continue;

        const filePath = path.join(VIDEO_DIRECTORY, filename);
        try {
          const stats = fs.statSync(filePath);
          if (!stats.isFile()) continue;
          newVideos.push({ filename, addedAt: stats.birthtime || stats.mtime });
        } catch (err) {
          // skip inaccessible files
          continue;
        }
      }

      // Sort by addedAt descending (most recent first)
      newVideos.sort((a, b) => new Date(b.addedAt) - new Date(a.addedAt));

      CacheService.set(TRACKER_CACHE_KEY, newVideos);
      return { success: true, videos: newVideos };
    } catch (error) {
      logger.error(`Error refreshing new videos: ${error.message}`);
      return { success: false, error: 'Failed to refresh new videos' };
    }
  }

  /**
   * Get newly added videos from cache; refresh if missing/empty.
   */
  static getNewVideos() {
    try {
      let cached = CacheService.get(TRACKER_CACHE_KEY);
      if (!cached || !Array.isArray(cached)) {
        const refresh = this.refreshNewVideos();
        if (!refresh.success) {
          return { success: false, error: refresh.error, videos: [] };
        }
        cached = refresh.videos;
      }
      return { success: true, videos: cached };
    } catch (error) {
      logger.error(`Error getting new videos: ${error.message}`);
      return { success: false, error: 'Failed to get new videos', videos: [] };
    }
  }
}

module.exports = VideoTrackerService;