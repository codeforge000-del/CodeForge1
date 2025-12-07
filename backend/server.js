const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
// Database connection disabled for now

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

console.log('Starting ZenixAI Backend Server...');
console.log('Environment:', process.env.NODE_ENV || 'development');
console.log('Port:', PORT);

// Load routes
try {
  const testRoute = require('./routes/testRoute');
  const authRoute = require('./routes/authRoute');
  const problemRoute = require('./routes/problemRoute');
  const submissionRoute = require('./routes/submissionRoute');
  const chatRoute = require('./routes/chatRoute');
  const socialRoute = require('./routes/socialRoute');
  const contestRoute = require('./routes/contestRoute');
  const resumeRoute = require('./routes/resumeRoute');
  const userRoute = require('./routes/userRoute');
  const aiLogRoute = require('./routes/aiLogRoute');
  const activityLogRoute = require('./routes/activityLogRoute');
  const statsRoute = require('./routes/statsRoute');

  console.log('All routes loaded successfully');
} catch (error) {
  console.error('Error loading routes:', error);
  process.exit(1);
}

// Middleware
app.use(cors());
app.use(express.json());

// Request logging
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Routes
app.use('/api/test', require('./routes/testRoute'));
app.use('/api/auth', require('./routes/authRoute'));
app.use('/api/problems', require('./routes/problemRoute'));
app.use('/api/submissions', require('./routes/submissionRoute'));
app.use('/api/chat', require('./routes/chatRoute'));
app.use('/api/social', require('./routes/socialRoute'));
app.use('/api/contests', require('./routes/contestRoute'));
app.use('/api/resumes', require('./routes/resumeRoute'));
app.use('/api/users', require('./routes/userRoute'));
app.use('/api/ai-logs', require('./routes/aiLogRoute'));
app.use('/api/activity-logs', require('./routes/activityLogRoute'));
app.use('/api/stats', require('./routes/statsRoute'));

// Health check endpoint
app.get('/', (req, res) => {
    res.send('ZenixAI Backend is running');
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({ message: 'Internal server error' });
});

// 404 handler
app.use((req, res) => {
  console.log('404 - Route not found:', req.path);
  res.status(404).json({ message: 'Route not found' });
});

// Start server
const server = app.listen(PORT, () => {
    console.log(`====================================`);
    console.log(`✅ Server running on port ${PORT}`);
    console.log(`🌐 API available at: http://localhost:${PORT}`);
    console.log(`====================================`);
});

server.on('error', (error) => {
  if (error.syscall !== 'listen') {
    throw error;
  }

  const bind = typeof PORT === 'string' ? 'Pipe ' + PORT : 'Port ' + PORT;

  switch (error.code) {
    case 'EACCES':
      console.error(`${bind} requires elevated privileges`);
      process.exit(1);
      break;
    case 'EADDRINUSE':
      console.error(`${bind} is already in use`);
      process.exit(1);
      break;
    default:
      throw error;
  }
});
