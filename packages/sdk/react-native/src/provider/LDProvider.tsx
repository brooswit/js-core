import React, { PropsWithChildren, useEffect, useState } from 'react';

import ReactNativeLDClient from '../ReactNativeLDClient';
import { Provider, ReactContext } from './reactContext';
import setupListeners from './setupListeners';

type LDProps = {
  client: ReactNativeLDClient;
};

/**
 * This is the LaunchDarkly Provider which uses the React context api to store
 * and pass data to child components through hooks.
 *
 * The provider does not call close() on the client on unmount; the client's
 * lifecycle remains under your control (parity with React Universal and classic
 * React SDK when passing an initialized client).
 *
 * @param client The ReactNativeLDClient object. Initialize this object separately
 * and then set this prop when declaring the LDProvider.
 * @param children
 *
 * @constructor
 */
const LDProvider = ({ client, children }: PropsWithChildren<LDProps>) => {
  const [state, setState] = useState<ReactContext>({ client });

  useEffect(() => {
    const cleanup = setupListeners(client, setState);
    return cleanup;
  }, []);

  return <Provider value={state}>{children}</Provider>;
};

export default LDProvider;
