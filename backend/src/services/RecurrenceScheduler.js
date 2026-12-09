const cron = require('node-cron');

// Named instead of a magic value (Lab 4): runs shortly after midnight, once per day.
const DAILY_AT_00_05 = '5 0 * * *';

/** FR5 — runs the recurrence job on a schedule (the Scheduler box in Figure 1). */
class RecurrenceScheduler {
  constructor({ recurrenceService, schedule = DAILY_AT_00_05, logger = console }) {
    this.recurrenceService = recurrenceService;
    this.schedule = schedule;
    this.logger = logger;
    this.job = null;
  }

  /**
   * requires: nothing
   * effects:  runs recurrenceService.createDueCopies() on every tick of the schedule;
   *           a failed run is logged and does not stop the server
   * modifies: starts a timer (stop() cancels it)
   */
  start() {
    this.job = cron.schedule(this.schedule, async () => {
      try {
        const copies = await this.recurrenceService.createDueCopies();
        this.logger.log(`Recurrence job created ${copies.length} task(s)`);
      } catch (error) {
        this.logger.error('Recurrence job failed:', error.message);
      }
    });
  }

  /**
   * requires: nothing
   * effects:  no more scheduled runs
   * modifies: cancels the timer started by start()
   */
  stop() {
    if (this.job) this.job.stop();
  }
}

module.exports = { RecurrenceScheduler };
