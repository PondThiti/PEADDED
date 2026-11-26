import type { PeaddedApi } from '../shared/types';

declare global {
  interface Window {
    peadded: PeaddedApi;
  }
}

export {};
