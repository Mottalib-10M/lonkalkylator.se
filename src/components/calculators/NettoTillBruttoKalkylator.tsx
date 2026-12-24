import { formatDec } from '@/lib/format';
import { useState, useId } from 'react';
import InputField from '../ui/InputField';
import ResultPanel from '../ui/ResultPanel';
import ResultatCollant from '../ui/ResultatCollant';
import { calculateRequiredGross, calculateTakeHome } from '../../lib/tax-engine-se';
import { arsBelopp } from '../../lib/tax-engine-se';
import { ALLA_KOMMUNER as KOMMUNER_2026 } from '../../data/kommuner-2026';
import { ALLA_KOMMUNER_2027 } from '../../data/kommuner-2027';
import { useBeskattningsar } from '../../lib/use-beskattningsar';
import { formatKr } from '../../lib/format';

export default function NettoTillBruttoKalkylator() {
  const [targetNet, setTargetNet] = useState(25000);
  const [selectedKommun, setSelectedKommun] = useState('');
  const kommunId = useId();

  // Årets regler och satser enligt besökarens datum (2027 från den 1 januari 2027)
  const year = useBeskattningsar();
  const ALLA_KOMMUNER = year === 2027 ? ALLA_KOMMUNER_2027 : KOMMUNER_2026;
  const DEFAULT_KOMMUNALSKATT = arsBelopp(year).kommunalskatt;
  const kommun = ALLA_KOMMUNER.find(k => k.name === selectedKommun);
  const kommunalskattRate = kommun?.rate ?? DEFAULT_KOMMUNALSKATT;

  const requiredGross = calculateRequiredGross(targetNet, kommunalskattRate, undefined, kommun?.begravning, year);
  const result = calculateTakeHome({ monthlyGross: requiredGross, kommunalskattRate, begravningsavgiftRate: kommun?.begravning, year });

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div className="space-y-4">
        <InputField
          label="Önskad nettolön per månad"
          value={targetNet}
          onChange={setTargetNet}
          prefix="kr"
          help="Den nettolön du vill ha utbetald per månad"
          step="any"
          min={0}
          max={500000}
        />

        <div className="mb-4">
          <label htmlFor={kommunId} className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Kommun
          </label>
          <div className="relative">
            <select
              id={kommunId}
              value={selectedKommun}
              onChange={(e) => setSelectedKommun(e.target.value)}
              className="w-full appearance-none truncate rounded-xl border border-gray-200 dark:border-gray-600 bg-white dark:bg-dark-surface py-3 pl-4 pr-10 text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-colors"
            >
              <option value="">Rikssnitt ({formatDec(DEFAULT_KOMMUNALSKATT, 2)}%)</option>
              {ALLA_KOMMUNER.map(k => (
                <option key={k.name} value={k.name}>
                  {k.name} ({formatDec(k.rate, 2)}%)
                </option>
              ))}
            </select>
            <svg className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500 dark:text-gray-400" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M5 7.5l5 5 5-5" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </div>
        </div>
      </div>

      <div>
        <ResultatCollant label="Du behöver en bruttolön på" value={`${formatKr(requiredGross)}/mån`} className="mb-6 rounded-2xl border-2 border-accent-500 bg-accent-50 dark:bg-accent-500/10 p-6 text-center">
          <p className="text-sm font-medium text-gray-600 dark:text-gray-400 uppercase tracking-wider">Du behöver en bruttolön på</p>
          <p className="mt-2 text-4xl font-bold text-gray-900 dark:text-white tabular-nums">
            {formatKr(requiredGross)}
          </p>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            per månad &middot; {formatKr(requiredGross * 12)}/år
          </p>
        </ResultatCollant>
        <ResultPanel result={result} principal={false} />
      </div>
    </div>
  );
}
