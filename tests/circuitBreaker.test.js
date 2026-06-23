import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CircuitBreaker } from '../src/circuitBreaker.js';

describe('CircuitBreaker', () => {
  it('opens after threshold failures', () => {
    const cb = new CircuitBreaker({ threshold: 3, cooldownMs: 5000 });
    assert.equal(cb.canExecute(), true);
    cb.recordFailure();
    cb.recordFailure();
    cb.recordFailure();
    assert.equal(cb.getState().state, 'open');
    assert.equal(cb.canExecute(), false);
  });

  it('resets on success', () => {
    const cb = new CircuitBreaker({ threshold: 3 });
    cb.recordFailure();
    cb.recordFailure();
    cb.recordSuccess();
    assert.equal(cb.getState().failures, 0);
    assert.equal(cb.getState().state, 'closed');
  });

  it('half-opens after cooldown', () => {
    const cb = new CircuitBreaker({ threshold: 1, cooldownMs: 0 });
    cb.recordFailure();
    assert.equal(cb.canExecute(), true);
  });
});
