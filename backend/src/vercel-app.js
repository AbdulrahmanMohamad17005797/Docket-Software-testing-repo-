const config = require('./config');
const { buildContainer } = require('./container');
const { createApp } = require('./api/app');
const { Database } = require('./repositories/mongo/Database');
const { createMongoRepositories } = require('./repositories/mongo');

/*
 * Vercel entry point for the same system that `server.js` runs locally.
 *
 * Serverless functions start and stop per request, so the two things a long-running server gets for free
 * are handled here instead:
 *   1. the MongoDB connection is opened lazily on the first API call and reused by every warm invocation
 *      (the Database Singleton already guarantees one connection per process);
 *   2. FR5's recurrence job is exposed as GET /api/cron/recurrence, which Vercel Cron calls once a day
 *      (node-cron cannot stay alive in a function). The route requires Vercel's CRON_SECRET.
 * The Express app itself is built by the same composition root and API layer as production/local.
 */

let databaseReady = null;

// Opens the shared connection once. A failed attempt clears the cache so the next request can retry.
function ensureDatabase() {
  if (!databaseReady) {
    databaseReady = Database.getInstance().connect(config.mongoUri).catch((error) => {
      databaseReady = null;
      throw error;
    });
  }
  return databaseReady;
}

// /api/health is registered before this middleware, so a probe still answers while the database wakes up.
const apiReady = (_req, _res, next) => {
  ensureDatabase().then(() => next()).catch(next);
};

function recurrenceCron(services) {
  return async (req, res, next) => {
    const secret = process.env.CRON_SECRET;
    if (!secret || req.get('authorization') !== `Bearer ${secret}`) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    try {
      const copies = await services.recurrenceService.createDueCopies();
      return res.json({ created: copies.length });
    } catch (error) {
      return next(error);
    }
  };
}

const container = buildContainer({
  repositories: createMongoRepositories(),
  jwtSecret: config.jwtSecret,
});

const app = createApp({
  ...container,
  apiReady,
  cronHandler: recurrenceCron(container.services),
});

// Start connecting while the CDN serves the first page, so the first API call does not pay for it.
if (process.env.MONGO_URI) {
  ensureDatabase().catch((error) => console.error('MongoDB connection failed:', error.message));
}

module.exports = app;
