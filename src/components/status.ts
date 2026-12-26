import type { OrderStatus } from "@/lib/database.types";

/** The paper colour of each status, used everywhere a status appears. */
export const STATUS_PAPER: Record<OrderStatus, string> = {
  pending: "bg-pending",
  processing: "bg-processing",
  completed: "bg-completed",
  cancelled: "bg-cancelled",
};
