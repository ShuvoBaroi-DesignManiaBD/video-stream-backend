/**
 * High-Performance Cache Service
 * 
 * Optimized LRU cache implementation for maximum performance
 * Reduced logging and cleanup frequency for better speed
 * 
 * @author Video Streaming Server
 * @version 2.0.0 (Performance Optimized)
 */

const { createLogger } = require('../utils/logger');

const logger = createLogger('CACHE_SERVICE');

/**
 * High-performance LRU Cache implementation
 * Optimized for speed with minimal overhead
 */
class LRUCache {
  constructor(maxSize = 2000, ttl = 3600000) { // Increased cache size, 1 hour TTL
    this.maxSize = maxSize;
    this.ttl = ttl;
    this.cache = new Map();
    this.accessOrder = new Map();
    this.lastCleanup = Date.now();
    this.cleanupInterval = 300000; // Reduced cleanup frequency to 5 minutes
    
    // Only log initialization, no debug logs during operation
    logger.info('Cache service initialized');
  }

  /**
   * Get value from cache with minimal overhead
   */
  get(key) {
    const item = this.cache.get(key);
    
    if (!item) {
      return null;
    }
    
    // Quick TTL check without logging
    if (Date.now() - item.timestamp > this.ttl) {
      this.cache.delete(key);
      this.accessOrder.delete(key);
      return null;
    }
    
    // Update access order for LRU
    this.accessOrder.delete(key);
    this.accessOrder.set(key, Date.now());
    
    return item.value;
  }

  /**
   * Set value in cache with minimal overhead
   */
  set(key, value) {
    const now = Date.now();
    
    // Remove existing entry if present
    if (this.cache.has(key)) {
      this.accessOrder.delete(key);
    }
    
    // Add new entry
    this.cache.set(key, {
      value,
      timestamp: now
    });
    this.accessOrder.set(key, now);
    
    // Evict oldest entries if cache is full
    if (this.cache.size > this.maxSize) {
      this.evictOldest();
    }
    
    // Cleanup only if interval has passed
    if (now - this.lastCleanup > this.cleanupInterval) {
      this.cleanup();
    }
  }

  /**
   * Evict oldest entries with minimal overhead
   */
  evictOldest() {
    const entriesToRemove = Math.max(1, Math.floor(this.maxSize * 0.1)); // Remove 10% when full
    const oldestKeys = Array.from(this.accessOrder.keys()).slice(0, entriesToRemove);
    
    for (const key of oldestKeys) {
      this.cache.delete(key);
      this.accessOrder.delete(key);
    }
  }

  /**
   * Cleanup expired entries with reduced frequency
   */
  cleanup() {
    const now = Date.now();
    const expiredKeys = [];
    
    // Find expired keys
    for (const [key, item] of this.cache.entries()) {
      if (now - item.timestamp > this.ttl) {
        expiredKeys.push(key);
      }
    }
    
    // Remove expired keys
    for (const key of expiredKeys) {
      this.cache.delete(key);
      this.accessOrder.delete(key);
    }
    
    this.lastCleanup = now;
    
    // Only log cleanup if significant number of items were removed
    if (expiredKeys.length > 10) {
      logger.debug(`Cache cleanup completed. Removed ${expiredKeys.length} expired items. Current sizes: files=${this.getSize('file')}, dirs=${this.getSize('dir')}, metadata=${this.getSize('metadata')}`);
    }
  }

  /**
   * Get cache size for specific type
   */
  getSize(type) {
    let count = 0;
    for (const key of this.cache.keys()) {
      if (key.startsWith(type + ':')) {
        count++;
      }
    }
    return count;
  }

  /**
   * Clear all cache entries
   */
  clear() {
    this.cache.clear();
    this.accessOrder.clear();
    logger.info('Cache cleared');
  }

  /**
   * Get cache statistics
   */
  getStats() {
    return {
      size: this.cache.size,
      maxSize: this.maxSize,
      ttl: this.ttl,
      lastCleanup: this.lastCleanup
    };
  }
}

// Create singleton instance with optimized settings
const cacheService = new LRUCache(2000, 3600000); // 2000 items, 1 hour TTL

module.exports = cacheService;