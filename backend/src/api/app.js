const express = require('express');
const cors = require('cors');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const { createAuthenticate } = require('./middleware/authenticate');
const authRoutes = require('./routes/auth.routes');
const taskRoutes = require('./routes/task.routes');
const commentRoutes = require('./routes/comment.routes');
const notificationRoutes = require('./routes/notification.routes');
const reportRoutes = require('./routes/report.routes');

/**
 * API layer (Figure 1): builds the Express app.
 *
 * requires: container = { services, tokenService } from buildContainer
 * effects:  returns an Express app; /api/health and /api/auth are public,
 *           every other /api route needs a valid Bearer token
 * modifies: nothing
 */
function createApp({ services, tokenService }) {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api/auth', authRoutes(services));

  // Everything below requires a logged-in user.
  app.use('/api', createAuthenticate(tokenService));
  app.use('/api', taskRoutes(services));
  app.use('/api', commentRoutes(services));
  app.use('/api', notificationRoutes(services));
  app.use('/api', reportRoutes(services));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
