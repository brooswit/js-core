import type { Dispatch, SetStateAction } from 'react';

import type { JSSdk } from '../types';
import type { ReactContext } from './reactContext';

/**
 * Subscribes to flag changes on the SDK and returns a cleanup function that
 * removes the listener.
 */
export const setupListeners = (
  setState: Dispatch<SetStateAction<ReactContext>>,
  jsSdk: JSSdk,
): (() => void) => {
  const handler = () => {
    setState((prevState) => ({ ...prevState, jsSdk }));
  };
  jsSdk.on('change', handler);
  return () => {
    jsSdk.off('change', handler);
  };
};
