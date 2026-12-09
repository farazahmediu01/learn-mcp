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

Working. I added the server to ChatGPT as a custom MCP server (no authentication) and asked it to call both tools. `chatgpt.png` shows ChatGPT calling `greet("Faraz")` and `get_time("Asia/Karachi")`, and both tools ran successfully. `inspector.png` shows the same server in the MCP Inspector over Streamable HTTP.

To inspect it locally: `npx @modelcontextprotocol/inspector`, choose **Streamable HTTP**, and connect to `http://localhost:8787/mcp`.

# JavaScript & TypeScript – Quick Notes

## 1. JSON Import

```javascript
import ordersData from "./orders.json" with { type: "json" };
```

- `ordersData`: Local variable name; apni marzi ka naam rakh sakte hain.
- `with { type: 'json' }`: Runtime ko batata hai ke imported file JSON hai.
- JSON automatically JavaScript object/array mein parse hota hai.

### Default vs Named Import

```javascript
// Default import
import myOrders from "./orders.json" with { type: "json" };

// Named import
import { pi, name } from "./math.js";
```

- **Default:** Import ke waqt koi bhi local naam rakh sakte hain.
- **Named:** Exported name match hona chahiye.
- JSON modules default export provide karte hain, named exports nahi.

## 2. Python vs JavaScript JSON Loading

**Python:**

```python
import json

with open('orders.json', 'r') as file:
    myOrders = json.load(file)
```

**JavaScript:**

```javascript
import myOrders from "./orders.json" with { type: "json" };
```

- Python: `open()` file access karta hai aur `json.load()` parse karta hai.
- JavaScript: Module import ke waqt JSON automatically parse hota hai.
- `JSON.parse()` JSON string ko JavaScript object mein convert karta hai.

## 3. Type vs Interface

Dono TypeScript mein object structure define karte hain.

```typescript
type Order = {
  id: string;
};

interface Customer {
  id: string;
}
```

| Feature             | Type | Interface |
| ------------------- | ---- | --------- |
| Object structure    | Yes  | Yes       |
| Extend              | `&`  | `extends` |
| Union types         | Yes  | No        |
| Primitive types     | Yes  | No        |
| Declaration merging | No   | Yes       |

**Remember:**

- `type`: Union aur complex type combinations ke liye useful.
- `interface`: Object structures aur extension ke liye useful.
- Dono object structures ke liye almost interchangeable hain.

## 4. Type Compatibility

```typescript
interface Order {
  id: string;
}
```

JSON mein `id` string hai to interface mein bhi string hona chahiye.

- `string` ko `number` mein assign nahi kar sakte.
- TypeScript assigned data ka structure check karta hai.

## 5. Functions in TypeScript

```typescript
function getOrderStatus(orderId: string): Order | undefined {
  return orders.find((order) => order.id === orderId);
}
```

- `orderId: string` = Parameter type.
- `Order | undefined` = Return type.
- `|` = Union type.

## 6. Array.find()

```typescript
orders.find((order) => order.id === orderId);
```

- `find()` matching element search karta hai.
- `order` = Current array element.
- `=>` = Arrow function.
- `===` = Strict equality comparison.
- Pehla matching element return hota hai.
- Match na mile to `undefined`.

### find() vs for...of

```typescript
// find()
const result = orders.find((order) => order.id === orderId);

// for...of
for (const order of orders) {
  if (order.id === orderId) {
    return order;
  }
}
```

Dono same search logic implement kar sakte hain.

## 7. TypeScript Compiler (tsc)

`tsconfig.json` project ki TypeScript compiler configuration define karta hai.

Important options:

- `target`: JavaScript output version.
- `module`: Module system.
- `moduleResolution`: Modules locate karne ka tareeqa.
- `resolveJsonModule`: JSON imports support.
- `strict`: Strict type checking.
- `outDir`: Compiled files ki destination.

Commands:

```bash
tsc
tsc --init
```

Project compile karne ke liye `tsc` use karo.

## 8. Zod Imports

```typescript
// Namespace import
import * as z from "zod/v4";

// Named import
import { z } from "zod";
```

- `import * as z`: Module ke tamam exports ko `z` namespace ke through access karta hai.
- `import { z }`: Sirf named export `z` import karta hai.
- `zod/v4`: Zod v4 ka explicit entry point.
- `zod`: Package ka default entry point.

Zod ka purpose data validation aur schema definition hai.

## 9. NPM Scoped Packages (@)

```json
{
  "dependencies": {
    "@modelcontextprotocol/server": "2.4.0",
    "agents": "0.34.1",
    "zod": "^4.6.7"
  }
}
```

| Package                        | Purpose                                        |
| ------------------------------ | ---------------------------------------------- |
| `@modelcontextprotocol/server` | MCP server aur tools                           |
| `agents`                       | Cloudflare Agents SDK aur MCP request handling |
| `zod`                          | Data validation                                |

**Scoped package:**

`@modelcontextprotocol/server`

- `@modelcontextprotocol` = Scope / Organization.
- `server` = Package name.
- `@` npm naming convention hai, TypeScript syntax nahi.

**Package vs Subpath:**

- `@modelcontextprotocol/server` = Separate scoped package.
- `agents/mcp/server` = `agents` package ka subpath.
- `zod/v4` = `zod` package ka subpath.
