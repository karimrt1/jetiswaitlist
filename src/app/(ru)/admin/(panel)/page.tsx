import {
  applyFilters,
  filtersToSearch,
  formatDate,
  maskContact,
  normalizeContactQuery,
  parseFilters,
  requireAdmin,
  ROLE_LABELS,
  STATUS_LABELS,
  STATUSES,
  type LeadRole,
  type LeadStatus,
} from "@/lib/admin";

export const metadata = { title: "Заявки" };

const PAGE_SIZE = 50;

type Row = {
  id: string;
  created_at: string;
  role: LeadRole;
  contact_name: string;
  channel: "phone" | "email";
  contact: string;
  email: string | null;
  organization: string | null;
  source: string;
  status: LeadStatus;
  submission_count: number;
};

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const filters = parseFilters(params);
  const page = Math.max(1, Math.min(10_000, Number(params.page) || 1));
  const { supabase } = await requireAdmin();

  const list = applyFilters(
    supabase
      .from("waitlist_leads")
      .select("id, created_at, role, contact_name, channel, contact, email, organization, source, status, submission_count", {
        count: "exact",
      }),
    filters,
  )
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  const roleCount = (role: LeadRole) =>
    supabase.from("waitlist_leads").select("id", { count: "exact", head: true }).eq("role", role);

  const [{ data, count, error }, parents, specialists, centers] = await Promise.all([
    list,
    roleCount("parent"),
    roleCount("specialist"),
    roleCount("center"),
  ]);
  const rows = (data ?? []) as Row[];
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const badQuery = Boolean(filters.q && !normalizeContactQuery(filters.q));
  const hasFilters = Object.values(filters).some(Boolean);

  return (
    <>
      <div className="admin-title-row">
        <h1>Заявки</h1>
        <a className="btn btn--primary btn--sm" href={`/admin/export${filtersToSearch(filters)}`}>
          Выгрузить CSV
        </a>
      </div>

      {params.deleted === "1" && (
        <p className="admin-ok" role="status">
          Заявка удалена.
        </p>
      )}
      {error && (
        <p className="admin-alert" role="alert">
          Не удалось загрузить заявки. Обновите страницу.
        </p>
      )}

      <dl className="admin-stats">
        <div>
          <dt>Всего</dt>
          <dd>{(parents.count ?? 0) + (specialists.count ?? 0) + (centers.count ?? 0)}</dd>
        </div>
        <div>
          <dt>Родители</dt>
          <dd>{parents.count ?? 0}</dd>
        </div>
        <div>
          <dt>Специалисты</dt>
          <dd>{specialists.count ?? 0}</dd>
        </div>
        <div>
          <dt>Центры</dt>
          <dd>{centers.count ?? 0}</dd>
        </div>
      </dl>

      <form className="admin-filters" method="get" action="/admin">
        <label className="admin-field">
          <span>Роль</span>
          <select className="input" name="role" defaultValue={filters.role ?? ""}>
            <option value="">Все</option>
            {Object.entries(ROLE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="admin-field">
          <span>Статус</span>
          <select className="input" name="status" defaultValue={filters.status ?? ""}>
            <option value="">Все</option>
            {STATUSES.map((value) => (
              <option key={value} value={value}>
                {STATUS_LABELS[value]}
              </option>
            ))}
          </select>
        </label>
        <label className="admin-field">
          <span>Источник содержит</span>
          <input className="input" name="source" defaultValue={filters.source ?? ""} placeholder="whatsapp, src:center1…" />
        </label>
        <label className="admin-field">
          <span>С даты</span>
          <input className="input" type="date" name="from" defaultValue={filters.from ?? ""} />
        </label>
        <label className="admin-field">
          <span>По дату</span>
          <input className="input" type="date" name="to" defaultValue={filters.to ?? ""} />
        </label>
        <label className="admin-field admin-field--wide">
          <span>Точный телефон или e-mail</span>
          <input className="input" type="search" name="q" defaultValue={filters.q ?? ""} autoComplete="off" />
        </label>
        <div className="admin-filters__actions">
          <button type="submit" className="btn btn--primary btn--sm">
            Применить
          </button>
          {hasFilters && (
            <a className="btn btn--ghost btn--sm" href="/admin">
              Сбросить
            </a>
          )}
        </div>
      </form>
      {badQuery && (
        <p className="admin-alert" role="alert">
          Поиск работает только по полному номеру телефона или полному e-mail.
        </p>
      )}

      <p className="admin-muted">
        Найдено: {total}. Контакты скрыты в списке — откройте заявку, чтобы увидеть полностью (просмотр записывается в журнал).
      </p>

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th scope="col">Дата</th>
              <th scope="col">Роль</th>
              <th scope="col">Имя</th>
              <th scope="col">Контакт</th>
              <th scope="col">Источник</th>
              <th scope="col">Статус</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="admin-empty">
                  Заявок пока нет.
                </td>
              </tr>
            )}
            {rows.map((row) => (
              <tr key={row.id}>
                <td data-label="Дата">{formatDate(row.created_at)}</td>
                <td data-label="Роль">
                  {ROLE_LABELS[row.role]}
                  {row.organization && <div className="admin-sub">{row.organization}</div>}
                </td>
                <td data-label="Имя">
                  <a href={`/admin/leads/${row.id}`}>{row.contact_name}</a>
                  {row.submission_count > 1 && <div className="admin-sub">повторно: {row.submission_count}</div>}
                </td>
                <td data-label="Контакт">
                  <span className="admin-mono">{maskContact(row.channel, row.contact)}</span>
                  {row.email && <div className="admin-sub admin-mono">{maskContact("email", row.email)}</div>}
                </td>
                <td data-label="Источник">{row.source}</td>
                <td data-label="Статус">
                  <span className={`admin-status admin-status--${row.status}`}>{STATUS_LABELS[row.status]}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <nav className="admin-pager" aria-label="Страницы">
          {page > 1 && <a href={`/admin${filtersToSearch(filters, { page: String(page - 1) })}`}>← Назад</a>}
          <span>
            Стр. {page} из {pages}
          </span>
          {page < pages && <a href={`/admin${filtersToSearch(filters, { page: String(page + 1) })}`}>Дальше →</a>}
        </nav>
      )}
    </>
  );
}
