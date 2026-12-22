/** Waits before the second and the third try. */
export const REFUSED_TOKEN_DELAYS_MS = [300, 1200];

const isRefusedNewToken = async (response: Response) => {
  if (response.status !== 401) return false;
  const body = (await response
    .clone()
    .json()
    .catch(() => null)) as { message?: string } | null;
  return /JWT issued at future/i.test(body?.message ?? "");
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * `fetch` for the database client. PostgREST before 14.18 now and then
 * refuses a good request with "JWT issued at future". It does so before
 * running anything, so sending it again is safe for writes too. Every other
 * answer is passed on as it came; supabase-js itself repeats reads that fail
 * on the network.
 */
export const fetchWithTokenRetry: typeof fetch = async (input, init) => {
  for (const delay of REFUSED_TOKEN_DELAYS_MS) {
    const response = await fetch(input, init);
    if (!(await isRefusedNewToken(response))) return response;
    await wait(delay);
  }
  return fetch(input, init);
};
