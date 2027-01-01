import { afterEach, describe, expect, it, vi } from 'vitest';

import { fetchRegistrationRequests } from '../../../lib/api/requests';
import { searchRegistrationEmail } from './searchRegistrationEmail';

vi.mock('../../../lib/api/requests', () => ({ fetchRegistrationRequests: vi.fn() }));

const fetchPage = vi.mocked(fetchRegistrationRequests);
const signal = new AbortController().signal;

function page(firstId: number, size = 100) {
  const data = Array.from({ length: size }, (_, i) => ({ id: firstId - i, email: 'other@example.test' }));
  return { data, meta: {}, httpStatus: 200, envelope: { status: true, response: {} } };
}

afterEach(() => vi.resetAllMocks());

describe('registration email lookup', () => {
  it('finds exact case-insensitive addresses on later pages and retains only matching summaries', async () => {
    const second = page(300);
    second.data[0] = { id: 300, email: ' Alice+tag@Example.test ' };
    second.data[1] = { id: 299, email: 'alice+tag@example.test.invalid' };
    second.data[2] = { id: 298, email: 'alice+tag@example.test' };
    fetchPage.mockResolvedValueOnce(page(400)).mockResolvedValueOnce(second);
    const result = await searchRegistrationEmail('alice+TAG@example.test', undefined, signal);
    expect(fetchPage).toHaveBeenLastCalledWith({ limit: 100, fromId: 301 });
    expect(result.matches.map((row) => row.id)).toEqual([300, 298]);
    expect(result.matches[0]).not.toHaveProperty('email');
    expect(result.checked).toBe(200);
    expect(result.next).toBe(201);
  });

  it('bounds each scan and resumes at its last cursor', async () => {
    for (let id = 501; id > 1; id -= 100) fetchPage.mockResolvedValueOnce(page(id));
    const result = await searchRegistrationEmail('missing@example.test', undefined, signal);
    expect(fetchPage).toHaveBeenCalledTimes(5);
    expect(result).toEqual({ checked: 500, matches: [], next: 2 });
    fetchPage.mockResolvedValueOnce(page(1, 1));
    expect(await searchRegistrationEmail('missing@example.test', result.next, signal)).toEqual({
      checked: 1, matches: [], next: undefined,
    });
    expect(fetchPage).toHaveBeenLastCalledWith({ limit: 100, fromId: 2 });
  });

  it('rejects repeated pages instead of displaying incomplete results', async () => {
    fetchPage.mockResolvedValue(page(100));
    await expect(searchRegistrationEmail('x@example.test', undefined, signal)).rejects.toThrow(/cursor/);
    expect(fetchPage).toHaveBeenCalledTimes(2);
  });

  it('skips the first read if the observer unmounts immediately', async () => {
    const controller = new AbortController();
    const search = searchRegistrationEmail('x@example.test', undefined, controller.signal);
    controller.abort();
    await expect(search).rejects.toThrow();
    expect(fetchPage).not.toHaveBeenCalled();
  });

  it('stops after the in-flight read when closed', async () => {
    const controller = new AbortController();
    fetchPage.mockImplementationOnce(async () => {
      controller.abort();
      return page(500);
    });
    await expect(searchRegistrationEmail('x@example.test', undefined, controller.signal)).rejects.toThrow();
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });
});
