const express = require('express');
const router = express.Router();
const {
    addActivityLog,
    getActivityLogs,
    clearActivityLogs
} = require('../controllers/activityLogController');

// Add activity log
router.post('/', addActivityLog);

// Get activity logs (with optional ?level=&limit= filters)
router.get('/', getActivityLogs);

// Clear activity logs
router.delete('/', clearActivityLogs);

module.exports = router;
