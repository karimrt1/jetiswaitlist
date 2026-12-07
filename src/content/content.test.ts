import { describe, expect, it } from "vitest";
import { validateLead } from "../lib/validation";
import { getContent, languageAlternates, LOCALES, localePath } from "./index";

/** Paths of every string in a content tree, with array lengths, to compare locales. */
function shape(value: unknown, path = ""): string[] {
  if (Array.isArray(value)) return [`${path}[${value.length}]`, ...value.flatMap((v, i) => shape(v, `${path}[${i}]`))];
  if (value && typeof value === "object")
    return Object.entries(value).flatMap(([key, v]) => shape(v, path ? `${path}.${key}` : key));
  return [path];
}

function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (value && typeof value === "object") return Object.values(value).flatMap(strings);
  return [];
}

describe("content", () => {
  it("kk has exactly the same keys and list lengths as ru", () => {
    expect(shape(getContent("kk"))).toEqual(shape(getContent("ru")));
  });

  it("kk has no empty strings and keeps the {max} placeholders", () => {
    const kk = getContent("kk");
    for (const text of strings(kk)) expect(text.trim()).not.toBe("");
    expect(kk.form.errors.nameTooLong).toContain("{max}");
    expect(kk.form.errors.organizationLong).toContain("{max}");
  });

  it("builds locale paths", () => {
    expect(localePath("ru", "/")).toBe("/");
    expect(localePath("ru", "/#join")).toBe("/#join");
    expect(localePath("kk", "/")).toBe("/kk");
    expect(localePath("kk", "/#join")).toBe("/kk#join");
    expect(localePath("kk", "/thanks")).toBe("/kk/thanks");
  });

  it("leaves unreviewed translations out of hreflang", () => {
    const alternates = languageAlternates("/");
    if (LOCALES.kk.reviewed) expect(alternates).toMatchObject({ ru: "/", kk: "/kk", "x-default": "/" });
    else expect(alternates).toBeUndefined();
  });

  it("validation errors come out in the form's language", () => {
    const kk = getContent("kk").form.errors;
    const { errors } = validateLead({ role: "parent", name: "а".repeat(81), channel: "phone", contact: "" }, kk);
    expect(errors.name).toBe("80 таңбадан аспауы керек");
    expect(errors.contact).toBe(kk.phone);
    expect(errors.consent).toBe(kk.consent);
  });
});
