import os from 'node:os';
import { describe, expect, it } from 'vitest';

describe('test isolation', () => {
  it('never uses the real home directory, so a user ~/.has cannot affect tests', () => {
    expect(os.homedir()).not.toBe(os.userInfo().homedir);
    expect(os.homedir().startsWith(os.tmpdir())).toBe(true);
  });
});
