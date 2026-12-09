"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";

interface TurnstileApi {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      theme?: "light" | "dark" | "auto";
      size?: "normal" | "compact" | "flexible";
      callback: (token: string) => void;
      "expired-callback"?: () => void;
      "error-callback"?: () => void;
    },
  ) => string;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

interface TurnstileWidgetProps {
  siteKey: string;
  onToken: (token: string | null) => void;
}

/**
 * Cloudflare Turnstile, explicit render. Tokens expire, so the parent keeps the
 * token in state and the server verifies it again on submit.
 */
export function TurnstileWidget({ siteKey, onToken }: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let intervalId: number | undefined;
    let timeoutId: number | undefined;

    const render = (): boolean => {
      if (cancelled) return true;
      if (!containerRef.current || !window.turnstile) return false;

      widgetIdRef.current = window.turnstile.render(containerRef.current, {
        sitekey: siteKey,
        theme: "light",
        size: "normal",
        callback: (token) => {
          setFailed(false);
          onToken(token);
        },
        "expired-callback": () => onToken(null),
        "error-callback": () => {
          setFailed(true);
          onToken(null);
        },
      });
      return true;
    };

    if (!render()) {
      intervalId = window.setInterval(() => {
        if (render() && intervalId !== undefined) window.clearInterval(intervalId);
      }, 250);
      timeoutId = window.setTimeout(() => {
        if (intervalId !== undefined) window.clearInterval(intervalId);
        if (!cancelled) setFailed(true);
      }, 12_000);
    }

    return () => {
      cancelled = true;
      if (intervalId !== undefined) window.clearInterval(intervalId);
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [siteKey, onToken]);

  return (
    <div className="space-y-2">
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
      />
      <div ref={containerRef} />
      {failed ? (
        <p className="field-error" role="alert">
          The bot check couldn&apos;t load. Refresh the page, or disable content blockers
          for this site and try again.
        </p>
      ) : null}
    </div>
  );
}
