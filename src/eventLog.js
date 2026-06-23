/**
 * In-memory append-only event log for webhook delivery audit trail.
 */
export class EventLog {
  constructor(maxEntries = 1000) {
    this.maxEntries = maxEntries;
    this.events = [];
  }

  append(type, payload) {
    const entry = {
      id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      type,
      payload,
      timestamp: new Date().toISOString(),
    };
    this.events.push(entry);
    if (this.events.length > this.maxEntries) {
      this.events.shift();
    }
    return entry;
  }

  list(limit = 50) {
    return this.events.slice(-limit).reverse();
  }

  clear() {
    this.events = [];
  }
}
