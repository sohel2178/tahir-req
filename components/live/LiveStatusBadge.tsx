import { STATUS, type VehicleStatus } from "./vehicleStatus";

export {
  STATUS,
  STATUS_ORDER,
  getVehicleStatus,
  type VehicleStatus,
} from "./vehicleStatus";

interface LiveStatusBadgeProps {
  status: VehicleStatus;
}

export default function LiveStatusBadge({ status }: LiveStatusBadgeProps) {
  const config = STATUS[status];

  return (
    <span
      className={[
        "inline-flex shrink-0 items-center gap-1.5 text-[11px] font-medium",
        config.text,
      ].join(" ")}
    >
      <span className={["size-2 rounded-full", config.dot].join(" ")} />

      {config.label}
    </span>
  );
}
