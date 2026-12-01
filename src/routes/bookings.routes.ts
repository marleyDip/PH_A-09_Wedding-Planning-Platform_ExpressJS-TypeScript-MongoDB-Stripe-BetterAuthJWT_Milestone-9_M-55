import { Router } from "express";

import
    {
        cancelMyBooking,
        checkBooking,
        createBookingHandler,
        getMyBookings,
        getVendorBookings,
        updateBookingStatus,
    } from "../controllers/booking.controller.js";

import { authenticate, requireRole } from "../middleware/auth.js";
import { writeLimiter } from "../middleware/rateLimit.js";

const router = Router();

// Customer: submit a booking.
router.post(
  "/",
  authenticate,
  requireRole("customer"),
  writeLimiter,
  createBookingHandler,
);

// Customer: check their own active booking.
router.get("/check", authenticate, requireRole("customer"), checkBooking);

// Customer: list bookings they submitted.
router.get("/mine", authenticate, requireRole("customer"), getMyBookings);

// Customer: cancel their own pending booking.
router.patch(
  "/:id/cancel",
  authenticate,
  requireRole("customer"),
  writeLimiter,
  cancelMyBooking,
);

// Vendor: list bookings received for their services.
router.get("/vendor", authenticate, requireRole("vendor"), getVendorBookings);

// Vendor: accept or reject a pending booking.
router.patch(
  "/:id/status",
  authenticate,
  requireRole("vendor"),
  writeLimiter,
  updateBookingStatus,
);

export default router;
