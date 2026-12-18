import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyStructuredResultV2,
  Context,
} from "aws-lambda";

interface RequestBody {
  name?: string;
}

/**
 * AWS Lambda handler function.
 *
 * @param event - The incoming HTTP API v2 Lambda event payload.
 * @param context - The AWS Lambda runtime context.
 * @returns HTTP-style response object.
 */
export const handler = async (
  event: Partial<APIGatewayProxyEventV2> = {},
  context?: Partial<Context>
): Promise<APIGatewayProxyStructuredResultV2> => {
  const requestId = context?.awsRequestId ?? "local";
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
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          error: "Invalid JSON in request body",
          requestId,
        }),
      };
    }
  }

  const name = event?.queryStringParameters?.name ?? body?.name ?? "world";

  return {
    statusCode: 200,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message: `Hello, ${name}!`,
      environment: process.env.ENVIRONMENT ?? "local",
      method,
      path,
      requestId,
      timestamp: new Date().toISOString(),
    }),
  };
};
