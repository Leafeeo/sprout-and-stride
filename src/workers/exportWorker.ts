/// <reference lib="webworker" />
import { parseHealthExport } from '../core/healthExport';

self.onmessage = async (e: MessageEvent<File>) => {
  try {
    const result = await parseHealthExport(e.data, (read, total) => {
      (self as unknown as Worker).postMessage({ type: 'progress', read, total });
    });
    (self as unknown as Worker).postMessage({ type: 'done', result });
  } catch (err) {
    (self as unknown as Worker).postMessage({ type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
};
