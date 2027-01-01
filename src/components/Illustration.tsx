import Icon from "./Icon";

// Penanda halaman kosong: satu ikon garis di dalam lingkaran.
export type IllustrationName = "kosong" | "masuk" | "cari";
const ICON: Record<IllustrationName, string> = { kosong: "rak", masuk: "masuk", cari: "cari" };

export default function Illustration({ name }: { name: IllustrationName }) {
  return <span className="empty-ring" aria-hidden="true"><Icon name={ICON[name]} size={34} /></span>;
}
