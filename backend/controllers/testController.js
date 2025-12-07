const getTest = (req, res) => {
    res.status(200).json({ 
      message: 'Backend is connected!',
      timestamp: new Date().toISOString(),
      server: 'ZenixAI Backend',
      version: '1.0.0'
    });
};

const getHealth = (req, res) => {
    res.status(200).json({ 
      status: 'OK',
      timestamp: new Date().toISOString(),
      uptime: process.uptime()
    });
};

const postEcho = (req, res) => {
    res.status(200).json({ 
      received: req.body,
      timestamp: new Date().toISOString()
    });
};

module.exports = { 
    getTest,
    getHealth,
    postEcho
};
