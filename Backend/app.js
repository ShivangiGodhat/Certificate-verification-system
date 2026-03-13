const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const logger = require('./config/logger');
const { 
  requestLogger, 
  errorLogger, 
  logRateLimitEvent 
} = require('./config/middleware/logging');

// Import routes
const certificatesRoutes = require('./routes/certificates');
const adminRoutes = require('./routes/admin');
const logsRoutes = require('./routes/logs');

const app = express();

// ============================================
// DATABASE CONNECTION
// ============================================
mongoose.connect(process.env.MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true
})
.then(() => {
  logger.info({
    category: 'SYSTEM',
    event: 'DATABASE_CONNECTED',
    message: 'Connected to MongoDB successfully'
  });
})
.catch((error) => {
  logger.error({
    category: 'SYSTEM',
    event: 'DATABASE_CONNECTION_ERROR',
    error: {
      message: error.message,
      stack: error.stack
    },
    message: 'Failed to connect to MongoDB'
  });
  process.exit(1);
});

// ============================================
// SECURITY MIDDLEWARE
// ============================================
app.use(helmet()); // Security headers
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  credentials: true
}));

// ============================================
// RATE LIMITING
// ============================================
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.',
  handler: (req, res) => {
    const ipAddress = req.ip || req.connection.remoteAddress;
    
    logRateLimitEvent(ipAddress, req.originalUrl, req.rateLimit.current);
    
    res.status(429).json({
      success: false,
      error: 'Too many requests, please try again later.'
    });
  }
});

// Apply rate limiting to all routes
app.use(limiter);

// Stricter rate limiting for search and download endpoints
const searchLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 20, // 20 requests per minute
  message: 'Too many search requests, please slow down.',
  handler: (req, res) => {
    const ipAddress = req.ip || req.connection.remoteAddress;
    
    logRateLimitEvent(ipAddress, req.originalUrl, req.rateLimit.current);
    
    res.status(429).json({
      success: false,
      error: 'Too many requests, please try again in a minute.'
    });
  }
});

// ============================================
// BODY PARSING
// ============================================
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ============================================
// LOGGING MIDDLEWARE
// ============================================
// Log all HTTP requests
app.use(requestLogger);

// ============================================
// HEALTH CHECK
// ============================================
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

app.get('/', (req, res) => {
  res.json({ 
    message: 'Certificate Verification System API',
    version: '1.0.0',
    endpoints: {
      certificates: '/api/certificates',
      admin: '/api/admin',
      logs: '/api/logs'
    }
  });
});

// ============================================
// API ROUTES
// ============================================
app.use('/api/certificates', searchLimiter, certificatesRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/logs', logsRoutes);

// ============================================
// 404 HANDLER
// ============================================
app.use((req, res) => {
  logger.warn({
    category: 'APPLICATION',
    event: 'ROUTE_NOT_FOUND',
    ipAddress: req.ip,
    metadata: {
      method: req.method,
      endpoint: req.originalUrl
    },
    message: `Route not found: ${req.method} ${req.originalUrl}`
  });
  
  res.status(404).json({
    success: false,
    error: 'Route not found'
  });
});

// ============================================
// ERROR HANDLING MIDDLEWARE
// ============================================
app.use(errorLogger);

app.use((err, req, res, next) => {
  // Handle multer file upload errors
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({
      success: false,
      error: 'File too large. Maximum size is 5MB.'
    });
  }
  
  if (err.message && err.message.includes('Invalid file type')) {
    return res.status(400).json({
      success: false,
      error: err.message
    });
  }
  
  // Generic error response
  res.status(err.status || 500).json({
    success: false,
    error: process.env.NODE_ENV === 'production' 
      ? 'Internal server error' 
      : err.message,
    requestId: req.requestId
  });
});

// ============================================
// GRACEFUL SHUTDOWN
// ============================================
process.on('SIGTERM', () => {
  logger.info({
    category: 'SYSTEM',
    event: 'SERVER_SHUTDOWN',
    message: 'SIGTERM signal received: closing HTTP server'
  });
  
  server.close(() => {
    logger.info({
      category: 'SYSTEM',
      event: 'SERVER_CLOSED',
      message: 'HTTP server closed'
    });
    
    mongoose.connection.close(false, () => {
      logger.info({
        category: 'SYSTEM',
        event: 'DATABASE_CLOSED',
        message: 'MongoDB connection closed'
      });
      process.exit(0);
    });
  });
});

// Catch unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  logger.error({
    category: 'SYSTEM',
    event: 'UNHANDLED_REJECTION',
    error: {
      message: reason?.message || 'Unhandled Promise Rejection',
      stack: reason?.stack
    },
    message: 'Unhandled Promise Rejection'
  });
});

// Catch uncaught exceptions
process.on('uncaughtException', (error) => {
  logger.error({
    category: 'SYSTEM',
    event: 'UNCAUGHT_EXCEPTION',
    error: {
      message: error.message,
      stack: error.stack
    },
    message: 'Uncaught Exception'
  });
  
  // Exit process after logging
  process.exit(1);
});

// ============================================
// START SERVER
// ============================================
const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
  logger.info({
    category: 'SYSTEM',
    event: 'SERVER_STARTED',
    data: {
      port: PORT,
      environment: process.env.NODE_ENV || 'development',
      nodeVersion: process.version
    },
    message: `Server started on port ${PORT}`
  });
  
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📝 Environment: ${process.env.NODE_ENV || 'development'}`);
});

module.exports = app;
