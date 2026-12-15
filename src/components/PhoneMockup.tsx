import type { Content } from "@/content";

/**
 * Illustrative phone screen built in HTML/CSS (no image download). It is clearly labelled as
 * a demo so nobody thinks the app is already available.
 */
const TASK_STATE = [
  { className: "is-done", dot: "phone__dot phone__dot--blue", mark: "✓" },
  { className: "is-done", dot: "phone__dot phone__dot--blue", mark: "✓" },
  { className: "is-next", dot: "phone__dot phone__dot--yellow", mark: "▶" },
  { className: undefined, dot: "phone__dot", mark: null },
] as const;

export function PhoneMockup({ t, caption }: { t: Content["mockup"]; caption: string }) {
  return (
    <figure className="mockup">
      <div className="phone" aria-hidden="true">
        <div className="phone__notch" />
        <div className="phone__screen">
          <div className="phone__demo">{t.demo}</div>
          <p className="phone__hello">{t.hello}</p>
          <p className="phone__title">{t.title}</p>
          <div className="phone__progress">
            <span style={{ width: "40%" }} />
          </div>
          <p className="phone__meta">{t.progress}</p>
          <ul className="phone__tasks">
            {t.tasks.map((task, i) => {
              const state = TASK_STATE[i] ?? TASK_STATE[3];
              return (
                <li key={task.title} className={state.className}>
                  <span className={state.dot}>{state.mark}</span>
                  <span>
                    <b>{task.title}</b>
                    <small>{task.tag}</small>
                  </span>
                </li>
              );
            })}
          </ul>
          <div className="phone__tip">
            <b>{t.tipTitle}</b>
            {t.tip}
          </div>
        </div>
      </div>
      <figcaption className="mockup__caption">{caption}</figcaption>
    </figure>
  );
}
