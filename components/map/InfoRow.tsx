export default function InfoRow({
  label,
  value,
  success,
}: {
  label: string;
  value: string;
  success?: boolean;
}) {
  return (
    <div className="flex justify-between items-center text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span
        className={
          success ? "text-success font-semibold" : "text-foreground font-medium"
        }
      >
        {value}
      </span>
    </div>
  );
}
