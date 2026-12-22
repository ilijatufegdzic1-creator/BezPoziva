import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchWithTokenRetry } from "@/lib/supabase/retry-fetch";

const answer = (status: number, message: string) => () =>
  Promise.resolve(Response.json({ code: "PGRST303", message }, { status }));
const refused = answer(401, "JWT issued at future");
const saved = answer(201, "ok");

const run = async (...answers: Array<() => Promise<Response>>) => {
  const fetchMock = vi.fn();
  for (const item of answers) fetchMock.mockImplementationOnce(item);
  vi.stubGlobal("fetch", fetchMock);
  const pending = fetchWithTokenRetry("https://db.test/rest/v1/leads", {
    method: "POST",
    body: "{}",
  });
  await vi.runAllTimersAsync();
  return { response: await pending, calls: fetchMock.mock.calls };
};

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("fetchWithTokenRetry", () => {
  it("sends the same write again after a refused token", async () => {
    const { response, calls } = await run(refused, saved);
    expect(response.status).toBe(201);
    expect(calls).toHaveLength(2);
    expect(calls[1]).toEqual(calls[0]);
  });

  it("gives up after the third try and passes the refusal on whole", async () => {
    const { response, calls } = await run(refused, refused, refused);
    expect(calls).toHaveLength(3);
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({
      message: "JWT issued at future",
    });
  });

  it("never repeats any other failure", async () => {
    const expired = await run(answer(401, "JWT expired"));
    expect(expired.calls).toHaveLength(1);
    const broken = await run(answer(500, "boom"));
    expect(broken.calls).toHaveLength(1);
    expect(await broken.response.json()).toMatchObject({ message: "boom" });
  });
});
