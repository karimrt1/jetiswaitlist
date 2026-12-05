/**
 * Illustrative phone screen built in HTML/CSS (no image download). It is clearly labelled as
 * a demo so nobody thinks the app is already available.
 */
export function PhoneMockup({ caption }: { caption: string }) {
  return (
    <figure className="mockup">
      <div className="phone" aria-hidden="true">
        <div className="phone__notch" />
        <div className="phone__screen">
          <div className="phone__demo">ДЕМО</div>
          <p className="phone__hello">Доброе утро!</p>
          <p className="phone__title">План на сегодня</p>
          <div className="phone__progress">
            <span style={{ width: "40%" }} />
          </div>
          <p className="phone__meta">2 из 5 игр · 15 минут</p>
          <ul className="phone__tasks">
            <li className="is-done">
              <span className="phone__dot phone__dot--blue">✓</span>
              <span>
                <b>Найди пару</b>
                <small>Внимание · 3 мин</small>
              </span>
            </li>
            <li className="is-done">
              <span className="phone__dot phone__dot--blue">✓</span>
              <span>
                <b>Цвета и формы</b>
                <small>Восприятие · 3 мин</small>
              </span>
            </li>
            <li className="is-next">
              <span className="phone__dot phone__dot--yellow">▶</span>
              <span>
                <b>Повтори звук</b>
                <small>Речь · 3 мин</small>
              </span>
            </li>
            <li>
              <span className="phone__dot" />
              <span>
                <b>Собери картинку</b>
                <small>Мышление · 3 мин</small>
              </span>
            </li>
          </ul>
          <div className="phone__tip">
            <b>Подсказка для родителя</b>
            Хвалите за попытку, а не только за результат.
          </div>
        </div>
      </div>
      <figcaption className="mockup__caption">{caption}</figcaption>
    </figure>
  );
}
