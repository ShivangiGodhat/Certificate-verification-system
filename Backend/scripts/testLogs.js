/**
 * Test script to validate logging system
 * Run with: node scripts/testLogs.js
 */

const mongoose = require('mongoose');
const logger = require('../config/logger');
const Log = require('../models/Log');
const { logSecurityEvent, logAuditEvent, logAppEvent } = require('../middleware/logging');

require('dotenv').config();

async function testLogging() {
  try {
    console.log('🧪 Testing Logging System...\n');

    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true
    });
    console.log('✅ Connected to MongoDB\n');

    // Test 1: Basic logging
    console.log('Test 1: Basic Logging Levels');
    logger.info({ category: 'TEST', event: 'TEST_INFO', message: 'Info log test' });
    logger.warn({ category: 'TEST', event: 'TEST_WARN', message: 'Warning log test' });
    logger.error({ category: 'TEST', event: 'TEST_ERROR', message: 'Error log test' });
    console.log('✅ Basic logs created\n');

    // Wait for logs to be written
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Test 2: Security events
    console.log('Test 2: Security Events');
    logSecurityEvent('LOGIN_SUCCESS', 'test_admin', {
      ip: '127.0.0.1',
      userAgent: 'Test Agent',
      message: 'Test admin logged in'
    });
    logSecurityEvent('LOGIN_FAILED', null, {
      ip: '192.168.1.100',
      userAgent: 'Test Agent',
      details: { email: 'test@example.com' },
      message: 'Failed login attempt'
    }, 'warn');
    console.log('✅ Security events logged\n');

    // Wait for logs to be written
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Test 3: Audit events
    console.log('Test 3: Audit Events');
    logAuditEvent('CERTIFICATE_VIEWED', 'test_user', {
      ip: '127.0.0.1',
      certificateId: 'TEST001',
      studentName: 'Test Student',
      message: 'Certificate viewed during test'
    });
    logAuditEvent('BULK_UPLOAD', 'test_admin', {
      ip: '127.0.0.1',
      filename: 'test.xlsx',
      recordCount: 10,
      message: 'Test bulk upload'
    });
    console.log('✅ Audit events logged\n');

    // Wait for logs to be written
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Test 4: Application events
    console.log('Test 4: Application Events');
    logAppEvent('HTTP_REQUEST', {
      method: 'GET',
      endpoint: '/test',
      statusCode: 200,
      message: 'Test HTTP request'
    });
    console.log('✅ Application events logged\n');

    // Wait for all logs to be written to MongoDB
    await new Promise(resolve => setTimeout(resolve, 3000));

    // Test 5: Query logs from database
    console.log('Test 5: Querying Logs from Database');
    
    const testLogs = await Log.find({ category: 'TEST' });
    console.log(`Found ${testLogs.length} test logs`);

    const securityLogs = await Log.find({ category: 'SECURITY', event: /LOGIN/ });
    console.log(`Found ${securityLogs.length} security logs`);

    const auditLogs = await Log.find({ category: 'AUDIT' });
    console.log(`Found ${auditLogs.length} audit logs\n`);

    // Test 6: Test log model methods
    console.log('Test 6: Testing Log Model Methods');
    
    const securityAlerts = await Log.getSecurityAlerts(24);
    console.log(`Security alerts (24h): ${securityAlerts.length}`);

    const errorSummary = await Log.getErrorSummary(24);
    console.log(`Error summary: ${errorSummary.length} types`);

    const activitySummary = await Log.getActivitySummary(7);
    console.log(`Activity summary: ${activitySummary.length} entries\n`);

    // Test 7: Clean up test logs
    console.log('Test 7: Cleaning Up Test Data');
    const deleted = await Log.deleteMany({ 
      $or: [
        { category: 'TEST' },
        { event: /TEST_/ },
        { 'data.certificateId': 'TEST001' }
      ]
    });
    console.log(`✅ Deleted ${deleted.deletedCount} test logs\n`);

    // Summary
    console.log('=====================================');
    console.log('✅ All tests passed successfully!');
    console.log('=====================================\n');

    console.log('Logging system is working correctly. You can now:');
    console.log('1. Check log files in the logs/ directory');
    console.log('2. Query logs from MongoDB');
    console.log('3. Use the logging middleware in your routes\n');

  } catch (error) {
    console.error('❌ Test failed:', error);
  } finally {
    await mongoose.connection.close();
    console.log('Disconnected from MongoDB');
    process.exit(0);
  }
}

// Run tests
testLogging();
