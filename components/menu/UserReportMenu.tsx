"use client";

import { MoreVertical } from "lucide-react";
import { useRouter } from "next/navigation";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { routesForDevice } from "@/lib/routes";

export default function ReportsMenu({
  deviceId,
  serviceCharge,
}: {
  deviceId: string;
  serviceCharge?: number;
}) {
  const router = useRouter();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="size-8 rounded-lg" aria-label="Vehicle menu">
          <MoreVertical className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48 rounded-xl">
        {routesForDevice({ service_charge: serviceCharge }).map((route) => (
          <DropdownMenuItem key={route.name} onClick={() => router.push(route.href(deviceId))}>
            {route.name}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
