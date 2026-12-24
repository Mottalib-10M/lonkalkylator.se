import { useSyncExternalStore } from 'react';
import { beskattningsarVid, type Beskattningsar } from './tax-engine-se';

/** Besökarens beskattningsår : sidan byggs i förväg med 2026, webbläsaren går över till 2027 vid årsskiftet. */
export const useBeskattningsar = (): Beskattningsar =>
  useSyncExternalStore(() => () => {}, () => beskattningsarVid(Date.now()), () => 2026);
