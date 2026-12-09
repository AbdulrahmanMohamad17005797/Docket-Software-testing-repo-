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

  createApp(container).listen(config.port, () => console.log(`API listening on http://localhost:${config.port}`));
}

main().catch((error) => {
  console.error('Failed to start server:', error.message);
  process.exit(1);
});
