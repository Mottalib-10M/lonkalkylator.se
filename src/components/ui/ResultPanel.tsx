import { formatDec } from '@/lib/format';
import { formatCurrency, formatPercent, formatKr } from '../../lib/format';
import type { TaxResult } from '../../lib/tax-engine-se';
import ResultatCollant from './ResultatCollant';

interface Props {
  result: TaxResult;
  /** false quand la page a un autre chiffre clé (netto till brutto) : c'est lui qui porte data-resultat. */
  principal?: boolean;
  lang?: string;
}

// Libellés de la page anglaise (/en/) : le simulateur parle la langue de la page.
const EN: Record<string, string> = {
  'Din nettolön': 'Your net salary', 'per månad': 'per month', '/år': '/year', '/vecka': '/week', '/mån': '/month',
  'Bruttolön': 'Gross salary', 'Grundavdrag': 'Basic allowance', 'Avdrag': 'Deduction', 'Beskattningsbar inkomst': 'Taxable income',
  'Kommunalskatt': 'Municipal tax', 'Statlig inkomstskatt (20%)': 'State income tax (20%)', 'Allmän pensionsavgift (7%)': 'General pension contribution (7%)',
  'Begravningsavgift': 'Burial fee', 'Public service-avgift': 'Public service fee', 'Kyrkoavgift': 'Church fee',
  'Skattereduktion pensionsavgift': 'Tax reduction for pension contribution', 'Reduktion': 'Reduction', 'Jobbskatteavdrag': 'Earned income tax credit',
  'Skattereduktion förvärvsinkomst': 'Tax reduction on earned income', 'Total skatt': 'Total tax', 'Nettolön per år': 'Net salary per year',
  'Effektiv skattesats': 'Effective tax rate', 'Marginalskatt': 'Marginal tax rate',
};

export default function ResultPanel({ result, principal = true, lang }: Props) {
  const t = (sv: string) => (lang === 'en' ? EN[sv] ?? sv : sv);
  const kr = (v: number) => formatKr(v, lang);
  const cadre = "rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-dark-surface overflow-hidden";
  const contenu = (
    <>
      {/* Nettolön - huvudresultat */}
      <div className="bg-brand-500 px-6 py-8 text-center">
        <p className="text-sm font-medium text-brand-100 uppercase tracking-wider">{t('Din nettolön')}</p>
        <p className="mt-2 text-4xl sm:text-5xl font-bold text-white tabular-nums result-value">
          {kr(result.netMonthly)}
        </p>
        <p className="mt-1 text-brand-200 text-sm">
          {t('per månad')} &middot; {kr(result.netAnnual)}{t('/år')} &middot; {kr(result.netWeekly)}{t('/vecka')}
        </p>
      </div>

      {/* Uppdelning */}
      <div className="px-6 py-5 space-y-3">
        <RowBase kr={kr} label={t('Bruttolön')} value={result.grossAnnual} bold />
        <Divider />
        <RowBase kr={kr} label={t('Grundavdrag')} value={result.grundavdrag} note={t('Avdrag')} positive />
        <RowBase kr={kr} label={t('Beskattningsbar inkomst')} value={result.taxableIncome} />
        <Divider />
        <RowBase kr={kr} label={`${t('Kommunalskatt')} (${formatDec(result.kommunalskattRateUsed, 2, lang)}%)`} value={-result.kommunalskatt} negative />
        {result.statligSkatt > 0 && (
          <RowBase kr={kr} label={t('Statlig inkomstskatt (20%)')} value={-result.statligSkatt} negative />
        )}
        <RowBase kr={kr} label={t('Allmän pensionsavgift (7%)')} value={-result.pensionsavgift} negative />
        <RowBase kr={kr} label={t('Begravningsavgift')} value={-result.begravningsavgift} negative />
        <RowBase kr={kr} label={t('Public service-avgift')} value={-result.publicServiceAvgift} negative />
        {result.kyrkoavgift > 0 && (
          <RowBase kr={kr} label={t('Kyrkoavgift')} value={-result.kyrkoavgift} negative />
        )}
        <Divider />
        <RowBase kr={kr} label={t('Skattereduktion pensionsavgift')} value={result.pensionsavgiftReduktion} positive note={t('Reduktion')} />
        <RowBase kr={kr} label={t('Jobbskatteavdrag')} value={result.jobbskatteavdrag} positive note={t('Reduktion')} />
        {result.forvarvsreduktion > 0 && (
          <RowBase kr={kr} label={t('Skattereduktion förvärvsinkomst')} value={result.forvarvsreduktion} positive note={t('Reduktion')} />
        )}
        <Divider />
        <RowBase kr={kr} label={t('Total skatt')} value={-result.totalSkatt} negative bold />
        <RowBase kr={kr} label={t('Nettolön per år')} value={result.netAnnual} bold accent />
        <Divider />
        <div className="flex justify-between text-sm text-gray-500 dark:text-gray-400">
          <span>{t('Effektiv skattesats')}</span>
          <span className="tabular-nums font-medium">{formatPercent(result.effectiveTaxRate, lang)}</span>
        </div>
        <div className="flex justify-between text-sm text-gray-500 dark:text-gray-400">
          <span>{t('Marginalskatt')}</span>
          <span className="tabular-nums font-medium">{formatPercent(result.marginalTaxRate, lang)}</span>
        </div>
      </div>
    </>
  );
  return principal
    ? <ResultatCollant label={t('Din nettolön')} value={`${kr(result.netMonthly)}${t('/mån')}`} className={cadre}>{contenu}</ResultatCollant>
    : <div className={cadre}>{contenu}</div>;
}

type RowProps = { label: string; value: number; bold?: boolean; negative?: boolean; positive?: boolean; accent?: boolean; note?: string };

function RowBase({ label, value, bold, negative, positive, accent, note, kr }: RowProps & { kr: (v: number) => string }) {
  return (
    <div className={`flex justify-between items-center ${bold ? 'font-semibold' : ''} ${accent ? 'text-brand-600 dark:text-brand-400' : 'text-gray-700 dark:text-gray-300'}`}>
      <span className="text-sm">{label}</span>
      <div className="text-right">
        <span className={`tabular-nums ${negative ? 'text-red-600 dark:text-red-400' : ''} ${positive ? 'text-green-600 dark:text-green-400' : ''}`}>
          {kr(value)}
        </span>
        {note && <span className="block text-xs text-green-600 dark:text-green-400">{note}</span>}
      </div>
    </div>
  );
}

function Divider() {
  return <hr className="border-gray-100 dark:border-gray-700" />;
}
