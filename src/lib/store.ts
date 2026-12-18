import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
} from "@aws-sdk/lib-dynamodb";
import { Redis } from "ioredis";

export interface ItemRecord {
  id: string;
  name: string;
  createdAt: string;
}

export interface ItemStore {
  getItem(id: string): Promise<{ item: ItemRecord | null; cacheHit: boolean }>;
  saveItem(item: ItemRecord): Promise<void>;
}

const CACHE_TTL_SECONDS = 60;

let docClient: DynamoDBDocumentClient | null = null;
let redisClient: Redis | null = null;

function getDocClient(): DynamoDBDocumentClient {
  if (!docClient) {
    docClient = DynamoDBDocumentClient.from(new DynamoDBClient({}));
  }
  return docClient;
}

function getRedisClient(): Redis | null {
  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) return null;

  if (!redisClient) {
    redisClient = new Redis(redisUrl, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      connectTimeout: 2000,
    });
  }
  return redisClient;
}

/**
 * Creates the default AWS DynamoDB + Redis cache-aside store.
 */
export function createAwsItemStore(): ItemStore {
  const tableName = process.env.TABLE_NAME ?? "";

  return {
    async getItem(id: string) {
      const redis = getRedisClient();
      const cacheKey = `item:${id}`;

      if (redis) {
        try {
          const cached = await redis.get(cacheKey);
          if (cached) {
            return { item: JSON.parse(cached) as ItemRecord, cacheHit: true };
          }
        } catch {
          // Fall through to DynamoDB if Redis is unreachable.
        }
      }

      if (!tableName) {
        throw new Error("TABLE_NAME environment variable is not configured");
      }

      const result = await getDocClient().send(
        new GetCommand({
          TableName: tableName,
          Key: { id },
        })
      );

      const item = (result.Item as ItemRecord | undefined) ?? null;

      if (item && redis) {
        try {
          await redis.set(cacheKey, JSON.stringify(item), "EX", CACHE_TTL_SECONDS);
        } catch {
          // Ignore cache write errors so DynamoDB reads still succeed.
        }
      }

      return { item, cacheHit: false };
    },

    async saveItem(item: ItemRecord) {
      if (!tableName) {
        throw new Error("TABLE_NAME environment variable is not configured");
      }

      await getDocClient().send(
        new PutCommand({
          TableName: tableName,
          Item: item,
        })
      );

      const redis = getRedisClient();
      if (redis) {
        try {
          await redis.set(
            `item:${item.id}`,
            JSON.stringify(item),
            "EX",
            CACHE_TTL_SECONDS
          );
        } catch {
          // Ignore cache write errors so DynamoDB writes still succeed.
        }
      }
    },
  };
}
