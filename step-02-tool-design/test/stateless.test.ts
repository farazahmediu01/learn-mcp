import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

/** Send one tools/call request for `greet` to our Worker's /mcp endpoint. */
async function callGreet(name: string, id: number): Promise<string> {
  const response = await exports.default.fetch("http://localhost/mcp", {
    method: "POST",
    headers: {
      // The handler checks the Host header (DNS-rebinding protection), and the
      // test runtime does not add one by itself, so we set it here.
      host: "localhost",
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      "mcp-protocol-version": "2025-11-25",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id,
      method: "tools/call",
      params: { name: "greet", arguments: { name } },
    }),
  });
  expect(response.status).toBe(200);
  // The reply may be plain JSON or a server-sent event ("data: {...}").
  const raw = await response.text();
  const json = raw.trimStart().startsWith("{")
    ? raw
    : raw.split("\n").find((line) => line.startsWith("data:"))!.slice(5);
  return JSON.parse(json).result.content[0].text as string;
}

describe("greet is stateless", () => {
  it("answers 20 concurrent requests, each with its own name", { timeout: 30_000 }, async () => {
    const names = Array.from({ length: 20 }, (_, i) => `user-${i}`);
    const replies = await Promise.all(names.map((name, i) => callGreet(name, i + 1)));
    replies.forEach((reply, i) => {
      expect(reply).toContain(`Hello, ${names[i]}!`);
    });
  });
});
