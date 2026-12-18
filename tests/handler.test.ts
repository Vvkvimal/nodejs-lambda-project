import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createHandler } from "../src/handler.js";
import type { ItemRecord, ItemStore } from "../src/lib/store.js";

function createInMemoryStore(): ItemStore {
  const db = new Map<string, ItemRecord>();
  const cache = new Map<string, ItemRecord>();

  return {
    async getItem(id: string) {
      const cached = cache.get(id);
      if (cached) {
        return { item: cached, cacheHit: true };
      }

      const item = db.get(id) ?? null;
      if (item) {
        cache.set(id, item);
      }
      return { item, cacheHit: false };
    },
    async saveItem(item: ItemRecord) {
      db.set(item.id, item);
    },
  };
}

describe("Lambda handler", () => {
  it("returns default greeting when no name is provided", async () => {
    const handler = createHandler(createInMemoryStore());
    const res = await handler({}, { awsRequestId: "req-1" });
    assert.equal(res.statusCode, 200);

    const body = JSON.parse(res.body ?? "{}") as Record<string, unknown>;
    assert.equal(body.message, "Hello, world!");
    assert.equal(body.environment, "local");
    assert.equal(body.requestId, "req-1");
  });

  it("reads name from queryStringParameters", async () => {
    const handler = createHandler(createInMemoryStore());
    const res = await handler(
      { queryStringParameters: { name: "Alice" } },
      { awsRequestId: "req-2" }
    );
    assert.equal(res.statusCode, 200);

    const body = JSON.parse(res.body ?? "{}") as Record<string, unknown>;
    assert.equal(body.message, "Hello, Alice!");
  });

  it("reads name from JSON body", async () => {
    const handler = createHandler(createInMemoryStore());
    const res = await handler(
      { body: JSON.stringify({ name: "Bob" }) },
      { awsRequestId: "req-3" }
    );
    assert.equal(res.statusCode, 200);

    const body = JSON.parse(res.body ?? "{}") as Record<string, unknown>;
    assert.equal(body.message, "Hello, Bob!");
  });

  it("returns 400 for invalid JSON body", async () => {
    const handler = createHandler(createInMemoryStore());
    const res = await handler(
      { body: "{invalid-json" },
      { awsRequestId: "req-4" }
    );
    assert.equal(res.statusCode, 400);

    const body = JSON.parse(res.body ?? "{}") as Record<string, unknown>;
    assert.equal(body.error, "Invalid JSON in request body");
  });

  it("saves an item via POST /items and reads it with cache-aside on GET /items/{id}", async () => {
    const handler = createHandler(createInMemoryStore());

    const createRes = await handler(
      {
        rawPath: "/items",
        requestContext: { http: { method: "POST" } } as never,
        body: JSON.stringify({ id: "item-1", name: "Widget" }),
      },
      { awsRequestId: "req-5" }
    );
    assert.equal(createRes.statusCode, 201);

    const firstGet = await handler(
      {
        rawPath: "/items/item-1",
        pathParameters: { id: "item-1" },
        requestContext: { http: { method: "GET" } } as never,
      },
      { awsRequestId: "req-6" }
    );
    assert.equal(firstGet.statusCode, 200);
    const firstBody = JSON.parse(firstGet.body ?? "{}") as Record<string, unknown>;
    assert.equal(firstBody.cacheHit, false);

    const secondGet = await handler(
      {
        rawPath: "/items/item-1",
        pathParameters: { id: "item-1" },
        requestContext: { http: { method: "GET" } } as never,
      },
      { awsRequestId: "req-7" }
    );
    assert.equal(secondGet.statusCode, 200);
    const secondBody = JSON.parse(secondGet.body ?? "{}") as Record<string, unknown>;
    assert.equal(secondBody.cacheHit, true);
  });

  it("returns 404 when item is not found", async () => {
    const handler = createHandler(createInMemoryStore());
    const res = await handler(
      {
        rawPath: "/items/missing",
        pathParameters: { id: "missing" },
        requestContext: { http: { method: "GET" } } as never,
      },
      { awsRequestId: "req-8" }
    );
    assert.equal(res.statusCode, 404);
  });
});
