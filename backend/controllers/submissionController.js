const { pool } = require('../config/db');

const createSubmission = async (req, res) => {
    const { user_id, problem_id, code, language, status } = req.body;
    try {
        const newSubmission = await pool.query(
            'INSERT INTO submissions (user_id, problem_id, code, language, status) VALUES ($1, $2, $3, $4, $5) RETURNING *',
            [user_id, problem_id, code, language, status]
        );
        res.status(201).json(newSubmission.rows[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

const getUserSubmissions = async (req, res) => {
    const { userId } = req.params;
    try {
        const result = await pool.query('SELECT * FROM submissions WHERE user_id = $1 ORDER BY timestamp DESC', [userId]);
        res.json(result.rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

// NEW: Get submissions for a specific contest
const getContestSubmissions = async (req, res) => {
    const { contestId } = req.params;
    try {
        // First get the problems for this contest
        const problemsResult = await pool.query(
            'SELECT problem_id FROM contest_problems WHERE contest_id = $1',
            [contestId]
        );
        
        if (problemsResult.rows.length === 0) {
            return res.json([]);
        }
        
        const problemIds = problemsResult.rows.map(row => row.problem_id);
        
        // Get submissions for these problems
        const submissionsResult = await pool.query(
            `SELECT s.*, u.username, u.display_name, p.title as problem_title
             FROM submissions s
             JOIN users u ON s.user_id = u.id
             JOIN coding_problems p ON s.problem_id = p.id
             WHERE s.problem_id = ANY($1)
             ORDER BY s.timestamp DESC`,
            [problemIds]
        );
        
        res.json(submissionsResult.rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

// Get submission statistics for charts
const getSubmissionStats = async (req, res) => {
    try {
        // Total submissions by status
        const byStatus = await pool.query(`
            SELECT status, COUNT(*) as count 
            FROM submissions 
            GROUP BY status
        `);

        // Total submissions by language
        const byLanguage = await pool.query(`
            SELECT language, COUNT(*) as count 
            FROM submissions 
            GROUP BY language
        `);

        // Daily submissions (last 30 days)
        const daily = await pool.query(`
            SELECT DATE(timestamp) as date, COUNT(*) as count 
            FROM submissions 
            WHERE timestamp > NOW() - INTERVAL '30 days'
            GROUP BY DATE(timestamp) 
            ORDER BY date
        `);

        // Top solvers
        const topSolvers = await pool.query(`
            SELECT u.display_name, u.username, COUNT(DISTINCT s.problem_id) as solved
            FROM submissions s
            JOIN users u ON s.user_id = u.id
            WHERE s.status = 'Accepted'
            GROUP BY u.id, u.display_name, u.username
            ORDER BY solved DESC
            LIMIT 10
        `);

        // Problems by difficulty
        const byDifficulty = await pool.query(`
            SELECT p.difficulty, COUNT(s.*) as submissions
            FROM submissions s
            JOIN coding_problems p ON s.problem_id = p.id
            GROUP BY p.difficulty
        `);

        res.json({
            byStatus: byStatus.rows,
            byLanguage: byLanguage.rows,
            dailySubmissions: daily.rows,
            topSolvers: topSolvers.rows,
            byDifficulty: byDifficulty.rows
        });
    } catch (err) {
        console.error('Get submission stats error:', err);
        res.status(500).json({ message: 'Server error' });
    }
};

module.exports = { createSubmission, getUserSubmissions, getContestSubmissions, getSubmissionStats };