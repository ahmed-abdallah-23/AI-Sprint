import { Link } from 'react-router-dom';
import Illustration from '../components/Illustrations';

import { t } from '../i18n';
export default function NotFoundPage() {
  return (
    <div className="empty-state">
      <Illustration kind="search" />
      <h2>{t("Page not found")}</h2>
      <p className="muted">{t("The page you’re looking for doesn’t exist or was moved.")}</p>
      <Link to="/app" className="btn btn-gold">
        {t("Back to dashboard")}</Link>
    </div>
  );
}
