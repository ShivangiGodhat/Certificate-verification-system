const express = require('express');
const router = express.Router();
const Certificate = require('../models/Certificate');
const { logAuditEvent, logSecurityEvent, logAppEvent } = require('../middleware/logging');
const logger = require('../config/logger');

/**
 * Search for a certificate by ID
 * GET /api/certificates/search/:certificateId
 */
router.get('/search/:certificateId', async (req, res) => {
  try {
    const { certificateId } = req.params;
    const ipAddress = req.ip || req.connection.remoteAddress;
    
    // Log the search attempt
    logSecurityEvent('CERTIFICATE_SEARCH', 'anonymous', {
      ip: ipAddress,
      userAgent: req.get('user-agent'),
      details: { 
        certificateId,
        requestId: req.requestId
      },
      message: `Certificate search attempted for ID: ${certificateId}`
    });
    
    // Find the certificate
    const certificate = await Certificate.findOne({ certificateId });
    
    if (certificate) {
      // Log successful certificate view (audit trail)
      logAuditEvent('CERTIFICATE_VIEWED', 'anonymous', {
        ip: ipAddress,
        certificateId,
        studentName: certificate.studentName,
        domain: certificate.internshipDomain,
        message: `Certificate ${certificateId} viewed successfully by ${certificate.studentName}`
      });
      
      res.json({
        success: true,
        certificate: {
          certificateId: certificate.certificateId,
          studentName: certificate.studentName,
          internshipDomain: certificate.internshipDomain,
          startDate: certificate.startDate,
          endDate: certificate.endDate,
          issueDate: certificate.issueDate
        }
      });
    } else {
      // Log certificate not found
      logger.warn({
        category: 'APPLICATION',
        event: 'CERTIFICATE_NOT_FOUND',
        ipAddress,
        data: { 
          certificateId,
          requestId: req.requestId
        },
        message: `Certificate not found: ${certificateId}`
      });
      
      res.status(404).json({ 
        success: false,
        error: 'Certificate not found' 
      });
    }
  } catch (error) {
    logger.error({
      category: 'APPLICATION',
      event: 'CERTIFICATE_SEARCH_ERROR',
      error: {
        message: error.message,
        stack: error.stack
      },
      data: {
        certificateId: req.params.certificateId,
        requestId: req.requestId
      },
      message: `Error searching for certificate: ${error.message}`
    });
    
    res.status(500).json({ 
      success: false,
      error: 'Server error occurred while searching for certificate' 
    });
  }
});

/**
 * Download certificate as PDF
 * GET /api/certificates/download/:certificateId
 */
router.get('/download/:certificateId', async (req, res) => {
  try {
    const { certificateId } = req.params;
    const ipAddress = req.ip || req.connection.remoteAddress;
    
    const certificate = await Certificate.findOne({ certificateId });
    
    if (!certificate) {
      return res.status(404).json({ 
        success: false,
        error: 'Certificate not found' 
      });
    }
    
    // Log the download (important for audit trail)
    logAuditEvent('CERTIFICATE_DOWNLOAD', 'anonymous', {
      ip: ipAddress,
      userAgent: req.get('user-agent'),
      certificateId,
      studentName: certificate.studentName,
      domain: certificate.internshipDomain,
      message: `Certificate ${certificateId} downloaded by ${certificate.studentName}`
    });
    
    // Here you would generate and send the PDF
    // For now, just sending a success response
    res.json({
      success: true,
      message: 'Certificate ready for download',
      certificate
    });
    
    // In production, you'd do something like:
    // const pdfBuffer = await generateCertificatePDF(certificate);
    // res.setHeader('Content-Type', 'application/pdf');
    // res.setHeader('Content-Disposition', `attachment; filename=certificate-${certificateId}.pdf`);
    // res.send(pdfBuffer);
    
  } catch (error) {
    logger.error({
      category: 'APPLICATION',
      event: 'CERTIFICATE_DOWNLOAD_ERROR',
      error: {
        message: error.message,
        stack: error.stack
      },
      data: {
        certificateId: req.params.certificateId,
        requestId: req.requestId
      },
      message: `Error downloading certificate: ${error.message}`
    });
    
    res.status(500).json({ 
      success: false,
      error: 'Server error occurred while downloading certificate' 
    });
  }
});

/**
 * Get certificate statistics (for admin dashboard)
 * GET /api/certificates/stats
 */
router.get('/stats', async (req, res) => {
  try {
    const totalCertificates = await Certificate.countDocuments();
    
    const certificatesByDomain = await Certificate.aggregate([
      {
        $group: {
          _id: '$internshipDomain',
          count: { $sum: 1 }
        }
      },
      {
        $sort: { count: -1 }
      }
    ]);
    
    logAppEvent('STATS_RETRIEVED', {
      totalCertificates,
      domainsCount: certificatesByDomain.length,
      message: 'Certificate statistics retrieved'
    });
    
    res.json({
      success: true,
      stats: {
        total: totalCertificates,
        byDomain: certificatesByDomain
      }
    });
  } catch (error) {
    logger.error({
      category: 'APPLICATION',
      event: 'STATS_ERROR',
      error: {
        message: error.message,
        stack: error.stack
      },
      message: `Error retrieving statistics: ${error.message}`
    });
    
    res.status(500).json({ 
      success: false,
      error: 'Error retrieving statistics' 
    });
  }
});

module.exports = router;
