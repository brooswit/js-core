import type { Dispatch, SetStateAction } from 'react';

import ReactNativeLDClient from '../ReactNativeLDClient';
import { ReactContext } from './reactContext';

/**
 * Subscribes to flag changes on the client and returns a cleanup function that
 * removes the listener. The provider does not call close() on the client on unmount.
 */
const setupListeners = (
  client: ReactNativeLDClient,
  setState: Dispatch<SetStateAction<ReactContext>>,
): (() => void) => {
  const handler = () => {
    setState({ client });
  };
  client.on('change', handler);
  return () => {
    client.off('change', handler);
  };
};

export default setupListeners;
