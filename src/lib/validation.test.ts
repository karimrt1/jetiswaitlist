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
  const base = { role: "parent", name: "Айгерим", channel: "phone", contact: "8 705 715 77 65", consent: true };

  it("accepts a parent with a phone", () => {
    const { data, errors } = validateLead(base);
    expect(errors).toEqual({});
    expect(data).toEqual({
      role: "parent",
      name: "Айгерим",
      channel: "phone",
      contact: "+77057157765",
      organization: null,
    });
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

  it("rejects unknown roles and channels", () => {
    const { errors } = validateLead({ ...base, role: "admin", channel: "telegram" });
    expect(errors.role).toBeDefined();
    expect(errors.channel).toBeDefined();
  });

  it("validates the contact against the chosen channel", () => {
    expect(validateLead({ ...base, channel: "email" }).errors.contact).toBeDefined();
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
