/**
 * Performance Middleware Module - Ultra Performance Optimized
 * 
 * Provides performance monitoring and optimization middleware
 * with minimal memory allocation and maximum efficiency
 * 
 * @module PerformanceMiddleware
 * @author Video Streaming Server
 * @version 3.0.0 (Ultra Performance Optimized)
 */

const { createLogger } = require('../utils/logger');

const logger = createLogger('PERFORMANCE_MIDDLEWARE');

// Pre-allocated objects to reduce garbage collection
let responseHeaders = {
  'Connection': 'keep-alive',
  'Keep-Alive': 'timeout=5, max=1000',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-XSS-Protection': '1; mode=block'
};

let corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Origin, X-Requested-With, Content-Type, Accept, Authorization, Range',
  'Access-Control-Expose-Headers': 'Content-Range, Accept-Ranges, Content-Length'
};

let cacheHeaders = {
  videoListing: 'public, max-age=300',
  videoStream: 'public, max-age=3600',
  apiResponse: 'no-cache, no-store, must-revalidate'
};

let memoryStats = { heapUsed: 0, heapTotal: 0, external: 0 };
let timingStats = { start: 0, end: 0, duration: 0 };

// Pre-computed header objects for performance
const PERFORMANCE_HEADERS = {
  'Connection': 'keep-alive',
  'Keep-Alive': 'timeout=5, max=1000',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-XSS-Protection': '1; mode=block'
};

const VIDEO_CACHE_HEADERS = {
  'Cache-Control': 'public, max-age=3600',
  'Expires': new Date(Date.now() + 3600000).toUTCString()
};

const API_CACHE_HEADERS = {
  'Cache-Control': 'no-cache, no-store, must-revalidate',
  'Pragma': 'no-cache',
  'Expires': '0'
};

/**
 * Ultra-fast request timing middleware with minimal overhead
 * Only logs requests that exceed threshold to reduce I/O
 */
function requestTiming() {
  return (req, res, next) => {
    // Reuse timing object to avoid allocation
    timingStats.start = process.hrtime.bigint();
    
    // Override res.end to capture timing
    const originalEnd = res.end;
    res.end = function(...args) {
      timingStats.end = process.hrtime.bigint();
      timingStats.duration = Number(timingStats.end - timingStats.start) / 1000000; // Convert to ms
      
      // Only log slow requests (>2000ms) to reduce overhead
      if (timingStats.duration > 2000) {
        logger.warn(`Slow request: ${req.method} ${req.url} - ${timingStats.duration.toFixed(2)}ms`);
      }
      
      originalEnd.apply(this, args);
    };
    
    next();
  };
}

/**
 * Ultra-optimized headers middleware with pre-computed values
 */
function optimizeHeaders() {
  return (req, res, next) => {
    // Apply performance headers in one operation
    res.set(PERFORMANCE_HEADERS);
    
    // Set optimized cache headers based on content type
    const url = req.url;
    if (url.includes('/videos/') || url.includes('/stream')) {
      res.set(VIDEO_CACHE_HEADERS);
    } else if (url.includes('/api/')) {
      res.set(API_CACHE_HEADERS);
    }
    
    next();
  };
}

/**
 * Memory monitoring with minimal overhead
 * Only logs when memory usage exceeds threshold
 */
function memoryMonitor() {
  return (req, res, next) => {
    // Sample memory usage (only check every 10th request to reduce overhead)
    if (Math.random() < 0.1) {
      const usage = process.memoryUsage();
      
      // Reuse stats object to avoid allocation
      memoryStats.heapUsed = usage.heapUsed;
      memoryStats.heapTotal = usage.heapTotal;
      memoryStats.external = usage.external;
      
      // Only log if heap usage exceeds 500MB
      if (memoryStats.heapUsed > 500 * 1024 * 1024) {
        logger.warn(`High memory usage: ${Math.round(memoryStats.heapUsed / 1024 / 1024)}MB heap, ${Math.round(memoryStats.external / 1024 / 1024)}MB external`);
      }
    }
    
    next();
  };
}

/**
 * Response compression hints for better performance
 */
function compressionHints() {
  return (req, res, next) => {
    const acceptEncoding = req.headers['accept-encoding'];
    
    // Only set compression hints for text-based responses
    const url = req.url;
    if (!url.includes('/videos/') && !url.includes('/stream')) {
      if (acceptEncoding && acceptEncoding.includes('gzip')) {
        res.setHeader('Vary', 'Accept-Encoding');
      }
    }
    
    next();
  };
}

/**
 * Request size optimization middleware
 */
function requestOptimization() {
  return (req, res, next) => {
    // Set optimal buffer sizes for different request types
    if (req.url.includes('/videos/') || req.url.includes('/stream')) {
      // For video streaming, use larger buffers
      req.socket.setNoDelay(true);
      req.socket.setTimeout(0); // No timeout for streaming
    } else {
      // For API requests, use smaller buffers
      req.socket.setNoDelay(false);
      req.socket.setTimeout(30000); // 30 second timeout
    }
    
    next();
  };
}

/**
 * Response optimization middleware
 */
function responseOptimization() {
  return (req, res, next) => {
    // Optimize response based on content type
    const originalJson = res.json;
    res.json = function(obj) {
      // Set optimal headers for JSON responses
      this.setHeader('Content-Type', 'application/json; charset=utf-8');
      return originalJson.call(this, obj);
    };
    
    next();
  };
}

/**
 * Static asset optimization
 */
function staticAssetOptimization() {
  return (req, res, next) => {
    const url = req.url;
    
    // Apply aggressive caching for static assets
    if (url.match(/\.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$/)) {
      res.set({
        'Cache-Control': 'public, max-age=31536000, immutable', // 1 year
        'Expires': new Date(Date.now() + 31536000000).toUTCString()
      });
    }
    
    next();
  };
}

/**
 * ETags for better caching (minimal implementation)
 */
function etagOptimization() {
  return (req, res, next) => {
    // Only apply ETags to non-streaming content
    if (!req.url.includes('/videos/') && !req.url.includes('/stream')) {
      const originalSend = res.send;
      res.send = function(body) {
        if (body && typeof body === 'string' && body.length > 1024) {
          // Simple hash-based ETag for larger responses
          const etag = `"${Buffer.from(body).toString('base64').slice(0, 16)}"`;
          this.setHeader('ETag', etag);
          
          if (req.headers['if-none-match'] === etag) {
            return this.status(304).end();
          }
        }
        return originalSend.call(this, body);
      };
    }
    
    next();
  };
}

/**
 * Connection optimization middleware
 */
function connectionOptimization() {
  return (req, res, next) => {
    // Optimize TCP settings for better performance
    if (req.socket) {
      req.socket.setKeepAlive(true, 60000); // Keep alive for 60 seconds
      req.socket.setNoDelay(true); // Disable Nagle's algorithm for low latency
    }
    
    next();
  };
}

/**
 * Garbage collection optimization
 */
function gcOptimization() {
  let requestCount = 0;
  
  return (req, res, next) => {
    requestCount++;
    
    // Suggest garbage collection every 1000 requests (if available)
    if (requestCount % 1000 === 0 && global.gc) {
      setImmediate(() => {
        try {
          global.gc();
        } catch (e) {
          // Ignore GC errors
        }
      });
    }
    
    next();
  };
}

/**
 * Performance middleware factory - combines optimizations
 * @param {Object} options - Performance options
 * @returns {Array} Array of middleware functions
 */
function createPerformanceMiddleware(options = {}) {
  const middleware = [];
  
  // Always include basic optimizations
  middleware.push(optimizeHeaders());
  middleware.push(connectionOptimization());
  
  // Add request timing if specified
  if (options.timing !== false) {
    middleware.push(requestTiming());
  }
  
  // Add memory monitoring if specified
  if (options.memoryMonitor !== false) {
    middleware.push(memoryMonitor());
  }
  
  // Add compression hints if specified
  if (options.compression !== false) {
    middleware.push(compressionHints());
  }
  
  // Add request optimization if specified
  if (options.requestOptimization !== false) {
    middleware.push(requestOptimization());
  }
  
  // Add response optimization if specified
  if (options.responseOptimization !== false) {
    middleware.push(responseOptimization());
  }
  
  // Add static asset optimization if specified
  if (options.staticAssets !== false) {
    middleware.push(staticAssetOptimization());
  }
  
  // Add ETag optimization if specified
  if (options.etag) {
    middleware.push(etagOptimization());
  }
  
  // Add GC optimization if specified
  if (options.gcOptimization) {
    middleware.push(gcOptimization());
  }
  
  return middleware;
}

module.exports = {
  requestTiming,
  optimizeHeaders,
  memoryMonitor,
  compressionHints,
  requestOptimization,
  responseOptimization,
  staticAssetOptimization,
  etagOptimization,
  connectionOptimization,
  gcOptimization,
  createPerformanceMiddleware
};