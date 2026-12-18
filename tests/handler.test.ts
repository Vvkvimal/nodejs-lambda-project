import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { handler } from "../src/handler.js";

describe("Lambda handler", () => {
  it("returns default greeting when no name is provided", async () => {
    const res = await handler({}, { awsRequestId: "req-1" });
    assert.equal(res.statusCode, 200);

    const body = JSON.parse(res.body ?? "{}") as Record<string, unknown>;
    assert.equal(body.message, "Hello, world!");
    assert.equal(body.environment, "local");
    assert.equal(body.requestId, "req-1");
  });

  it("reads name from queryStringParameters", async () => {
    const res = await handler(
      { queryStringParameters: { name: "Alice" } },
      { awsRequestId: "req-2" }
    );
    assert.equal(res.statusCode, 200);

    const body = JSON.parse(res.body ?? "{}") as Record<string, unknown>;
    assert.equal(body.message, "Hello, Alice!");
  });

  it("reads name from JSON body", async () => {
    const res = await handler(
      { body: JSON.stringify({ name: "Bob" }) },
      { awsRequestId: "req-3" }
    );
    assert.equal(res.statusCode, 200);

    const body = JSON.parse(res.body ?? "{}") as Record<string, unknown>;
    assert.equal(body.message, "Hello, Bob!");
  });

  it("returns 400 for invalid JSON body", async () => {
    const res = await handler(
      { body: "{invalid-json" },
      { awsRequestId: "req-4" }
    );
    assert.equal(res.statusCode, 400);

    const body = JSON.parse(res.body ?? "{}") as Record<string, unknown>;
    assert.equal(body.error, "Invalid JSON in request body");
  });
});
