const path = require('path');
const express = require('express');
const cors = require('cors');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const { createAuthenticate } = require('./middleware/authenticate');
const authRoutes = require('./routes/auth.routes');
const taskRoutes = require('./routes/task.routes');
const commentRoutes = require('./routes/comment.routes');
const notificationRoutes = require('./routes/notification.routes');
const reportRoutes = require('./routes/report.routes');
const workloadRoutes = require('./routes/workload.routes');
const activityRoutes = require('./routes/activity.routes');
const { publicShareRoutes, shareRoutes } = require('./routes/share.routes');

/**
 * API layer (Figure 1): builds the Express app.
 *
 * requires: container = { services, tokenService } from buildContainer;
 *           staticDir (optional) = folder of the built React app (frontend/dist), used in production
 *           apiReady (optional) = middleware that makes the data layer ready (serverless: connect lazily)
 *           cronHandler (optional) = handler for GET /api/cron/recurrence (serverless: Vercel Cron)
 * effects:  returns an Express app; /api/health and /api/auth are public,
 *           every other /api route needs a valid Bearer token;
 *           with staticDir, every other GET returns the React app (one service for the whole system)
 * modifies: nothing
 */
function createApp({ services, tokenService, staticDir, apiReady, cronHandler }) {
  const app = express();
  app.use(cors());
  app.use(express.json());

  // /api/health is answered before the database check so the platform can probe it during a cold start.
  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  if (apiReady) app.use('/api', apiReady);
  if (cronHandler) app.get('/api/cron/recurrence', cronHandler);
  app.use('/api/auth', authRoutes(services));
  app.use('/api', publicShareRoutes(services)); // public read-only share links (token is the credential)

  // Everything below requires a logged-in user.
  app.use('/api', createAuthenticate(tokenService));
  app.use('/api', taskRoutes(services));
  app.use('/api', commentRoutes(services));
  app.use('/api', notificationRoutes(services));
  app.use('/api', reportRoutes(services));
  app.use('/api', workloadRoutes(services));
  app.use('/api', activityRoutes(services));
  app.use('/api', shareRoutes(services));

  if (staticDir) {
    app.use(express.static(staticDir));
    // Any page that is not an API call (e.g. a reload on /inbox) gets the React app, which shows the right view.
    app.get(/^\/(?!api(\/|$)).*/, (_req, res) => res.sendFile(path.join(staticDir, 'index.html')));
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
