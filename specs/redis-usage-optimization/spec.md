# Redis and wait-processing optimization

## Requirements

- Reduce repeated wait-recovery database scans without removing expired-lease cleanup or due-wait recovery.
- Keep resumed wait leases renewed while executions run, using one non-overlapping timer per successful claim.
- Make health endpoints distinguish process liveness from dependency readiness and use Redis `PING` for readiness.
- Keep `/api/health` as a backward-compatible readiness endpoint.

## Acceptance criteria and scenarios

### AC-1: Recovery sweep cadence and query efficiency

**BDD-RO-01** — Given the execution processor has a wait store and queue, when it starts, then it invokes recovery immediately and schedules subsequent recovery every 60 seconds.

**BDD-RO-02** — Given an expired resume lease or an overdue wait, when recovery runs, then expired leases are still failed and due waits remain recoverable; the database has an index supporting the expired-lease lookup.

### AC-2: Wait lease renewal

**BDD-RO-03** — Given a wait claim is successfully resumed, when the execution remains active, then one 30-second timer renews its 120-second lease, and overlapping renewals are not started.

**BDD-RO-04** — Given resumed execution completes or errors, when its processor path exits, then its heartbeat timer is cleared; the workflow engine does not issue a second per-node heartbeat.

### AC-3: Health endpoints

**BDD-RO-05** — Given the process is running, when `/api/health/live` is requested, then it reports liveness without querying PostgreSQL or Redis.

**BDD-RO-06** — Given readiness is requested at `/api/health/ready` or the legacy `/api/health`, when PostgreSQL and Redis are available, then it reports healthy and checks Redis with `PING`; dependency failures continue to produce 503.

## Trade-offs

- The 60-second sweep can notice a due wait or expired lease up to about 45 seconds later than the current 15-second sweep.
- The expired-lease index makes lookups more selective but adds storage and write work whenever a lease is renewed.
- Redis `PING` confirms connectivity, not queue-processing health, and is not guaranteed to reduce command count versus `getJobCounts()`.
- The recovery sweep and wait heartbeat primarily affect PostgreSQL and due-job enqueue activity, not BullMQ idle polling.
