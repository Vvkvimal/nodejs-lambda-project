import { readFile } from "node:fs/promises";
import path from "node:path";
import type { APIGatewayProxyEventV2, Context } from "aws-lambda";
import { handler } from "../src/handler.js";

const eventPath = process.argv[2] ?? "events/sample-event.json";
const rawEvent = await readFile(path.resolve(process.cwd(), eventPath), "utf8");
const event = JSON.parse(rawEvent) as Partial<APIGatewayProxyEventV2>;

const mockContext: Partial<Context> = {
  awsRequestId: "local-test-request-id",
  functionName: "nodejs-lambda-project",
  getRemainingTimeInMillis: () => 30000,
};

const response = await handler(event, mockContext);
console.log(JSON.stringify(response, null, 2));
