import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAnalytics } from "./useAnalytics";
import { ANALYTICS_ID_KEY } from "../storageKeys";

const HEARTBEAT_URL = "https://analytics.example.test/heartbeat";

describe("useAnalytics", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubEnv("VITE_ANALYTICS_HEARTBEAT_URL", HEARTBEAT_URL);
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it.each([undefined, "http://analytics.example.test/heartbeat", "invalid"])(
    "does not send heartbeats or create an ID with endpoint %s",
    async (url) => {
      vi.stubEnv("VITE_ANALYTICS_HEARTBEAT_URL", url);
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);
      renderHook(useAnalytics);
      await vi.advanceTimersByTimeAsync(240_000);
      expect(fetchMock).not.toHaveBeenCalled();
      expect(localStorage.getItem(ANALYTICS_ID_KEY)).toBeNull();
    }
  );

  it("starts automatically and aborts a pending request on unmount", async () => {
    const fetchMock = vi.fn((_url: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("Aborted")));
      })
    );
    vi.stubGlobal("fetch", fetchMock);
    const { unmount } = renderHook(useAnalytics);
    await vi.advanceTimersByTimeAsync(2000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(HEARTBEAT_URL);
    const request = fetchMock.mock.calls[0]?.[1];
    expect(JSON.parse(String(request?.body))).toEqual({ userId: localStorage.getItem(ANALYTICS_ID_KEY) });

    unmount();
    expect(request?.signal?.aborted).toBe(true);
    await vi.advanceTimersByTimeAsync(240_000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("clears the abort timeout when heartbeat fetch resolves", async () => {
    let capturedSignal: AbortSignal | undefined;
    const fetchMock = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      capturedSignal = init?.signal ?? undefined;
      return new Response(null, { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    const clearTimeoutSpy = vi.spyOn(globalThis, "clearTimeout");

    const { unmount } = renderHook(useAnalytics);

    await vi.advanceTimersByTimeAsync(2000);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(clearTimeoutSpy).toHaveBeenCalled();

    // Advancing past the 5s timeout should not abort the completed request
    await vi.advanceTimersByTimeAsync(5000);
    expect(capturedSignal?.aborted).toBe(false);

    unmount();
  });

  it("clears the abort timeout when heartbeat fetch rejects", async () => {
    let capturedSignal: AbortSignal | undefined;
    const fetchMock = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      capturedSignal = init?.signal ?? undefined;
      throw new Error("Network failure");
    });
    vi.stubGlobal("fetch", fetchMock);
    const clearTimeoutSpy = vi.spyOn(globalThis, "clearTimeout");

    const { unmount } = renderHook(useAnalytics);

    await vi.advanceTimersByTimeAsync(2000);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(clearTimeoutSpy).toHaveBeenCalled();

    // Advancing past the 5s timeout should not fire abort() on the already-failed request
    await vi.advanceTimersByTimeAsync(5000);
    expect(capturedSignal?.aborted).toBe(false);

    unmount();
  });

  it("aborts a pending heartbeat after five seconds", async () => {
    let capturedSignal: AbortSignal | undefined;
    const fetchMock = vi.fn((_url: RequestInfo | URL, init?: RequestInit) => {
      capturedSignal = init?.signal ?? undefined;
      return new Promise<Response>((_resolve, reject) => {
        capturedSignal?.addEventListener("abort", () => reject(new Error("Aborted")));
      });
    });
    vi.stubGlobal("fetch", fetchMock);
    const { unmount } = renderHook(useAnalytics);

    await vi.advanceTimersByTimeAsync(2000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(4999);
    expect(capturedSignal?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(capturedSignal?.aborted).toBe(true);

    unmount();
  });
});
