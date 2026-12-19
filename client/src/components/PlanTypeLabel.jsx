import { useLanguage } from '../i18n/useLanguage';

export default function PlanTypeLabel({ planType }) {
  const { t } = useLanguage();
  const regular = planType === 'REGULAR';
  const color = regular
    ? 'text-emerald-700 dark:text-emerald-400'
    : 'text-slate-700 dark:text-slate-300';

  return (
    <span className={`text-sm font-medium whitespace-nowrap ${color}`}>
      {regular ? t('Regular Plan') : t('Direct Plan')}
    </span>
  );
}
