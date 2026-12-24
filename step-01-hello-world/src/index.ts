import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";

/**
 * The factory. createMcpHandler calls this once for EVERY request, so each
 * request gets its own brand-new McpServer. Nothing is shared between
 * requests, which is what "stateless" means.
 */
export function createServer(): McpServer {
  const server = new McpServer({ name: "learn-mcp-step-01", version: "0.1.0" });

  // Tool 1: greet
  server.registerTool(
    "greet",
    {
      title: "Greet someone",
      description:
        "Return a friendly greeting for a person. Use this when the user asks you to greet or say hello to someone by name.",
      inputSchema: z.object({
        name: z
          .string()
          .trim()
          .min(1)
          .max(100)
          .describe('The name of the person to greet, e.g. "Faraz"'),
      }),
      outputSchema: z.object({
        greeting: z.string(),
        name: z.string(),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ name }) => ({
      content: [
        {
          type: "text",
          text: `Hello, ${name}! Welcome to Stockroom's first MCP server.`,
        },
      ],
      structuredContent: {
        // ✅ content ke bahar, barabar mein
        greeting: `Hello, ${name}! Welcome to Stockroom's first MCP server.`,
        name,
      },
    }),
  );

  // Tool 2: get_time
  server.registerTool(
    "get_time",
    {
      title: "Get the current time",
      description:
        'Return the current date and time. Pass an IANA timezone such as "Asia/Karachi" to get local time; without one, UTC is used.',
      inputSchema: z.object({
        timezone: z
          .string()
          .optional()
          .describe(
            'IANA timezone name, e.g. "Asia/Karachi" or "Europe/London". Defaults to UTC.',
          ),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ timezone }) => {
      const zone = timezone ?? "UTC";
      try {
        const formatted = new Intl.DateTimeFormat("en-GB", {
          dateStyle: "full",
          timeStyle: "long",
          timeZone: zone,
        }).format(new Date());
        return {
          content: [
            { type: "text", text: `Current time in ${zone}: ${formatted}` },
          ],
        };
      } catch {
        // A bad timezone is a recoverable error: tell the model what went wrong
        // so it can retry with a valid name, instead of crashing the request.
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: `"${zone}" is not a valid IANA timezone. Try a name like "Asia/Karachi" or "America/New_York".`,
            },
          ],
        };
      }
    },
  );

  return server;
}

// The handler is created ONCE, when the Worker starts. It serves /mcp and
// calls createServer for each request.
const handler = createMcpHandler(createServer);

export default {
  fetch(request, env, ctx) {
    return handler(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;
