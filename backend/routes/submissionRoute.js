const express = require('express');
const { createSubmission, getUserSubmissions, getContestSubmissions, getSubmissionStats } = require('../controllers/submissionController');
const router = express.Router();

router.post('/', createSubmission);
router.get('/stats', getSubmissionStats);
router.get('/user/:userId', getUserSubmissions);
router.get('/contest/:contestId', getContestSubmissions);

module.exports = router;