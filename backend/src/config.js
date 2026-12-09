const path = require('path');

require('dotenv').config({ quiet: true });

// All settings in one place. Values come from the .env file, with safe defaults for local work.
module.exports = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/task_management',
  jwtSecret: process.env.JWT_SECRET || 'dev-only-secret-change-me',
  // Default: every day at 00:05. Use "* * * * *" in .env to run every minute during the demo.
  // Production (single service): the built React app to serve. Ignored when the folder has no index.html.
  frontendDist: process.env.FRONTEND_DIST || path.resolve(__dirname, '../../frontend/dist'),
  recurrenceCron: process.env.RECURRENCE_CRON || '5 0 * * *',
};
