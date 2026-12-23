import { STATUS_LABEL } from "@/lib/format";

// Badge status berwarna dengan titik penanda, sehingga status tidak hanya
// dibedakan lewat warna (tetap terbaca untuk buta warna).
const TONE: Record<string, string> = {
  dipinjam: "info",
  dikembalikan: "success",
  terlambat: "danger",
  tersedia: "success",
};

export default function StatusBadge({ status, children }: { status: string; children?: React.ReactNode }) {
  const tone = TONE[status] ?? "neutral";
  return (
    <span className={`status-badge ${tone}`}>
      <span className="status-dot" aria-hidden="true" />
      {children ?? STATUS_LABEL[status] ?? status}
    </span>
  );
}
