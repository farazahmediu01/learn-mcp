# Step 01 notes: Hello World MCP server

**Live MCP URL:** https://learn-mcp-step-01.faraz-ai.workers.dev/mcp

## What I built

A small remote MCP server for Stockroom, running on Cloudflare Workers. It has two tools:

- `greet`: takes a `name` and returns a friendly greeting.
- `get_time`: takes an optional IANA `timezone` (for example `Asia/Karachi`) and returns the current time. A wrong timezone returns a clear error the model can fix, instead of crashing.

## Choices I made

- **Stateless server.** `createMcpHandler` is created once, but it calls `createServer()` for every request, so each request gets a fresh `McpServer`. Nothing is kept in memory between requests, so any copy of the Worker can answer any request. The test in `test/stateless.test.ts` sends 20 requests at once and checks each one gets its own name back.
- **Zod schemas.** Each tool's input is a `z.object(...)`. Zod checks the input at run time, gives TypeScript the type, and becomes the JSON Schema the model sees.
- **Read-only annotations.** Both tools only read, so they are marked `readOnlyHint: true`.

## How to run it

```bash
cd step-01-hello-world
npm install
npm run dev        # local server at http://localhost:8787/mcp
npm test           # stateless test (Vitest in the Workers runtime)
npm run typecheck  # wrangler types && tsc
npm run deploy     # deploy to Cloudflare
```

## ChatGPT status

My ChatGPT account is on the free plan, which does not show developer mode, so I could not add the server there yet. Instead, `inspector.png` shows the live server answering `greet` in the MCP Inspector over Streamable HTTP, the same protocol ChatGPT uses. I will add `chatgpt.png` if I get a plan that supports custom MCP servers.

To inspect it locally: `npx @modelcontextprotocol/inspector`, choose **Streamable HTTP**, and connect to `http://localhost:8787/mcp`.
