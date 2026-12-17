import { describe, expect, it } from "vitest";
import {
  cleanText,
  deriveSource,
  normalizeEmail,
  normalizePhone,
  originAndPath,
  sanitizeAttribution,
  validateLead,
} from "./validation";

describe("normalizePhone", () => {
  it.each([
    ["+7 705 715 77 65", "+77057157765"],
    ["8 (705) 715-77-65", "+77057157765"],
    ["87057157765", "+77057157765"],
    ["7057157765", "+77057157765"],
    ["+49 151 23456789", "+4915123456789"],
  ])("%s → %s", (input, expected) => {
    expect(normalizePhone(input)).toBe(expected);
  });

  it.each(["", "12345", "+7 705 715 77", "705-715-77-65 ext 2", "+0 123 456 789", "<script>"])(
    "rejects %s",
    (input) => {
      expect(normalizePhone(input)).toBeNull();
    },
  );
});

describe("normalizeEmail", () => {
  it("lower-cases and trims", () => {
    expect(normalizeEmail("  Name@Mail.KZ ")).toBe("name@mail.kz");
  });
  it.each(["name", "name@", "@mail.kz", "a b@mail.kz", "name@mail", "x<y@mail.kz"])("rejects %s", (input) => {
    expect(normalizeEmail(input)).toBeNull();
  });
});

describe("cleanText", () => {
  it("strips control and bidi characters and collapses spaces", () => {
    expect(cleanText("  Ай‮герим \u0000  ", 80)).toBe("Айгерим");
  });
  it("ignores non-strings", () => {
    expect(cleanText({ a: 1 }, 80)).toBe("");
  });
});

describe("validateLead", () => {
  const base = { role: "parent", name: "Айгерим", phone: "8 705 715 77 65", consent: true };

  it("accepts a parent with a WhatsApp number and no e-mail", () => {
    const { data, errors } = validateLead(base);
    expect(errors).toEqual({});
    expect(data).toEqual({
      role: "parent",
      name: "Айгерим",
      phone: "+77057157765",
      email: null,
      organization: null,
    });
  });

  it("keeps an optional e-mail next to the number", () => {
    const { data, errors } = validateLead({ ...base, email: " Name@Mail.KZ " });
    expect(errors).toEqual({});
    expect(data?.email).toBe("name@mail.kz");
  });

  it("treats a blank e-mail as no e-mail", () => {
    expect(validateLead({ ...base, email: "   " }).data?.email).toBeNull();
  });

  it("rejects an e-mail that is filled in but invalid", () => {
    expect(validateLead({ ...base, email: "name@" }).errors.email).toBeDefined();
  });

  it("never keeps an organization for parents", () => {
    expect(validateLead({ ...base, organization: "Центр" }).data?.organization).toBeNull();
  });

  it("keeps the optional organization for centers", () => {
    expect(validateLead({ ...base, role: "center", organization: " Радуга " }).data?.organization).toBe("Радуга");
  });

  it("requires consent to be exactly true", () => {
    expect(validateLead({ ...base, consent: "true" }).errors.consent).toBeDefined();
    expect(validateLead({ ...base, consent: false }).errors.consent).toBeDefined();
  });

  it("rejects unknown roles", () => {
    expect(validateLead({ ...base, role: "admin" }).errors.role).toBeDefined();
  });

  it("requires the WhatsApp number, even when an e-mail is given", () => {
    expect(validateLead({ ...base, phone: "", email: "name@mail.kz" }).errors.phone).toBeDefined();
    expect(validateLead({ ...base, phone: undefined }).errors.phone).toBeDefined();
    expect(validateLead({ ...base, phone: "12345" }).errors.phone).toBeDefined();
  });

  it("rejects names that arrived in a broken encoding", () => {
    expect(validateLead({ ...base, name: "��� Тест" }).errors.name).toBeDefined();
  });

  it("rejects over-long names", () => {
    expect(validateLead({ ...base, name: "а".repeat(81) }).errors.name).toBeDefined();
  });
});

describe("attribution", () => {
  it("keeps valid tags and drops junk", () => {
    const out = sanitizeAttribution({
      utm_source: "whatsapp",
      utm_campaign: "launch<script>",
      src: "center_almaty-01",
      landing_url: "/?utm_source=whatsapp",
      referrer: "https://l.instagram.com/path?u=secret",
      evil: "x",
    });
    expect(out).toEqual({
      utm_source: "whatsapp",
      src: "center_almaty-01",
      landing_url: "/?utm_source=whatsapp",
      referrer: "https://l.instagram.com/path",
    });
  });

  it("rejects src values with unexpected characters", () => {
    expect(sanitizeAttribution({ src: "a b;drop table" }).src).toBeUndefined();
  });

  it("drops non-http referrers and absolute landing URLs", () => {
    expect(originAndPath("javascript:alert(1)", 300)).toBeUndefined();
    expect(sanitizeAttribution({ landing_url: "https://evil.example/" }).landing_url).toBeUndefined();
  });

  it("derives a source without inventing one", () => {
    expect(deriveSource({ utm_source: "telegram", src: "c1" })).toBe("telegram");
    expect(deriveSource({ src: "c1" })).toBe("src:c1");
    expect(deriveSource({ referrer: "https://www.instagram.com/" })).toBe("ref:instagram.com");
    expect(deriveSource({ referrer: "https://jetis.kz/" }, "jetis.kz")).toBe("direct/unknown");
    expect(deriveSource({})).toBe("direct/unknown");
  });
});
