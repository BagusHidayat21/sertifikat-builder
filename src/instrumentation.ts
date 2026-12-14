import { assertServerEnvOnStartup } from "@/lib/env";

/**
 * Next.js server bootstrap hook. Runs once when a Node.js server instance starts and validates
 * required environment variables before serving traffic.
 */
export function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    assertServerEnvOnStartup();
  }
}
