import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="admin-login">
      <div className="admin-card">
        <p className="logo logo--dark">JETIS</p>
        <h1>Вход в админ-зону</h1>
        {error === "forbidden" && (
          <p className="admin-alert" role="alert">
            У этой учётной записи нет доступа к админ-зоне.
          </p>
        )}
        <LoginForm />
        <p className="admin-muted">
          Доступ выдаёт владелец проекта. Публичной регистрации нет.
        </p>
      </div>
    </main>
  );
}
