export type ShipmentStatus =
  | "pending"
  | "order_created"
  | "label_created"
  | "picked_up"
  | "in_transit"
  | "out_for_delivery"
  | "delivered"
  | "exception"
  | "provider_error";

const demoTransitions: Record<ShipmentStatus, ShipmentStatus[]> = {
  pending: [],
  order_created: [],
  label_created: ["picked_up", "exception"],
  picked_up: ["in_transit", "exception"],
  in_transit: ["out_for_delivery", "exception"],
  out_for_delivery: ["delivered", "exception"],
  delivered: [],
  exception: [],
  provider_error: [],
};

export function getNextShipmentStatuses(status: ShipmentStatus): ShipmentStatus[] {
  return demoTransitions[status];
}

export function canTransitionShipment(current: ShipmentStatus, next: ShipmentStatus): boolean {
  return demoTransitions[current].includes(next);
}

export function orderStatusForShipment(status: ShipmentStatus): "shipped" | "delivered" | null {
  if (status === "picked_up" || status === "in_transit" || status === "out_for_delivery") return "shipped";
  if (status === "delivered") return "delivered";
  return null;
}
