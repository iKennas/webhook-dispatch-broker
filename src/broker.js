import { Queue, Worker } from 'bullmq';
import IORedis from 'ioredis';
import { CircuitBreaker } from './circuitBreaker.js';
import { EventLog } from './eventLog.js';

const connection = new IORedis(process.env.REDIS_URL || 'redis://127.0.0.1:6379', {
  maxRetriesPerRequest: null,
});

export const eventLog = new EventLog();
const breakers = new Map();

export function getBreaker(targetUrl) {
  if (!breakers.has(targetUrl)) {
    breakers.set(targetUrl, new CircuitBreaker({ threshold: 5, cooldownMs: 10000 }));
  }
  return breakers.get(targetUrl);
}

export const webhookQueue = new Queue('webhooks', { connection });

/**
 * Deliver a webhook payload to targetUrl.
 */
export async function deliverWebhook(targetUrl, payload, fetchFn = fetch) {
  const breaker = getBreaker(targetUrl);
  if (!breaker.canExecute()) {
    const err = new Error(`circuit open for ${targetUrl}`);
    eventLog.append('circuit_open', { targetUrl });
    throw err;
  }

  eventLog.append('dispatch_start', { targetUrl, payload });

  try {
    const response = await fetchFn(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      breaker.recordFailure();
      eventLog.append('dispatch_fail', { targetUrl, status: response.status });
      throw new Error(`HTTP ${response.status}`);
    }

    breaker.recordSuccess();
    eventLog.append('dispatch_success', { targetUrl, status: response.status });
    return { status: response.status };
  } catch (err) {
    breaker.recordFailure();
    eventLog.append('dispatch_error', { targetUrl, error: err.message });
    throw err;
  }
}

export function createWorker(fetchFn = fetch) {
  return new Worker(
    'webhooks',
    async (job) => {
      const { targetUrl, payload } = job.data;
      return deliverWebhook(targetUrl, payload, fetchFn);
    },
    {
      connection,
      settings: {
        backoffStrategy: (attemptsMade) => Math.min(1000 * 2 ** attemptsMade, 30000),
      },
    }
  );
}

export async function enqueueWebhook(targetUrl, payload) {
  return webhookQueue.add(
    'deliver',
    { targetUrl, payload },
    {
      attempts: 5,
      backoff: { type: 'exponential', delay: 1000 },
      removeOnComplete: 100,
      removeOnFail: 200,
    }
  );
}
