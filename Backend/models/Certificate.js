const mongoose = require('mongoose');

const certificateSchema = new mongoose.Schema({
  certificateId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  studentName: {
    type: String,
    required: true
  },
  internshipDomain: {
    type: String,
    required: true,
    index: true
  },
  startDate: {
    type: Date,
    required: true
  },
  endDate: {
    type: Date,
    required: true
  },
  issueDate: {
    type: Date,
    default: Date.now
  },
  uploadedBy: {
    type: String,
    ref: 'Admin'
  },
  uploadedAt: {
    type: Date,
    default: Date.now
  },
  updatedBy: {
    type: String,
    ref: 'Admin'
  },
  updatedAt: {
    type: Date
  },
  status: {
    type: String,
    enum: ['active', 'revoked', 'expired'],
    default: 'active'
  }
}, {
  timestamps: true
});

// Indexes for common queries
certificateSchema.index({ studentName: 1 });
certificateSchema.index({ uploadedAt: -1 });
certificateSchema.index({ status: 1 });

// Virtual for certificate duration
certificateSchema.virtual('duration').get(function() {
  const days = Math.ceil((this.endDate - this.startDate) / (1000 * 60 * 60 * 24));
  return days;
});

// Method to check if certificate is expired
certificateSchema.methods.isExpired = function() {
  return this.status === 'expired' || this.endDate < new Date();
};

const Certificate = mongoose.model('Certificate', certificateSchema);

module.exports = Certificate;
