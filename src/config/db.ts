import type { Collection, Db, Filter, IndexDescription, WithId } from "mongodb";
import { MongoClient, ObjectId } from "mongodb";

import type { BookingStatus, ServiceStatus } from "./constants.js";
import { env } from "./env.js";

/* ================================
   DOCUMENT TYPES
================================ */
export interface UserDoc {
  _id: ObjectId | string;
  name: string;
  email: string;
  image?: string | null;
  role?: string;
  isBlocked?: boolean;
  businessName?: string | null;
  phone?: string | null;
  address?: string | null;
  subscriptionPlan?: string | null;
  subscriptionExpiresAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface ServiceFields {
  vendorId: string;
  serviceName: string;
  category: string;
  description: string;
  price: number;
  priceType: string;
  location: string;
  images: string[];
  status: ServiceStatus;
  isActive: boolean;
  rating: number;
  reviewCount: number;
  createdAt: Date;
  updatedAt: Date;
  reviewedAt?: Date;
}

export type ServiceDoc = WithId<ServiceFields>;

export interface BookingFields {
  serviceId: string;
  vendorId: string;
  customerId: string;
  eventDate: string;
  eventLocation: string;
  message: string;
  status: BookingStatus;
  createdAt: Date;
  respondedAt?: Date;
  cancelledAt?: Date;
}

export type BookingDoc = WithId<BookingFields>;

export interface TransactionDoc {
  _id: ObjectId;
  vendorId: string;
  plan: string;
  amount: number;
  currency: string;
  stripeSessionId?: string;
  stripeInvoiceId?: string;
  stripeSubscriptionId?: string | null;
  status: "paid" | "pending" | "failed" | "expired";
  createdAt: Date;
}

/* ================================
   INDEXES
================================ */
/**
 * Creates all required indexes.
 * Indexes are grouped by collection to minimize database commands.
 */
async function createIndexes(database: Db): Promise<void> {
  const services = database.collection("services");
  const bookings = database.collection("bookings");
  const transactions = database.collection("transactions");

  const serviceIndexes: IndexDescription[] = [
    {
      key: { vendorId: 1, createdAt: -1 },
      name: "vendor_createdAt",
    },
    {
      key: { status: 1, isActive: 1, category: 1 },
      name: "status_active_category",
    },
  ];

  const bookingIndexes: IndexDescription[] = [
    {
      key: { customerId: 1, createdAt: -1 },
      name: "customer_createdAt",
    },
    {
      key: { vendorId: 1, createdAt: -1 },
      name: "vendor_createdAt",
    },
    {
      key: { serviceId: 1, status: 1 },
      name: "service_status",
    },
    {
      key: { serviceId: 1, customerId: 1, eventDate: 1 },
      name: "unique_active_booking",
      unique: true,
      partialFilterExpression: {
        status: { $in: ["pending", "accepted"] },
      },
    },
  ];

  const transactionIndexes: IndexDescription[] = [
    {
      key: { vendorId: 1, createdAt: -1 },
      name: "vendor_createdAt",
    },
    {
      key: { stripeSessionId: 1 },
      name: "unique_stripe_session",
      unique: true,
      partialFilterExpression: {
        stripeSessionId: { $type: "string" },
      },
    },
    {
      key: { stripeInvoiceId: 1 },
      name: "unique_stripe_invoice",
      unique: true,
      partialFilterExpression: {
        stripeInvoiceId: { $type: "string" },
      },
    },
  ];

  await Promise.all([
    services.createIndexes(serviceIndexes),
    bookings.createIndexes(bookingIndexes),
    transactions.createIndexes(transactionIndexes),
  ]);

  console.log("MongoDB indexes initialized successfully.");
}

/* ================================
   DATABASE CONNECTION
================================ */
/**
 * Connection state is cached on globalThis so it survives module
 * re-evaluation (hot reload locally, warm instances on Vercel).
 */
interface MongoState {
  client: MongoClient | null;
  db: Db | null;
  connecting: Promise<Db> | null;
}

const g = globalThis as unknown as { _wedplanMongo?: MongoState };

const state: MongoState = (g._wedplanMongo ??= {
  client: null,
  db: null,
  connecting: null,
});

/**
 * Establishes a single shared MongoDB connection.
 * Concurrent calls reuse the same connection attempt.
 */
export async function connectDb(): Promise<Db> {
  if (state.db) return state.db;
  if (state.connecting) return state.connecting;

  const attempt = (async (): Promise<Db> => {
    const mongoClient = new MongoClient(env.MONGODB_URI, {
      appName: "WedPlan API",
      maxPoolSize: 10,
      // 5s was tight for a Vercel cold start (DNS + TLS + replica set discovery)
      serverSelectionTimeoutMS: 15_000,
      connectTimeoutMS: 15_000,
    });

    try {
      await mongoClient.connect();

      const database = mongoClient.db(env.DB_NAME);

      // Skip index creation on Vercel cold starts to keep initial requests fast.
      // Run `ensureIndexes()` from a script instead (see scripts/create-indexes.ts).
      if (!process.env["VERCEL"]) {
        await createIndexes(database);
      }

      state.client = mongoClient;
      state.db = database;

      console.log(`MongoDB connected (${env.DB_NAME})`);

      return database;
    } catch (error) {
      await mongoClient.close().catch(() => undefined);
      throw error;
    }
  })();

  state.connecting = attempt;

  try {
    return await attempt;
  } finally {
    if (state.connecting === attempt) {
      state.connecting = null;
    }
  }
}

/**
 * Creates indexes on demand. Use this from a one-off script so the unique
 * indexes exist in production even though they are skipped on Vercel.
 */
export async function ensureIndexes(): Promise<void> {
  const database = await connectDb();
  await createIndexes(database);
}

/**
 * Gracefully closes the MongoDB connection.
 */
export async function closeDb(): Promise<void> {
  const pending = state.connecting;

  if (pending) {
    await pending.catch(() => undefined);
  }

  const currentClient = state.client;

  state.client = null;
  state.db = null;
  state.connecting = null;

  await currentClient?.close();

  console.log("MongoDB connection closed.");
}

/**
 * Drops the cached connection so the next connectDb() call reconnects.
 * Call this when a connection-level error is detected.
 */
export function resetDb(): void {
  const dead = state.client;
  state.client = null;
  state.db = null;
  state.connecting = null;
  void dead?.close().catch(() => undefined);
}

/**
 * True for errors that mean the connection itself is broken
 * (as opposed to a normal query or validation error).
 */
export function isMongoConnectionError(err: unknown): boolean {
  const name = (err as { name?: string } | null)?.name ?? "";
  return [
    "MongoTopologyClosedError",
    "MongoServerSelectionError",
    "MongoNetworkError",
    "MongoNetworkTimeoutError",
  ].includes(name);
}

/**
 * Returns the active MongoClient (needed by the Better Auth adapter).
 */
export function getClient(): MongoClient {
  if (!state.client) {
    throw new Error("MongoDB is not connected. Call connectDb() first.");
  }

  return state.client;
}

/**
 * Returns the active database instance.
 */
function getDb(): Db {
  if (!state.db) {
    throw new Error("MongoDB is not connected. Call connectDb() first.");
  }

  return state.db;
}

/* ================================
   COLLECTIONS
================================ */
export const cols = {
  get users(): Collection<UserDoc> {
    return getDb().collection<UserDoc>(env.USERS_COLLECTION);
  },

  get sessions(): Collection {
    return getDb().collection(env.SESSIONS_COLLECTION);
  },

  get services(): Collection<ServiceFields> {
    return getDb().collection<ServiceFields>("services");
  },

  get bookings(): Collection<BookingFields> {
    return getDb().collection<BookingFields>("bookings");
  },

  get transactions(): Collection<TransactionDoc> {
    return getDb().collection<TransactionDoc>("transactions");
  },
};

/* ================================
   HELPERS
================================ */
/**
 * Matches user IDs stored as either MongoDB ObjectId or string.
 */
export function userIdFilter(id: string): Filter<UserDoc> {
  const ids: UserDoc["_id"][] = [id];

  if (/^[a-f\d]{24}$/i.test(id)) {
    ids.push(new ObjectId(id));
  }

  return {
    _id: { $in: ids },
  };
}

/**
 * Returns IDs of active, unblocked vendor accounts.
 */
export async function liveVendorIds(): Promise<string[]> {
  const vendors = await cols.users
    .find(
      {
        role: "vendor",
        isBlocked: { $ne: true },
      },
      {
        projection: { _id: 1 },
      },
    )
    .toArray();

  return vendors.map(({ _id }) => String(_id));
}
