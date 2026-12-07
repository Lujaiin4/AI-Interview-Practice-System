import { useLanguage } from "../language-context.js";

function Brand({ onClick, label }) {
  const { t } = useLanguage();
  const brandLabel = label || t("brand");
  const Element = onClick ? "button" : "div";

  return (
    <Element
      className="site-brand"
      onClick={onClick}
      type={onClick ? "button" : undefined}
    >
      <span className="site-logo" aria-hidden="true">
        <span className="site-logo-i">i</span>
        <span className="site-logo-p">P</span>
        <span className="site-logo-dot"></span>
      </span>

      <span>{brandLabel}</span>
    </Element>
  );
}

export default Brand;