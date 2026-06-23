# webhook-dispatch-broker

A small webhook delivery broker built on BullMQ and Redis. Accepts webhook jobs over HTTP, dispatches them with exponential backoff retries, protects downstream endpoints with a circuit breaker, and keeps an in-memory event log for auditing.

## Features

- `POST /webhooks` — enqueue a delivery job
- BullMQ worker with 5 retries and exponential backoff
- Per-target circuit breaker (opens after 5 failures, 10s cooldown)
- `GET /events` — recent delivery audit log
- Docker Compose for local Redis + broker

## Quick start

```bash
docker compose up -d redis
npm install
npm start
```

Enqueue a webhook:

```bash
curl -X POST http://localhost:3000/webhooks \
  -H "Content-Type: application/json" \
  -d '{"targetUrl":"https://httpbin.org/post","payload":{"event":"user.created"}}'
```

View the event log:

```bash
curl http://localhost:3000/events
```

Full stack with Docker:

```bash
docker compose up --build
```

## Project layout

```
src/
  index.js          Express API
  broker.js         Queue, worker, delivery logic
  circuitBreaker.js Per-target failure protection
  eventLog.js       Append-only audit log
docker-compose.yml  Redis + broker services
```

## Tests

```bash
REDIS_URL=redis://localhost:6379 npm test
```

## License

MIT
