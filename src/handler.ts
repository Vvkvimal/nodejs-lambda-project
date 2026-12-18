import { randomUUID } from "node:crypto";
import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyStructuredResultV2,
  Context,
} from "aws-lambda";
import { createAwsItemStore, type ItemRecord, type ItemStore } from "./lib/store.js";

interface RequestBody {
  id?: string;
  name?: string;
}

function jsonResponse(
  statusCode: number,
  payload: Record<string, unknown>
): APIGatewayProxyStructuredResultV2 {
  return {
    statusCode,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  };
}

/**
 * Creates a Lambda handler using the provided ItemStore (defaults to DynamoDB + Redis).
 */
export function createHandler(store: ItemStore = createAwsItemStore()) {
  return async (
    event: Partial<APIGatewayProxyEventV2> = {},
    context?: Partial<Context>
  ): Promise<APIGatewayProxyStructuredResultV2> => {
    const requestId = context?.awsRequestId ?? "local";
    const environment = process.env.ENVIRONMENT ?? "local";
    const method = event?.requestContext?.http?.method ?? "GET";
    const path = event?.rawPath ?? "/";

    let body: RequestBody = {};
    if (event?.body) {
      try {
        body =
          typeof event.body === "string"
            ? (JSON.parse(event.body) as RequestBody)
            : (event.body as RequestBody);
      } catch {
        return jsonResponse(400, {
          error: "Invalid JSON in request body",
          requestId,
        });
      }
    }

    // POST /items -> save to DynamoDB + cache in Redis
    if (method === "POST" && path === "/items") {
      if (!body.name) {
        return jsonResponse(400, {
          error: "Missing required field: name",
          requestId,
        });
      }

      const item: ItemRecord = {
        id: body.id ?? randomUUID(),
        name: body.name,
        createdAt: new Date().toISOString(),
      };

      await store.saveItem(item);
      return jsonResponse(201, { item, environment, requestId });
    }

    // GET /items/{id} -> read from Redis cache first, fallback to DynamoDB
    if (method === "GET" && path.startsWith("/items/")) {
      const id = event?.pathParameters?.id ?? path.slice("/items/".length);
      if (!id) {
        return jsonResponse(400, { error: "Missing item id", requestId });
      }

      const { item, cacheHit } = await store.getItem(id);
      if (!item) {
        return jsonResponse(404, { error: "Item not found", id, requestId });
      }

      return jsonResponse(200, { item, cacheHit, environment, requestId });
    }

    // Default /hello route
    const name = event?.queryStringParameters?.name ?? body?.name ?? "world";

    return jsonResponse(200, {
      message: `Hello, ${name}!`,
      environment,
      method,
      path,
      requestId,
      timestamp: new Date().toISOString(),
    });
  };
}

export const handler = createHandler();
