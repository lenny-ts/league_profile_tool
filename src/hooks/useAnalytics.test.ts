import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAnalytics } from "./useAnalytics";

describe("useAnalytics", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("clears the abort timeout when heartbeat fetch resolves", async () => {
    let capturedSignal: AbortSignal | undefined;
    const fetchMock = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      capturedSignal = init?.signal ?? undefined;
      return new Response(null, { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    const clearTimeoutSpy = vi.spyOn(globalThis, "clearTimeout");

    const { unmount } = renderHook(() => useAnalytics());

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

    const { unmount } = renderHook(() => useAnalytics());

    await vi.advanceTimersByTimeAsync(2000);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(clearTimeoutSpy).toHaveBeenCalled();

    // Advancing past the 5s timeout should not fire abort() on the already-failed request
    await vi.advanceTimersByTimeAsync(5000);
    expect(capturedSignal?.aborted).toBe(false);

    unmount();
  });
});
