import Icon from "./Icon";

// Kepala halaman yang seragam: ikon berwarna, judul, deskripsi singkat,
// dan tempat untuk tombol aksi utama.
export default function PageHeader({ icon, eyebrow, title, description, actions, tone = "primary" }: {
  icon?: string; eyebrow?: string; title: string; description?: React.ReactNode;
  actions?: React.ReactNode; tone?: "primary" | "secondary" | "tertiary";
}) {
  return (
    <header className="page-header">
      {icon && <span className={`page-header-icon tone-${tone}`} aria-hidden="true"><Icon name={icon} size={26} /></span>}
      <div className="page-header-text">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p className="page-header-desc">{description}</p>}
      </div>
      {actions && <div className="page-header-actions">{actions}</div>}
    </header>
  );
}
