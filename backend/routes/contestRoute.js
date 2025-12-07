const express = require('express');
const { getContests, createContest, getContestsForStudent, getContestsForTeacher } = require('../controllers/contestController');
const router = express.Router();

router.get('/', getContests);
router.post('/', createContest);
router.get('/student', getContestsForStudent);
router.get('/teacher/:teacherId', getContestsForTeacher);

module.exports = router;