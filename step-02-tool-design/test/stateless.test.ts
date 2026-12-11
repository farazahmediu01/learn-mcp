import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

/** Send one tools/call request to our Worker's /mcp endpoint. */
async function callTool(name: string, args: Record<string, unknown>, id = 1) {
  const response = await exports.default.fetch("http://localhost/mcp", {
    method: "POST",
    headers: {
      host: "localhost",
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      "mcp-protocol-version": "2025-11-25",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id,
      method: "tools/call",
      params: { name, arguments: args },
    }),
  });
  expect(response.status).toBe(200);
  // The reply may be plain JSON or a server-sent event ("data: {...}").
  const raw = await response.text();
  const json = raw.trimStart().startsWith("{")
    ? raw
    : raw.split("\n").find((line) => line.startsWith("data:"))!.slice(5);
  return JSON.parse(json).result;
}

describe("notes tools (stored in KV, so every request sees them)", () => {
  it("creates, lists, reads and deletes a note across separate requests", async () => {
    const created = await callTool("create_note", {
      title: "Karachi Foods call",
      body: "Called Ali, wants a price list on Friday",
    });
    const id = created.structuredContent.id as string;

    const listed = await callTool("list_notes", {});
    expect(listed.structuredContent.notes.map((n: { id: string }) => n.id)).toContain(id);

    const got = await callTool("get_note", { id });
    expect(got.structuredContent.body).toContain("price list");

    const deleted = await callTool("delete_note", { id });
    expect(deleted.structuredContent.deleted).toBe(true);

    const missing = await callTool("get_note", { id });
    expect(missing.isError).toBe(true);
    expect(missing.content[0].text).toContain("list_notes");
  });

  it("saves 10 notes at the same time without losing any", { timeout: 30_000 }, async () => {
    const results = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        callTool("create_note", { title: `note ${i}`, body: `body ${i}` }, i + 1),
      ),
    );
    const ids = results.map((r) => r.structuredContent.id as string);
    expect(new Set(ids).size).toBe(10);
  });
});
