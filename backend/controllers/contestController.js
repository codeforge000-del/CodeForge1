const { pool } = require('../config/db');

const getContests = async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM contests');
        res.json(result.rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

const createContest = async (req, res) => {
    const { title, description, creator_id, start_date, end_date, is_active } = req.body;
    try {
        const newContest = await pool.query(
            'INSERT INTO contests (title, description, creator_id, start_date, end_date, is_active) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
            [title, description, creator_id, start_date, end_date, is_active]
        );
        res.status(201).json(newContest.rows[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

const getContestsForStudent = async (req, res) => {
    // For now, return all active contests. 
    // In future, filter by groups if implemented in DB.
    try {
        const result = await pool.query('SELECT * FROM contests WHERE is_active = true');
        res.json(result.rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

// NEW: Get contests for a specific teacher
const getContestsForTeacher = async (req, res) => {
    const { teacherId } = req.params;
    try {
        const result = await pool.query(
            'SELECT * FROM contests WHERE creator_id = $1 ORDER BY created_at DESC',
            [teacherId]
        );
        res.json(result.rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

module.exports = { getContests, createContest, getContestsForStudent, getContestsForTeacher };