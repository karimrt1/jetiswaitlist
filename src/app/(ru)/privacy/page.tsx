import type { Metadata } from "next";
import { getContent } from "@/content";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { CONTACTS, PRIVACY_POLICY_VERSION } from "@/lib/site";

export const metadata: Metadata = {
  title: "Политика конфиденциальности",
  description: "Как Jetis обрабатывает контактные данные из списка ожидания.",
  alternates: { canonical: "/privacy" },
};

/*
 * DRAFT. This text was prepared as a starting point and has NOT been reviewed by a lawyer.
 * Before publishing, the owner must check it against the Law of the Republic of Kazakhstan
 * "On personal data and their protection" (No. 94-V), fill in the operator details below,
 * remove the notice block, and bump PRIVACY_POLICY_VERSION in src/lib/site.ts.
 */
export default function PrivacyPage() {
  const t = getContent("ru");
  return (
    <>
      <SiteHeader t={t.header} locale="ru" switchPath="/" />
      <main className="page">
        <div className="container container--narrow">
          <article className="prose">
            <h1>Политика конфиденциальности</h1>
            <p>Версия: {PRIVACY_POLICY_VERSION}</p>
            <p className="notice" role="note">
              Черновик. Текст требует юридической проверки владельцем проекта перед публикацией сайта.
            </p>

            <h2>1. Кто обрабатывает данные</h2>
            <p>
              Оператор: команда проекта Jetis [укажите юридическое лицо или ИП, БИН/ИИН и адрес]. Связаться с нами:{" "}
              <a href={`mailto:${CONTACTS.email}`}>{CONTACTS.email}</a>,{" "}
              <a href={`tel:${CONTACTS.phone}`}>{CONTACTS.phoneDisplay}</a>.
            </p>

            <h2>2. Какие данные мы собираем</h2>
            <ul>
              <li>роль: родитель, специалист или центр;</li>
              <li>имя взрослого контактного лица;</li>
              <li>один контакт на выбор: номер телефона или e-mail;</li>
              <li>для специалистов и центров — по желанию название организации;</li>
              <li>дата и время согласия и версия этой политики;</li>
              <li>
                источник перехода: метки ссылки (utm-параметры, код партнёра или чата), адрес сайта, с которого вы
                пришли, и время перехода.
              </li>
            </ul>
            <p>
              Мы <strong>не собираем</strong> данные о детях (имя, возраст, дату рождения), диагнозы, медицинские
              сведения и документы. Пожалуйста, не присылайте их нам.
            </p>
            <p>
              Чтобы защищать форму от спама, сервер на короткое время использует ваш IP-адрес в виде необратимого хэша.
              Сам IP-адрес не сохраняется, а хэш удаляется через 24 часа. Сайт не использует рекламные и аналитические
              трекеры.
            </p>

            <h2>3. Зачем</h2>
            <p>
              Только чтобы сообщить вам о запуске Jetis и, для специалистов и центров, обсудить возможное партнёрство.
              Мы не продаём и не передаём ваши данные третьим лицам для рекламы.
            </p>

            <h2>4. Где хранятся данные</h2>
            <p>
              Заявки хранятся в защищённой базе данных [укажите провайдера и регион хранения, например Supabase,
              регион …]. Доступ есть только у уполномоченных участников команды Jetis.
              {/* Owner: check the data-localisation requirement of Kazakh law for your hosting region. */}
            </p>

            <h2>5. Сколько храним</h2>
            <p>
              До запуска Jetis и не дольше [18 месяцев] после последней заявки, если вы не попросите удалить данные
              раньше.
            </p>

            <h2>6. Ваши права</h2>
            <p>
              Вы можете в любой момент отозвать согласие, попросить показать, исправить или удалить ваши данные. Напишите
              на <a href={`mailto:${CONTACTS.email}`}>{CONTACTS.email}</a> с того же контакта, который указали в заявке.
              Мы ответим в разумный срок.
            </p>

            <h2>7. Изменения</h2>
            <p>
              Если политика изменится, мы обновим её версию на этой странице. Новая версия применяется к заявкам,
              отправленным после её публикации.
            </p>
          </article>
        </div>
      </main>
      <SiteFooter t={t.footer} />
    </>
  );
}
