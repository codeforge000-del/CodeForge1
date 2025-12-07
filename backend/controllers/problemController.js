const { pool } = require('../config/db');

const getProblems = async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM coding_problems');
        res.json(result.rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

const getProblemBySlug = async (req, res) => {
    const { slug } = req.params;
    try {
        const result = await pool.query('SELECT * FROM coding_problems WHERE slug = $1', [slug]);
        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'Problem not found' });
        }
        res.json(result.rows[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

const createProblem = async (req, res) => {
    const { title, slug, difficulty, description, constraints, example, starter_code, test_cases, tags, created_by } = req.body;
    try {
        // Validate created_by - must be a valid UUID or null
        const isValidUUID = created_by && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(created_by);
        const creatorId = isValidUUID ? created_by : null;

        // Handle tags - convert to PostgreSQL array format
        const tagsArray = Array.isArray(tags) ? tags : (tags ? [tags] : []);

        const newProblem = await pool.query(
            'INSERT INTO coding_problems (title, slug, difficulty, description, constraints, example, starter_code, test_cases, tags, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *',
            [title, slug, difficulty, description, constraints, example, starter_code, JSON.stringify(test_cases || []), tagsArray, creatorId]
        );
        res.status(201).json(newProblem.rows[0]);
    } catch (err) {
        console.error('Error creating problem:', err);
        res.status(500).json({ message: 'Server error', error: err.message });
    }
};

const deleteProblem = async (req, res) => {
    const { id } = req.params;
    try {
        const result = await pool.query('DELETE FROM coding_problems WHERE id = $1 RETURNING id', [id]);
        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'Problem not found' });
        }
        res.json({ message: 'Problem deleted successfully', id: result.rows[0].id });
    } catch (err) {
        console.error('Error deleting problem:', err);
        res.status(500).json({ message: 'Server error', error: err.message });
    }
};

module.exports = { getProblems, getProblemBySlug, createProblem, deleteProblem };
