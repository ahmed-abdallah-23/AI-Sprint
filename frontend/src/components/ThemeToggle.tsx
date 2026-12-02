import { useTheme } from '../context/ThemeContext';
import { t } from '../i18n';
import { MoonIcon, SunIcon } from './Icons';

export default function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const label = theme === 'dark' ? t('Switch to light mode') : t('Switch to dark mode');
  return (
    <button className="icon-btn theme-toggle" onClick={toggle} aria-label={label} title={label}>
      {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}
