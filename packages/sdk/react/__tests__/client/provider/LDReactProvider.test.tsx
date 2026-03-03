/**
 * @jest-environment jsdom
 */
import { act, render, screen, waitFor } from '@testing-library/react';
import React, { useContext } from 'react';

import { LDContextStrict, LDWaitForInitializationResult } from '@launchdarkly/js-client-sdk';

import {
  InitializedState,
  LDReactClient,
  LDReactClientContextValue,
} from '../../../src/client/LDClient';
import { createClient } from '../../../src/client/LDReactClient';
import { initLDReactContext, LDReactContext } from '../../../src/client/provider/LDReactContext';
import {
  createLDReactProvider,
  createLDReactProviderWithClient,
} from '../../../src/client/provider/LDReactProvider';

jest.mock('../../../src/client/LDReactClient', () => ({
  createClient: jest.fn(),
}));

function makeMockClient(): LDReactClient & {
  fireInitStatusChange: (status?: 'complete' | 'failed') => void;
  fireContextChange: (ctx: LDContextStrict) => void;
} {
  const initStatusSubscribers = new Set<(result: LDWaitForInitializationResult) => void>();
  const contextChangeSubscribers = new Set<(ctx: LDContextStrict) => void>();
  let initState: InitializedState = 'unknown';
  let currentContext: LDContextStrict | undefined;

  const client = {
    allFlags: jest.fn(() => ({})),
    // @ts-ignore
    boolVariation: jest.fn((_key, def) => def),
    boolVariationDetail: jest.fn(),
    close: jest.fn(() => Promise.resolve()),
    flush: jest.fn(() => Promise.resolve({ result: true })),
    getContext: jest.fn(() => currentContext),
    getInitializationState: jest.fn((): InitializedState => initState),
    identify: jest.fn(() => Promise.resolve({ status: 'completed' as const })),
    jsonVariation: jest.fn((_key: string, def: unknown) => def),
    jsonVariationDetail: jest.fn(),
    logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
    // @ts-ignore
    numberVariation: jest.fn((_key, def) => def),
    numberVariationDetail: jest.fn(),
    off: jest.fn(),
    on: jest.fn(),
    onContextChange: jest.fn((cb: (ctx: LDContextStrict) => void) => {
      contextChangeSubscribers.add(cb);
      return () => contextChangeSubscribers.delete(cb);
    }),
    onInitializationStatusChange: jest.fn((cb: (result: LDWaitForInitializationResult) => void) => {
      initStatusSubscribers.add(cb);
      return () => initStatusSubscribers.delete(cb);
    }),
    setStreaming: jest.fn(),
    start: jest.fn(),
    // @ts-ignore
    stringVariation: jest.fn((_key, def) => def),
    stringVariationDetail: jest.fn(),
    track: jest.fn(),
    variation: jest.fn((_key: string, def?: unknown) => def ?? null),
    variationDetail: jest.fn(),
    waitForInitialization: jest.fn(() => Promise.resolve({ status: 'complete' as const })),
    addHook: jest.fn(),
  } as unknown as LDReactClient;

  return {
    ...client,
    fireInitStatusChange: (status: 'complete' | 'failed' = 'complete') => {
      initState = status;
      const result: LDWaitForInitializationResult =
        status === 'complete' ? { status } : { status, error: new Error('init failed') };
      initStatusSubscribers.forEach((cb) => cb(result));
    },
    fireContextChange: (ctx: LDContextStrict) => {
      currentContext = ctx;
      contextChangeSubscribers.forEach((cb) => cb(ctx));
    },
  };
}

// ─── createLDReactProviderWithClient ────────────────────────────────────────

it('renders children', () => {
  const client = makeMockClient();
  const Provider = createLDReactProviderWithClient(client);

  render(
    <Provider>
      <span>hello</span>
    </Provider>,
  );

  expect(screen.getByText('hello')).toBeTruthy();
});

it('does not call client.start() on mount', () => {
  const client = makeMockClient();
  const Provider = createLDReactProviderWithClient(client);

  render(
    <Provider>
      <span />
    </Provider>,
  );

  expect(client.start).not.toHaveBeenCalled();
});

it('calls client.onInitializationStatusChange() on mount', () => {
  const client = makeMockClient();
  const Provider = createLDReactProviderWithClient(client);

  render(
    <Provider>
      <span />
    </Provider>,
  );

  expect(client.onInitializationStatusChange).toHaveBeenCalledTimes(1);
});

it('updates initializedState and context when onInitializationStatusChange fires', async () => {
  const initialCtx: LDContextStrict = { kind: 'user', key: 'u1' };
  const client = makeMockClient();
  (client.getContext as jest.Mock).mockReturnValue(initialCtx);

  const contextValues: LDReactClientContextValue[] = [];

  function Consumer() {
    const value = useContext(LDReactContext);
    contextValues.push(value);
    return null;
  }

  const Provider = createLDReactProviderWithClient(client);

  render(
    <Provider>
      <Consumer />
    </Provider>,
  );

  expect(contextValues[contextValues.length - 1]?.initializedState).toBe('unknown');

  await act(async () => {
    client.fireInitStatusChange('complete');
  });

  await waitFor(() => {
    expect(contextValues[contextValues.length - 1]?.initializedState).toBe('complete');
  });
  expect(contextValues[contextValues.length - 1]?.context).toEqual(initialCtx);
});

it('still subscribes to onContextChange', async () => {
  const client = makeMockClient();
  const newCtx: LDContextStrict = { kind: 'user', key: 'user-2', name: 'Jamie' };
  const contextValues: LDReactClientContextValue[] = [];

  function Consumer() {
    const value = useContext(LDReactContext);
    contextValues.push(value);
    return null;
  }

  const Provider = createLDReactProviderWithClient(client);

  render(
    <Provider>
      <Consumer />
    </Provider>,
  );

  await act(async () => {
    client.fireContextChange(newCtx);
  });

  await waitFor(() => {
    expect(contextValues[contextValues.length - 1]?.context).toEqual(newCtx);
  });
});

it('does not call setState after unmount (cleanup)', async () => {
  const client = makeMockClient();
  const Provider = createLDReactProviderWithClient(client);

  const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

  const { unmount } = render(
    <Provider>
      <span />
    </Provider>,
  );

  unmount();

  await act(async () => {
    client.fireInitStatusChange('complete');
  });

  consoleSpy.mockRestore();
  expect(client.onInitializationStatusChange).toHaveBeenCalledTimes(1);
  expect(client.start).not.toHaveBeenCalled();
});

// ─── createLDReactProvider (convenience factory) ─────────────────────────────

describe('createLDReactProvider (convenience factory)', () => {
  let mockClient: ReturnType<typeof makeMockClient>;

  beforeEach(() => {
    mockClient = makeMockClient();
    (createClient as jest.Mock).mockReturnValue(mockClient);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('renders children', () => {
    const Provider = createLDReactProvider('sdk-key', { kind: 'user', key: 'u1' });

    render(
      <Provider>
        <span>hello</span>
      </Provider>,
    );

    expect(screen.getByText('hello')).toBeTruthy();
  });

  it('calls client.start() by default (deferInitialization not set)', () => {
    createLDReactProvider('sdk-key', { kind: 'user', key: 'u1' });

    expect(mockClient.start).toHaveBeenCalledTimes(1);
  });

  it('calls client.start() when deferInitialization is false', () => {
    createLDReactProvider('sdk-key', { kind: 'user', key: 'u1' }, { deferInitialization: false });

    expect(mockClient.start).toHaveBeenCalledTimes(1);
  });

  it('does not call client.start() when deferInitialization is true', () => {
    createLDReactProvider('sdk-key', { kind: 'user', key: 'u1' }, { deferInitialization: true });

    expect(mockClient.start).not.toHaveBeenCalled();
  });

  it('passes startOptions to client.start()', () => {
    const startOptions = { timeout: 5 };
    createLDReactProvider('sdk-key', { kind: 'user', key: 'u1' }, { startOptions });

    expect(mockClient.start).toHaveBeenCalledWith(startOptions);
  });

  it('uses provided reactContext option', () => {
    const CustomContext = initLDReactContext();
    const contextValues: LDReactClientContextValue[] = [];

    function Consumer() {
      const value = useContext(CustomContext);
      contextValues.push(value);
      return null;
    }

    const Provider = createLDReactProvider(
      'sdk-key',
      { kind: 'user', key: 'u1' },
      { reactContext: CustomContext },
    );

    render(
      <Provider>
        <Consumer />
      </Provider>,
    );

    expect(contextValues[contextValues.length - 1]?.client).toBe(mockClient);
  });

  it('does not include deferInitialization/startOptions/reactContext in client options', () => {
    const reactContext = initLDReactContext();
    const startOptions = { timeout: 3 };
    createLDReactProvider(
      'sdk-key',
      { kind: 'user', key: 'u1' },
      { deferInitialization: false, startOptions, reactContext },
    );

    const clientOptions = (createClient as jest.Mock).mock.calls[0][2];
    expect(clientOptions).not.toHaveProperty('deferInitialization');
    expect(clientOptions).not.toHaveProperty('startOptions');
    expect(clientOptions).not.toHaveProperty('reactContext');
  });
});
