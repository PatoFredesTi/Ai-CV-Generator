import { describe, expect, it } from "vitest";
import { checkRateLimit, getClientIdentifier, rateLimitRequest } from "@/lib/rate-limit";

describe("rate limit", () => {
  it("blocks requests above the bucket limit and keeps buckets independent", async () => {
    const ip = "10.0.0.1";

    for (let index = 0; index < 5; index += 1) {
      expect((await checkRateLimit("generate-cv", ip)).success).toBe(true);
    }

    expect((await checkRateLimit("generate-cv", ip)).success).toBe(false);
    expect((await checkRateLimit("analyze-job", ip)).success).toBe(true);
    expect((await checkRateLimit("generate-cv", "10.0.0.2")).success).toBe(true);
  });

  it("returns a 429 response with Retry-After once the limit is reached", async () => {
    const request = () =>
      new Request("http://localhost/api/analyze-job", {
        method: "POST",
        headers: { "x-forwarded-for": "10.0.0.3, 172.16.0.1" },
      });

    for (let index = 0; index < 10; index += 1) {
      expect(await rateLimitRequest(request(), "analyze-job")).toBeNull();
    }

    const response = await rateLimitRequest(request(), "analyze-job");
    expect(response?.status).toBe(429);
    expect(Number(response?.headers.get("Retry-After"))).toBeGreaterThan(0);
  });

  it("uses the first forwarded IP as identifier", () => {
    expect(
      getClientIdentifier(new Headers({ "x-forwarded-for": "1.2.3.4, 5.6.7.8" })),
    ).toBe("1.2.3.4");
    expect(getClientIdentifier(new Headers())).toBe("local");
  });
});
