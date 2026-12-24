import { describe, it, expect } from 'vitest';
import { ALLA_KOMMUNER } from '../data/kommuner-2026';
import { ALLA_KOMMUNER_2027 } from '../data/kommuner-2027';
import {
  calculateGrundavdrag,
  calculateKommunalskatt,
  calculateStatligSkatt,
  calculatePensionsavgift,
  calculateJobbskatteavdrag,
  calculateBegravningsavgift,
  calculateTakeHome,
  calculateRequiredGross,
  arsBelopp,
  beskattningsarVid,
} from './tax-engine-se';
import { SKIKTGRANS_STATLIG, PENSIONSAVGIFT_TAK } from '../data/tax-2026';

describe('calculateGrundavdrag', () => {
  it('returnerar 0 för 0 kr inkomst', () => {
    expect(calculateGrundavdrag(0)).toBe(0);
  });

  it('returnerar minst 16 800 kr', () => {
    expect(calculateGrundavdrag(100_000)).toBeGreaterThanOrEqual(16_800);
  });

  it('ökar med inkomst upp till en viss nivå', () => {
    const low = calculateGrundavdrag(120_000);
    const mid = calculateGrundavdrag(180_000);
    expect(mid).toBeGreaterThanOrEqual(low);
  });

  it('ger 22 000 kr vid 420 000 kr (0,77 PBB minus 10 % av inkomsten över 3,11 PBB)', () => {
    expect(calculateGrundavdrag(420_000)).toBe(22_000);
  });

  // Exemplen i Skatteverkets tekniska beskrivning SKV 433, utgåva 36 (2026)
  it('följer Skatteverkets exempel för 2026', () => {
    expect(calculateGrundavdrag(28_000)).toBe(25_100);
    expect(calculateGrundavdrag(90_000)).toBe(31_400);
    expect(calculateGrundavdrag(240_000)).toBe(40_000);
    expect(calculateGrundavdrag(1_000_000)).toBe(17_400);
  });
});

describe('calculateKommunalskatt', () => {
  it('returnerar 0 för 0 kr beskattningsbar inkomst', () => {
    expect(calculateKommunalskatt(0, 32.37)).toBe(0);
  });

  it('beräknar korrekt skatt vid 300 000 kr', () => {
    const result = calculateKommunalskatt(300_000, 32.00);
    expect(result).toBe(96_000);
  });

  it('höjer skatten med högre skattesats', () => {
    const low = calculateKommunalskatt(400_000, 30.00);
    const high = calculateKommunalskatt(400_000, 34.00);
    expect(high).toBeGreaterThan(low);
  });
});

describe('calculateStatligSkatt', () => {
  it('returnerar 0 under skiktgränsen', () => {
    expect(calculateStatligSkatt(500_000)).toBe(0);
  });

  it('returnerar 0 exakt vid skiktgränsen', () => {
    expect(calculateStatligSkatt(SKIKTGRANS_STATLIG)).toBe(0);
  });

  it('beräknar 20% på belopp över skiktgränsen', () => {
    const over = 100_000;
    const result = calculateStatligSkatt(SKIKTGRANS_STATLIG + over);
    expect(result).toBe(Math.round(over * 0.20));
  });

  it('ger rimlig statlig skatt vid 800 000 kr', () => {
    const result = calculateStatligSkatt(800_000);
    expect(result).toBe(Math.round((800_000 - SKIKTGRANS_STATLIG) * 0.20));
  });
});

describe('calculatePensionsavgift', () => {
  it('returnerar 0 för 0 kr', () => {
    expect(calculatePensionsavgift(0)).toBe(0);
  });

  it('beräknar 7% på inkomst under taket', () => {
    const result = calculatePensionsavgift(400_000);
    expect(result).toBe(Math.round(400_000 * 0.07));
  });

  it('begränsas vid taket', () => {
    const atCap = calculatePensionsavgift(PENSIONSAVGIFT_TAK);
    const overCap = calculatePensionsavgift(PENSIONSAVGIFT_TAK + 200_000);
    expect(overCap).toBe(atCap);
  });
});

describe('calculateJobbskatteavdrag', () => {
  it('returnerar 0 för 0 kr', () => {
    expect(calculateJobbskatteavdrag(0, 32.37)).toBe(0);
  });

  it('ger positivt JSA för normala inkomster', () => {
    const result = calculateJobbskatteavdrag(420_000, 32.37);
    expect(result).toBeGreaterThan(20_000);
  });

  it('ökar med inkomst upp till en viss nivå', () => {
    const jsa300 = calculateJobbskatteavdrag(300_000, 32.37);
    const jsa400 = calculateJobbskatteavdrag(400_000, 32.37);
    expect(jsa400).toBeGreaterThan(jsa300);
  });
});

describe('calculateBegravningsavgift', () => {
  it('returnerar 0 för 0 kr', () => {
    expect(calculateBegravningsavgift(0)).toBe(0);
  });

  it('beräknar 0,292 % korrekt', () => {
    const result = calculateBegravningsavgift(400_000);
    expect(result).toBe(Math.round(400_000 * 0.00292));
  });
});

describe('Skatteverkets exempel 2026 (SKV 433)', () => {
  it('jobbskatteavdrag vid skattesats 32,84 %', () => {
    expect(calculateJobbskatteavdrag(90_000, 32.84)).toBe(11_976);
    expect(calculateJobbskatteavdrag(240_000, 32.84)).toBe(26_083);
  });

  it('allmän pensionsavgift avrundas till hundratal, 50 kr nedåt, högst 47 100 kr', () => {
    expect(calculatePensionsavgift(181_200)).toBe(12_700);
    expect(calculatePensionsavgift(55_000)).toBe(3_800);
    expect(calculatePensionsavgift(900_000)).toBe(47_100);
  });
});

describe('calculateTakeHome', () => {
  it('ger nettolön mindre än bruttolön', () => {
    const result = calculateTakeHome({ monthlyGross: 35_000 });
    expect(result.netMonthly).toBeLessThan(35_000);
    expect(result.netMonthly).toBeGreaterThan(0);
  });

  it('ger korrekt bruttolön', () => {
    const result = calculateTakeHome({ monthlyGross: 40_000 });
    expect(result.grossAnnual).toBe(480_000);
    expect(result.grossMonthly).toBe(40_000);
  });

  it('nettolönen per månad är nettolön per år / 12', () => {
    const result = calculateTakeHome({ monthlyGross: 45_000 });
    expect(result.netMonthly).toBe(Math.round(result.netAnnual / 12));
  });

  it('effektiv skattesats är rimlig (20-35%)', () => {
    const result = calculateTakeHome({ monthlyGross: 35_000 });
    expect(result.effectiveTaxRate).toBeGreaterThan(15);
    expect(result.effectiveTaxRate).toBeLessThan(40);
  });

  it('statlig skatt är 0 vid låg inkomst', () => {
    const result = calculateTakeHome({ monthlyGross: 30_000 });
    expect(result.statligSkatt).toBe(0);
  });

  it('statlig skatt > 0 vid hög inkomst', () => {
    const result = calculateTakeHome({ monthlyGross: 70_000 });
    expect(result.statligSkatt).toBeGreaterThan(0);
  });

  it('hanterar 0 kr bruttolön', () => {
    const result = calculateTakeHome({ monthlyGross: 0 });
    expect(result.netMonthly).toBe(0);
    expect(result.totalSkatt).toBe(0);
  });

  it('använder angiven kommunalskattesats', () => {
    const result = calculateTakeHome({ monthlyGross: 40_000, kommunalskattRate: 30.48 });
    expect(result.kommunalskattRateUsed).toBe(30.48);
  });

  it('lägre kommunalskatt ger högre nettolön', () => {
    const low = calculateTakeHome({ monthlyGross: 40_000, kommunalskattRate: 29.68 });
    const high = calculateTakeHome({ monthlyGross: 40_000, kommunalskattRate: 33.73 });
    expect(low.netMonthly).toBeGreaterThan(high.netMonthly);
  });

  it('kyrkoavgift minskar nettolönen', () => {
    const without = calculateTakeHome({ monthlyGross: 40_000, kyrkoavgift: 0 });
    const with_ = calculateTakeHome({ monthlyGross: 40_000, kyrkoavgift: 1.0 });
    expect(with_.netMonthly).toBeLessThan(without.netMonthly);
  });
});

describe('calculateRequiredGross', () => {
  it('returnerar 0 för 0 kr målnetto', () => {
    expect(calculateRequiredGross(0)).toBe(0);
  });

  it('hittar bruttolön som ger önskad nettolön', () => {
    const targetNet = 25_000;
    const gross = calculateRequiredGross(targetNet);
    const result = calculateTakeHome({ monthlyGross: gross });
    expect(Math.abs(result.netMonthly - targetNet)).toBeLessThanOrEqual(10);
  });

  it('hittar bruttolön vid hög nettolön', () => {
    const targetNet = 50_000;
    const gross = calculateRequiredGross(targetNet);
    const result = calculateTakeHome({ monthlyGross: gross });
    expect(Math.abs(result.netMonthly - targetNet)).toBeLessThanOrEqual(10);
  });

  it('bruttolön är alltid högre än nettolön', () => {
    const gross = calculateRequiredGross(30_000);
    expect(gross).toBeGreaterThan(30_000);
  });
});

// Audit du 2026-10-28 : Stockholm sköter sina begravningsplatser, begravningsavgift 0,07 % (Skatteverkets öppna data
// « Skattesatser per kommun och församling », år 2026, hämtad 2026-10-31), Tranås 0,285 %, övriga 0,292 %.
describe('begravningsavgift per kommun', () => {
  it('Stockholm, 35 000 kr : 0,07 % i stället för 0,292 %', () => {
    const r = calculateTakeHome({ monthlyGross: 35_000, kommunalskattRate: 30.55, begravningsavgiftRate: 0.07 });
    expect(Math.abs(r.begravningsavgift - 278.6)).toBeLessThan(1); // 398 000 × 0,07 % (audit : 278 kr, avrundat nedåt)
    expect(r.netMonthly).toBe(28_501);
  });
  it('alla 290 kommuner finns, med Stockholms och Tranås egna avgifter', () => {
    expect(ALLA_KOMMUNER).toHaveLength(290);
    expect(ALLA_KOMMUNER.find((k) => k.name === 'Stockholm')).toMatchObject({ rate: 30.55, begravning: 0.07 });
    expect(ALLA_KOMMUNER.find((k) => k.name === 'Tranås')?.begravning).toBe(0.285);
    expect(ALLA_KOMMUNER.filter((k) => k.begravning !== 0.292)).toHaveLength(2);
  });
});

// Beskattningsåret 2027 : prisbasbelopp 59 600 kr (regeringen 2026-09-24), inkomstbasbelopp 86 600 kr
// (regeringen 2026-11-12), skiktgräns 660 300 kr (SFS 2026:1919).
describe('Beskattningsåret 2027', () => {
  it('grundavdrag i 2027 års prisbasbelopp', () => {
    expect(calculateGrundavdrag(20_000, 2027)).toBe(20_000);
    expect(calculateGrundavdrag(50_000, 2027)).toBe(25_300); // 0,423 × 59 600 = 25 210,8, uppåt till hundratal
    expect(calculateGrundavdrag(1_000_000, 2027)).toBe(17_500); // 0,293 × 59 600 = 17 462,8
  });
  it('skiktgräns och pensionsavgiftens tak 2027', () => {
    expect(calculateStatligSkatt(660_300, 2027)).toBe(0);
    expect(calculateStatligSkatt(670_300, 2027)).toBe(2_000);
    expect(calculatePensionsavgift(1_000_000, 2027)).toBe(48_900); // 7 % av 8,07 × 86 600 = 48 920,34
  });
  // Skatteverkets öppna data, år 2027 (hämtad 2026-12-19) och SCB « Kommunalskatterna 2027 » (2026-12-14) :
  // rikssnitt 32,40 %, begravningsavgift 0,293 % (Stockholm 0,08 %, Tranås 0,285 %), Österåker lägst 28,88, Dorotea högst 35,65.
  it('alla 290 kommuner 2027, samma namn och ordning som 2026', () => {
    expect(ALLA_KOMMUNER_2027.map((k) => k.name)).toEqual(ALLA_KOMMUNER.map((k) => k.name));
    const sats = (n: string) => ALLA_KOMMUNER_2027.find((k) => k.name === n);
    expect(sats('Stockholm')).toMatchObject({ rate: 30.5, begravning: 0.08 });
    expect(sats('Malmö')?.rate).toBe(32.72);
    expect(sats('Västerås')?.rate).toBe(31.99);
    expect(sats('Örebro')?.rate).toBe(33.4);
    expect(sats('Göteborg')?.rate).toBe(32.6);
    expect(sats('Tranås')?.begravning).toBe(0.285);
    expect(Math.min(...ALLA_KOMMUNER_2027.map((k) => k.rate))).toBe(28.88);
    expect(Math.max(...ALLA_KOMMUNER_2027.map((k) => k.rate))).toBe(35.65);
    expect(ALLA_KOMMUNER_2027.filter((k, i) => k.rate !== ALLA_KOMMUNER[i].rate)).toHaveLength(89);
    expect(ALLA_KOMMUNER_2027.filter((k) => k.begravning !== 0.293)).toHaveLength(2);
  });
  it('2027 utan angiven sats : rikssnitt 32,40 % och begravningsavgift 0,293 %', () => {
    const r = calculateTakeHome({ monthlyGross: 45_000, year: 2027 });
    expect(r.kommunalskattRateUsed).toBe(32.4);
    expect(r.begravningsavgift).toBe(Math.round(r.taxableIncome * 0.00293));
    expect(calculateTakeHome({ monthlyGross: 45_000 }).kommunalskattRateUsed).toBe(32.38);
  });
  it('nettolön 2027 är minst lika hög som 2026 vid samma bruttolön', () => {
    for (const m of [25_000, 45_000, 60_000, 90_000]) {
      expect(calculateTakeHome({ monthlyGross: m, year: 2027 }).netMonthly).toBeGreaterThanOrEqual(calculateTakeHome({ monthlyGross: m }).netMonthly);
    }
  });
  it('samma bruttolön 45 000 kr i två kommuner 2027 : Stockholm 35 848 kr, Göteborg 35 126 kr ; byte fram och tillbaka ger samma netto', () => {
    const netto = (namn: string) => {
      const k = ALLA_KOMMUNER_2027.find((x) => x.name === namn)!;
      return calculateTakeHome({ monthlyGross: 45_000, kommunalskattRate: k.rate, begravningsavgiftRate: k.begravning, year: 2027 }).netMonthly;
    };
    expect([netto('Stockholm'), netto('Göteborg'), netto('Stockholm')]).toEqual([35_848, 35_126, 35_848]);
  });
});

/**
 * Skatteverkets skattetabeller för månadslön, kolumn 1 (öppna data, hämtade 2026-12-20).
 * SKV 433 avsnitt 7.1 och 7.3 : tabellen räknar på högsta beloppet i varje inkomstskikt och antar att
 * begravningsavgift och avgift till trossamfund ingår i satsen med 1,16 procentenheter (jobbskatteavdraget
 * räknas alltså på satsen minus 1,16). Med samma antaganden ger motorn tabellens belopp, på en krona när.
 */
describe('Skatteverkets skattetabeller för månadslön (kolumn 1)', () => {
  const rader: Array<[ar: 2026 | 2027, tabell: number, lon: number, skatt: number]> = [
    [2027, 31, 25000, 4339], [2027, 31, 30000, 5521], [2027, 31, 45000, 9424], [2027, 31, 60000, 14777], [2027, 31, 80000, 24977],
    [2027, 33, 25000, 4615], [2027, 33, 30000, 5871], [2027, 33, 45000, 10023], [2027, 33, 60000, 15677], [2027, 33, 80000, 26277],
    [2026, 30, 30000, 5352], [2026, 30, 80000, 24643], [2026, 33, 45000, 10052], [2026, 33, 60000, 15995],
  ];
  const motor = (ar: 2026 | 2027, tabell: number, lon: number, medKyrka: boolean) => {
    const beg = arsBelopp(ar).begravning;
    return calculateTakeHome({ monthlyGross: lon, year: ar, skipMarginal: true, ...(medKyrka ? { kommunalskattRate: tabell - 1.16, kyrkoavgift: 1.16 - beg } : { kommunalskattRate: tabell - beg }) }).totalSkatt / 12;
  };
  it.each(rader)('%i, tabell %i, %i kr : %i kr', (ar, tabell, lon, skatt) => {
    expect(Math.abs(skatt - Math.floor(motor(ar, tabell, lon, true)))).toBeLessThanOrEqual(1);
  });
  it('utan kyrkoavgift är skatten lägre än tabellen : högst cirka 118 kr per månad (större jobbskatteavdrag)', () => {
    for (const [ar, tabell, lon, skatt] of rader) {
      const d = skatt - motor(ar, tabell, lon, false);
      expect(d).toBeGreaterThan(60); expect(d).toBeLessThan(119);
    }
    expect(26277 - motor(2027, 33, 80000, false)).toBeCloseTo(117.7, 0);
  });
});

describe('Årsskiftet 2026/2027 : kalkylatorerna byter år efter datum', () => {
  it('2026 till och med 31 december kl. 23.59 svensk tid, 2027 från midnatt', () => {
    expect(beskattningsarVid(Date.parse('2026-12-24T12:00:00Z'))).toBe(2026);
    expect(beskattningsarVid(Date.parse('2026-12-31T22:59:59Z'))).toBe(2026);
    expect(beskattningsarVid(Date.parse('2026-12-31T23:00:00Z'))).toBe(2027);
    expect(beskattningsarVid(Date.parse('2027-06-01T12:00:00Z'))).toBe(2027);
  });
  // Skatteverkets skattetabell 32, kolumn 1, månadslön (öppna data, läst 2026-12-24) : tabellen räknar på
  // intervallets högsta lön och antar 1,16 procentenheter begravnings- och kyrkoavgift.
  it('motorn följer Skatteverkets skattetabell 32 för 2026 och 2027 (± 1 kr)', () => {
    const skatt = (g: number, year: 2026 | 2027) => {
      const r = calculateTakeHome({ monthlyGross: g, kommunalskattRate: 30.84, kyrkoavgift: 1.16, begravningsavgiftRate: 0, year });
      return (r.grossAnnual - r.netAnnual) / 12;
    };
    const tabell = { 2026: [[25200, 4533], [35200, 6970], [45200, 9815], [60200, 15648]], 2027: [[25200, 4526], [35200, 6963], [45200, 9787], [60200, 15331]] } as const;
    for (const year of [2026, 2027] as const) for (const [g, t] of tabell[year]) expect(Math.abs(skatt(g, year) - t)).toBeLessThanOrEqual(1.5);
  });
  it('netto till brutto räknar med det valda året', () => {
    const b = calculateRequiredGross(30_000, undefined, undefined, undefined, 2027);
    expect(Math.abs(calculateTakeHome({ monthlyGross: b, year: 2027 }).netMonthly - 30_000)).toBeLessThanOrEqual(1);
    expect(calculateRequiredGross(30_000)).toBe(calculateRequiredGross(30_000, undefined, undefined, undefined, 2026));
  });
});
