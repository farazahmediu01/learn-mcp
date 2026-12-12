# Step 02 notes: Designing good tools

**Live MCP URL:** https://learn-mcp-step-02.faraz-ai.workers.dev/mcp

## What I built

The step 1 server, rebuilt as a notes toolset for Stockroom's sales reps. Notes are stored in Workers KV (binding `NOTES`), not in the Worker's memory.

- `list_notes`: id, title and date of every note, newest first. Read only.
- `get_note`: the full text of one note by id. Read only.
- `create_note`: saves a new note and returns its id.
- `delete_note`: deletes one note by id. Marked `destructiveHint: true`.

## Choices I made

- **KV, not memory.** Cloudflare can run many copies of the Worker. A note kept in one copy's memory would be missing in another, so notes live in KV, which every copy reads.
- **Tight schemas.** Titles are 1 to 100 characters, bodies 1 to 2000, ids 1 to 40. Bad input is stopped before my code runs.
- **Structured output plus text.** Each tool returns `structuredContent` (with an output schema) and a short text summary.
- **Recoverable errors.** A missing note returns `isError: true` and says to call `list_notes`, instead of throwing.
- **Annotations.** Read tools are `readOnlyHint`, `delete_note` is `destructiveHint`, and none of them are `openWorldHint`.

## Bad design vs good design

`src/bad-design-example.ts` has a deliberately bad `notes` tool (not registered). The good version gets called correctly more often because:

| | Bad `notes` | Good tools |
| --- | --- | --- |
| Name | One vague noun | Four verbs: `list_notes`, `get_note`, `create_note`, `delete_note` |
| Description | None | Says what it does, when to use it, and which tool to use instead |
| Input | `action: string`, `data: string` | One clear, limited field per input |
| Safety | No annotations, so the host cannot tell it can delete | `destructiveHint` on delete only |
| Errors | `ERR_404` as normal text | Error that names the next step |

## What I saw when I tested it

In ChatGPT, "remember this" went to ChatGPT's own Memory, not to my server, because my first description only said "remember or save something". I made the descriptions say "Stockroom account note" and "not general chat memory". After that, "save this in Stockroom notes" called `create_note`, and list, get, delete and the missing-note case (`Lahore Mart`) all picked the right tool.

## How to run it

```bash
cd step-02-tool-design
npm install
npx wrangler kv namespace create learn-mcp-step-02-notes   # once, paste the id into wrangler.jsonc
npm run dev
npm test
npm run typecheck
npm run deploy
```
