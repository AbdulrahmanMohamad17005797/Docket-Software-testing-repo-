const fs = require('fs');
const path = require('path');
const config = require('./config');
const { buildContainer } = require('./container');
const { createApp } = require('./api/app');
const { Database } = require('./repositories/mongo/Database');
const { createMongoRepositories } = require('./repositories/mongo');
const { RecurrenceScheduler } = require('./services/RecurrenceScheduler');

// Starts the real system: one MongoDB connection (Singleton) → services → scheduler → HTTP API.
async function main() {
  await Database.getInstance().connect(config.mongoUri);
  const container = buildContainer({ repositories: createMongoRepositories(), jwtSecret: config.jwtSecret });

  new RecurrenceScheduler({
    recurrenceService: container.services.recurrenceService,
    schedule: config.recurrenceCron,
  }).start();

  // Serve the built front end too, when it exists (production / deployment): one service, one address.
  const staticDir = fs.existsSync(path.join(config.frontendDist, 'index.html')) ? config.frontendDist : undefined;

  createApp({ ...container, staticDir }).listen(config.port, () => {
    console.log(`API listening on http://localhost:${config.port}${staticDir ? ' (also serving the front end)' : ''}`);
  });
}

main().catch((error) => {
  console.error('Failed to start server:', error.message);
  process.exit(1);
});
