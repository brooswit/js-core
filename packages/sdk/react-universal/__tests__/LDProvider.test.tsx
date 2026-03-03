/**
 * @jest-environment jsdom
 */

import React from 'react';
import 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import { LDProvider } from '../src/client/LDProvider';
import type { JSSdk } from '../src/types';

const mockInitialize = jest.fn();
jest.mock('launchdarkly-js-client-sdk', () => ({
  initialize: (...args: unknown[]) => mockInitialize(...args),
}));

describe('LDProvider', () => {
  let container: HTMLDivElement;
  let root: Root;
  const defaultProps = {
    clientSideID: 'test-client-side-id',
    context: { key: 'user-key', kind: 'user' as const },
  };

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    mockInitialize.mockClear();
  });

  afterEach(() => {
    root.unmount();
    document.body.removeChild(container);
  });

  test('when client is not provided, initializes SDK internally', () => {
    const mockClient = { on: jest.fn(), off: jest.fn() };
    mockInitialize.mockReturnValue(mockClient);

    root.render(
      <LDProvider {...defaultProps}>
        <span>child</span>
      </LDProvider>,
    );

    expect(mockInitialize).toHaveBeenCalledWith(
      defaultProps.clientSideID,
      defaultProps.context,
      undefined,
    );
  });

  test('when client is provided, does not call initialize', () => {
    const providedClient = {
      on: jest.fn(),
      off: jest.fn(),
    } as unknown as JSSdk;

    root.render(
      <LDProvider {...defaultProps} client={providedClient}>
        <span>child</span>
      </LDProvider>,
    );

    expect(mockInitialize).not.toHaveBeenCalled();
  });

  test('when client is provided and provider unmounts, does not call close on client', () => {
    const closeSpy = jest.fn();
    const providedClient = {
      on: jest.fn(),
      off: jest.fn(),
      close: closeSpy,
    } as unknown as JSSdk;

    root.render(
      <LDProvider {...defaultProps} client={providedClient}>
        <span>child</span>
      </LDProvider>,
    );

    root.unmount();

    expect(closeSpy).not.toHaveBeenCalled();
  });
});
