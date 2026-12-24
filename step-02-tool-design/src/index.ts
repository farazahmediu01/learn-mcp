import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";

/** What we store in KV for one note (one key per note: "note:<id>"). */
type Note = {
  id: string;
  title: string;
  body: string;
  createdAt: string;
};

const NOTE_PREFIX = "note:";

// Reusable pieces of the schema, so every tool describes an id the same way.
const noteId = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .describe('The note id, as returned by list_notes or create_note, e.g. "a1b2c3d4"');

/** A small helper: every tool returns short text AND machine-readable data. */
function ok<T extends Record<string, unknown>>(text: string, data: T) {
  return { content: [{ type: "text" as const, text }], structuredContent: data };
}

/** A recoverable error: tells the model what went wrong AND what to try next. */
function fail(text: string) {
  return { isError: true, content: [{ type: "text" as const, text }] };
}

/**
 * The factory. We call it once for EVERY request, so each request gets its own
 * brand-new McpServer. Nothing is kept in memory between requests: the notes
 * live in KV (`notes`), which every copy of the Worker can reach.
 */
export function createServer(notes: KVNamespace): McpServer {
  const server = new McpServer({ name: "learn-mcp-step-02", version: "0.2.0" });

  // Tool 1: list_notes (read only; returns short summaries, not full text)
  server.registerTool(
    "list_notes",
    {
      title: "List notes",
      description:
        "List the saved Stockroom account notes (id, title and date only, newest first). Use this first when the user asks what notes, customer calls or follow-ups are saved, or wants to find one. Use get_note to read a note's full text.",
      inputSchema: z.object({}),
      outputSchema: z.object({
        notes: z.array(
          z.object({ id: z.string(), title: z.string(), createdAt: z.string() }),
        ),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async () => {
      const { keys } = await notes.list({ prefix: NOTE_PREFIX, limit: 100 });
      
      const all = await Promise.all(
        keys.map((k) => notes.get<Note>(k.name, "json")),
      );
      
      const summaries = all
        .filter((n): n is Note => n !== null)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map(({ id, title, createdAt }) => ({ id, title, createdAt }));

        const text = summaries.length
        ? summaries.map((n) => `${n.id}: ${n.title}`).join("\n")
        : "No notes yet. Use create_note to add one.";
      return ok(text, { notes: summaries });
    },
  );

  // Tool 2: get_note (read only)
  server.registerTool(
    "get_note",
    {
      title: "Get a note",
      description:
        "Read the full text of one note by its id. Use list_notes first if you do not know the id.",
      inputSchema: z.object({ id: noteId }),
      outputSchema: z.object({
        id: z.string(),
        title: z.string(),
        body: z.string(),
        createdAt: z.string(),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ id }) => {
      const note = await notes.get<Note>(NOTE_PREFIX + id, "json");
      if (!note) {
        return fail(
          `No note has the id "${id}". Call list_notes to see the ids that exist.`,
        );
      }
      return ok(`${note.title}\n\n${note.body}`, note);
    },
  );

  // Tool 3: create_note (writes data, but never deletes anything)
  server.registerTool(
    "create_note",
    {
      title: "Create a note",
      description:
        'Save a new Stockroom account note about a customer or sales call, for example "Called Ali at Karachi Foods, wants a price list on Friday". Use this whenever the user says to note down, save or remember a customer call, follow-up or promise, even if they only say "remember this". It saves to the Stockroom notes list, not to general chat memory. Returns the new note\'s id.',
      inputSchema: z.object({
        title: z
          .string()
          .trim()
          .min(1)
          .max(100)
          .describe("Short title, e.g. \"Karachi Foods call\""),
        body: z
          .string()
          .trim()
          .min(1)
          .max(2000)
          .describe("The note text, up to 2000 characters"),
      }),
      outputSchema: z.object({ id: z.string(), title: z.string() }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async ({ title, body }) => {
      const note: Note = {
        id: crypto.randomUUID().slice(0, 8),
        title,
        body,
        createdAt: new Date().toISOString(),
      };
      await notes.put(NOTE_PREFIX + note.id, JSON.stringify(note));
      return ok(`Saved note "${note.title}" with id ${note.id}.`, {
        id: note.id,
        title: note.title,
      });
    },
  );

  // Tool 4: delete_note (destructive: the host should ask before running it)
  server.registerTool(
    "delete_note",
    {
      title: "Delete a note",
      description:
        "Permanently delete one note by its id. This cannot be undone. Only use it when the user clearly asks to delete that note; use list_notes first if you do not know the id.",
      inputSchema: z.object({ id: noteId }),
      outputSchema: z.object({ id: z.string(), deleted: z.boolean() }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ id }) => {
      const key = NOTE_PREFIX + id;
      const existing = await notes.get(key);
      if (existing === null) {
        return fail(
          `No note has the id "${id}", so nothing was deleted. Call list_notes to see the ids that exist.`,
        );
      }
      await notes.delete(key);
      return ok(`Deleted note ${id}.`, { id, deleted: true });
    },
  );

  return server;
}

export default {
  fetch(request, env, ctx) {
    // We build the handler per request so the factory can reach this
    // request's `env.NOTES` (the KV binding).
    const handler = createMcpHandler(() => createServer(env.NOTES));
    return handler(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;
