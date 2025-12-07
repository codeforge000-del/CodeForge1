const { pool } = require('../config/db');
// const bcrypt = require('bcrypt'); // TODO: Add bcrypt for password hashing later
// const jwt = require('jsonwebtoken'); // TODO: Add JWT later

const register = async (req, res) => {
    const { username, email, password, displayName, role = 'student' } = req.body;
    try {
        // Simple check if user exists
        const userCheck = await pool.query('SELECT * FROM users WHERE email = $1 OR username = $2', [email, username]);
        if (userCheck.rows.length > 0) {
            return res.status(400).json({ message: 'User already exists' });
        }

        // TODO: Hash password
        const passwordHash = password;

        const newUser = await pool.query(
            'INSERT INTO users (username, email, password_hash, display_name, role) VALUES ($1, $2, $3, $4, $5) RETURNING id, username, email, display_name, role',
            [username, email, passwordHash, displayName, role]
        );

        res.status(201).json(newUser.rows[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

const login = async (req, res) => {
    // Accept either email or username in the email field
    const { email, password } = req.body;
    try {
        // Support both email and username login
        // Check if the provided value is an email (contains @) or username
        let user;
        if (email.includes('@')) {
            // Treat as email
            user = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
        } else {
            // Treat as username
            user = await pool.query('SELECT * FROM users WHERE username = $1', [email]);
        }
        
        if (user.rows.length === 0) {
            return res.status(400).json({ message: 'Invalid credentials' });
        }

        // TODO: Compare hashed password
        if (user.rows[0].password_hash !== password) {
            return res.status(400).json({ message: 'Invalid credentials' });
        }

        // TODO: Generate JWT
        res.json({ user: user.rows[0], message: 'Login successful' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

module.exports = { register, login };