import cors from "cors";
import express from "express";
import helmet from "helmet";
import morgan from "morgan";

import { corsOptions } from "./config/cors.js";
import { connectDb } from "./config/db.js"; // <-- Import connectDb
import { env } from "./config/env.js";

import { errorHandler, notFound } from "./middleware/error.js";
import { globalLimiter } from "./middleware/rateLimit.js";

import routes from "./routes/index.js";
import stripeWebhookRoutes from "./routes/stripe-webhook.routes.js";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  app.use(helmet());
  app.use(cors(corsOptions));
  app.use(morgan(env.isProd ? "combined" : "dev"));

  // Reconnect lazily on every request (cheap when already connected)
  // Ensure MongoDB is connected on serverless cold starts
  app.use(async (_req, _res, next) => {
    try {
      await connectDb();
      next();
    } catch (err) {
      next(err);
    }
  });

  // 1. Stripe webhook: raw body required for signature verification.
  app.use("/payments/webhook", stripeWebhookRoutes);

  // 2. Security and request middleware
  app.use(express.json({ limit: "100kb" }));

  // Global protection
  app.use(globalLimiter);

  // 3. API routes
  app.use(routes);

  // 4. Handle unknown routes
  app.use(notFound);

  // 5. Centralized error handler (always last)
  app.use(errorHandler);

  return app;
}

// Create and default-export the app instance for Vercel
const app = createApp();

export default app;

/*  // 5. Connection errors: drop the dead client, return 503, pass everything else on

  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (isMongoConnectionError(err)) {
      resetDb();
      res.status(503).json({
        message: "Service temporarily unavailable. Please try again.",
      });
      return;
    }
    next(err);
  });

*/

/* // error handler (last): drop a dead client so the next request reconnects

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof MongoTopologyClosedError) resetDb();
    res
      .status(500)
      .json({ message: "Something went wrong. Please try again." });
  });
*/
