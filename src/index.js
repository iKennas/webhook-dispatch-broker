import express from 'express';
import { enqueueWebhook, eventLog, getBreaker, createWorker } from './broker.js';

const app = express();
app.use(express.json());

let worker = null;

export function createApp({ startWorker = false, fetchFn } = {}) {
  if (startWorker && !worker) {
    worker = createWorker(fetchFn);
  }

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.post('/webhooks', async (req, res) => {
    const { targetUrl, payload } = req.body;
    if (!targetUrl || !payload) {
      return res.status(400).json({ error: 'targetUrl and payload required' });
    }

    const breaker = getBreaker(targetUrl);
    if (!breaker.canExecute()) {
      return res.status(503).json({ error: 'circuit open', circuit: breaker.getState() });
    }

    const job = await enqueueWebhook(targetUrl, payload);
    eventLog.append('enqueued', { jobId: job.id, targetUrl });
    res.status(202).json({ jobId: job.id, status: 'queued' });
  });

  app.get('/events', (_req, res) => {
    res.json(eventLog.list());
  });

  app.get('/circuits', (req, res) => {
    const url = req.query.url;
    if (url) {
      return res.json(getBreaker(url).getState());
    }
    res.json({ message: 'pass ?url= to inspect a circuit' });
  });

  return app;
}

const port = process.env.PORT || 3000;

if (process.env.NODE_ENV !== 'test') {
  createApp({ startWorker: true });
  app.listen(port, () => {
    console.log(`webhook broker listening on :${port}`);
  });
}

export default app;
