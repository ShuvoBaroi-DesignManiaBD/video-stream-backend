/**
 * Health Controller Module
 * 
 * Handles health check requests and system status monitoring
 * for the video streaming server.
 * 
 * @module HealthController
 * @author Video Streaming Server
 * @version 1.0.0
 */

const fs = require('fs');
const os = require('os');
const config = require('../config');
const VideoService = require('../services/VideoService');
const Validator = require('../utils/validator');
const { createLogger } = require('../utils/logger');
const { asyncErrorHandler } = require('../middleware/errorHandler');
const { SUCCESS_MESSAGES, HTTP_STATUS } = require('../utils/constants');

const logger = createLogger('HEALTH_CONTROLLER');

/**
 * Health Controller class
 */
class HealthController {
  /**
   * Basic health check endpoint
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   * @returns {Promise<void>}
   */
  static async healthCheck(req, res) {
    try {
      const timestamp = new Date().toISOString();
      
      logger.debug('Health check requested');
      
      // Basic health response
      const healthStatus = {
        status: 'healthy',
        timestamp: timestamp,
        uptime: process.uptime(),
        version: '1.0.0',
        environment: config.NODE_ENV || 'development'
      };
      
      // Send response
      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: SUCCESS_MESSAGES.HEALTH_CHECK_PASSED,
        data: healthStatus
      });
      
      logger.debug('Health check completed successfully');
      
    } catch (error) {
      logger.error(`Error in health check: ${error.message}`);
      
      res.status(HTTP_STATUS.SERVICE_UNAVAILABLE).json({
        success: false,
        message: 'Health check failed',
        error: error.message,
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * Detailed system status check
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   * @returns {Promise<void>}
   */
  static async systemStatus(req, res) {
    try {
      logger.debug('System status check requested');
      
      const timestamp = new Date().toISOString();
      const startTime = Date.now();
      
      // System information
      const systemInfo = {
        platform: os.platform(),
        architecture: os.arch(),
        nodeVersion: process.version,
        totalMemory: os.totalmem(),
        freeMemory: os.freemem(),
        cpuCount: os.cpus().length,
        loadAverage: os.loadavg(),
        hostname: os.hostname(),
        uptime: {
          system: os.uptime(),
          process: process.uptime()
        }
      };
      
      // Memory usage
      const memoryUsage = process.memoryUsage();
      const memoryInfo = {
        rss: memoryUsage.rss,
        heapTotal: memoryUsage.heapTotal,
        heapUsed: memoryUsage.heapUsed,
        external: memoryUsage.external,
        arrayBuffers: memoryUsage.arrayBuffers
      };
      
      // Check video directory
      const videoDirectoryStatus = await HealthController.checkVideoDirectory();
      
      // Check video service
      const videoServiceStatus = await HealthController.checkVideoService();
      
      // Calculate response time
      const responseTime = Date.now() - startTime;
      
      // Determine overall health
      const isHealthy = videoDirectoryStatus.accessible && videoServiceStatus.operational;
      const status = isHealthy ? 'healthy' : 'degraded';
      const statusCode = isHealthy ? HTTP_STATUS.OK : HTTP_STATUS.SERVICE_UNAVAILABLE;
      
      const systemStatus = {
        status: status,
        timestamp: timestamp,
        responseTime: responseTime,
        system: systemInfo,
        memory: memoryInfo,
        services: {
          videoDirectory: videoDirectoryStatus,
          videoService: videoServiceStatus
        },
        configuration: {
          videoDirectory: config.VIDEO_DIRECTORY,
          port: config.PORT,
          host: config.HOST,
          debugMode: config.DEBUG_MODE,
          maxFileSize: config.MAX_FILE_SIZE
        }
      };
      
      // Send response
      res.status(statusCode).json({
        success: isHealthy,
        message: isHealthy ? 'System is healthy' : 'System has issues',
        data: systemStatus
      });
      
      logger.debug(`System status check completed in ${responseTime}ms`);
      
    } catch (error) {
      logger.error(`Error in system status check: ${error.message}`);
      
      res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
        success: false,
        message: 'System status check failed',
        error: error.message,
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * Check video directory accessibility
   * @returns {Promise<Object>} Directory status
   */
  static async checkVideoDirectory() {
    try {
      const directoryExists = Validator.isValidDirectory(config.VIDEO_DIRECTORY);
      
      if (!directoryExists) {
        return {
          accessible: false,
          error: 'Video directory does not exist',
          path: config.VIDEO_DIRECTORY
        };
      }
      
      // Try to read directory
      const files = fs.readdirSync(config.VIDEO_DIRECTORY);
      const videoFiles = files.filter(file => {
        const filePath = require('path').join(config.VIDEO_DIRECTORY, file);
        const stats = fs.statSync(filePath);
        return stats.isFile() && Validator.isAllowedVideoFile(file);
      });
      
      return {
        accessible: true,
        path: config.VIDEO_DIRECTORY,
        totalFiles: files.length,
        videoFiles: videoFiles.length,
        readable: true,
        writable: false // Assuming read-only for security
      };
      
    } catch (error) {
      return {
        accessible: false,
        error: error.message,
        path: config.VIDEO_DIRECTORY
      };
    }
  }

  /**
   * Check video service functionality
   * @returns {Promise<Object>} Service status
   */
  static async checkVideoService() {
    try {
      // Test video service by getting video list
      const videoListResult = await VideoService.getVideoList({ limit: 1 });
      
      if (!videoListResult.success) {
        return {
          operational: false,
          error: videoListResult.error,
          lastCheck: new Date().toISOString()
        };
      }
      
      return {
        operational: true,
        videosAvailable: videoListResult.total,
        lastCheck: new Date().toISOString()
      };
      
    } catch (error) {
      return {
        operational: false,
        error: error.message,
        lastCheck: new Date().toISOString()
      };
    }
  }

  /**
   * Readiness probe for container orchestration
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   * @returns {Promise<void>}
   */
  static async readinessProbe(req, res) {
    try {
      logger.debug('Readiness probe requested');
      
      // Check if video directory is accessible
      const videoDirectoryStatus = await HealthController.checkVideoDirectory();
      
      if (!videoDirectoryStatus.accessible) {
        return res.status(HTTP_STATUS.SERVICE_UNAVAILABLE).json({
          ready: false,
          reason: 'Video directory not accessible',
          timestamp: new Date().toISOString()
        });
      }
      
      // Service is ready
      res.status(HTTP_STATUS.OK).json({
        ready: true,
        timestamp: new Date().toISOString()
      });
      
      logger.debug('Readiness probe passed');
      
    } catch (error) {
      logger.error(`Error in readiness probe: ${error.message}`);
      
      res.status(HTTP_STATUS.SERVICE_UNAVAILABLE).json({
        ready: false,
        reason: error.message,
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * Liveness probe for container orchestration
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   * @returns {Promise<void>}
   */
  static async livenessProbe(req, res) {
    try {
      logger.debug('Liveness probe requested');
      
      // Simple liveness check - if we can respond, we're alive
      res.status(HTTP_STATUS.OK).json({
        alive: true,
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
      });
      
      logger.debug('Liveness probe passed');
      
    } catch (error) {
      logger.error(`Error in liveness probe: ${error.message}`);
      
      res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
        alive: false,
        reason: error.message,
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * Get server metrics
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   * @returns {Promise<void>}
   */
  static async getMetrics(req, res) {
    try {
      logger.debug('Metrics requested');
      
      const memoryUsage = process.memoryUsage();
      const cpuUsage = process.cpuUsage();
      
      const metrics = {
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        memory: {
          rss: memoryUsage.rss,
          heapTotal: memoryUsage.heapTotal,
          heapUsed: memoryUsage.heapUsed,
          external: memoryUsage.external,
          arrayBuffers: memoryUsage.arrayBuffers
        },
        cpu: {
          user: cpuUsage.user,
          system: cpuUsage.system
        },
        system: {
          platform: os.platform(),
          arch: os.arch(),
          nodeVersion: process.version,
          totalMemory: os.totalmem(),
          freeMemory: os.freemem(),
          loadAverage: os.loadavg()
        }
      };
      
      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: 'Metrics retrieved successfully',
        data: metrics
      });
      
      logger.debug('Metrics retrieved successfully');
      
    } catch (error) {
      logger.error(`Error getting metrics: ${error.message}`);
      
      res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
        success: false,
        message: 'Failed to retrieve metrics',
        error: error.message,
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * Root endpoint handler
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   * @returns {Promise<void>}
   */
  static async rootEndpoint(req, res) {
    try {
      logger.debug('Root endpoint accessed');
      
      const serverInfo = {
        name: 'Video Streaming Server',
        version: '1.0.0',
        description: 'A modular video streaming server with range request support',
        status: 'running',
        timestamp: new Date().toISOString(),
        endpoints: {
          health: '/health',
          videos: '/videos',
          streaming: '/videos/:filename',
          status: '/status',
          newlyAdded: '/videos/newly-added',
          refreshNewlyAdded: '/videos/maintenance/refresh-new'
        },
        features: [
          'Video streaming with range requests',
          'Video listing and search',
          'Authentication support',
          'Rate limiting',
          'Security headers',
          'Health monitoring'
        ]
      };
      
      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: 'Video Streaming Server is running',
        data: serverInfo
      });
      
      logger.debug('Root endpoint response sent');
      
    } catch (error) {
      logger.error(`Error in root endpoint: ${error.message}`);
      
      res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
        success: false,
        message: 'Server error',
        error: error.message,
        timestamp: new Date().toISOString()
      });
    }
  }
}

// Wrap all methods with async error handler
const wrappedController = {};
Object.getOwnPropertyNames(HealthController).forEach(methodName => {
  if (typeof HealthController[methodName] === 'function' && methodName !== 'constructor') {
    wrappedController[methodName] = asyncErrorHandler(HealthController[methodName]);
  }
});

module.exports = wrappedController;