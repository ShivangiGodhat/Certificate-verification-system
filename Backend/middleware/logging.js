// middleware/logging.js
const logger = require('../config/logger');

// Request logging middleware
const requestLogger = (req, res, next) => {
  const requestId = `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  req.requestId = requestId;
  
  const startTime = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    
    logger.info({
      category: 'APPLICATION',
      event: 'HTTP_REQUEST',
      requestId,
      userId: req.user?.id || 'anonymous',
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
      metadata: {
        method: req.method,
        endpoint: req.path,
        statusCode: res.statusCode,
        responseTime: duration
      }
    });
    
    // Alert on slow requests
    if (duration > 500) {
      logger.warn({
        category: 'APPLICATION',
        event: 'SLOW_REQUEST',
        requestId,
        metadata: {
          endpoint: req.path,
          responseTime: duration
        },
        message: `Slow request detected: ${req.path} took ${duration}ms`
      });
    }
  });
  
  next();
};

// Security event logger
const logSecurityEvent = (event, userId, data, level = 'info') => {
  logger[level]({
    category: 'SECURITY',
    event,
    userId,
    ipAddress: data.ip,
    sessionId: data.sessionId,
    data: data.details,
    message: data.message
  });
};

// Audit event logger
const logAuditEvent = (event, userId, data) => {
  logger.info({
    category: 'AUDIT',
    event,
    userId,
    data,
    timestamp: new Date().toISOString(),
    message: data.message
  });
};

module.exports = { requestLogger, logSecurityEvent, logAuditEvent };