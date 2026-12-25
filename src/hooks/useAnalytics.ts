import { useEffect } from "react";
import { ANALYTICS_ID_KEY } from "../storageKeys";

function getAnalyticsHeartbeatUrl(): URL | undefined {
  const configuredUrl = import.meta.env.VITE_ANALYTICS_HEARTBEAT_URL;
  if (!configuredUrl) return;

  try {
    const url = new URL(configuredUrl);
    if (url.protocol === "https:") return url;
  } catch {
    // An invalid build setting leaves analytics unavailable.
  }
}

export function useAnalytics() {
  useEffect(() => {
    const heartbeatUrl = getAnalyticsHeartbeatUrl();
    if (!heartbeatUrl) return;

    let userId = localStorage.getItem(ANALYTICS_ID_KEY);
    if (!userId) {
      userId = crypto.randomUUID();
      localStorage.setItem(ANALYTICS_ID_KEY, userId);
    }

    let pending: AbortController | undefined;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const sendHeartbeat = async () => {
      if (pending) return;
      const controller = new AbortController();
      pending = controller;
      timeoutId = setTimeout(() => controller.abort(), 5000);

      try {
        await fetch(heartbeatUrl.href, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ userId }),
          signal: controller.signal
        });
      } catch (err) {
        if (!controller.signal.aborted) console.debug("Analytics heartbeat failed:", err);
      } finally {
        clearTimeout(timeoutId);
        pending = undefined;
      }
    };

    // Delay the initial heartbeat to prioritize app startup
    const initialDelay = setTimeout(sendHeartbeat, 2000);

    // Send heartbeat every 2 minutes (120,000 ms)
    const interval = setInterval(sendHeartbeat, 120 * 1000);

    return () => {
      clearTimeout(initialDelay);
      clearInterval(interval);
      clearTimeout(timeoutId);
      pending?.abort();
    };
  }, []);
}
