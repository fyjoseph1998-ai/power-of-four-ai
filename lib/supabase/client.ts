
import { createBrowserClient } from "@supabase/ssr";

const requestTimeoutMs = 20_000;

const fetchWithTimeout: typeof fetch = async (input, init) => {
  const controller = new AbortController();
  const requestSignals = [
    init?.signal,
    typeof Request !== "undefined" && input instanceof Request ? input.signal : undefined,
  ].filter((signal): signal is AbortSignal => Boolean(signal));
  const abortListeners: Array<{ signal: AbortSignal; listener: () => void }> = [];
  let timedOut = false;

  for (const signal of requestSignals) {
    if (signal.aborted) {
      controller.abort();
      break;
    }

    const listener = () => controller.abort();
    signal.addEventListener("abort", listener, { once: true });
    abortListeners.push({ signal, listener });
  }

  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, requestTimeoutMs);

  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } catch (error) {
    if (timedOut) {
      throw new Error("Supabase request timed out after 20 seconds.");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
    abortListeners.forEach(({ signal, listener }) => {
      signal.removeEventListener("abort", listener);
    });
  }
};

export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !publishableKey) {
    throw new Error(
      "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY."
    );
  }

  return createBrowserClient(
    url,
    publishableKey,
    { global: { fetch: fetchWithTimeout } }
  );
}
