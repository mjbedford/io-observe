import { Fdc3ContextAdapter, ObservedContextEvent } from '../types/index.js';

/**
 * Stub adapter for real io.Connect / FDC3 integration.
 *
 * TODO: Implement using io.Connect Browser API:
 * - Use io.Connect's context subscription APIs to listen for context updates
 * - Map io.Connect context events to ObservedContextEvent format
 * - Handle connection lifecycle (connect, reconnect, disconnect)
 *
 * Reference: https://docs.interop.io/browser/capabilities/home-app/overview/index.html
 */
export class RealIoConnectAdapter implements Fdc3ContextAdapter {
  async start(onEvent: (evt: ObservedContextEvent) => void): Promise<void> {
    // TODO: Initialize io.Connect connection
    // TODO: Subscribe to all context channels
    // TODO: Map incoming contexts to ObservedContextEvent and call onEvent
    throw new Error('RealIoConnectAdapter not yet implemented. Use MockFdc3Adapter for development.');
  }

  async stop(): Promise<void> {
    // TODO: Unsubscribe from all channels
    // TODO: Clean up connection
    throw new Error('RealIoConnectAdapter not yet implemented.');
  }
}
