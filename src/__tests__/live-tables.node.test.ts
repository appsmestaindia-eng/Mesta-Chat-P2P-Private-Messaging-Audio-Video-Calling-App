import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? files(join(dir, entry.name))
      : /\.tsx?$/.test(entry.name) && !dir.includes('__tests__') ? [join(dir, entry.name)] : [],
  );

describe('live updates', () => {
  it('publishes every table the app listens to', () => {
    const sql = readdirSync('supabase/migrations')
      .map((name) => readFileSync(join('supabase/migrations', name), 'utf8'))
      .join('\n')
      .toLowerCase();
    const wanted = new Set(
      files('src').flatMap((file) =>
        [...readFileSync(file, 'utf8').matchAll(/postgres_changes[\s\S]{0,200}?table: '([a-z_]+)'/g)].map((m) => m[1]),
      ),
    );
    expect(wanted.size).toBeGreaterThan(10);
    // One missing table makes the server refuse the whole channel.
    const missing = [...wanted].filter(
      (table) => !new RegExp(`publication "?supabase_realtime"? add table (only )?"?public"?\\."?${table}"?`).test(sql),
    );
    expect(missing).toEqual([]);
  });
});
