const mongoose = require('mongoose');

const logSchema = new mongoose.Schema({
  timestamp: { 
    type: Date, 
    default: Date.now, 
    index: true 
  },
  level: { 
    type: String, 
    enum: ['info', 'warn', 'error', 'debug', 'critical'], 
    index: true,
    default: 'info'
  },
  category: { 
    type: String, 
    enum: ['SECURITY', 'AUDIT', 'APPLICATION', 'SYSTEM'], 
    index: true,
    required: true
  },
  event: { 
    type: String, 
    index: true,
    required: true
  },
  userId: { 
    type: String, 
    index: true,
    default: 'anonymous'
  },
  sessionId: String,
  ipAddress: { 
    type: String, 
    index: true 
  },
  userAgent: String,
  requestId: String,
  data: mongoose.Schema.Types.Mixed,
  metadata: mongoose.Schema.Types.Mixed,
  error: {
    message: String,
    stack: String,
    name: String,
    code: String
  },
  message: {
    type: String,
    required: true
  }
}, {
  timestamps: false,
  collection: 'logs'
});

// Compound indexes for common query patterns
logSchema.index({ category: 1, timestamp: -1 });
logSchema.index({ userId: 1, timestamp: -1 });
logSchema.index({ event: 1, timestamp: -1 });
logSchema.index({ ipAddress: 1, timestamp: -1 });
logSchema.index({ level: 1, timestamp: -1 });
logSchema.index({ category: 1, event: 1, timestamp: -1 });

// TTL index - automatically delete logs older than 90 days (optional)
// Uncomment if you want automatic log expiration
// logSchema.index({ timestamp: 1 }, { expireAfterSeconds: 7776000 }); // 90 days

// Static methods for common queries

/**
 * Get logs by category
 */
logSchema.statics.findByCategory = function(category, limit = 100) {
  return this.find({ category })
    .sort({ timestamp: -1 })
    .limit(limit);
};

/**
 * Get logs by user
 */
logSchema.statics.findByUser = function(userId, limit = 100) {
  return this.find({ userId })
    .sort({ timestamp: -1 })
    .limit(limit);
};

/**
 * Get logs by event type
 */
logSchema.statics.findByEvent = function(event, limit = 100) {
  return this.find({ event })
    .sort({ timestamp: -1 })
    .limit(limit);
};

/**
 * Get security alerts (warnings and errors in SECURITY category)
 */
logSchema.statics.getSecurityAlerts = function(hours = 24) {
  const since = new Date(Date.now() - hours * 60 * 60 * 1000);
  return this.find({
    category: 'SECURITY',
    level: { $in: ['warn', 'error'] },
    timestamp: { $gte: since }
  }).sort({ timestamp: -1 });
};

/**
 * Get audit trail for a specific certificate
 */
logSchema.statics.getCertificateAuditTrail = function(certificateId) {
  return this.find({
    category: 'AUDIT',
    'data.certificateId': certificateId
  }).sort({ timestamp: -1 });
};

/**
 * Get error summary (count of errors by type)
 */
logSchema.statics.getErrorSummary = async function(hours = 24) {
  const since = new Date(Date.now() - hours * 60 * 60 * 1000);
  return this.aggregate([
    {
      $match: {
        level: 'error',
        timestamp: { $gte: since }
      }
    },
    {
      $group: {
        _id: '$event',
        count: { $sum: 1 },
        latestError: { $max: '$timestamp' }
      }
    },
    {
      $sort: { count: -1 }
    }
  ]);
};

/**
 * Detect suspicious activity (high-frequency requests from same IP)
 */
logSchema.statics.detectSuspiciousActivity = async function(minutes = 60) {
  const since = new Date(Date.now() - minutes * 60 * 1000);
  return this.aggregate([
    {
      $match: {
        event: { $in: ['CERTIFICATE_SEARCH', 'CERTIFICATE_DOWNLOAD'] },
        timestamp: { $gte: since }
      }
    },
    {
      $group: {
        _id: '$ipAddress',
        count: { $sum: 1 },
        events: { $push: '$event' }
      }
    },
    {
      $match: {
        count: { $gt: 50 } // Flag IPs with more than 50 requests
      }
    },
    {
      $sort: { count: -1 }
    }
  ]);
};

/**
 * Get API performance metrics
 */
logSchema.statics.getPerformanceMetrics = async function(hours = 24) {
  const since = new Date(Date.now() - hours * 60 * 60 * 1000);
  return this.aggregate([
    {
      $match: {
        event: 'HTTP_REQUEST',
        timestamp: { $gte: since }
      }
    },
    {
      $group: {
        _id: '$metadata.endpoint',
        avgResponseTime: { $avg: '$metadata.responseTime' },
        maxResponseTime: { $max: '$metadata.responseTime' },
        minResponseTime: { $min: '$metadata.responseTime' },
        requestCount: { $sum: 1 }
      }
    },
    {
      $sort: { avgResponseTime: -1 }
    }
  ]);
};

/**
 * Get activity summary by date
 */
logSchema.statics.getActivitySummary = async function(days = 7) {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  return this.aggregate([
    {
      $match: {
        timestamp: { $gte: since }
      }
    },
    {
      $group: {
        _id: {
          date: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp' } },
          category: '$category'
        },
        count: { $sum: 1 }
      }
    },
    {
      $sort: { '_id.date': -1 }
    }
  ]);
};

const Log = mongoose.model('Log', logSchema);

module.exports = Log;
