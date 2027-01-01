import { initials } from "@/lib/format";

// Kepala profil: avatar, nama, angka ringkasan, lalu keterangan. Dipakai
// di Profil Saya dan halaman anggota.
export type ProfileStat = { value: number; label: string; late?: boolean };

export default function ProfileHeader({ name, badge, stats, actions, children }: {
  name: string; badge?: string; stats: ProfileStat[]; actions?: React.ReactNode; children?: React.ReactNode;
}) {
  return (
    <section className="profile" aria-label="Profil">
      <span className="avatar xl" aria-hidden="true">{initials(name)}</span>
      <div className="profile-info">
        <div className="profile-top">
          <h1>{name}</h1>
          {badge && <span className="badge">{badge}</span>}
          {actions}
        </div>
        {stats.length > 0 && <ul className="profile-stats">
          {stats.map((s) => (
            <li key={s.label} className={s.late && s.value > 0 ? "late" : undefined}><strong>{s.value.toLocaleString("id-ID")}</strong> {s.label}</li>
          ))}
        </ul>}
        <div className="profile-bio">{children}</div>
      </div>
    </section>
  );
}
