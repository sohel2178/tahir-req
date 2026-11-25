"use client";

import * as XLSX from "xlsx";

import ClientSearch from "@/components/motion/ClientSearch";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/common/PageHeader";
import { Pagination } from "@/components/common/Pagination";
import { CardField, DataView, type Column } from "@/components/common/DataView";
import { useClientPagination } from "@/components/common/useClientPagination";
import toast from "react-hot-toast";
import { DeviceAPI } from "@/lib/api";
import { Device } from "@/types/device";
import { Download, UserMinus } from "lucide-react";
import { useEffect, useState } from "react";

export default function UnAssignPage() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(false);

  const [tableDevices, setTableDevices] = useState<Device[]>([...devices]);
  const pager = useClientPagination(tableDevices);

  useEffect(() => {
    fetchUnAssignDevices();
  }, []);

  useEffect(() => {
    setTableDevices(devices);
  }, [devices]);


  const fetchUnAssignDevices = async () => {
    try {
      setLoading(true);
      const data = await DeviceAPI.adminUnAssignDevices();
      setDevices(data);
    } catch (err) {
      console.error("❌ Failed to fetch devices", err);
    } finally {
      setLoading(false);
    }
  };

  const onDownloadClick = () => {
    if (tableDevices.length === 0) {
      toast.error("No devices available to download");
      return;
    }

    // Format data for Excel export
    const exportData = tableDevices.map((device) => ({
      "Device ID": device.id,
      Registration: device.registration_number,
      Model: device.device_model,
      "Customer Number": device.center_number,
      "Sim Number": device.device_sim_number,
    }));

    // Create worksheet
    const worksheet = XLSX.utils.json_to_sheet(exportData);

    // ✅ FIX: Explicitly cast keys to keyof typeof exportData[0]
    const colWidths = Object.keys(exportData[0]).map((key) => {
      const typedKey = key as keyof (typeof exportData)[0];
      const maxLength = Math.max(
        key.length,
        ...exportData.map((row) =>
          row[typedKey] ? row[typedKey]!.toString().length : 0,
        ),
      );
      return { wch: maxLength + 2 }; // add padding
    });

    worksheet["!cols"] = colWidths;

    // Create workbook and export
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "UnAssign Devices");

    XLSX.writeFile(workbook, "unassign_devices.xlsx");
  };
  const columns: Column<Device>[] = [
    { header: "Device ID", cell: (d) => <span className="font-mono text-sm font-semibold">{d.id}</span> },
    { header: "Model", cell: (d) => d.device_model || "—" },
    { header: "Reg. number", cell: (d) => d.registration_number || "—" },
    {
      header: "SIM",
      cell: (d) => <span className="text-muted-foreground">{d.device_sim_number || "—"}</span>,
    },
    {
      header: "Center number",
      cell: (d) => <span className="text-muted-foreground">{d.center_number || "—"}</span>,
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        section="Fleet"
        icon={UserMinus}
        title="Unassigned Devices"
        description={`${tableDevices.length} devices waiting for a customer`}
        actions={
          <>
            <ClientSearch
              callback={setTableDevices}
              data={devices}
              fields={["id", "registration_number", "device_sim_number", "center_number"]}
              placeholder="Search devices…"
              otherClasses="!h-10 w-full sm:w-72 grow-0"
            />
            <Button onClick={onDownloadClick} variant="outline" className="h-10 rounded-xl">
              <Download className="size-4" /> Export
            </Button>
          </>
        }
      />

      <DataView
        rows={pager.pageRows}
        columns={columns}
        rowKey={(d) => d._id ?? d.id}
        loading={loading}
        emptyIcon={UserMinus}
        emptyTitle="No unassigned devices"
        mobileCard={(d) => (
          <>
            <p className="font-mono text-sm font-semibold">{d.id}</p>
            <div className="mt-3 space-y-1.5 border-t pt-3">
              <CardField label="Model">{d.device_model || "—"}</CardField>
              <CardField label="Reg. number">{d.registration_number || "—"}</CardField>
              <CardField label="SIM">{d.device_sim_number || "—"}</CardField>
              <CardField label="Center number">{d.center_number || "—"}</CardField>
            </div>
          </>
        )}
      />

      <Pagination
        page={pager.page}
        totalPages={pager.totalPages}
        limit={pager.limit}
        total={pager.total}
        onPageChange={pager.setPage}
        onLimitChange={pager.setLimit}
      />
    </div>
  );
}
