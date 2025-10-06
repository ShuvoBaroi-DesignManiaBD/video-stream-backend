/**
 * High-Performance Video Streaming Server
 * 
 * Optimized modular video streaming server with:
 * - High-performance middleware chain
 * - Optimized video streaming with caching
 * - Smart compression and buffering
 * - Performance monitoring and metrics
 * - Memory-efficient operations
 * - Range request optimization
 * - Security headers and rate limiting
 * 
 * @author Video Streaming Server
 * @version 3.1.0 (Module Loading Optimized)
 */

// Load environment variables first
require('dotenv').config();

// Pre-load and cache all modules to reduce require() overhead
const express = require('express');
const path = require('path');
const config = require('./src/config');
const {
  VIDEO_EXTENSIONS
} = require('./src/utils/constants');
const {
  createLogger
} = require('./src/utils/logger');

// Pre-load all middleware modules
const {
  securityHeaders,
  cors,
  requestSizeLimit
} = require('./src/middleware/security');
const {
  generalRateLimit,
  streamRateLimit
} = require('./src/middleware/rateLimit');
const {
  requireAuth
} = require('./src/middleware/auth');
const {
  requestTiming,
  compressionHints,
  requestOptimization,
  memoryMonitor,
  staticAssetOptimization
} = require('./src/middleware/performance');

// Pre-load all controllers and cache their methods
const HealthController = require('./src/controllers/HealthController');
const VideoController = require('./src/controllers/VideoController');
const StreamController = require('./src/controllers/StreamController');

// Cache frequently used controller methods to reduce lookup overhead
const cachedControllerMethods = {
  // Health endpoints
  healthCheck: HealthController.healthCheck,
  readinessProbe: HealthController.readinessProbe,
  livenessProbe: HealthController.livenessProbe,
  rootEndpoint: HealthController.rootEndpoint,
  systemStatus: HealthController.systemStatus,
  getMetrics: HealthController.getMetrics,

  // Stream endpoints
  streamVideo: StreamController.streamVideo,
  headVideo: StreamController.headVideo,
  getStreamInfo: StreamController.getStreamInfo,
  getVideoThumbnail: StreamController.getVideoThumbnail,
  getStreamingStats: StreamController.getStreamingStats,

  // Video endpoints
  getVideoList: VideoController.getVideoList,
  searchVideos: VideoController.searchVideos,
  getVideoStatistics: VideoController.getVideoStatistics,
  getVideoInfo: VideoController.getVideoInfo,
  getVideoMetadata: VideoController.getVideoMetadata,
  checkVideoExists: VideoController.checkVideoExists,
  getNewlyAdded: VideoController.getNewlyAdded,
  refreshNewlyAdded: VideoController.refreshNewlyAdded
};

// Initialize logger
const logger = createLogger('SERVER');

/**
 * Create Express application with aggressive performance optimizations
 * @returns {Object} Express application
 */
function createApp() {
  const app = express();

  // Disable unnecessary Express features for performance
  app.disable('x-powered-by');
  app.disable('etag');

  // Set Express to production mode for performance
  app.set('env', 'production');

  // Trust proxy for better performance behind load balancers
  app.set('trust proxy', 1);

  // Optimize JSON parsing with minimal limits
  app.use(express.json({
    limit: '1mb',
    strict: false,
    type: 'application/json'
  }));

  // Apply security middleware (minimal overhead) - testing one by one
  app.use(securityHeaders);
  app.use(cors());
  app.use(requestSizeLimit());

  // Apply performance middleware (streamlined) - re-enabling safely
  app.use(requestOptimization());
  app.use(staticAssetOptimization());
  app.use(compressionHints());

  // Apply rate limiting (only for critical endpoints)
  app.use(generalRateLimit);

  // Minimal request logging (only errors)
  app.use((req, res, next) => {
    // Only log if response is an error
    const originalSend = res.send;
    res.send = function (data) {
      if (res.statusCode >= 400) {
        logger.error(`${req.method} ${req.url} - ${res.statusCode}`);
      }
      return originalSend.call(this, data);
    };
    next();
  });

  return app;
}

/**
 * Setup API routes with optimized order and cached controller methods
 * @param {Object} app - Express application
 */
function setupRoutes(app) {
  // Build filename pattern from allowed video extensions (e.g., mp4|mkv|mov|avi)
  const extPattern = VIDEO_EXTENSIONS.map((e) => e.replace('.', '')).join('|');
  const filenameParam = `[\\w\\-.%]+\\.(${extPattern})`;
  // Simple test endpoint to verify Express is working
  app.get('/test', (req, res) => {
    res.json({
      status: 'ok',
      message: 'Express is working',
      timestamp: new Date().toISOString()
    });
  });

  // Health and status endpoints (most frequently accessed first) - use cached methods
  app.get('/health', cachedControllerMethods.healthCheck);
  app.get('/ready', cachedControllerMethods.readinessProbe);
  app.get('/live', cachedControllerMethods.livenessProbe);
  app.get('/', cachedControllerMethods.rootEndpoint);
  app.get('/status', cachedControllerMethods.systemStatus);
  app.get('/metrics', cachedControllerMethods.getMetrics);

  // Newly added videos endpoint (place before generic stream route to avoid collisions)
  app.get('/videos/newly-added',
    // requireAuth, // Uncomment to enable authentication
    cachedControllerMethods.getNewlyAdded
  );
  // Maintenance refresh route
  app.post('/videos/maintenance/refresh-new',
    // requireAuth, // Uncomment to enable authentication
    cachedControllerMethods.refreshNewlyAdded
  );

  // Video streaming endpoints (high performance critical) - use cached methods
  app.get(`/videos/:filename(${filenameParam})`,
    // requireAuth, // Uncomment to enable authentication
    streamRateLimit,
    cachedControllerMethods.streamVideo
  );

  app.get(`/videos/:filename(${filenameParam})/stream`,
    // requireAuth, // Uncomment to enable authentication
    streamRateLimit,
    cachedControllerMethods.streamVideo
  );

  app.head(`/videos/:filename(${filenameParam})`,
    // requireAuth, // Uncomment to enable authentication
    streamRateLimit,
    cachedControllerMethods.headVideo
  );

  app.get(`/videos/:filename(${filenameParam})/stream-info`,
    // requireAuth, // Uncomment to enable authentication
    cachedControllerMethods.getStreamInfo
  );



  // Video API endpoints - use cached methods
  app.get('/videos',
    // requireAuth, // Uncomment to enable authentication
    cachedControllerMethods.getVideoList
  );

  app.get('/videos/search',
    // requireAuth, // Uncomment to enable authentication
    cachedControllerMethods.searchVideos
  );

  app.get('/videos/stats',
    // requireAuth, // Uncomment to enable authentication
    cachedControllerMethods.getVideoStatistics
  );

  app.get('/videos/:filename/info',
    // requireAuth, // Uncomment to enable authentication
    cachedControllerMethods.getVideoInfo
  );

  app.get(`/videos/:filename(${filenameParam})/metadata`,
    // requireAuth, // Uncomment to enable authentication
    cachedControllerMethods.getVideoMetadata
  );

  app.get(`/videos/:filename(${filenameParam})/exists`,
    // requireAuth, // Uncomment to enable authentication
    cachedControllerMethods.checkVideoExists
  );



  // Future endpoints (placeholders) - use cached methods
  app.get(`/videos/:filename(${filenameParam})/thumbnail`,
    // requireAuth, // Uncomment to enable authentication
    cachedControllerMethods.getVideoThumbnail
  );

  app.get('/streaming/stats',
    // requireAuth, // Uncomment to enable authentication
    cachedControllerMethods.getStreamingStats
  );

  // Error handling middleware (must be last)
  app.use((err, req, res, next) => {
    logger.error(`Error: ${err.message}`);
    if (!res.headersSent) {
      res.status(500).json({
        error: 'Internal Server Error'
      });
    }
  });

  // 404 handler for undefined routes
  app.use('*', (req, res) => {
    res.status(404).json({
      error: 'Not Found',
      message: 'The requested resource was not found',
      path: req.originalUrl
    });
  });
}

/**
 * Start the server
 * @param {Object} app - Express application
 * @returns {Object} HTTP server instance
 */
function startServer(app) {
  const server = app.listen(config.PORT, config.HOST, () => {
    logger.info(`🚀 Video Streaming Server started successfully!`);
    logger.info(`📍 Server running at: http://${config.HOST}:${config.PORT}`);
    logger.info(`📁 Video directory: ${config.VIDEO_DIRECTORY}`);
    logger.info(`🔧 Environment: ${config.NODE_ENV || 'development'}`);
    logger.info(`🐛 Debug mode: ${config.DEBUG_MODE ? 'enabled' : 'disabled'}`);
    logger.info(`🔐 Authentication: temporarily disabled for testing`);
    logger.info(`📊 Available endpoints:`);
    logger.info(`   • GET  /              - Server information`);
    logger.info(`   • GET  /health        - Health check`);
    logger.info(`   • GET  /status        - Detailed system status`);
    logger.info(`   • GET  /videos        - List all videos`);
    logger.info(`   • GET  /videos/:name  - Stream video`);
    logger.info(`   • HEAD /videos/:name  - Video headers`);
    logger.info(`✅ Server is ready to accept connections!`);
  });

  // Handle server errors
  server.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      logger.error(`❌ Port ${config.PORT} is already in use`);
      logger.error(`💡 Try using a different port: PORT=3001 node server.js`);
    } else if (error.code === 'EACCES') {
      logger.error(`❌ Permission denied to bind to port ${config.PORT}`);
      logger.error(`💡 Try using a port number above 1024 or run with elevated privileges`);
    } else {
      logger.error(`❌ Server error: ${error.message}`);
    }
    process.exit(1);
  });

  return server;
}

/**
 * Setup graceful shutdown handlers
 * @param {Object} server - HTTP server instance
 */
function setupGracefulShutdown(server) {
  // Graceful shutdown handler
  const gracefulShutdown = (signal) => {
    logger.info(`📡 Received ${signal}. Starting graceful shutdown...`);

    server.close((err) => {
      if (err) {
        logger.error(`❌ Error during server shutdown: ${err.message}`);
        process.exit(1);
      }

      logger.info(`✅ Server closed successfully`);
      logger.info(`👋 Goodbye!`);
      process.exit(0);
    });

    // Force shutdown after 30 seconds
    setTimeout(() => {
      logger.error(`⏰ Forced shutdown after 30 seconds`);
      process.exit(1);
    }, 30000);
  };

  // Handle shutdown signals
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));

  // Handle uncaught exceptions
  process.on('uncaughtException', (error) => {
    logger.error(`💥 Uncaught Exception: ${error.message}`);
    logger.error(error.stack);
    process.exit(1);
  });

  // Handle unhandled promise rejections
  process.on('unhandledRejection', (reason, promise) => {
    logger.error(`🚫 Unhandled Rejection at: ${promise}`);
    logger.error(`Reason: ${reason}`);
    process.exit(1);
  });
}

/**
 * Main application initialization
 */
function main() {
  try {
    logger.info(`🎬 Initializing Video Streaming Server...`);
    logger.info(`📋 Configuration loaded successfully`);

    // Validate configuration
    if (!config.VIDEO_DIRECTORY) {
      throw new Error('VIDEO_DIRECTORY is required');
    }

    // Create and configure Express app
    const app = createApp();

    // Setup routes
    setupRoutes(app);

    // Start server
    const server = startServer(app);

    // Setup graceful shutdown
    setupGracefulShutdown(server);

  } catch (error) {
    logger.error(`❌ Failed to start server: ${error.message}`);
    logger.error(error.stack);
    process.exit(1);
  }
}

// Start the application
if (require.main === module) {
  main();
}

// Export for testing
module.exports = {
  createApp,
  setupRoutes,
  startServer,
  setupGracefulShutdown,
  main
}