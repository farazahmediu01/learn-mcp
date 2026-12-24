import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

/** Send one JSON-RPC request to our Worker's /mcp endpoint and return its result. */
async function rpc(method: string, params: Record<string, unknown>, id = 1) {
  const response = await exports.default!.fetch("http://localhost/mcp", {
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
      method,
      params,
    }),
  });
  expect(response.status).toBe(200);
  // The reply may be plain JSON or a server-sent event ("data: {...}").
  const raw = await response.text();
  const json = raw.trimStart().startsWith("{")
    ? raw
    : raw.split("\n").find((line) => line.startsWith("data:"))!.slice(5);
  return JSON.parse(json);
}

/** Send one tools/call request to our Worker's /mcp endpoint. */
async function callTool(name: string, args: Record<string, unknown>, id = 1) {
  return (await rpc("tools/call", { name, arguments: args }, id)).result;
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

describe("notes as resources and one prompt", () => {
  it("lists a note as note://<id> and reads its text back", async () => {
    const created = await callTool("create_note", {
      title: "Resource test",
      body: "Wants a quote by Monday",
    });
    const id = created.structuredContent.id as string;

    const listed = (await rpc("resources/list", {})).result;
    expect(listed.resources.map((r: { uri: string }) => r.uri)).toContain(`note://${id}`);

    const read = (await rpc("resources/read", { uri: `note://${id}` })).result;
    expect(read.contents[0].text).toContain("quote by Monday");

    await callTool("delete_note", { id });
    const gone = await rpc("resources/read", { uri: `note://${id}` });
    expect(gone.error).toBeDefined();
  });

  it("returns summarize_notes messages with the tag filled in", async () => {
    const result = (await rpc("prompts/get", {
      name: "summarize_notes",
      arguments: { tag: "Karachi Foods" },
    })).result;
    expect(result.messages[0].content.text).toContain("Karachi Foods");
    expect(result.messages[0].content.text).toContain("list_notes");
  });
});
