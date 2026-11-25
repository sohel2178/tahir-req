"use client";

import * as XLSX from "xlsx";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/common/PageHeader";
import { StatCard } from "@/components/common/StatCard";
import { CardField, DataView, type Column } from "@/components/common/DataView";
import toast from "react-hot-toast";
import {
  Car,
  CheckCircle,
  Clock,
  CreditCard,
  DollarSign,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Download,
  Plus,
  Trash2,
  Wallet,
} from "lucide-react";

import { formatMonthlyDate } from "@/lib/utils";
import PaymentDialog from "@/components/dialog/PaymentDialog";
import { Payment } from "@/types/payment";
import { PaymentAPI } from "@/lib/api";
import UpdatePaymentDialog from "@/components/dialog/UpdatePaymentDialog";
import DeletePaymentDialog from "@/components/dialog/DeletePaymentDialog";
import ClientSearch from "@/components/motion/ClientSearch";

interface MonthSelectorProps {
  date: Date;
  setDate: (date: Date) => void;
}

const MonthSelector = ({ date, setDate }: MonthSelectorProps) => {
  const handleNextClick = () => {
    const d = new Date(date);
    d.setMonth(d.getMonth() + 1);
    setDate(d);
  };

  const handlePrevClick = () => {
    const d = new Date(date);
    d.setMonth(d.getMonth() - 1);
    setDate(d);
  };

  return (
    <div className="flex h-10 items-center gap-1 rounded-xl border bg-card p-1 shadow-sm">
      <Button onClick={handlePrevClick} variant="ghost" size="icon" className="size-8 rounded-lg" aria-label="Previous month">
        <ChevronLeft className="size-4" />
      </Button>
      <span className="min-w-28 text-center text-sm font-semibold">{formatMonthlyDate(date)}</span>
      <Button onClick={handleNextClick} variant="ghost" size="icon" className="size-8 rounded-lg" aria-label="Next month">
        <ChevronRight className="size-4" />
      </Button>
    </div>
  );
};

export default function RetailCollectionsPage() {
  const [date, setDate] = useState(new Date());
  const [open, setOpen] = useState(false);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [filteredPayments, setFilteredPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(false);
  const [updateOpen, setUpdateOpen] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | undefined>(undefined);

  const handleDeleteClick = (id: string) => {
    setDeleteId(id);
    setDeleteOpen(true);
  };

  const onPlusClick = () => setOpen(true);
  const onDownloadClick = () => {
    if (filteredPayments.length === 0) {
      toast.error("No payment data available to download");
      return;
    }

    // Format data for Excel export
    const exportData = filteredPayments.map((p) => ({
      "Device ID": p.device_id,
      Registration: p.registration_number,
      Email: p.customer_email,
      Phone: p.customer_number,
      Charge: p.service_charge,
      Status: p.payment_status ? "Paid" : "Due",
      Year: p.year,
      Month: [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec",
      ][p.month],
    }));

    // Create worksheet
    const worksheet = XLSX.utils.json_to_sheet(exportData);

    // ✅ FIX: Explicitly cast keys to keyof typeof exportData[0]
    const colWidths = Object.keys(exportData[0]).map((key) => {
      const typedKey = key as keyof (typeof exportData)[0];
      const maxLength = Math.max(
        key.length,
        ...exportData.map((row) =>
          row[typedKey] ? row[typedKey]!.toString().length : 0
        )
      );
      return { wch: maxLength + 2 }; // add padding
    });

    worksheet["!cols"] = colWidths;

    // Create workbook and export
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Retail Collections");

    XLSX.writeFile(workbook, "retail_collections.xlsx");
  };

  const handleDueClick = (payment: Payment) => {
    setSelectedPayment(payment);
    setUpdateOpen(true);
  };

  const handlePaymentUpdated = async () => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const updatedPayments = await PaymentAPI.get_monthly_payment({
      month,
      year,
    });
    setPayments(updatedPayments);
    setFilteredPayments(updatedPayments);
  };

  // Fetch data whenever month/year changes
  useEffect(() => {
    const controller = new AbortController(); // in case user switches fast
    const delay = 500; // ms delay after last date change
    let timeoutId: NodeJS.Timeout;

    const fetchPayments = async () => {
      setLoading(true);
      try {
        const year = date.getFullYear();
        const month = date.getMonth();
        const payments = await PaymentAPI.get_monthly_payment({ month, year });
        setPayments(payments);
        setFilteredPayments(payments);
      } catch (err) {
        if (controller.signal.aborted) return;
        console.error("Error fetching payments:", err);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    timeoutId = setTimeout(fetchPayments, delay);

    // cleanup when date changes before delay ends
    return () => {
      controller.abort();
      clearTimeout(timeoutId);
    };
  }, [date]);

  const totalCharge = payments.reduce((sum, p) => sum + (Number(p.service_charge) || 0), 0);
  const paidCharge = payments
    .filter((p) => p.payment_status)
    .reduce((sum, p) => sum + (Number(p.service_charge) || 0), 0);
  const paidCount = payments.filter((p) => p.payment_status).length;

  const status = (p: Payment) =>
    p.payment_status ? (
      <Badge variant="success">Paid</Badge>
    ) : (
      <Button
        size="sm"
        variant="outline"
        className="h-7 rounded-full border-destructive/40 px-3 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
        onClick={() => handleDueClick(p)}
      >
        Due · collect
      </Button>
    );

  const remove = (p: Payment) =>
    !p.payment_status ? (
      <Button
        size="icon"
        variant="ghost"
        className="size-8 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
        onClick={() => handleDeleteClick(p._id)}
        aria-label="Delete"
      >
        <Trash2 className="size-4" />
      </Button>
    ) : null;

  const columns: Column<Payment>[] = [
    {
      header: "Vehicle",
      cell: (p) => (
        <div>
          <p className="font-semibold">{p.registration_number || "—"}</p>
          <p className="font-mono text-xs text-muted-foreground">{p.device_id}</p>
        </div>
      ),
    },
    {
      header: "Customer",
      cell: (p) => (
        <div className="max-w-60">
          <p className="truncate">{p.customer_email}</p>
          <p className="font-mono text-xs text-muted-foreground">{p.customer_number}</p>
        </div>
      ),
    },
    { header: "Charge", cell: (p) => <span className="font-semibold">৳{p.service_charge}</span> },
    { header: "Status", cell: status },
    { header: "", className: "text-right", cell: remove },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        section="Billing"
        icon={Wallet}
        title="Retail Collections"
        description="Monthly service charge collection"
        actions={<MonthSelector date={date} setDate={setDate} />}
      />

      <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard title="Total vehicles" value={payments.length} icon={Car} />
        <StatCard title="Paid vehicles" value={paidCount} icon={CheckCircle} tone="success" />
        <StatCard title="Due vehicles" value={payments.length - paidCount} icon={Clock} tone="destructive" />
        <StatCard title="Total" value={totalCharge.toLocaleString()} subtitle="BDT" icon={CreditCard} tone="warning" />
        <StatCard title="Collected" value={paidCharge.toLocaleString()} subtitle="BDT" icon={DollarSign} tone="success" />
        <StatCard title="Outstanding" value={(totalCharge - paidCharge).toLocaleString()} subtitle="BDT" icon={AlertCircle} tone="destructive" />
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <ClientSearch
          callback={setFilteredPayments}
          data={payments}
          fields={["device_id", "registration_number", "customer_email", "customer_number"]}
          placeholder="Search email, phone or device…"
          otherClasses="!h-10 w-full sm:max-w-sm"
        />
        <div className="grid grid-cols-2 gap-2 sm:ml-auto sm:flex">
          <Button onClick={onDownloadClick} variant="outline" className="h-10 rounded-xl">
            <Download className="size-4" /> Export
          </Button>
          <Button onClick={onPlusClick} className="h-10 rounded-xl">
            <Plus className="size-4" /> Add payment
          </Button>
        </div>
      </div>

      <DataView
        rows={filteredPayments}
        columns={columns}
        rowKey={(p) => p._id}
        loading={loading}
        emptyIcon={Wallet}
        emptyTitle="No payments found"
        emptyDescription="Nothing recorded for this month yet."
        mobileCard={(p) => (
          <>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-semibold">{p.registration_number || "—"}</p>
                <p className="font-mono text-xs text-muted-foreground">{p.device_id}</p>
              </div>
              <span className="text-lg font-bold">৳{p.service_charge}</span>
            </div>
            <div className="mt-3 space-y-1.5 border-t pt-3">
              <CardField label="Email">{p.customer_email || "—"}</CardField>
              <CardField label="Phone">{p.customer_number || "—"}</CardField>
            </div>
            <div className="mt-3 flex items-center justify-between">
              {status(p)}
              {remove(p)}
            </div>
          </>
        )}
      />

      {/* 💰 Payment Dialog */}
      <PaymentDialog
        open={open}
        onOpenChange={setOpen}
        onCreated={handlePaymentUpdated}
      />

      {/* 💳 Update Payment Dialog */}
      <UpdatePaymentDialog
        open={updateOpen}
        onOpenChange={setUpdateOpen}
        payment={selectedPayment}
        onUpdated={handlePaymentUpdated}
      />

      {/* 🗑️ Delete Payment Dialog */}
      <DeletePaymentDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        paymentId={deleteId}
        onDeleted={handlePaymentUpdated}
      />
    </div>
  );
}
