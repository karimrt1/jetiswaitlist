import { notFound } from "next/navigation";
import { formatDate, requireAdmin, ROLE_LABELS, STATUS_LABELS, STATUSES, whatsappLink, type Lead } from "@/lib/admin";
import { deleteLead, updateLead } from "../../../actions";

export const metadata = { title: "Заявка" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ERRORS: Record<string, string> = {
  save: "Не удалось сохранить изменения.",
  delete: "Не удалось удалить заявку.",
  confirm: "Отметьте подтверждение, чтобы удалить заявку.",
};

export default async function LeadPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const { id } = await params;
  const { saved, error } = await searchParams;
  if (!UUID.test(id)) notFound();

  const { supabase } = await requireAdmin();
  const { data } = await supabase.from("waitlist_leads").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const lead = data as Lead;

  // Opening a lead reveals the full contact: leave a trace in the audit log.
  await supabase.rpc("log_admin_event", { p_action: "view_contact", p_lead_id: id, p_details: {} });

  const rows: [string, string | number | null][] = [
    ["Создана", formatDate(lead.created_at)],
    ["Повторных отправок", lead.submission_count - 1],
    ["Последняя отправка", formatDate(lead.last_submitted_at)],
    ["Согласие", `${formatDate(lead.consent_given_at)} · политика ${lead.consent_policy_version}`],
    ["Источник (первое касание)", lead.source],
    ["Последний источник", lead.last_source],
    ["src / ref", lead.src],
    ["utm_source", lead.utm_source],
    ["utm_medium", lead.utm_medium],
    ["utm_campaign", lead.utm_campaign],
    ["utm_content", lead.utm_content],
    ["utm_term", lead.utm_term],
    ["Страница входа", lead.landing_url],
    ["Referrer", lead.referrer],
    ["Первое касание", formatDate(lead.first_touch_at)],
    ["Последнее касание", formatDate(lead.last_touch_at)],
  ];

  return (
    <>
      <p>
        <a href="/admin">← Все заявки</a>
      </p>
      <div className="admin-title-row">
        <h1>{lead.contact_name}</h1>
        <span className={`admin-status admin-status--${lead.status}`}>{STATUS_LABELS[lead.status]}</span>
      </div>

      {saved === "1" && (
        <p className="admin-ok" role="status">
          Сохранено.
        </p>
      )}
      {error && ERRORS[error] && (
        <p className="admin-alert" role="alert">
          {ERRORS[error]}
        </p>
      )}

      <div className="admin-grid">
        <section className="admin-card">
          <h2>Контакт</h2>
          <dl className="admin-dl">
            <dt>Роль</dt>
            <dd>{ROLE_LABELS[lead.role]}</dd>
            {lead.organization && (
              <>
                <dt>Организация</dt>
                <dd>{lead.organization}</dd>
              </>
            )}
            {lead.channel === "phone" ? (
              <>
                <dt>WhatsApp</dt>
                <dd>
                  <a className="admin-mono" href={whatsappLink(lead.contact)} target="_blank" rel="noopener noreferrer">
                    {lead.contact}
                  </a>{" "}
                  · <a href={`tel:${lead.contact}`}>позвонить</a>
                </dd>
              </>
            ) : (
              <>
                <dt>E-mail</dt>
                <dd>
                  <a className="admin-mono" href={`mailto:${lead.contact}`}>
                    {lead.contact}
                  </a>
                </dd>
              </>
            )}
            {lead.email && (
              <>
                <dt>E-mail</dt>
                <dd>
                  <a className="admin-mono" href={`mailto:${lead.email}`}>
                    {lead.email}
                  </a>
                </dd>
              </>
            )}
          </dl>

          <h2>Обработка</h2>
          <form action={updateLead} className="admin-form">
            <input type="hidden" name="id" value={lead.id} />
            <label className="admin-field">
              <span>Статус</span>
              <select className="input" name="status" defaultValue={lead.status}>
                {STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {STATUS_LABELS[value]}
                  </option>
                ))}
              </select>
            </label>
            <label className="admin-field">
              <span>Внутренние заметки (видны только админам)</span>
              <textarea className="input" name="notes" rows={4} maxLength={2000} defaultValue={lead.notes ?? ""} />
            </label>
            <button type="submit" className="btn btn--primary btn--sm">
              Сохранить
            </button>
          </form>
        </section>

        <section className="admin-card">
          <h2>Атрибуция и согласие</h2>
          <dl className="admin-dl">
            {rows.map(([label, value]) => (
              <div key={label} className="admin-dl__row">
                <dt>{label}</dt>
                <dd className="admin-break">{value === null || value === "" ? "—" : value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      <section className="admin-card admin-danger">
        <h2>Удалить по запросу</h2>
        <p className="admin-muted">
          Используйте, если человек попросил удалить данные. Удаление необратимо; в журнале останется только факт
          удаления, без контакта.
        </p>
        <form action={deleteLead} className="admin-form">
          <input type="hidden" name="id" value={lead.id} />
          <label className="consent">
            <input type="checkbox" name="confirm" value="yes" required />
            <span>Подтверждаю безвозвратное удаление этой заявки</span>
          </label>
          <button type="submit" className="btn btn--danger btn--sm">
            Удалить заявку
          </button>
        </form>
      </section>
    </>
  );
}
