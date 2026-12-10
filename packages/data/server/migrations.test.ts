import { describe, expect, it } from 'vitest';
import { checksFor, directUrl, endpointOf, maskUrl } from './migrations.js';

describe('checksFor', () => {
  it('finds new tables, new columns and a written check, and skips dropped tables', () => {
    const sql = `
      -- applied-when: EXISTS (SELECT 1)
      CREATE TABLE IF NOT EXISTS gps.user_settings (user_id bigint);
      CREATE TABLE IF NOT EXISTS core.old_one (id int);
      ALTER TABLE core.device ADD COLUMN IF NOT EXISTS product_id text,
          ADD COLUMN IF NOT EXISTS imsi text;
      -- CREATE TABLE IF NOT EXISTS core.only_in_a_comment (id int);
    `;
    const labels = checksFor(sql, new Set(['core.old_one'])).map((c) => c.label);
    expect(labels).toEqual([
      'its own check',
      'table gps.user_settings',
      'column core.device.product_id',
      'column core.device.imsi',
    ]);
  });
});

describe('connection strings', () => {
  const pooled =
    'postgresql://iotify_dev:secret@ep-abc-123-pooler.c-8.aws.neon.tech/neondb?sslmode=require';
  it('never shows the password', () => {
    expect(maskUrl(pooled)).toBe('iotify_dev:****@ep-abc-123-pooler.c-8.aws.neon.tech/neondb');
  });
  it('knows the endpoint and the direct host', () => {
    expect(endpointOf(pooled)).toBe('ep-abc-123');
    expect(endpointOf(directUrl(pooled))).toBe('ep-abc-123');
    expect(new URL(directUrl(pooled)).hostname).toBe('ep-abc-123.c-8.aws.neon.tech');
  });
});
