import { describe, expect, it } from "vitest";
import { checkRateLimit, clientIpFromHeaders } from "./rate-limit";

describe("checkRateLimit", () => {
  it("allows up to limit and blocks subsequent calls with retryAfterSec", () => {
    const key = `test-block-${Date.now()}`;
    expect(checkRateLimit(key, 2, 10_000, 1000)).toEqual({ ok: true, retryAfterSec: 0 });
    expect(checkRateLimit(key, 2, 10_000, 2000)).toEqual({ ok: true, retryAfterSec: 0 });

    const blocked = checkRateLimit(key, 2, 10_000, 3000);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSec).toBe(8);
  });

  it("allows requests again once the window expires", () => {
    const key = `test-expire-${Date.now()}`;
    expect(checkRateLimit(key, 1, 5_000, 1000).ok).toBe(true);
    expect(checkRateLimit(key, 1, 5_000, 3000).ok).toBe(false);
    expect(checkRateLimit(key, 1, 5_000, 6001).ok).toBe(true);
  });
});

describe("clientIpFromHeaders", () => {
  it("prefers first x-forwarded-for address, then x-real-ip, then unknown", () => {
    expect(
      clientIpFromHeaders(new Headers({ "x-forwarded-for": "203.0.113.10, 10.0.0.1" })),
    ).toBe("203.0.113.10");
    expect(clientIpFromHeaders(new Headers({ "x-real-ip": "198.51.100.7" }))).toBe("198.51.100.7");
    expect(clientIpFromHeaders(new Headers())).toBe("unknown");
  });
});
