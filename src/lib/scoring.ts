/**
 * Mirrors server-side Postgres level formula in private.compute_level(p_xp):
 * XP required to reach level L: 75 * (L - 1)^2 + 125 * (L - 1)
 * L1 = 0, L2 = 200, L3 = 550, L4 = 1050, L5 = 1700 ...
 * Note: Actual XP & level mutations are ALWAYS computed and persisted on Postgres.
 */
export function xpForLevel(level: number): number {
  const n = Math.max(1, level) - 1;
  return 75 * n * n + 125 * n;
}

export function getLevelProgress(totalXp: number, currentLevel: number) {
  const currentFloor = xpForLevel(currentLevel);
  const nextCeiling = xpForLevel(currentLevel + 1);
  const span = Math.max(1, nextCeiling - currentFloor);
  const gainedInLevel = Math.max(0, totalXp - currentFloor);
  const pct = Math.min(100, Math.round((gainedInLevel / span) * 100));
  return {
    currentFloor,
    nextCeiling,
    gainedInLevel,
    neededForNext: Math.max(0, nextCeiling - totalXp),
    percent: pct,
  };
}

export function getRankTitle(level: number): string {
  if (level >= 25) return 'Büyük Üstat';
  if (level >= 18) return 'Zihin Mimarı';
  if (level >= 12) return 'Stratejist';
  if (level >= 8) return 'Bilge';
  if (level >= 5) return 'Kâşif';
  if (level >= 3) return 'Çırak Bilgin';
  return 'Yeni Yarışmacı';
}

export function formatNumber(n: number | null | undefined): string {
  return new Intl.NumberFormat('tr-TR').format(Math.round(n || 0));
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins === 0) return `${secs} sn`;
  return `${mins} dk ${secs} sn`;
}

export function getTodayDateKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getIsoWeekKey(date = new Date()): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export const MODE_LABELS: Record<string, string> = {
  general_knowledge: 'Genel Kültür',
  quick_quiz: 'Hızlı Quiz',
  daily_challenge: 'Günlük Meydan Okuma',
  endless: 'Sonsuz Mod',
  logic: 'Mantık Oyunu',
  memory: 'Hafıza Oyunu',
  multiplayer: '1v1 Arena',
};

export const SUB_MODE_LABELS: Record<string, string> = {
  standard: 'Standart',
  quick_10: '10 Soruluk Test',
  quick_20: '20 Soruluk Test',
  timed: 'Süreli Test',
  fast_answer: 'Hızlı Cevap (10sn)',
  category: 'Kategori Quiz',
  mixed: 'Karışık Quiz',
  'sayi-dizileri': 'Sayı Dizileri',
  'mantiksal-cikarim': 'Mantıksal Çıkarım',
  'sekil-oruntuleri': 'Şekil Örüntüleri',
  'problem-cozme': 'Problem Çözme',
  'matematik-bulmaca': 'Matematiksel Bulmacalar',
  'dikkat-testi': 'Dikkat Testi (Stroop)',
  'kart-eslestirme': 'Kart Eşleştirme',
  'sayi-hafizasi': 'Sayı Hafızası',
  'kelime-hafizasi': 'Kelime Hafızası',
  'gorsel-hafiza': 'Görsel Hafıza',
  'kisa-sureli-bellek': 'Kısa Süreli Bellek',
};
