import path from "node:path";

/**
 * Where the no-database preview keeps its JSON file and uploads. On Vercel only /tmp is writable, and it is
 * wiped whenever the server restarts, so a preview there forgets its data: fine for a look, not for real use.
 */
export const DATA_DIR = process.env.ZIRA_DATA_DIR || (process.env.VERCEL ? "/tmp/zira" : path.join(process.cwd(), ".data"));
