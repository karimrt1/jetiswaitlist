import { requireAdmin } from "@/lib/admin";
import { signOut } from "../actions";

export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { email } = await requireAdmin();
  return (
    <>
      <header className="admin-header">
        <div className="admin-wrap admin-header__inner">
          <a href="/admin" className="logo">
            JETIS <span className="admin-header__tag">admin</span>
          </a>
          <div className="admin-header__right">
            {email && <span className="admin-header__user">{email}</span>}
            <form action={signOut}>
              <button type="submit" className="btn btn--outline-light btn--sm">
                Выйти
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="admin-wrap admin-main">{children}</main>
    </>
  );
}
