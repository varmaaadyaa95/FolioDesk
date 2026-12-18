import { Moon, Sun } from 'lucide-react';
import { usePreferences } from '../context/usePreferences';
import { useLanguage } from '../i18n/useLanguage';

export default function DisplayControls() {
  const { language, setLanguage, resolvedTheme, setTheme } = usePreferences();
  const { t } = useLanguage();
  const dark = resolvedTheme === 'dark';
  const Icon = dark ? Sun : Moon;
  const themeLabel = dark ? t('Switch to light mode') : t('Switch to dark mode');

  return (
    <div className="display-controls">
      <div className="language-switch" role="group" aria-label={t('Language')}>
        <button
          type="button"
          lang="en"
          aria-label="English"
          aria-pressed={language === 'en'}
          onClick={() => setLanguage('en')}
        >
          EN
        </button>
        <button
          type="button"
          lang="hi"
          aria-pressed={language === 'hi'}
          onClick={() => setLanguage('hi')}
        >
          हिन्दी
        </button>
      </div>
      <button
        type="button"
        className="theme-toggle"
        aria-label={themeLabel}
        title={themeLabel}
        onClick={() => setTheme(dark ? 'light' : 'dark')}
      >
        <Icon aria-hidden="true" size={18} strokeWidth={1.8} />
      </button>
    </div>
  );
}
