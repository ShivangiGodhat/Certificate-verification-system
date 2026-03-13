const express = require('express');
const router = express.Router();
const multer = require('multer');
const xlsx = require('xlsx');
const Certificate = require('../models/Certificate');
const { logAuditEvent, logSecurityEvent, logAppEvent } = require('../middleware/logging');
const logger = require('../config/logger');

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ];
    
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only Excel files are allowed.'));
    }
  }
});

/**
 * Middleware to verify admin authentication
 * Replace this with your actual authentication middleware
 */
const authenticateAdmin = (req, res, next) => {
  // This is a placeholder - implement your actual authentication
  const token = req.headers.authorization?.split(' ')[1];
  
  if (!token) {
    logSecurityEvent('ADMIN_AUTH_FAILED', null, {
      ip: req.ip,
      userAgent: req.get('user-agent'),
      message: 'Admin authentication failed - no token provided'
    }, 'warn');
    
    return res.status(401).json({ error: 'Authentication required' });
  }
  
  // Verify token and set req.user
  // For example: req.user = verifyToken(token);
  req.user = { id: 'admin_123', role: 'admin' }; // Placeholder
  
  next();
};

/**
 * Admin login
 * POST /api/admin/login
 */
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const ipAddress = req.ip || req.connection.remoteAddress;
    
    // This is placeholder - implement your actual authentication logic
    // const admin = await Admin.findOne({ email });
    // const isValid = await bcrypt.compare(password, admin.password);
    
    const isValid = true; // Placeholder
    const admin = { id: 'admin_123', email: 'admin@example.com' }; // Placeholder
    
    if (isValid) {
      // Log successful login
      logSecurityEvent('ADMIN_LOGIN_SUCCESS', admin.id, {
        ip: ipAddress,
        userAgent: req.get('user-agent'),
        sessionId: req.sessionID,
        details: { email },
        message: `Admin ${email} logged in successfully`
      });
      
      // Generate token (placeholder)
      const token = 'jwt_token_here';
      
      res.json({
        success: true,
        token,
        admin: {
          id: admin.id,
          email: admin.email
        }
      });
    } else {
      // Log failed login attempt
      logSecurityEvent('ADMIN_LOGIN_FAILED', null, {
        ip: ipAddress,
        userAgent: req.get('user-agent'),
        details: { email },
        message: `Failed login attempt for admin: ${email}`
      }, 'warn');
      
      res.status(401).json({
        success: false,
        error: 'Invalid credentials'
      });
    }
  } catch (error) {
    logger.error({
      category: 'SECURITY',
      event: 'ADMIN_LOGIN_ERROR',
      error: {
        message: error.message,
        stack: error.stack
      },
      message: `Error during admin login: ${error.message}`
    });
    
    res.status(500).json({
      success: false,
      error: 'Server error during login'
    });
  }
});

/**
 * Upload certificates from Excel file
 * POST /api/admin/upload
 */
router.post('/upload', authenticateAdmin, upload.single('excel'), async (req, res) => {
  try {
    const adminId = req.user.id;
    const ipAddress = req.ip || req.connection.remoteAddress;
    const filename = req.file.originalname;
    
    logger.info({
      category: 'APPLICATION',
      event: 'UPLOAD_STARTED',
      userId: adminId,
      data: {
        filename,
        fileSize: req.file.size
      },
      message: `Admin ${adminId} started uploading ${filename}`
    });
    
    // Parse Excel file
    const workbook = xlsx.read(req.file.buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const data = xlsx.utils.sheet_to_json(worksheet);
    
    if (data.length === 0) {
      logAppEvent('UPLOAD_EMPTY_FILE', {
        adminId,
        filename,
        message: 'Uploaded Excel file contains no data'
      }, 'warn');
      
      return res.status(400).json({
        success: false,
        error: 'Excel file is empty'
      });
    }
    
    // Validate and transform data
    const certificates = data.map((row, index) => {
      try {
        return {
          certificateId: row.certificateId || row['Certificate ID'],
          studentName: row.studentName || row['Student Name'],
          internshipDomain: row.internshipDomain || row['Internship Domain'],
          startDate: new Date(row.startDate || row['Start Date']),
          endDate: new Date(row.endDate || row['End Date']),
          issueDate: new Date(),
          uploadedBy: adminId,
          uploadedAt: new Date()
        };
      } catch (error) {
        throw new Error(`Invalid data at row ${index + 2}: ${error.message}`);
      }
    });
    
    // Check for duplicate certificate IDs
    const certificateIds = certificates.map(c => c.certificateId);
    const existingCerts = await Certificate.find({
      certificateId: { $in: certificateIds }
    });
    
    if (existingCerts.length > 0) {
      const duplicateIds = existingCerts.map(c => c.certificateId).join(', ');
      
      logAppEvent('UPLOAD_DUPLICATES_FOUND', {
        adminId,
        filename,
        duplicateCount: existingCerts.length,
        duplicateIds,
        message: `Duplicate certificate IDs found: ${duplicateIds}`
      }, 'warn');
      
      return res.status(400).json({
        success: false,
        error: `Duplicate certificate IDs found: ${duplicateIds}`,
        duplicates: existingCerts.length
      });
    }
    
    // Insert certificates into database
    const result = await Certificate.insertMany(certificates, { ordered: false });
    
    // Log successful upload (audit trail)
    logAuditEvent('BULK_UPLOAD_SUCCESS', adminId, {
      ip: ipAddress,
      filename,
      recordCount: data.length,
      insertedCount: result.length,
      domains: [...new Set(certificates.map(c => c.internshipDomain))],
      message: `Admin ${adminId} successfully uploaded ${result.length} certificates from ${filename}`
    });
    
    res.json({
      success: true,
      message: `Successfully uploaded ${result.length} certificates`,
      count: result.length,
      domains: [...new Set(certificates.map(c => c.internshipDomain))]
    });
    
  } catch (error) {
    logger.error({
      category: 'APPLICATION',
      event: 'UPLOAD_ERROR',
      userId: req.user?.id,
      error: {
        message: error.message,
        stack: error.stack
      },
      data: {
        filename: req.file?.originalname,
        fileSize: req.file?.size
      },
      message: `Error during certificate upload: ${error.message}`
    });
    
    res.status(500).json({
      success: false,
      error: error.message || 'Upload failed'
    });
  }
});

/**
 * Delete a certificate
 * DELETE /api/admin/certificates/:certificateId
 */
router.delete('/certificates/:certificateId', authenticateAdmin, async (req, res) => {
  try {
    const { certificateId } = req.params;
    const adminId = req.user.id;
    const ipAddress = req.ip || req.connection.remoteAddress;
    
    const certificate = await Certificate.findOneAndDelete({ certificateId });
    
    if (certificate) {
      // Log deletion (audit trail)
      logAuditEvent('CERTIFICATE_DELETED', adminId, {
        ip: ipAddress,
        certificateId,
        studentName: certificate.studentName,
        domain: certificate.internshipDomain,
        message: `Admin ${adminId} deleted certificate ${certificateId} for ${certificate.studentName}`
      });
      
      res.json({
        success: true,
        message: 'Certificate deleted successfully'
      });
    } else {
      res.status(404).json({
        success: false,
        error: 'Certificate not found'
      });
    }
  } catch (error) {
    logger.error({
      category: 'APPLICATION',
      event: 'DELETE_ERROR',
      userId: req.user.id,
      error: {
        message: error.message,
        stack: error.stack
      },
      message: `Error deleting certificate: ${error.message}`
    });
    
    res.status(500).json({
      success: false,
      error: 'Error deleting certificate'
    });
  }
});

/**
 * Update a certificate
 * PUT /api/admin/certificates/:certificateId
 */
router.put('/certificates/:certificateId', authenticateAdmin, async (req, res) => {
  try {
    const { certificateId } = req.params;
    const adminId = req.user.id;
    const ipAddress = req.ip || req.connection.remoteAddress;
    const updates = req.body;
    
    const oldCertificate = await Certificate.findOne({ certificateId });
    
    if (!oldCertificate) {
      return res.status(404).json({
        success: false,
        error: 'Certificate not found'
      });
    }
    
    const updatedCertificate = await Certificate.findOneAndUpdate(
      { certificateId },
      { ...updates, updatedBy: adminId, updatedAt: new Date() },
      { new: true }
    );
    
    // Log the update with before/after values (audit trail)
    logAuditEvent('CERTIFICATE_UPDATED', adminId, {
      ip: ipAddress,
      certificateId,
      before: oldCertificate.toObject(),
      after: updatedCertificate.toObject(),
      changes: Object.keys(updates),
      message: `Admin ${adminId} updated certificate ${certificateId}`
    });
    
    res.json({
      success: true,
      message: 'Certificate updated successfully',
      certificate: updatedCertificate
    });
    
  } catch (error) {
    logger.error({
      category: 'APPLICATION',
      event: 'UPDATE_ERROR',
      userId: req.user.id,
      error: {
        message: error.message,
        stack: error.stack
      },
      message: `Error updating certificate: ${error.message}`
    });
    
    res.status(500).json({
      success: false,
      error: 'Error updating certificate'
    });
  }
});

/**
 * Get all certificates (with pagination)
 * GET /api/admin/certificates
 */
router.get('/certificates', authenticateAdmin, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;
    const skip = (page - 1) * limit;
    
    const certificates = await Certificate.find()
      .sort({ uploadedAt: -1 })
      .skip(skip)
      .limit(limit);
    
    const total = await Certificate.countDocuments();
    
    logAppEvent('CERTIFICATES_LISTED', {
      adminId: req.user.id,
      page,
      limit,
      total,
      message: `Admin ${req.user.id} listed certificates (page ${page})`
    });
    
    res.json({
      success: true,
      certificates,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
    
  } catch (error) {
    logger.error({
      category: 'APPLICATION',
      event: 'LIST_ERROR',
      userId: req.user.id,
      error: {
        message: error.message,
        stack: error.stack
      },
      message: `Error listing certificates: ${error.message}`
    });
    
    res.status(500).json({
      success: false,
      error: 'Error retrieving certificates'
    });
  }
});

module.exports = router;
