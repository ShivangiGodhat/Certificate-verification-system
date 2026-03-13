const winston = require('winston');
const { MongoDB } = require('winston-mongodb');
require('winston-daily-rotate-file');

// Define custom log levels
const logLevels = {
  error: 0,
  warn: 1,
  info: 2,
  debug: 3
};

// Custom format for console output
const consoleFormat = winston.format.combine(
  winston.format.colorize(),
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.printf(({ timestamp, level, message, ...meta }) => {
    let msg = `${timestamp} [${level}]: ${message}`;
    if (Object.keys(meta).length > 0) {
      msg += ` ${JSON.stringify(meta, null, 2)}`;
    }
    return msg;
  })
);

// JSON format for file and database
const jsonFormat = winston.format.combine(
  winston.format.timestamp(),
  winston.format.json()
);

// Create the logger instance
const logger = winston.createLogger({
  levels: logLevels,
  format: jsonFormat,
  defaultMeta: { service: 'certificate-verification-system' },
  transports: [
    // Console transport for development
    new winston.transports.Console({
      level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
      format: consoleFormat
    }),

    // Daily rotating file for all logs
    new winston.transports.DailyRotateFile({
      filename: 'logs/application-%DATE%.log',
      datePattern: 'YYYY-MM-DD',
      maxSize: '20m',
      maxFiles: '30d',
      level: 'info'
    }),

    // Separate rotating file for errors only
    new winston.transports.DailyRotateFile({
      filename: 'logs/error-%DATE%.log',
      datePattern: 'YYYY-MM-DD',
      maxSize: '20m',
      maxFiles: '90d',
      level: 'error'
    }),

    // Separate rotating file for audit logs
    new winston.transports.DailyRotateFile({
      filename: 'logs/audit-%DATE%.log',
      datePattern: 'YYYY-MM-DD',
      maxSize: '20m',
      maxFiles: '365d', // Keep audit logs for 1 year
      level: 'info',
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json(),
        winston.format((info) => {
          // Only write audit category logs to this file
          return info.category === 'AUDIT' ? info : false;
        })()
      )
    })
  ]
});

// Add MongoDB transport if MongoDB URI is configured
if (process.env.MONGODB_URI) {
  logger.add(
    new MongoDB({
      db: process.env.MONGODB_URI,
      collection: 'logs',
      level: 'info',
      storeHost: true,
      capped: true,
      cappedSize: 100000000, // 100MB
      options: { 
        useUnifiedTopology: true,
        useNewUrlParser: true 
      },
      metaKey: 'metadata'
    })
  );
}

// Create a stream object for Morgan HTTP logger
logger.stream = {
  write: (message) => {
    logger.info(message.trim());
  }
};

module.exports = logger;
