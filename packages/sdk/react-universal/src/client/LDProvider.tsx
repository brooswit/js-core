'use client';

import { initialize, type LDOptions } from 'launchdarkly-js-client-sdk';
import { type PropsWithChildren, useEffect, useRef, useState } from 'react';
import React from 'react';

import type { LDContext, LDFlagSet } from '@launchdarkly/node-server-sdk';

import { isServer } from '../isServer';
import type { JSSdk } from '../types';
import { Provider, type ReactContext } from './reactContext';
import { setupListeners } from './setupListeners';

type LDProps = {
  /**
   * Optional pre-initialized LaunchDarkly JS SDK client. When provided,
   * clientSideID, context, and options are ignored and the provider uses
   * this client instead of creating one. The provider will not call close()
   * on an externally provided client on unmount.
   */
  client?: JSSdk;
  /** Your LaunchDarkly client side id. Ignored when {@link client} is provided. */
  clientSideID: string;
  /** The LDContext for evaluation. Ignored when {@link client} is provided. */
  context: LDContext;
  /** Configuration options for the js sdk. See {@link LDOptions}. Ignored when {@link client} is provided. */
  options?: LDOptions;
};

/**
 * This is the LaunchDarkly Provider which uses the React context api to store
 * and pass data to child components through hooks.
 *
 * @param client Optional pre-initialized JS SDK client; when provided, clientSideID/context/options are ignored.
 * @param clientSideID Your LaunchDarkly client side id.
 * @param context The LDContext for evaluation.
 * @param options Configuration options for the js sdk. See {@link LDOptions}.
 * @param children Your react application to be rendered.
 */
export const LDProvider = ({
  client: providedClient,
  clientSideID,
  context,
  options,
  children,
}: PropsWithChildren<LDProps>) => {
  const createdClientRef = useRef<boolean>(false);
  let jsSdk: JSSdk = undefined as any;
  if (providedClient) {
    jsSdk = providedClient;
  } else if (!isServer) {
    jsSdk = initialize(clientSideID ?? '', context, options);
    createdClientRef.current = true;
  }

  const [state, setState] = useState<ReactContext>({
    jsSdk,
    context,
    bootstrap: options?.bootstrap as LDFlagSet,
  });

  useEffect(() => {
    const cleanup = setupListeners(setState, jsSdk);
    return () => {
      cleanup();
      if (createdClientRef.current && jsSdk?.close) {
        jsSdk.close();
      }
    };
  }, []);

  return <Provider value={state}>{children}</Provider>;
};
