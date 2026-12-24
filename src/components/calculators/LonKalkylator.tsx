import { formatDec, formatKr } from '@/lib/format';
import { useState, useId, useEffect, useRef } from 'react';
import InputField from '../ui/InputField';
import ResultPanel from '../ui/ResultPanel';
import BreakdownBar from '../ui/BreakdownBar';
import { calculateTakeHome, arsBelopp } from '../../lib/tax-engine-se';
import { useBeskattningsar } from '../../lib/use-beskattningsar';
import { DEFAULT_KOMMUNALSKATT } from '../../data/tax-2026';
import { ALLA_KOMMUNER as KOMMUNER_2026 } from '../../data/kommuner-2026';
import { ALLA_KOMMUNER_2027 } from '../../data/kommuner-2027';

interface Props {
  initialGross?: number;
  /** Beskattningsår : 2027 visar även skillnaden mot 2026. Utan värde : årets regler enligt besökarens datum. */
  year?: 2026 | 2027;
  /** Page anglaise (/en/) : libellés et nombres en anglais */
  lang?: 'sv' | 'en';
  /** Bruttolön och kommun följer med mellan /, /en/ och /lonekalkylator-2027/ (sessionsminne, aldrig adressen eller mätningen). */
  reprise?: boolean;
  /** Kommunsidor (/kommun/<ort>/) : kommunen är förvald, så att nettolönen är ortens och inte rikssnittets. */
  initialKommun?: string;
}

export default function LonKalkylator({ initialGross = 35000, year: valtAr, lang = 'sv', reprise = false, initialKommun = '' }: Props) {
  const en = lang === 'en';
  const arNu = useBeskattningsar();
  const year = valtAr ?? arNu;
  const [monthlyGross, setMonthlyGross] = useState(initialGross);
  const [selectedKommun, setSelectedKommun] = useState(initialKommun);
  const kommunId = useId();
  const [kyrkoavgift, setKyrkoavgift] = useState(0);
  const [jamforKommun, setJamforKommun] = useState('');
  const jamforId = useId();

  useEffect(() => {
    if (!reprise) return;
    try {
      const k = sessionStorage.getItem('lk:kommun');
      if (k && KOMMUNER_2026.some(x => x.name === k)) setSelectedKommun(k);
      const b = Number(sessionStorage.getItem('lk:brutto'));
      if (b > 0 && b <= 500000) setMonthlyGross(b);
    } catch { /* inget sessionsminne : standardvärdena gäller */ }
  }, []);
  const minns = (nyckel: string, v: string) => { if (reprise) try { sessionStorage.setItem(nyckel, v); } catch { /* utan minne */ } };

  // Mätning : en enda händelse per sida och session, först när besökaren själv väljer en kommun ; inga värden skickas.
  const matt = useRef(false);
  const mat = () => {
    if (matt.current) return;
    matt.current = true;
    try {
      const nyckel = `matning:kommunjamforelse:${window.location.pathname}`;
      if (sessionStorage.getItem(nyckel)) return;
      sessionStorage.setItem(nyckel, '1');
    } catch { /* utan minne räcker ref:en */ }
    (window as any).gtag?.('event', 'kommunjamforelse');
  };

  // Varje år har sina egna satser per kommun och sitt eget rikssnitt
  const ALLA_KOMMUNER = year === 2027 ? ALLA_KOMMUNER_2027 : KOMMUNER_2026;
  const rikssnitt = arsBelopp(year).kommunalskatt;
  const kommun = ALLA_KOMMUNER.find(k => k.name === selectedKommun);
  const kommunalskattRate = kommun?.rate ?? rikssnitt;
  const kommun2026 = KOMMUNER_2026.find(k => k.name === selectedKommun);
  const sats2026 = kommun2026?.rate ?? DEFAULT_KOMMUNALSKATT;

  const result = calculateTakeHome({
    monthlyGross,
    kommunalskattRate,
    kyrkoavgift,
    begravningsavgiftRate: kommun?.begravning,
    year,
  });
  const netto2026 = year === 2027
    ? calculateTakeHome({ monthlyGross, kommunalskattRate: sats2026, kyrkoavgift, begravningsavgiftRate: kommun2026?.begravning }).netMonthly
    : 0;
  const skillnad = result.netMonthly - netto2026;
  const jamfor = ALLA_KOMMUNER.find(k => k.name === jamforKommun);
  const nettoJamfor = jamfor
    ? calculateTakeHome({ monthlyGross, kommunalskattRate: jamfor.rate, kyrkoavgift, begravningsavgiftRate: jamfor.begravning, year }).netMonthly
    : 0;
  const skillnadKommun = nettoJamfor - result.netMonthly;

  // Andelar som summerar till bruttolönen : skattereduktionerna dras av där motorn räknar av dem
  // (pensionsavgiftens reduktion först mot statlig skatt, sedan mot kommunalskatten ; jobbskatteavdrag och
  // förvärvsreduktion mot kommunalskatten), annars blir summan över 100 % (audit 2026-10-28).
  const pensRedStatlig = Math.min(result.pensionsavgiftReduktion, result.statligSkatt);
  const pensRedKommunal = result.pensionsavgiftReduktion - pensRedStatlig;
  const segments = [
    { label: en ? 'Net salary' : 'Nettolön', value: result.netAnnual, color: '#005293' },
    { label: en ? 'Municipal tax after tax reductions' : 'Kommunalskatt efter skattereduktioner', value: result.kommunalskatt - pensRedKommunal - result.jobbskatteavdrag - result.forvarvsreduktion, color: '#ef4444' },
    { label: en ? 'State tax' : 'Statlig skatt', value: result.statligSkatt - pensRedStatlig, color: '#f97316' },
    { label: en ? 'Pension contribution' : 'Pensionsavgift', value: result.pensionsavgift, color: '#eab308' },
    { label: en ? (result.kyrkoavgift > 0 ? 'Burial, public service and church fees' : 'Burial and public service fees') : result.kyrkoavgift > 0 ? 'Begravnings-, public service- och kyrkoavgift' : 'Begravnings- och public service-avgift', value: result.begravningsavgift + result.publicServiceAvgift + result.kyrkoavgift, color: '#8b5cf6' },
  ].filter(s => s.value > 0);

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div className="space-y-4">
        <InputField
          label={en ? 'Gross salary per month' : 'Bruttolön per månad'}
          value={monthlyGross}
          onChange={(v) => { setMonthlyGross(v); minns('lk:brutto', String(v)); }}
          prefix={en ? '' : 'kr'}
          suffix={en ? 'SEK' : undefined}
          help={en ? 'Enter your monthly salary before tax' : 'Ange din bruttolön per månad före skatt'}
          lang={lang}
          step="any"
          min={0}
          max={500000}
        />

        <div className="mb-4">
          <label htmlFor={kommunId} className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            {en ? 'Municipality' : 'Kommun'}
          </label>
          <div className="relative">
            <select
              id={kommunId}
              value={selectedKommun}
              onChange={(e) => { setSelectedKommun(e.target.value); minns('lk:kommun', e.target.value); if (e.target.value) mat(); }}
              className="w-full appearance-none truncate rounded-xl border border-gray-200 dark:border-gray-600 bg-white dark:bg-dark-surface py-3 pl-4 pr-10 text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-colors"
            >
              <option value="">{en ? 'National average' : 'Rikssnitt'} ({formatDec(rikssnitt, 2, lang)}%)</option>
              {ALLA_KOMMUNER.map(k => (
                <option key={k.name} value={k.name}>
                  {k.name} ({formatDec(k.rate, 2, lang)}%)
                </option>
              ))}
            </select>
            <svg className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500 dark:text-gray-400" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M5 7.5l5 5 5-5" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </div>
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            {en
              ? `Choose your municipality for the right municipal tax rate. ${year} rates (municipality + region): Skatteverket, tax rates per municipality.`
              : `Välj din kommun för korrekt kommunalskattesats. Satser för ${year} (kommun + region): Skatteverket, skattesatser per kommun.`}
          </p>
        </div>

        <div className="mb-4">
          <label htmlFor={jamforId} className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            {en ? 'Compare with another municipality (optional)' : 'Jämför med en annan kommun (valfritt)'}
          </label>
          <div className="relative">
            <select
              id={jamforId}
              value={jamforKommun}
              onChange={(e) => { setJamforKommun(e.target.value); if (e.target.value) mat(); }}
              className="w-full appearance-none truncate rounded-xl border border-gray-200 dark:border-gray-600 bg-white dark:bg-dark-surface py-3 pl-4 pr-10 text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-colors"
            >
              <option value="">{en ? 'No comparison' : 'Ingen jämförelse'}</option>
              {ALLA_KOMMUNER.map(k => (
                <option key={k.name} value={k.name}>
                  {k.name} ({formatDec(k.rate, 2, lang)}%)
                </option>
              ))}
            </select>
            <svg className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500 dark:text-gray-400" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M5 7.5l5 5 5-5" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </div>
        </div>

        <InputField
          label={en ? 'Church fee (%)' : 'Kyrkoavgift (%)'}
          value={kyrkoavgift}
          onChange={setKyrkoavgift}
          prefix="%"
          help={en ? 'Enter the rate if you belong to the Church of Sweden (about 1%). Leave 0 if not a member.' : 'Ange procent om du tillhör Svenska kyrkan (ca 1%). Lämna 0 om ej medlem.'}
          lang={lang}
          step={0.1}
          min={0}
          max={3}
          visaNoll
          decimaler={2}
        />

        <div className="mt-6">
          <BreakdownBar segments={segments} total={result.grossAnnual} lang={lang} />
        </div>
      </div>

      <div>
        <ResultPanel result={result} lang={lang} />
        {jamfor && (
          <p data-jamforelse aria-live="polite" className="mt-4 rounded-xl border border-gray-200 dark:border-gray-600 p-4 text-sm text-gray-700 dark:text-gray-300">
            {en ? (
              <>Same gross salary in {jamfor.name} ({formatDec(jamfor.rate, 2, lang)}%): <strong className="tabular-nums">{formatKr(nettoJamfor, lang)}</strong> net per month, <strong className="tabular-nums">{skillnadKommun >= 0 ? '+' : '−'}{formatKr(Math.abs(skillnadKommun), lang)}</strong> compared
              with {kommun ? kommun.name : 'the national average'} ({formatDec(kommunalskattRate, 2, lang)}%). Same church fee and same year ({year}); the gap comes from the municipal tax rate and, in Stockholm and Tranås, the burial fee.</>
            ) : (
              <>Samma bruttolön i {jamfor.name} ({formatDec(jamfor.rate, 2, lang)} %): <strong className="tabular-nums">{formatKr(nettoJamfor, lang)}</strong> netto per månad, <strong className="tabular-nums">{skillnadKommun >= 0 ? '+' : '−'}{formatKr(Math.abs(skillnadKommun), lang)}</strong> jämfört
              med {kommun ? kommun.name : 'rikssnittet'} ({formatDec(kommunalskattRate, 2, lang)} %). Samma kyrkoavgift och samma år ({year}); skillnaden beror på kommunalskatten och, i Stockholm och Tranås, på begravningsavgiften.</>
            )}
          </p>
        )}
        {year === 2027 && (
          <p className="mt-4 rounded-xl border border-gray-200 dark:border-gray-600 p-4 text-sm text-gray-700 dark:text-gray-300">
            {en ? (
              <>Calculated with the 2027 rules. Compared with 2026: <strong className="tabular-nums">{skillnad >= 0 ? '+' : '−'}{formatKr(Math.abs(skillnad), lang)}</strong> in net salary per month
              ({formatKr(netto2026, lang)} in 2026). Municipal tax {formatDec(kommunalskattRate, 2, lang)}% in 2027 against {formatDec(sats2026, 2, lang)}% in 2026 (Skatteverket and SCB, December 2026).</>
            ) : (
              <>Jämfört med 2026 : <strong className="tabular-nums">{skillnad >= 0 ? '+' : '−'}{Math.abs(skillnad).toLocaleString('sv-SE')} kr</strong> i nettolön per månad
              ({netto2026.toLocaleString('sv-SE')} kr 2026). Kommunalskatt {formatDec(kommunalskattRate, 2, lang)} % 2027 mot {formatDec(sats2026, 2, lang)} % 2026 (Skatteverket och SCB, december 2026).</>
            )}
          </p>
        )}
        <p data-tabellnot className="mt-4 text-xs text-gray-500 dark:text-gray-400">
          {en
            ? 'Your employer’s withholding under the Swedish Tax Agency’s tax table can differ from the tax shown here. The table rounds the rate to a whole percent, uses the highest salary in each band (usually 200 kr) and assumes that 1.16 percentage points of the rate are burial and church fees, which gives a smaller earned income tax credit: up to about 120 kr more tax a month if you pay no church fee (Skatteverket, SKV 433). The difference is settled in your final tax.'
            : 'Skatteavdraget enligt Skatteverkets skattetabell kan skilja sig från skatten här. Tabellen avrundar skattesatsen till hela procent, räknar på den högsta lönen i varje löneintervall (oftast 200 kr) och antar att 1,16 procentenheter av satsen är begravnings- och kyrkoavgift, vilket ger ett lägre jobbskatteavdrag: upp till cirka 120 kr mer skatt i månaden för den som inte betalar kyrkoavgift (Skatteverket, SKV 433). Skillnaden jämnas ut i slutskatten.'}
        </p>
      </div>
    </div>
  );
}
