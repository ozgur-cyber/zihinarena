import type { Difficulty } from './types';

export interface LogicPuzzle {
  id: string;
  prompt: string;
  visual?: string[]; // e.g., sequence items or pattern grid tokens
  stroopWord?: { text: string; colorHex: string; targetColorName: string };
  options: string[];
  correctIndex: number;
  explanation: string;
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildNumberOptions(answer: number): { options: string[]; correctIndex: number } {
  const set = new Set<number>([answer]);
  const deltas = [-12, -9, -7, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 7, 9, 12];
  let guard = 0;
  while (set.size < 4 && guard < 40) {
    guard++;
    const candidate = answer + deltas[randInt(0, deltas.length - 1)];
    if (candidate !== answer && (answer >= 0 ? candidate >= 0 : true)) {
      set.add(candidate);
    }
  }
  const ordered = shuffle(Array.from(set)).map(String);
  return { options: ordered, correctIndex: ordered.indexOf(String(answer)) };
}

/** 1. Sayı Dizileri */
function generateNumberSequences(count: number, difficulty: Difficulty): LogicPuzzle[] {
  const puzzles: LogicPuzzle[] = [];
  for (let i = 0; i < count; i++) {
    const kind = i % 4;
    let seq: number[] = [];
    let nextVal = 0;
    let explanation = '';

    if (kind === 0) {
      // Arithmetic progression
      const start = randInt(2, 25);
      const step = difficulty === 'hard' ? randInt(7, 19) : randInt(3, 11);
      seq = [0, 1, 2, 3, 4].map((k) => start + k * step);
      nextVal = start + 5 * step;
      explanation = `Her adımda +${step} ekleniyor (${seq[4]} + ${step} = ${nextVal}).`;
    } else if (kind === 1) {
      // Increasing difference (+d, +d+step, ...)
      const start = randInt(2, 15);
      const base = randInt(2, 5);
      const inc = difficulty === 'easy' ? 1 : randInt(2, 4);
      seq = [start];
      for (let k = 0; k < 4; k++) {
        seq.push(seq[seq.length - 1] + base + k * inc);
      }
      const nextStep = base + 4 * inc;
      nextVal = seq[seq.length - 1] + nextStep;
      explanation = `Artış miktarı her adımda +${inc} büyüyor. Sonraki artış +${nextStep} (${seq[4]} + ${nextStep} = ${nextVal}).`;
    } else if (kind === 2) {
      // Geometric / double + offset
      const start = randInt(2, 5);
      const mult = 2;
      const offset = difficulty === 'hard' ? randInt(1, 3) : 0;
      seq = [start];
      for (let k = 0; k < 4; k++) {
        seq.push(seq[seq.length - 1] * mult + offset);
      }
      nextVal = seq[seq.length - 1] * mult + offset;
      explanation =
        offset === 0
          ? `Her sayı bir öncekinin ${mult} katıdır (${seq[4]} × ${mult} = ${nextVal}).`
          : `Her sayı (×${mult} + ${offset}) kuralıyla ilerliyor (${seq[4]} × ${mult} + ${offset} = ${nextVal}).`;
    } else {
      // Fibonacci-like
      const a = randInt(2, 8);
      const b = randInt(3, 11);
      seq = [a, b, a + b, a + 2 * b, 2 * a + 3 * b];
      nextVal = seq[3] + seq[4];
      explanation = `Her sayı kendinden önceki iki sayının toplamına eşittir (${seq[3]} + ${seq[4]} = ${nextVal}).`;
    }

    const { options, correctIndex } = buildNumberOptions(nextVal);
    puzzles.push({
      id: `seq-${i}-${Date.now()}`,
      prompt: 'Aşağıdaki sayı dizisinde soru işareti (?) yerine hangi sayı gelmelidir?',
      visual: [...seq.map(String), '?'],
      options,
      correctIndex,
      explanation,
    });
  }
  return puzzles;
}

/** 2. Mantıksal Çıkarım */
const DEDUCTION_POOL: Omit<LogicPuzzle, 'id'>[] = [
  {
    prompt: 'Tüm mühendisler analitik düşünür. Bazı mühendisler satranç ustasıdır. Bu öncüllerden KESİN olarak hangisi çıkarılabilir?',
    options: [
      'Tüm satranç ustaları mühendistir',
      'Bazı satranç ustaları analitik düşünür',
      'Analitik düşünen herkes mühendistir',
      'Hiçbir satranç ustası mühendis değildir',
    ],
    correctIndex: 1,
    explanation: 'Satranç ustası olan mühendisler, tüm mühendisler gibi analitik düşündüğü için bazı satranç ustaları kesinlikle analitik düşünür.',
  },
  {
    prompt: 'Ayşe, Burak\'tan uzundur. Can, Ayşe\'den kısadır ama Deniz\'den uzundur. Burak, Deniz\'den kısadır. En kısa kişi kimdir?',
    options: ['Ayşe', 'Can', 'Deniz', 'Burak'],
    correctIndex: 3,
    explanation: 'Ayşe > Can > Deniz > Burak sıralamasına göre en kısa kişi Burak\'tır.',
  },
  {
    prompt: '"Yağmur yağarsa sokaklar ıslanır." Sokaklar ıslak DEĞİLSE hangi sonuç kesindir?',
    options: [
      'Yağmur yağmıştır',
      'Yağmur yağmamıştır',
      'Rüzgar esmektedir',
      'Kesin bir çıkarım yapılamaz',
    ],
    correctIndex: 1,
    explanation: 'Modus Tollens (karşıt ters) kuralı gereği P ⇒ Q doğru ve ¬Q doğruysa ¬P (yağmur yağmamıştır) kesindir.',
  },
  {
    prompt: 'Bir yarışta 2. sıradaki koşucuyu geçerseniz kaçıncı sırada olursunuz?',
    options: ['1. sıra', '2. sıra', '3. sıra', '4. sıra'],
    correctIndex: 1,
    explanation: '2. sıradaki koşucunun yerini almış olursunuz, yani 2. sıraya yükselirsiniz.',
  },
  {
    prompt: 'Üç kutu var: Elma, Armut ve Karışık. TÜM etiketler yanlış yapıştırılmış. "Karışık" etiketli kutudan bir elma çekerseniz, "Armut" etiketli kutuda ne vardır?',
    options: ['Sadece Elma', 'Sadece Armut', 'Karışık (Elma ve Armut)', 'Boştur'],
    correctIndex: 2,
    explanation: '"Karışık" etiketi yanlış olduğuna göre ve içinden elma çıktığına göre o kutu Sadece Elma\'dır. "Armut" kutusu da Armut olamayacağı için mecburen Karışık\'tır.',
  },
  {
    prompt: 'Hiçbir sürüngen sıcakkanlı değildir. Tüm kuşlar sıcakkanlıdır. Bu bilgilere göre hangisi kesindir?',
    options: [
      'Bazı kuşlar sürüngendir',
      'Hiçbir kuş sürüngen değildir',
      'Tüm sıcakkanlılar kuştur',
      'Sürüngenler uçabilir',
    ],
    correctIndex: 1,
    explanation: 'Sürüngenler ve sıcakkanlılar ayrık kümelerdir; kuşlar sıcakkanlılar alt kümesinde olduğundan hiçbir kuş sürüngen olamaz.',
  },
  {
    prompt: 'Eğer bir sayı 12\'ye tam bölünüyorsa, aşağıdakilerden hangisine KESİN olarak tam bölünür?',
    options: ['8', '9', '6', '18'],
    correctIndex: 2,
    explanation: '6, 12\'nin bir bölenidir (12 = 6 × 2). Dolayısıyla 12\'nin her katı 6\'ya tam bölünür.',
  },
  {
    prompt: 'Beş kardeşin hepsi aynı anda bir odada: Ali kitap okuyor, Banu yemek pişiriyor, Cem satranç oynuyor, Derya çamaşır katlıyor. 5. kardeş Emre ne yapıyor?',
    options: ['Uyuyor', 'Satranç oynuyor', 'Kitap okuyor', 'Müzik dinliyor'],
    correctIndex: 1,
    explanation: 'Satranç iki kişiyle oynanır; diğer herkes tekil işler yaptığına göre Emre, Cem ile satranç oynamaktadır.',
  },
  {
    prompt: 'A, B ve C şehirleri doğrusal bir yol üzerindedir. A ile B arası 40 km, B ile C arası 25 km\'dir. A ile C arası EN AZ kaç km olabilir?',
    options: ['15 km', '25 km', '40 km', '65 km'],
    correctIndex: 0,
    explanation: 'C şehri A ile B arasında yer alırsa |AC| = |AB| - |BC| = 40 - 25 = 15 km olur.',
  },
  {
    prompt: 'Bir dijital saatte rakamlar 24 saatlik formatta gösteriliyor. Saat 14:45\'ten 3 saat 35 dakika sonra saat kaçı gösterir?',
    options: ['17:20', '18:10', '18:20', '18:30'],
    correctIndex: 2,
    explanation: '14:45 + 3 saat = 17:45; üzerine 35 dakika eklendiğinde 18:20 olur.',
  },
];

/** 3. Şekil Örüntüleri */
function generateShapePatterns(count: number): LogicPuzzle[] {
  const symbolSets = [
    ['▲', '◆', '●', '■'],
    ['★', '✦', '❖', '◈'],
    ['⬆', '➡', '⬇', '⬅'],
    ['◐', '◓', '◑', '◒'],
  ];
  const puzzles: LogicPuzzle[] = [];
  for (let i = 0; i < count; i++) {
    const syms = symbolSets[i % symbolSets.length];
    const mode = i % 3;
    let seq: string[] = [];
    let answer = '';
    let explanation = '';

    if (mode === 0) {
      // Cyclic rotation
      const offset = randInt(0, 3);
      seq = [0, 1, 2, 3, 4].map((k) => syms[(offset + k) % 4]);
      answer = syms[(offset + 5) % 4];
      explanation = `Semboller 4'lü döngüsel sırayla (${syms.join(' → ')}) tekrar etmektedir.`;
    } else if (mode === 1) {
      // Pair repetition A B B A B ? -> B (or A A B B C C)
      seq = [syms[0], syms[0], syms[1], syms[1], syms[2]];
      answer = syms[2];
      explanation = 'Her sembol iki kez üst üste tekrarlandıktan sonra sıradaki sembole geçiliyor.';
    } else {
      // Alternating anchor: A B A C A ?
      seq = [syms[0], syms[1], syms[0], syms[2], syms[0]];
      answer = syms[3];
      explanation = `Tek sıralarda sabit ${syms[0]} yer alırken, çift sıralarda sırayla ${syms[1]}, ${syms[2]}, ${syms[3]} geliyor.`;
    }

    const opts = shuffle([...syms]);
    puzzles.push({
      id: `shape-${i}-${Date.now()}`,
      prompt: 'Görsel örüntüdeki kuralı bulun ve soru işareti (?) yerine gelecek sembolü seçin:',
      visual: [...seq, '?'],
      options: opts,
      correctIndex: opts.indexOf(answer),
      explanation,
    });
  }
  return puzzles;
}

/** 4. Problem Çözme */
const PROBLEM_SOLVING_POOL: Omit<LogicPuzzle, 'id'>[] = [
  {
    prompt: 'Bir salyangoz 10 metrelik kuyunun dibindedir. Gündüz 3 metre tırmanıp gece 2 metre kaymaktadır. Kuyunun ağzına kaçıncı günün sonunda ulaşır?',
    options: ['7. gün', '8. gün', '9. gün', '10. gün'],
    correctIndex: 1,
    explanation: 'İlk 7 günde net 7 metre yükselir. 8. günün gündüzünde +3 metre daha tırmanarak 10 metreye ulaşır ve dışarı çıkar!',
  },
  {
    prompt: 'Bir raket ve bir topun toplam fiyatı 110 TL\'dir. Raket, toptan 100 TL daha pahalıdır. Top kaç TL\'dir?',
    options: ['10 TL', '5 TL', '15 TL', '1 TL'],
    correctIndex: 1,
    explanation: 'Top = x, Raket = x + 100. 2x + 100 = 110 ⇒ 2x = 10 ⇒ x = 5 TL (Raket 105 TL).',
  },
  {
    prompt: '5 makine 5 dakikada 5 parça üretiyorsa, 100 makine 100 parçayı kaç dakikada üretir?',
    options: ['1 dakika', '5 dakika', '20 dakika', '100 dakika'],
    correctIndex: 1,
    explanation: 'Her 1 makine 5 dakikada 1 parça üretir. Dolayısıyla 100 makine eş zamanlı çalışarak 5 dakikada 100 parça üretir.',
  },
  {
    prompt: 'Bir göldeki nilüfer yaprakları her gün alanını ikiye katlıyor. Gölün tamamı 48 günde kaplanıyorsa, gölün yarısı kaçıncı günde kaplanmıştır?',
    options: ['24. gün', '36. gün', '46. gün', '47. gün'],
    correctIndex: 3,
    explanation: 'Alan her gün 2 katına çıktığı için 48. günde tam dolan göl, bir gün önce yani 47. günde tam yarısındadır.',
  },
  {
    prompt: 'Bir odada 6 kişi var ve herkes diğer herkesle tam bir kez tokalaşıyor. Toplam kaç tokalaşma gerçekleşir?',
    options: ['12', '15', '18', '30'],
    correctIndex: 1,
    explanation: 'Kombinasyon formülü C(6,2) = (6 × 5) / 2 = 15 tokalaşma gerçekleşir.',
  },
  {
    prompt: 'Bir baba 36, oğlu 6 yaşındadır. Kaç yıl sonra babanın yaşı oğlunun yaşının tam 3 katı olur?',
    options: ['6 yıl', '9 yıl', '12 yıl', '15 yıl'],
    correctIndex: 1,
    explanation: '36 + t = 3(6 + t) ⇒ 36 + t = 18 + 3t ⇒ 2t = 18 ⇒ t = 9 yıl sonra (45 ve 15).',
  },
  {
    prompt: '1\'den 100\'e kadar olan tam sayılar yazıldığında "9" rakamı toplam kaç kez kullanılır?',
    options: ['10', '18', '19', '20'],
    correctIndex: 3,
    explanation: 'Birler basamağında 10 kez (9, 19, ..., 99) ve onlar basamağında 10 kez (90, 91, ..., 99) olmak üzere toplam 20 kez geçer.',
  },
  {
    prompt: 'Bir trende 3 vagon var. 1. vagonda 24, 2. vagonda 18, 3. vagonda 30 yolcu bulunuyor. Tüm vagonlarda eşit sayıda yolcu olması için her vagonda kaç kişi olmalı?',
    options: ['22', '24', '25', '26'],
    correctIndex: 1,
    explanation: 'Toplam 24 + 18 + 30 = 72 yolcu. 72 / 3 = 24 yolcu.',
  },
];

/** 5. Matematiksel Bulmacalar */
function generateMathPuzzles(count: number, difficulty: Difficulty): LogicPuzzle[] {
  const puzzles: LogicPuzzle[] = [];
  for (let i = 0; i < count; i++) {
    const kind = i % 4;
    let prompt = '';
    let answer = 0;
    let explanation = '';

    if (kind === 0) {
      const a = randInt(12, difficulty === 'hard' ? 49 : 29);
      const b = randInt(3, 9);
      const c = randInt(8, 35);
      answer = a * b - c;
      prompt = `İşlemin sonucu kaçtır: (${a} × ${b}) − ${c} = ?`;
      explanation = `${a} × ${b} = ${a * b}; ${a * b} − ${c} = ${answer}.`;
    } else if (kind === 1) {
      // Linear equation ax + b = c
      const x = randInt(3, 18);
      const a = randInt(2, 7);
      const b = randInt(5, 25);
      const c = a * x + b;
      answer = x;
      prompt = `Denklemde x değeri kaçtır: ${a}x + ${b} = ${c}`;
      explanation = `${a}x = ${c - b} ⇒ x = ${c - b} / ${a} = ${x}.`;
    } else if (kind === 2) {
      // Percentage
      const base = randInt(2, 12) * 20;
      const pct = [15, 20, 25, 30, 40][randInt(0, 4)];
      answer = (base * pct) / 100;
      prompt = `${base} sayısının %${pct}'i kaçtır?`;
      explanation = `${base} × (${pct} / 100) = ${answer}.`;
    } else {
      // Square sum / difference
      const a = randInt(5, 13);
      const b = randInt(2, a - 1);
      answer = a * a - b * b;
      prompt = `${a}² − ${b}² işleminin sonucu kaçtır?`;
      explanation = `${a * a} − ${b * b} = ${answer} (veya (${a}−${b})×(${a}+${b}) = ${a - b}×${a + b} = ${answer}).`;
    }

    const { options, correctIndex } = buildNumberOptions(answer);
    puzzles.push({
      id: `math-${i}-${Date.now()}`,
      prompt,
      options,
      correctIndex,
      explanation,
    });
  }
  return puzzles;
}

/** 6. Dikkat Testleri (Stroop Renk-Kelime Çelişkisi) */
function generateAttentionPuzzles(count: number): LogicPuzzle[] {
  const colors = [
    { name: 'Kırmızı', hex: '#ef4444' },
    { name: 'Mavi', hex: '#3b82f6' },
    { name: 'Yeşil', hex: '#22c55e' },
    { name: 'Sarı', hex: '#eab308' },
    { name: 'Mor', hex: '#a855f7' },
    { name: 'Turuncu', hex: '#f97316' },
  ];

  const puzzles: LogicPuzzle[] = [];
  for (let i = 0; i < count; i++) {
    const wordIdx = randInt(0, colors.length - 1);
    let inkIdx = randInt(0, colors.length - 1);
    if (inkIdx === wordIdx) {
      inkIdx = (inkIdx + 1) % colors.length;
    }
    const wordObj = colors[wordIdx];
    const inkObj = colors[inkIdx];

    const distractorNames = shuffle(
      colors.filter((c) => c.name !== inkObj.name).map((c) => c.name)
    ).slice(0, 3);
    if (!distractorNames.includes(wordObj.name)) {
      distractorNames[0] = wordObj.name;
    }
    const options = shuffle([inkObj.name, ...distractorNames]);

    puzzles.push({
      id: `stroop-${i}-${Date.now()}`,
      prompt: 'Kelimenin anlamına DEĞİL, yazıldığı RENGE odaklanın! Bu kelime hangi renkte yazılmıştır?',
      stroopWord: {
        text: wordObj.name.toUpperCase(),
        colorHex: inkObj.hex,
        targetColorName: inkObj.name,
      },
      options,
      correctIndex: options.indexOf(inkObj.name),
      explanation: `Kelime "${wordObj.name}" yazsa da yazı rengi ${inkObj.name} idi (Stroop etkisi).`,
    });
  }
  return puzzles;
}

export function generateLogicPuzzles(
  subMode: string,
  count = 8,
  difficulty: Difficulty = 'medium'
): LogicPuzzle[] {
  switch (subMode) {
    case 'sayi-dizileri':
      return generateNumberSequences(count, difficulty);
    case 'mantiksal-cikarim':
      return shuffle(DEDUCTION_POOL)
        .slice(0, count)
        .map((p, idx) => ({ ...p, id: `ded-${idx}-${Date.now()}` }));
    case 'sekil-oruntuleri':
      return generateShapePatterns(count);
    case 'problem-cozme':
      return shuffle(PROBLEM_SOLVING_POOL)
        .slice(0, count)
        .map((p, idx) => ({ ...p, id: `prob-${idx}-${Date.now()}` }));
    case 'matematik-bulmaca':
      return generateMathPuzzles(count, difficulty);
    case 'dikkat-testi':
      return generateAttentionPuzzles(count);
    default:
      return generateNumberSequences(count, difficulty);
  }
}

export const TURKISH_MEMORY_WORDS = [
  'Yıldız', 'Kütüphane', 'Pusula', 'Fırtına', 'Zümrüt', 'Teleskop',
  'Okyanus', 'Kelebek', 'Piyano', 'Labirent', 'Gökkuşağı', 'Mimar',
  'Volkan', 'Seramik', 'Kanyon', 'Buzul', 'Senfoni', 'Harmoni',
  'Kıvılcım', 'Kristal', 'Güneş', 'İskele', 'Mürekkep', 'Kuzey',
  'Meridyen', 'Sarkaç', 'Prizma', 'Fener', 'Atlas', 'Küre',
  'İpek', 'Zeytin', 'Rüzgar', 'Gölge', 'Şafak', 'Nehir',
];

export const MEMORY_CARD_SYMBOLS = [
  '⚡', '🔮', '🧭', '🎯', '🚀', '💎', '🌙', '🔥', '🎲', '👑',
];
