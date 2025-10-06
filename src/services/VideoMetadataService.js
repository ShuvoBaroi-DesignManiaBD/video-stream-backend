/**
 * Video Metadata Service
 *
 * Extracts title and description from video files using ffprobe
 * (via fluent-ffmpeg). Falls back to filename-based heuristics
 * if ffprobe is not available.
 *
 * @module VideoMetadataService
 */

const path = require('path');
const ffmpeg = (() => {
  try {
    return require('fluent-ffmpeg');
  } catch (_) {
    return null;
  }
})();
const { createLogger } = require('../utils/logger');

const logger = createLogger('VIDEO_METADATA_SERVICE');

class VideoMetadataService {
  /**
   * Extract title and description using ffprobe if available.
   * @param {string} filePath
   * @returns {{title: string, description: string}}
   */
  static async extractTitleDescription(filePath) {
    const filename = path.basename(filePath);
    if (!ffmpeg) {
      // Fallback: derive title from filename; no description
      const title = filename.replace(/\.[^/.]+$/, '').replace(/[._-]+/g, ' ').trim();
      return { title, description: '' };
    }

    return new Promise((resolve) => {
      try {
        ffmpeg.ffprobe(filePath, (err, data) => {
          if (err || !data) {
            const title = filename.replace(/\.[^/.]+$/, '').replace(/[._-]+/g, ' ').trim();
            return resolve({ title, description: '' });
          }
          let title = '';
          let description = '';
          try {
            const formatTags = (data.format && data.format.tags) || {};
            const streamTags = ((data.streams && data.streams[0]) && data.streams[0].tags) || {};
            title = formatTags.title || streamTags.title || filename.replace(/\.[^/.]+$/, '').replace(/[._-]+/g, ' ').trim();
            description = formatTags.comment || streamTags.comment || '';
          } catch (_) {
            title = filename.replace(/\.[^/.]+$/, '').replace(/[._-]+/g, ' ').trim();
            description = '';
          }
          resolve({ title, description });
        });
      } catch (error) {
        logger.error(`ffprobe error: ${error.message}`);
        const title = filename.replace(/\.[^/.]+$/, '').replace(/[._-]+/g, ' ').trim();
        resolve({ title, description: '' });
      }
    });
  }
}

module.exports = VideoMetadataService;