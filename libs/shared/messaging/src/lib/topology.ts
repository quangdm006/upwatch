/**
 * RabbitMQ topology shared by the scheduler (publisher) and the worker (consumer).
 *
 *   scheduler ──publish──> exchange "upwatch" ──(check.job)──> queue "check.jobs" ──> worker
 *                                                                │ rejected / expired
 *                                                                ▼
 *                          exchange "upwatch.dlx" ──(check.job)──> queue "check.jobs.dlq"
 */
export const EXCHANGES = {
  main: 'upwatch',
  deadLetter: 'upwatch.dlx',
} as const;

export const QUEUES = {
  checkJobs: 'check.jobs',
  checkJobsDeadLetter: 'check.jobs.dlq',
} as const;

export const ROUTING_KEYS = {
  checkJob: 'check.job',
} as const;

/** Arguments for declaring `check.jobs` so rejected messages go to the dead-letter exchange. */
export const CHECK_JOBS_QUEUE_ARGUMENTS = {
  'x-dead-letter-exchange': EXCHANGES.deadLetter,
  'x-dead-letter-routing-key': ROUTING_KEYS.checkJob,
} as const;
