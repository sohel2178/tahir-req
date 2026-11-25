import { AlertTriangle } from "lucide-react";
import { ComingSoon } from "@/components/common/ComingSoon";

export default function DisConnectedPage() {
  return <ComingSoon title="Disconnected Devices" section="Management" icon={AlertTriangle} />;
}
