/**
 * The port the server listens on when nothing else says otherwise.
 *
 * It is not 8799: that is the original app's port, and this fork is meant to be installed beside it on the same
 * machine. 18799 is the first of the desktop app's own ports (`electron/desktop-ports.mjs`), so a server started by
 * hand, by a harness or by the desktop app all land on the same number and none of them can take the other app's.
 *
 * `electron/environment-switch.mjs` holds the same number for the desktop side; `server/default-port.test.ts` fails
 * if the two drift apart.
 */
export const DEFAULT_SERVER_PORT = 18799;
