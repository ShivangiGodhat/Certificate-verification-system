const logger = require('../logger');
const morgan = require('morgan');

/**
 * Request logging middleware - logs all HTTP requests
 */
const requestLogger = (req, res, next) => {
  const requestId = `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  req.requestId = requestId;
  req.startTime = Date.now();

  // Add request ID to response headers for debugging
  res.setHeader('X-Request-ID', requestId);

  // Log when response is finished
  res.on('finish', () => {
    const duration = Date.now() - req.startTime;

    logger.info({
      category: 'APPLICATION',
      event: 'HTTP_REQUEST',
      requestId,
      userId: req.user?.id || req.user?._id || 'anonymous',
      ipAddress: req.ip || req.connection.remoteAddress,
      userAgent: req.get('user-agent'),
      metadata: {
        method: req.method,
        endpoint: req.originalUrl || req.url,
        statusCode: res.statusCode,
        responseTime: duration,
        contentLength: res.get('content-length')
      },
      message: `${req.method} ${req.originalUrl} ${res.statusCode} - ${duration}ms`
    });

    // Alert on slow requests (over 500ms)
    if (duration > 500) {
      logger.warn({
        category: 'APPLICATION',
        event: 'SLOW_REQUEST',
        requestId,
        metadata: {
          method: req.method,
          endpoint: req.originalUrl,
          responseTime: duration
        },
        message: `Slow request detected: ${req.method} ${req.originalUrl} took ${duration}ms`
      });
    }

    // Alert on server errors (5xx)
    if (res.statusCode >= 500) {
      logger.error({
        category: 'APPLICATION',
        event: 'SERVER_ERROR',
        requestId,
        metadata: {
          method: req.method,
          endpoint: req.originalUrl,
          statusCode: res.statusCode
        },
        message: `Server error: ${req.method} ${req.originalUrl} returned ${res.statusCode}`
      });
    }
  });

  next();
};

/**
 * Log security events (authentication, authorization, etc.)
 */
const logSecurityEvent = (event, userId, data, level = 'info') => {
  logger[level]({
    category: 'SECURITY',
    event,
    userId: userId || 'anonymous',
    ipAddress: data.ip,
    sessionId: data.sessionId,
    userAgent: data.userAgent,
    data: data.details || {},
    message: data.message
  });
};

/**
 * Log audit events (data changes, important business operations)
 */
const logAuditEvent = (event, userId, data) => {
  logger.info({
    category: 'AUDIT',
    event,
    userId: userId || 'system',
    ipAddress: data.ip,
    data: {
      ...data,
      timestamp: new Date().toISOString()
    },
    message: data.message
  });
};

/**
 * Log application events (general app operations)
 */
const logAppEvent = (event, data, level = 'info') => {
  logger[level]({
    category: 'APPLICATION',
    event,
    data,
    message: data.message
  });
};

/**
 * Error logging middleware - catches and logs errors
 */
const errorLogger = (err, req, res, next) => {
  logger.error({
    category: 'APPLICATION',
    event: 'UNHANDLED_ERROR',
    requestId: req.requestId,
    userId: req.user?.id || req.user?._id || 'anonymous',
    ipAddress: req.ip,
    error: {
      message: err.message,
      stack: err.stack,
      name: err.name,
      code: err.code
    },
    metadata: {
      method: req.method,
      endpoint: req.originalUrl,
      body: req.body,
      query: req.query,
      params: req.params
    },
    message: `Unhandled error: ${err.message}`
  });

  next(err);
};

/**
 * Morgan middleware for detailed HTTP logging (optional, for extra detail)
 */
const morganMiddleware = morgan(
  ':method :url :status :response-time ms - :res[content-length]',
  {
    stream: logger.stream,
    skip: (req, res) => {
      // Skip logging for health checks and static files
      return req.url === '/health' || req.url.startsWith('/static');
    }
  }
);

/**
 * Rate limiting logger - tracks potential abuse
 */
const logRateLimitEvent = (ip, endpoint, attempts) => {
  logger.warn({
    category: 'SECURITY',
    event: 'RATE_LIMIT_EXCEEDED',
    ipAddress: ip,
    data: {
      endpoint,
      attempts,
      timestamp: new Date().toISOString()
    },
    message: `Rate limit exceeded for IP ${ip} on ${endpoint} (${attempts} attempts)`
  });
};

/**
 * Log client-side errors sent from frontend
 */
const logClientError = (req, res, next) => {
  const { error, context, url, userAgent } = req.body;

  logger.error({
    category: 'APPLICATION',
    event: 'CLIENT_ERROR',
    userId: req.user?.id || 'anonymous',
    ipAddress: req.ip,
    error: {
      message: error?.message,
      stack: error?.stack,
      name: error?.name
    },
    data: {
      context,
      url,
      userAgent,
      browser: userAgent
    },
    message: `Client-side error: ${error?.message || 'Unknown error'}`
  });

  res.status(200).json({ logged: true });
};

module.exports = {
  requestLogger,
  logSecurityEvent,
  logAuditEvent,
  logAppEvent,
  errorLogger,
  morganMiddleware,
  logRateLimitEvent,
  logClientError
};
