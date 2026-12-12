import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

/**
 * A DELIBERATELY BAD tool, kept only to compare with the good version in
 * index.ts. It is never registered, so it does not run on the live server.
 *
 * What is wrong with it:
 * - Name "notes": a noun, not what the tool does, and it does everything.
 * - No description: the model has nothing to choose it by.
 * - One loose `data` string: the model must guess the format.
 * - `action` is any string, so "remove", "DELETE", "del" all get through.
 * - No annotations: the host cannot tell that it can delete data.
 * - Errors are a bare string with no hint, and the result is not an error.
 */
export function registerBadNotesTool(server: McpServer, notes: KVNamespace) {
  server.registerTool(
    "notes",
    {
      inputSchema: z.object({
        action: z.string(),
        data: z.string(),
      }),
    },
    async ({ action, data }) => {
      if (action === "get") {
        return { content: [{ type: "text", text: (await notes.get(data)) ?? "ERR_404" }] };
      }
      if (action === "delete") {
        await notes.delete(data);
        return { content: [{ type: "text", text: "ok" }] };
      }
      await notes.put(data, data);
      return { content: [{ type: "text", text: "ok" }] };
    },
  );
}
