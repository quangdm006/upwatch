/**
 * Tells `nx serve` that the server is ready. Does nothing outside Nx
 * (NX_READY_SIGNAL_SOCKET is only set by Nx), so it is safe in production.
 */
export async function signalNxReady(server: unknown): Promise<void> {
  if (!process.env['NX_READY_SIGNAL_SOCKET']) return;
  try {
    // Function keeps bundlers from rewriting or bundling the import.
    const load = new Function('s', 'return import(s)') as (
      s: string,
    ) => Promise<{ emitReadySignal(server: unknown): boolean }>;
    (await load('@nx/js/ready-signal')).emitReadySignal(server);
  } catch {
    // @nx/js is not installed (e.g. in a production image).
  }
}
