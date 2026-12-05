"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, STATUS_LABELS, type LeadStatus } from "@/lib/admin";
import { createUserClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type LoginState = { error?: string };

export async function signIn(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase().slice(0, 254);
  const password = String(formData.get("password") ?? "").slice(0, 200);
  if (!email || !password) return { error: "Введите e-mail и пароль." };

  const supabase = await createUserClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  // One message for every failure, so the form does not reveal which e-mails exist.
  if (error) return { error: "Не удалось войти. Проверьте e-mail и пароль или попробуйте позже." };

  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (isAdmin !== true) {
    await supabase.auth.signOut();
    return { error: "У этой учётной записи нет доступа к админ-зоне." };
  }
  redirect("/admin");
}

export async function signOut() {
  const supabase = await createUserClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}

export async function updateLead(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  const notesRaw = String(formData.get("notes") ?? "").trim();
  if (!UUID.test(id) || !(status in STATUS_LABELS)) redirect(`/admin?error=invalid`);
  const notes = notesRaw ? notesRaw.slice(0, 2000) : null;

  const { error } = await supabase
    .from("waitlist_leads")
    .update({ status: status as LeadStatus, notes })
    .eq("id", id);
  if (error) {
    console.error("[admin] update failed", { code: error.code });
    redirect(`/admin/leads/${id}?error=save`);
  }
  revalidatePath(`/admin/leads/${id}`);
  redirect(`/admin/leads/${id}?saved=1`);
}

/** Deletion on the person's request. Permanent; the audit log keeps only the fact of it. */
export async function deleteLead(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (!UUID.test(id)) redirect("/admin?error=invalid");
  if (formData.get("confirm") !== "yes") redirect(`/admin/leads/${id}?error=confirm`);

  const { error, count } = await supabase.from("waitlist_leads").delete({ count: "exact" }).eq("id", id);
  if (error || count !== 1) {
    console.error("[admin] delete failed", { code: error?.code ?? "no_row" });
    redirect(`/admin/leads/${id}?error=delete`);
  }
  redirect("/admin?deleted=1");
}
