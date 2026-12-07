import { useLanguage } from "../language-context.js";

export default function LearningRecommendations({ learning }) {
  const { t } = useLanguage();
  const items = learning.items.slice(0, 2);

  return (
    <section className="learning-section">
      <h3>{t("learning.title")}</h3>
      {(learning.status === "loading" || learning.status === "generating") && (
        <p role="status">{t("learning.loading")}</p>
      )}
      {learning.status === "login" && (
        <p role="alert">{t("learning.signIn")} <a href="/">{t("common.signIn")}</a></p>
      )}
      {learning.status === "failed" && (
        <div role="alert">
          <p>{t("learning.failed")}</p>
          <button type="button" className="secondary-button learning-retry" onClick={learning.retry}>
            {t("learning.retry")}
          </button>
        </div>
      )}
      {learning.status === "ready" && items.map((item) => (
        <article className="learning-card" key={`${item.question_id}-${item.weakness_index}`}>
          <h4>{t("learning.skill")}: {item.skill}</h4>
          <h5>{t("learning.why")}</h5>
          <p>{item.why_it_matters}</p>
          <h5>{t("learning.courses")}</h5>
          {item.courses.length > 0 ? (
            <ul className="learning-courses">
              {item.courses.map((course) => (
                <li key={`${course.platform}-${course.title}`}>
                  <a href={course.url} target="_blank" rel="noopener noreferrer" dir="auto">
                    {course.title}
                  </a>
                  <span>{course.platform}</span>
                  <span className="learning-price">{t(`learning.${course.price_type}`)}</span>
                </li>
              ))}
            </ul>
          ) : <p>{t("learning.noCourses")}</p>}
          {item.courses.length > 0 && <p className="learning-price-note">{t("learning.priceNote")}</p>}
          <h5>{t("learning.practice")}</h5>
          <ul>{item.practice_activities.slice(0, 2).map((activity, index) => <li key={index}>{activity}</li>)}</ul>
        </article>
      ))}
    </section>
  );
}
