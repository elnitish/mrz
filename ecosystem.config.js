const path = require('path');

module.exports = {
  apps: [{
    name: 'mrz-backend',
    script: 'server.js',
    instances: 1,
    exec_mode: 'fork',
    cwd: __dirname,  // Automatically uses current directory
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    },
    error_file: './logs/err.log',
    out_file: './logs/out.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    merge_logs: true,
    autorestart: true,
    watch: false,
    max_memory_restart: '1G',
    min_uptime: '10s',
    max_restarts: 10
  }]
};

