"use client";

import { SELECT_ROLE_EVENT } from "./WaitlistForm";

/** Jumps to the shared form with the right role already chosen (no separate sign-up flow). */
export function PartnerButtons({ specialist, center }: { specialist: string; center: string }) {
  const select = (role: "specialist" | "center") => (event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    window.dispatchEvent(new CustomEvent(SELECT_ROLE_EVENT, { detail: role }));
    const form = document.getElementById("join");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    form?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    // Move keyboard / screen-reader focus to the chosen role.
    window.setTimeout(() => {
      document.querySelector<HTMLInputElement>(`#join input[name="role"][value="${role}"]`)?.focus({ preventScroll: true });
    }, reduce ? 0 : 400);
    history.replaceState(null, "", "#join");
  };

  return (
    <div className="partners__actions">
      <a href="#join" className="btn btn--primary" onClick={select("specialist")}>
        {specialist}
      </a>
      <a href="#join" className="btn btn--outline-light" onClick={select("center")}>
        {center}
      </a>
    </div>
  );
}
