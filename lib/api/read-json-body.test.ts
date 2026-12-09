import { describe, expect, it } from "vitest";
import { PayloadTooLargeError, readJsonBody } from "@/lib/api/read-json-body";

function post(body: string) {
  return new Request("http://localhost/api/test", { method: "POST", body });
}

describe("readJsonBody", () => {
  it("parses JSON objects", async () => {
    await expect(readJsonBody(post('{"cv":{"name":"Ana"}}'))).resolves.toEqual({
      cv: { name: "Ana" },
    });
  });

  it("returns null for invalid JSON or non-object payloads", async () => {
    await expect(readJsonBody(post("{not json"))).resolves.toBeNull();
    await expect(readJsonBody(post("[1,2]"))).resolves.toBeNull();
    await expect(readJsonBody(post('"text"'))).resolves.toBeNull();
  });

  it("rejects payloads above the size limit", async () => {
    const body = JSON.stringify({ rawText: "a".repeat(200) });

    await expect(readJsonBody(post(body), 100)).rejects.toBeInstanceOf(
      PayloadTooLargeError,
    );
  });
});
