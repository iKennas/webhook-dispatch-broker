import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { EventLog } from '../src/eventLog.js';
import { deliverWebhook } from '../src/broker.js';

describe('EventLog', () => {
  it('appends and lists events', () => {
    const log = new EventLog();
    log.append('test', { foo: 1 });
    const events = log.list();
    assert.equal(events.length, 1);
    assert.equal(events[0].type, 'test');
  });
});

describe('deliverWebhook', () => {
  it('records success on 200', async () => {
    const fetchFn = async () => ({ ok: true, status: 200 });
    const result = await deliverWebhook('https://example.com/hook', { event: 'ping' }, fetchFn);
    assert.equal(result.status, 200);
  });

  it('throws on non-ok response', async () => {
    const fetchFn = async () => ({ ok: false, status: 500 });
    await assert.rejects(
      () => deliverWebhook('https://fail.example/hook', {}, fetchFn),
      /HTTP 500/
    );
  });
});
