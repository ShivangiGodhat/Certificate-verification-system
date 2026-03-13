const express = require('express');
const router = express.Router();
const Log = require('../models/Log');
const logger = require('../config/logger');

/**
 * Middleware to verify admin authentication
 */
const authenticateAdmin = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  
  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  
  // Verify token and set req.user
  req.user = { id: 'admin_123', role: 'admin' }; // Placeholder
  next();
};

/**
 * Handle client-side errors from frontend
 * POST /api/logs/client-error
 */
router.post('/client-error', async (req, res) => {
  try {
    const { error, context, url, userAgent } = req.body;
    const ipAddress = req.ip || req.connection.remoteAddress;
    
    logger.error({
      category: 'APPLICATION',
      event: 'CLIENT_ERROR',
      userId: req.user?.id || 'anonymous',
      ipAddress,
      userAgent: userAgent || req.get('user-agent'),
      error: {
        message: error?.message,
        stack: error?.stack,
        name: error?.name
      },
      data: {
        context,
        url,
        timestamp: new Date().toISOString()
      },
      message: `Client-side error: ${error?.message || 'Unknown error'}`
    });
    
    res.json({ success: true, logged: true });
  } catch (err) {
    logger.error({
      category: 'SYSTEM',
      event: 'CLIENT_ERROR_LOGGING_FAILED',
      error: {
        message: err.message,
        stack: err.stack
      },
      message: 'Failed to log client error'
    });
    
    res.status(500).json({ success: false, error: 'Failed to log error' });
  }
});

/**
 * Get logs with filtering and pagination
 * GET /api/logs
 */
router.get('/', authenticateAdmin, async (req, res) => {
  try {
    const {
      category,
      level,
      event,
      userId,
      startDate,
      endDate,
      page = 1,
      limit = 100
    } = req.query;
    
    // Build query
    const query = {};
    
    if (category) query.category = category;
    if (level) query.level = level;
    if (event) query.event = event;
    if (userId) query.userId = userId;
    
    if (startDate || endDate) {
      query.timestamp = {};
      if (startDate) query.timestamp.$gte = new Date(startDate);
      if (endDate) query.timestamp.$lte = new Date(endDate);
    }
    
    // Execute query with pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const logs = await Log.find(query)
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(parseInt(limit));
    
    const total = await Log.countDocuments(query);
    
    res.json({
      success: true,
      logs,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });
    
  } catch (error) {
    logger.error({
      category: 'APPLICATION',
      event: 'LOGS_QUERY_ERROR',
      error: {
        message: error.message,
        stack: error.stack
      },
      message: `Error querying logs: ${error.message}`
    });
    
    res.status(500).json({
      success: false,
      error: 'Error retrieving logs'
    });
  }
});

/**
 * Get logs by category
 * GET /api/logs/category/:category
 */
router.get('/category/:category', authenticateAdmin, async (req, res) => {
  try {
    const { category } = req.params;
    const limit = parseInt(req.query.limit) || 100;
    
    const logs = await Log.findByCategory(category, limit);
    
    res.json({
      success: true,
      category,
      count: logs.length,
      logs
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Error retrieving logs'
    });
  }
});

/**
 * Get security alerts
 * GET /api/logs/security-alerts
 */
router.get('/security-alerts', authenticateAdmin, async (req, res) => {
  try {
    const hours = parseInt(req.query.hours) || 24;
    
    const alerts = await Log.getSecurityAlerts(hours);
    
    res.json({
      success: true,
      hours,
      count: alerts.length,
      alerts
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Error retrieving security alerts'
    });
  }
});

/**
 * Get audit trail for a specific certificate
 * GET /api/logs/audit/:certificateId
 */
router.get('/audit/:certificateId', authenticateAdmin, async (req, res) => {
  try {
    const { certificateId } = req.params;
    
    const auditTrail = await Log.getCertificateAuditTrail(certificateId);
    
    res.json({
      success: true,
      certificateId,
      count: auditTrail.length,
      auditTrail
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Error retrieving audit trail'
    });
  }
});

/**
 * Get error summary
 * GET /api/logs/error-summary
 */
router.get('/error-summary', authenticateAdmin, async (req, res) => {
  try {
    const hours = parseInt(req.query.hours) || 24;
    
    const summary = await Log.getErrorSummary(hours);
    
    res.json({
      success: true,
      hours,
      summary
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Error retrieving error summary'
    });
  }
});

/**
 * Detect suspicious activity
 * GET /api/logs/suspicious-activity
 */
router.get('/suspicious-activity', authenticateAdmin, async (req, res) => {
  try {
    const minutes = parseInt(req.query.minutes) || 60;
    
    const suspicious = await Log.detectSuspiciousActivity(minutes);
    
    res.json({
      success: true,
      minutes,
      count: suspicious.length,
      suspicious
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Error detecting suspicious activity'
    });
  }
});

/**
 * Get API performance metrics
 * GET /api/logs/performance
 */
router.get('/performance', authenticateAdmin, async (req, res) => {
  try {
    const hours = parseInt(req.query.hours) || 24;
    
    const metrics = await Log.getPerformanceMetrics(hours);
    
    res.json({
      success: true,
      hours,
      metrics
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Error retrieving performance metrics'
    });
  }
});

/**
 * Get activity summary by date
 * GET /api/logs/activity-summary
 */
router.get('/activity-summary', authenticateAdmin, async (req, res) => {
  try {
    const days = parseInt(req.query.days) || 7;
    
    const summary = await Log.getActivitySummary(days);
    
    res.json({
      success: true,
      days,
      summary
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Error retrieving activity summary'
    });
  }
});

/**
 * Get dashboard statistics
 * GET /api/logs/dashboard
 */
router.get('/dashboard', authenticateAdmin, async (req, res) => {
  try {
    const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const last7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    
    // Run multiple queries in parallel
    const [
      totalLogs,
      recentErrors,
      securityAlerts,
      certificateSearches24h,
      certificateDownloads24h,
      suspiciousActivity
    ] = await Promise.all([
      Log.countDocuments(),
      Log.countDocuments({ level: 'error', timestamp: { $gte: last24h } }),
      Log.countDocuments({ 
        category: 'SECURITY', 
        level: { $in: ['warn', 'error'] },
        timestamp: { $gte: last24h }
      }),
      Log.countDocuments({ 
        event: 'CERTIFICATE_SEARCH',
        timestamp: { $gte: last24h }
      }),
      Log.countDocuments({ 
        event: 'CERTIFICATE_DOWNLOAD',
        timestamp: { $gte: last24h }
      }),
      Log.detectSuspiciousActivity(60)
    ]);
    
    res.json({
      success: true,
      dashboard: {
        totalLogs,
        last24Hours: {
          errors: recentErrors,
          securityAlerts,
          certificateSearches: certificateSearches24h,
          certificateDownloads: certificateDownloads24h
        },
        suspiciousIPs: suspiciousActivity.length
      }
    });
  } catch (error) {
    logger.error({
      category: 'APPLICATION',
      event: 'DASHBOARD_ERROR',
      error: {
        message: error.message,
        stack: error.stack
      },
      message: `Error retrieving dashboard data: ${error.message}`
    });
    
    res.status(500).json({
      success: false,
      error: 'Error retrieving dashboard data'
    });
  }
});

module.exports = router;
