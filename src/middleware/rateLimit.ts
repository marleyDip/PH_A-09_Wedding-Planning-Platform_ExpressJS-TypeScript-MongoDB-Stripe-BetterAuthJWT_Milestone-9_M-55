import rateLimit from "express-rate-limit";
import { env } from "../config/env.js";

/** Strict in production; relaxed while developing so repeated testing doesn't lock you out. */
const dev = (prod: number, development: number) =>
  env.isProd ? prod : development;

const make = (windowMinutes: number, limit: number, message: string) =>
  rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message, code: "RATE_LIMITED" },
  });

/** Every request: generous, just stops runaway clients. */
export const globalLimiter = make(
  15,
  dev(600, 5000),
  "Too many requests. Please slow down.",
);

/** Creating / changing things (services, bookings). */
export const writeLimiter = make(
  15,
  dev(80, 1000),
  "Too many changes in a short time. Please try again shortly.",
);

/** Stripe Checkout sessions. */
export const checkoutLimiter = make(
  15,
  dev(10, 200),
  "Too many checkout attempts. Please try again later.",
);
