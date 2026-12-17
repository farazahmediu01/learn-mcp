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

## Lessons learned

**What I explored:** how a model picks a tool, how input and output schemas work, why a Worker cannot keep notes in memory, and how Workers KV and bindings fit in.

**What I understood, in my own words:**

- **A tool description is a sign board for the model.** The model chooses a tool from its name, description and schema. A vague description makes it pick the wrong tool, or another tool entirely (ChatGPT Memory took "remember this" until my description said "Stockroom account note").
- **The schema is a guard at the door.** If the model sends wrong input, the SDK rejects it with an error before my function runs, like a FastAPI 422. A loose schema is what lets bad data into KV.
- **Why KV and not a variable.** Cloudflare can run many copies of the Worker, and each copy has its own memory. KV lives outside the Worker, and a binding (`env.NOTES`) is the connection to it. Each request gets a fresh `McpServer` but the same KV.
- **KV is eventually consistent.** A new note can take up to about a minute to show in another region. Fine for notes, not for something like a balance.
- **`content` vs `structuredContent`.** `content` is the short text the model (and the user in chat) reads. `structuredContent`, matching the `outputSchema`, is for programs such as widgets.
- **Annotations are hints, not locks.** `destructiveHint` lets the host ask a person before deleting, but a host may skip it, so the server must stay careful too.
- **Prompt injection.** Note text written by an outsider is data, not an instruction. Return it as data and keep delete behind a confirmation.
- **API vs MCP.** An API has docs for a developer who writes code once. MCP is read by the model at run time, which discovers the tools itself, decides which to call, and works through one standard connector. MCP often sits on top of an API.

**Mistakes and surprises:**

- I set `compatibility_date` newer than my local Wrangler runtime knew (2026-12-09 vs 2026-12-06), so tests would not start.
- Answering "yes" to "connect to remote" made `npm test` use the real KV namespace. I changed the config to use a local copy.
- Wrangler added a second binding with the name I typed. The code only reads `NOTES`, so I kept one binding.
- Passing the first merge from upstream was easy: only `.gitignore` conflicted, and I kept both sides.

**What I would do next time:** write the description and name in the user's own words first, test in a second client (not only Claude), and keep tests on local KV.
