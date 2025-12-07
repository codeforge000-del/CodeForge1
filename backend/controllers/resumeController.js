const pool = require('../config/db');

// Save/Update Resume
const saveResume = async (req, res) => {
    try {
        const { user_id, profile_data, analysis_result } = req.body;

        if (!user_id || !profile_data) {
            return res.status(400).json({ error: 'user_id and profile_data are required' });
        }

        // Check if resume exists for this user
        const existing = await pool.query(
            'SELECT id FROM resumes WHERE user_id = $1',
            [user_id]
        );

        let result;
        if (existing.rows.length > 0) {
            // Update existing resume
            result = await pool.query(
                `UPDATE resumes 
                 SET profile_data = $1, analysis_result = $2, updated_at = CURRENT_TIMESTAMP
                 WHERE user_id = $3
                 RETURNING *`,
                [JSON.stringify(profile_data), JSON.stringify(analysis_result || null), user_id]
            );
        } else {
            // Create new resume
            result = await pool.query(
                `INSERT INTO resumes (user_id, profile_data, analysis_result)
                 VALUES ($1, $2, $3)
                 RETURNING *`,
                [user_id, JSON.stringify(profile_data), JSON.stringify(analysis_result || null)]
            );
        }

        res.status(200).json(result.rows[0]);
    } catch (error) {
        console.error('Save resume error:', error);
        res.status(500).json({ error: 'Failed to save resume' });
    }
};

// Get Resume by User ID
const getResume = async (req, res) => {
    try {
        const { userId } = req.params;

        const result = await pool.query(
            'SELECT * FROM resumes WHERE user_id = $1',
            [userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Resume not found' });
        }

        res.status(200).json(result.rows[0]);
    } catch (error) {
        console.error('Get resume error:', error);
        res.status(500).json({ error: 'Failed to get resume' });
    }
};

// Download Resume as HTML
const downloadResume = async (req, res) => {
    try {
        const { userId } = req.params;

        // Get resume and user data
        const result = await pool.query(
            `SELECT r.*, u.display_name, u.username, u.email 
             FROM resumes r 
             JOIN users u ON r.user_id = u.id 
             WHERE r.user_id = $1`,
            [userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Resume not found' });
        }

        const { profile_data, display_name, username, email } = result.rows[0];
        const resume = typeof profile_data === 'string' ? JSON.parse(profile_data) : profile_data;
        const name = display_name || username || 'User';

        const htmlContent = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>${name} - Resume</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Segoe UI', Arial, sans-serif; line-height: 1.6; color: #333; max-width: 800px; margin: 0 auto; padding: 40px; }
        h1 { font-size: 28px; color: #1a1a2e; margin-bottom: 5px; }
        h2 { font-size: 18px; color: #6b46c1; margin: 25px 0 10px; border-bottom: 2px solid #6b46c1; padding-bottom: 5px; }
        h3 { font-size: 15px; color: #1a1a2e; margin-bottom: 3px; }
        .contact { color: #666; font-size: 14px; margin-bottom: 15px; }
        .summary { margin-bottom: 20px; color: #444; }
        .section { margin-bottom: 20px; }
        .item { margin-bottom: 15px; }
        .item-header { display: flex; justify-content: space-between; align-items: baseline; }
        .company, .school { font-weight: 600; color: #1a1a2e; }
        .date { color: #888; font-size: 13px; }
        .details { color: #555; margin-top: 5px; font-size: 14px; }
        .skills { display: flex; flex-wrap: wrap; gap: 8px; }
        .skill { background: #f3e8ff; color: #6b46c1; padding: 4px 12px; border-radius: 15px; font-size: 13px; }
        .tech { color: #888; font-size: 13px; font-style: italic; }
    </style>
</head>
<body>
    <h1>${name}</h1>
    <div class="contact">${email || username || ''}</div>
    
    ${resume.summary ? `<div class="summary">${resume.summary}</div>` : ''}
    
    ${(resume.skills || []).length > 0 ? `
    <div class="section">
        <h2>Skills</h2>
        <div class="skills">
            ${resume.skills.map(s => `<span class="skill">${s}</span>`).join('')}
        </div>
    </div>` : ''}
    
    ${(resume.experience || []).length > 0 ? `
    <div class="section">
        <h2>Experience</h2>
        ${resume.experience.map(exp => `
        <div class="item">
            <div class="item-header">
                <div><span class="company">${exp.company}</span> — ${exp.role}</div>
                <span class="date">${exp.duration}</span>
            </div>
            <div class="details">${exp.details}</div>
        </div>`).join('')}
    </div>` : ''}
    
    ${(resume.education || []).length > 0 ? `
    <div class="section">
        <h2>Education</h2>
        ${resume.education.map(edu => `
        <div class="item">
            <div class="item-header">
                <div><span class="school">${edu.school}</span> — ${edu.degree}</div>
                <span class="date">${edu.year}</span>
            </div>
        </div>`).join('')}
    </div>` : ''}
    
    ${(resume.projects || []).length > 0 ? `
    <div class="section">
        <h2>Projects</h2>
        ${resume.projects.map(proj => `
        <div class="item">
            <h3>${proj.name}</h3>
            <div class="tech">${proj.tech}</div>
            <div class="details">${proj.description}</div>
        </div>`).join('')}
    </div>` : ''}
</body>
</html>`;

        res.setHeader('Content-Type', 'text/html');
        res.setHeader('Content-Disposition', `attachment; filename="${name.replace(/\s+/g, '_')}_Resume.html"`);
        res.send(htmlContent);
    } catch (error) {
        console.error('Download resume error:', error);
        res.status(500).json({ error: 'Failed to download resume' });
    }
};

module.exports = {
    saveResume,
    getResume,
    downloadResume
};
