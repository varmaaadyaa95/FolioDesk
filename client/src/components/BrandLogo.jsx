import { useLanguage } from '../i18n/useLanguage';
export default function BrandLogo({ showSubtitle = true, width = 120 }) {
  const { t } = useLanguage();
  return (
    <span className="inline-flex flex-col">
      <img src="/lotbind/lotbind.svg" width={width} className="dark:hidden" alt="Lotbind" />
      <img src="/lotbind/lotbind-dark.svg" width={width} className="hidden dark:block" alt="Lotbind" />
      {showSubtitle && (
        <span className="mt-1 pl-0.5 text-[10px] font-medium tracking-widest text-slate-500 dark:text-slate-400">
          {t('WEALTH ADVISORY')}
        </span>
      )}
    </span>
  );
}
