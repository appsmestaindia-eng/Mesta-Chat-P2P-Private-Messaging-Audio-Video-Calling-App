// jsdom's Blob does not survive fake-indexeddb's structured clone, so the
// store is exercised with Node's Blob, which does.
import { Blob as NodeBlob } from 'node:buffer';

(globalThis as unknown as { Blob: typeof Blob }).Blob = NodeBlob as unknown as typeof Blob;

// The package ships no types for its side-effect entry point.
// @ts-expect-error -- untyped side-effect import
await import('fake-indexeddb/auto');
