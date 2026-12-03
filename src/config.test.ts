import { describe, expect, it } from 'vitest';
import { loadConfig } from './config.js';

describe('loadConfig', () => {
  it('applies development defaults', () => {
    const config = loadConfig({ DATABASE_URL: 'postgres://localhost/amz' });
    expect(config.PORT).toBe(3000);
    expect(config.HOST).toBe('0.0.0.0');
    expect(config.SESSION_COOKIE_NAME).toBe('amz_session');
    expect(config.SESSION_TTL_DAYS).toBe(30);
    expect(config.sessionTtlDays).toBe(30);
    expect(config.isProduction).toBe(false);
  });

  it('coerces numeric strings and marks production', () => {
    const config = loadConfig({
      NODE_ENV: 'production',
      PORT: '8080',
      DATABASE_URL: 'postgres://db/amz',
      SESSION_TTL_DAYS: '7',
    });
    expect(config.PORT).toBe(8080);
    expect(config.SESSION_TTL_DAYS).toBe(7);
    expect(config.sessionTtlDays).toBe(7);
    expect(config.isProduction).toBe(true);
  });

  it('rejects a missing database url', () => {
    expect(() => loadConfig({})).toThrow();
  });
});
