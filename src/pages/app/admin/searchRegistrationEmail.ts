import { fetchRegistrationRequests, type RegistrationRequest } from '../../../lib/api/requests';

const pageSize = 100;
const pagesPerSearch = 5;

type Match = Pick<RegistrationRequest, 'id' | 'login' | 'state' | 'created_at'>;

// The registration index returns submitted addresses but cannot filter by them.
// Keep only matching summaries and pause at the first page with results.
export async function searchRegistrationEmail(email: string, fromId: number | undefined, signal: AbortSignal) {
  const needle = email.trim().toLowerCase();
  const matches: Match[] = [];
  let checked = 0;
  let next = fromId;

  // Strict Mode can unmount the first observer in the same turn. Let that
  // cancellation reach the signal before starting a non-abortable API call.
  await Promise.resolve();
  for (let page = 0; page < pagesPerSearch; page++) {
    signal.throwIfAborted();
    const { data } = await fetchRegistrationRequests({ limit: pageSize, fromId: next });
    signal.throwIfAborted();
    for (const row of data) {
      if (next !== undefined && row.id >= next) throw new Error('Registration cursor did not advance');
      next = row.id;
      if (row.email?.trim().toLowerCase() === needle) {
        const { id, login, state, created_at } = row;
        matches.push({ id, login, state, created_at });
      }
    }
    checked += data.length;
    if (data.length < pageSize) return { matches, checked, next: undefined };
    if (matches.length) break;
  }
  return { matches, checked, next };
}
