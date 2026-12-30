import { CircleCheck, Package, Truck } from "lucide-react";

interface ShipmentTimelineProps {
  shipment: {
    carrier: string;
    trackingNumber: string | null;
    status: string;
    events: Array<{ status: string; description: string; occurredAt: Date; source: string }>;
  } | null;
}

export function ShipmentTimeline({ shipment }: ShipmentTimelineProps) {
  if (!shipment) return null;
  const trackingUrl = shipment.carrier === "shiprocket" && shipment.trackingNumber
    ? `https://www.shiprocket.in/shipment-tracking/`
    : null;
  return (
    <section className="mt-7 border-t border-border pt-5">
      <div className="flex items-center gap-2">
        <Truck size={18} className="text-primary" />
        <h2 className="font-[var(--font-barlow)] text-xl font-bold uppercase">Shipment tracking</h2>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        {shipment.carrier === "shiprocket" ? "Shiprocket" : "Store shipment"} · <span className="capitalize">{shipment.status.replaceAll("_", " ")}</span>
        {shipment.trackingNumber ? <> · Tracking {trackingUrl ? <a href={trackingUrl} target="_blank" rel="noreferrer" className="font-mono text-primary underline">{shipment.trackingNumber}</a> : <span className="font-mono">{shipment.trackingNumber}</span>}</> : null}
      </p>
      {shipment.events.length ? (
        <ol className="mt-4 space-y-3">
          {[...shipment.events].reverse().map((event, index) => (
            <li key={`${event.status}-${event.occurredAt.toISOString()}-${index}`} className="flex gap-3 text-sm">
              {event.status === "delivered" ? <CircleCheck size={17} className="mt-0.5 shrink-0 text-primary" /> : <Package size={17} className="mt-0.5 shrink-0 text-muted-foreground" />}
              <div><p>{event.description}</p><time className="text-xs text-muted-foreground">{event.occurredAt.toLocaleString()}</time></div>
            </li>
          ))}
        </ol>
      ) : <p className="mt-3 text-sm text-muted-foreground">Tracking updates will appear here.</p>}
    </section>
  );
}
