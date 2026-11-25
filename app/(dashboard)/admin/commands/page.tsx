"use client";

import { useEffect, useState } from "react";
import { CommandAPI } from "@/lib/api";
import { Command } from "@/types/command";
import toast from "react-hot-toast";

import { Plus, Search, Send, TerminalSquare, Wand2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { CardField, DataView, type Column } from "@/components/common/DataView";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const sampleCommands = [
  "APN#",
  "PARAM#",
  "STATUS#",
  "SERVER#",
  "URL#",
  "CXZT",
  "RELAY,1#",
  "RELAY,0#",
  "VERSION#",
  "WHERE#",
  "SENDS#",
  "SENDS,30#",
  "SENDS,60#",
  "SENDS,0#",
  "SPEED,ON,20,80,0#",
  "SWERVE,ON,0,30,50,3#",
  "SPEEDCHECK,ON,0,4,30,50#",
  "SPEEDCHECK#",
  "SWERVE#",
  "SZCS#SOURCE_OFF_TYPE=1",
  "SZCS#SOURCE_OFF_TYPE=0",
  "SZCS#GT06SEL=1",
  "SZCS#GT06IEXVOL=2",
  "MILEAGE=0#",
  "IPLOCK,123456,020178#",
  "IPLOCK,A,020178,01409962090#",
  "SZCS#MAIN_IPLOCK=1",
  "SZCS#GPS_DISSLP=1",
  "SZCS#GPS_DISSLP=0",
  "EXBATCUT,ON,0,122,124,10#",
  "EXBATCUT,OFF#",
  "EXBATCUT#",
  "EXBATALM,ON,0,122,124,10#",
  "EXBATALM#",
  "PASSWORD,666666,020178#",
  "PWDSW,ON#",
  "ADT#",
];

export default function AdminCommands() {
  const [imei, setImei] = useState("");
  const [commands, setCommands] = useState<Command[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [newCommand, setNewCommand] = useState({
    command: "",
  });

  const [filteredCommands, setFilteredCommands] = useState<string[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);

  const handleInputChange = (value: string) => {
    setNewCommand({ command: value });

    if (!value) {
      setFilteredCommands([]);
      return;
    }

    const filtered = sampleCommands.filter((cmd) =>
      cmd.toLowerCase().includes(value.toLowerCase()),
    );

    setFilteredCommands(filtered);
    setShowDropdown(true);
  };

  const handleCreateCommand = async () => {
    if (!isValidIMEI(imei)) {
      toast.error("Invalid IMEI");
      return;
    }

    try {
      await CommandAPI.createCommand({
        device_id: imei,
        power: newCommand.command,
      });

      setOpen(false);
      setNewCommand({ command: "" });
      fetchCommands();
    } catch (err) {
      console.error("Create command failed", err);
    }
  };

  const isValidIMEI = (imei: string) => {
    return /^\d{10,20}$/.test(imei);
  };

  const fetchCommands = async () => {
    if (!isValidIMEI(imei)) return;

    try {
      const data = await CommandAPI.fetchCommandsByIMEI(imei);
      setCommands(data);
    } catch (err) {
      console.error(err);
    }
  };

  const generateCommands = async () => {
    if (!isValidIMEI(imei)) {
      toast.error("Invalid IMEI");
      return;
    }

    try {
      setLoading(true);
      await CommandAPI.generateBasicCommands(imei);
      fetchCommands();
    } catch (err) {
      console.error("Failed to generate commands", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!imei) return;

    fetchCommands();

    const interval = setInterval(() => {
      fetchCommands();
    }, 10000);

    return () => clearInterval(interval);
  }, [imei]);

  const valid = isValidIMEI(imei);

  const columns: Column<Command>[] = [
    { header: "Device ID", cell: (c) => <span className="font-mono text-xs">{c.device_id}</span> },
    {
      header: "Command",
      cell: (c) => (
        <code className="rounded-md bg-muted px-2 py-1 font-mono text-xs">{c.power}</code>
      ),
    },
    { header: "Type", cell: (c) => <Badge variant="soft">{c.command_type}</Badge> },
    {
      header: "Center number",
      cell: (c) => <span className="text-muted-foreground">{c.center_number || "—"}</span>,
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        section="Workspace"
        icon={TerminalSquare}
        title="Device Commands"
        description="Queue SMS/GPRS commands for a tracker · auto-refreshes every 10s"
      />

      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border bg-card p-3 shadow-sm sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            inputMode="numeric"
            placeholder="Enter device IMEI"
            value={imei}
            onChange={(e) => setImei(e.target.value.trim())}
            className="h-10 rounded-xl pl-9 font-mono"
          />
        </div>

        <div className="grid grid-cols-2 gap-2 sm:ml-auto sm:flex">
          <Button
            variant="outline"
            className="h-10 rounded-xl"
            onClick={generateCommands}
            disabled={!valid || loading}
          >
            <Wand2 className="size-4" />
            {loading ? "Generating…" : "Generate basic"}
          </Button>

          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="h-10 rounded-xl" disabled={!valid}>
                <Plus className="size-4" /> New command
              </Button>
            </DialogTrigger>

            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create command</DialogTitle>
                <DialogDescription className="font-mono text-xs">{imei}</DialogDescription>
              </DialogHeader>

              <div className="relative space-y-4">
                <Input
                  placeholder="Command (e.g. RELAY,0#)"
                  value={newCommand.command}
                  onChange={(e) => handleInputChange(e.target.value)}
                  onFocus={() => setShowDropdown(true)}
                  onBlur={() => setTimeout(() => setShowDropdown(false), 150)}
                  className="h-11 font-mono"
                />

                {showDropdown && filteredCommands.length > 0 && (
                  <div className="absolute top-12 z-50 max-h-48 w-full overflow-y-auto rounded-xl border bg-popover p-1 shadow-lg">
                    {filteredCommands.map((cmd, index) => (
                      <button
                        type="button"
                        key={index}
                        className="block w-full rounded-lg px-3 py-2 text-left font-mono text-sm hover:bg-accent"
                        onClick={() => {
                          setNewCommand({ command: cmd });
                          setShowDropdown(false);
                        }}
                      >
                        {cmd}
                      </button>
                    ))}
                  </div>
                )}

                <Button
                  onClick={handleCreateCommand}
                  className="h-11 w-full rounded-xl"
                  disabled={!newCommand.command}
                >
                  <Send className="size-4" /> Send command
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {!valid ? (
        <EmptyState
          icon={TerminalSquare}
          title="Search a device"
          description="Enter a valid IMEI to view and send commands."
        />
      ) : (
        <DataView
          rows={commands}
          columns={columns}
          rowKey={(c) => c._id}
          emptyIcon={TerminalSquare}
          emptyTitle="No commands found"
          mobileCard={(c) => (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <code className="rounded-md bg-muted px-2 py-1 font-mono text-xs">{c.power}</code>
                <Badge variant="soft">{c.command_type}</Badge>
              </div>
              <CardField label="Device">{c.device_id}</CardField>
              <CardField label="Center number">{c.center_number || "—"}</CardField>
            </div>
          )}
        />
      )}
    </div>
  );
}
