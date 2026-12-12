import 'fake-indexeddb/auto';
import { webcrypto } from 'node:crypto';

// happy-dom provides crypto.getRandomValues but not always SubtleCrypto; use Node's WebCrypto.
if (!globalThis.crypto?.subtle) {
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
}
