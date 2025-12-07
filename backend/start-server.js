const { spawn } = require('child_process');
const path = require('path');

console.log('Starting ZenixAI Backend Server...');

// Start the server
const serverProcess = spawn('node', ['server.js'], {
  cwd: path.resolve(__dirname),
  stdio: 'inherit',
  shell: true
});

serverProcess.on('error', (error) => {
  console.error('Failed to start server:', error);
});

serverProcess.on('close', (code) => {
  console.log(`Server process exited with code ${code}`);
});

console.log('Backend server is starting...');
console.log('API will be available at: http://localhost:5000');
console.log('Press Ctrl+C to stop the server');
