import { open, stat } from 'node:fs/promises';

export const MAX_JSON_BYTES = 256 * 1024;
export const MAX_EVENT_BYTES = 64 * 1024;
export const MAX_CONTRACT_FILES = 32;
export const MAX_INPUT_QUERY_BYTES = 16 * 1024;
export const SCENARIO_TIMEOUT_MS = 15_000;
export const RUN_TIMEOUT_MS = 120_000;
export const CLEANUP_TIMEOUT_MS = 2_000;

export async function readBoundedJson(path: string): Promise<unknown> {
  const info = await stat(path);
  if (!info.isFile() || info.size > MAX_JSON_BYTES) throw new Error('Invalid or oversized JSON file: ' + path);
  const file = await open(path, 'r');
  try {
    const stat = await file.stat();
    if (!stat.isFile() || stat.size > MAX_JSON_BYTES) throw new Error('Invalid or oversized JSON file: ' + path);
    const buffer = Buffer.alloc(MAX_JSON_BYTES + 1);
    let offset = 0;
    while (offset < buffer.length) {
      const { bytesRead } = await file.read(buffer, offset, buffer.length - offset, offset);
      if (!bytesRead) break;
      offset += bytesRead;
    }
    if (offset > MAX_JSON_BYTES) throw new Error('Oversized JSON file: ' + path);
    const value: unknown = JSON.parse(buffer.subarray(0, offset).toString('utf8'));
    assertJsonBudget(value);
    return value;
  } finally { await file.close(); }
}

// Bound recursion before passing untrusted JSON to AJV or recursive equality.
export function assertJsonBudget(value: unknown): void {
  const pending = [{ value, depth: 0 }];
  let nodes = 0, bytes = 0;
  while (pending.length) {
    const node = pending.pop()!;
    if (++nodes > 20_000 || node.depth > 32) throw new Error('JSON exceeds complexity limit (20,000 nodes, depth 32)');
    const v = node.value;
    if (v === null || typeof v === 'boolean') continue;
    if (typeof v === 'number' && Number.isFinite(v)) continue;
    if (typeof v === 'string') bytes += Buffer.byteLength(v);
    else if (typeof v === 'object' && (Array.isArray(v) || Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null)) {
      for (const [key, child] of Object.entries(v)) {
        bytes += Buffer.byteLength(key);
        pending.push({ value: child, depth: node.depth + 1 });
        if (pending.length + nodes > 20_000) throw new Error('JSON exceeds node limit');
      }
    } else throw new Error('Expected JSON-compatible value');
    if (bytes > MAX_JSON_BYTES) throw new Error('JSON exceeds text budget');
  }
}

export function deadline<T>(task: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason ?? new Error('Execution cancelled'));
    if (signal.aborted) abort();
    else signal.addEventListener('abort', abort, { once: true });
    task.then(value => { signal.removeEventListener('abort', abort); resolve(value); }, error => {
      signal.removeEventListener('abort', abort); reject(error);
    });
  });
}
