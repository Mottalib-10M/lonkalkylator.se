import { useId, useState } from 'react';

interface Props {
  label: string;
  value: number;
  onChange: (v: number) => void;
  prefix?: string;
  suffix?: string;
  min?: number;
  max?: number;
  step?: number;
  help?: string;
  /** Affiche « 0 » au lieu d'un champ vide (kyrkoavgift : 0 = pas membre, 2026-10-12). */
  visaNoll?: boolean;
  /** Décimales affichées (kyrkoavgift 1,2 %) ; 0 par défaut. */
  decimaler?: number;
  lang?: string;
}

export default function InputField({ label, value, onChange, prefix = 'kr', suffix, min = 0, max, help, visaNoll = false, decimaler = 0, lang }: Props) {
  const id = useId();
  const loc = lang === 'en' ? 'en-GB' : 'sv-SE';
  // Texte brut pendant la saisie. Sans lui, un champ vide vaut zéro, React le
  // réécrit, et le champ ne peut plus être effacé.
  const [texte, setTexte] = useState<string | null>(null);

  const affiche = texte !== null
    ? texte
    : Number.isFinite(value) && (value !== 0 || visaNoll)
      ? value.toLocaleString(loc, { maximumFractionDigits: decimaler })
      : '';

  return (
    <div className="mb-4">
      <label htmlFor={id} className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
        {label}
      </label>
      <div className="relative">
        {prefix && (
          <span className="absolute inset-y-0 left-0 flex items-center pl-4 text-gray-500 dark:text-gray-400 pointer-events-none font-medium">
            {prefix}
          </span>
        )}
        <input
          id={id}
          type="text"
          inputMode="decimal"
          value={affiche}
          onChange={(e) => {
            const brut = e.target.value.replace(/[^\d.,\s\u00a0\u202f]/g, '');
            setTexte(brut);
            // en : la virgule groupe les milliers ; sv : elle porte les décimales
            const n = parseFloat(lang === 'en' ? brut.replace(/[\s\u00a0\u202f,]/g, '') : brut.replace(/[\s\u00a0\u202f]/g, '').replace(',', '.'));
            onChange(Number.isFinite(n) && n >= 0 ? (max !== undefined ? Math.min(n, max) : n) : 0);
          }}
          onFocus={() => setTexte(value ? value.toLocaleString(loc, { maximumFractionDigits: decimaler, useGrouping: false }) : '')}
          onBlur={() => setTexte(null)}
          className={`w-full rounded-xl border border-gray-200 dark:border-gray-600 bg-white dark:bg-dark-surface py-3 text-lg font-medium tabular-nums text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-colors ${prefix ? 'pl-10' : 'pl-4'} ${suffix ? 'pr-16' : 'pr-4'}`}
          aria-describedby={help ? `${id}-help` : undefined}
        />
        {suffix && (
          <span className="absolute inset-y-0 right-0 flex items-center pr-4 text-gray-500 dark:text-gray-400 pointer-events-none text-sm">
            {suffix}
          </span>
        )}
      </div>
      {help && (
        <p id={`${id}-help`} className="mt-1 text-xs text-gray-500 dark:text-gray-400">{help}</p>
      )}
    </div>
  );
}
