-- ============================================================================
-- ZihinArena — Migration 004: Categories, Curated Turkish Questions, Achievements & Tasks
-- ============================================================================

-- 1. Quiz Categories (10 General Knowledge + 6 Logic + 5 Memory)
insert into public.quiz_categories (slug, name, description, group_type, icon, color, sort_order) values
  -- Genel Kültür (10)
  ('tarih', 'Tarih', 'Dünya ve Türk tarihi, uygarlıklar, savaşlar ve dönüm noktaları', 'general_knowledge', 'Landmark', '#f59e0b', 1),
  ('cografya', 'Coğrafya', 'Kıtalar, başkentler, dağlar, nehirler ve Türkiye coğrafyası', 'general_knowledge', 'Globe', '#10b981', 2),
  ('bilim', 'Bilim', 'Fizik, kimya, biyoloji, astronomi ve bilimsel keşifler', 'general_knowledge', 'Atom', '#3b82f6', 3),
  ('teknoloji', 'Teknoloji', 'Yazılım, donanım, yapay zeka, internet tarihi ve mühendislik', 'general_knowledge', 'Cpu', '#8b5cf6', 4),
  ('spor', 'Spor', 'Futbol, basketbol, olimpiyatlar, atletizm ve spor tarihi', 'general_knowledge', 'Trophy', '#ef4444', 5),
  ('sanat', 'Sanat', 'Resim, heykel, mimari, sanat akımları ve büyük ustalar', 'general_knowledge', 'Palette', '#ec4899', 6),
  ('sinema', 'Sinema', 'Klasik ve modern filmler, yönetmenler, Oscar ve Türk sineması', 'general_knowledge', 'Clapperboard', '#f97316', 7),
  ('edebiyat', 'Edebiyat', 'Türk ve dünya edebiyatı, yazarlar, romanlar ve şairler', 'general_knowledge', 'BookOpen', '#14b8a6', 8),
  ('muzik', 'Müzik', 'Klasik, rock, pop, Türk müziği, besteciler ve enstrümanlar', 'general_knowledge', 'Music', '#a855f7', 9),
  ('guncel', 'Güncel Genel Bilgiler', 'Modern kültür, ekonomi, uzay, gastronomi ve genel kültür karma', 'general_knowledge', 'Sparkles', '#06b6d4', 10),
  -- Mantık Oyunları (6)
  ('sayi-dizileri', 'Sayı Dizileri', 'Aritmetik, geometrik ve özel sayı örüntülerini çöz', 'logic', 'Hash', '#6366f1', 11),
  ('mantiksal-cikarim', 'Mantıksal Çıkarım', 'Önermeler, kıyaslar ve analitik akıl yürütme testleri', 'logic', 'GitBranch', '#8b5cf6', 12),
  ('sekil-oruntuleri', 'Şekil Örüntüleri', 'Görsel matrisler, rotasyon ve sembol dizilerini tamamla', 'logic', 'Shapes', '#a855f7', 13),
  ('problem-cozme', 'Problem Çözme', 'Çok adımlı sözel ve stratejik mantık bulmacaları', 'logic', 'Lightbulb', '#f59e0b', 14),
  ('matematik-bulmaca', 'Matematiksel Bulmacalar', 'Hızlı zihinsel aritmetik, denklem ve sayısal zeka soruları', 'logic', 'Calculator', '#3b82f6', 15),
  ('dikkat-testi', 'Dikkat Testleri', 'Stroop etkisi, renk-kelime çelişkisi ve hızlı odak taraması', 'logic', 'Eye', '#10b981', 16),
  -- Hafıza Oyunları (5)
  ('kart-eslestirme', 'Kart Eşleştirme', 'Sembol çiftlerini en az hamlede ve en hızlı sürede eşleştir', 'memory', 'LayoutGrid', '#ec4899', 17),
  ('sayi-hafizasi', 'Sayı Hafızası', 'Giderek uzayan sayı dizilerini aklında tut ve doğru yaz', 'memory', 'Binary', '#6366f1', 18),
  ('kelime-hafizasi', 'Kelime Hafızası', 'Ekranda beliren kelimeleri ezberle ve yeni/eski ayrımını yap', 'memory', 'Type', '#14b8a6', 19),
  ('gorsel-hafiza', 'Görsel Hafıza', 'Izgarada yanıp sönen karelerin konumlarını hatırla', 'memory', 'Grid3x3', '#8b5cf6', 20),
  ('kisa-sureli-bellek', 'Kısa Süreli Bellek', 'Sıralı renk ve ton dizilerini (Simon) hatasız tekrar et', 'memory', 'Brain', '#f97316', 21)
on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description,
  group_type = excluded.group_type,
  icon = excluded.icon,
  color = excluded.color,
  sort_order = excluded.sort_order;

-- 2. Achievements (15 Milestones across Bronze -> Diamond)
insert into public.achievements (code, title, description, icon, category, xp_reward, condition_type, condition_value, badge_tier) values
  ('first_game', 'İlk Adım', 'ZihinArena''da ilk oyununu tamamla.', 'Rocket', 'general', 50, 'games_played', 1, 'bronze'),
  ('games_10', 'Düzenli Oyuncu', 'Toplam 10 oyun tamamla.', 'Gamepad2', 'general', 120, 'games_played', 10, 'silver'),
  ('games_50', 'Arena Müdavimi', 'Toplam 50 oyun tamamla.', 'Medal', 'general', 300, 'games_played', 50, 'gold'),
  ('games_150', 'Zihin Ustası', 'Toplam 150 oyun tamamla.', 'Crown', 'general', 600, 'games_played', 150, 'platinum'),
  ('correct_50', 'Bilgi Avcısı', 'Toplam 50 soruyu doğru yanıtla.', 'CheckCircle2', 'accuracy', 100, 'correct_answers', 50, 'bronze'),
  ('correct_250', 'Bilge Zihin', 'Toplam 250 soruyu doğru yanıtla.', 'BookOpen', 'accuracy', 250, 'correct_answers', 250, 'silver'),
  ('correct_1000', 'Ansiklopedi', 'Toplam 1000 soruyu doğru yanıtla.', 'Sparkles', 'accuracy', 750, 'correct_answers', 1000, 'diamond'),
  ('perfect_10', 'Kusursuz Performans', 'En az 10 soruluk bir oyunda %100 doğruluk elde et.', 'Target', 'accuracy', 200, 'perfect_game', 10, 'gold'),
  ('combo_5', 'Seri Yakalayıcı', 'Tek oyunda arka arkaya 5 doğru cevap ver.', 'Flame', 'combo', 80, 'combo', 5, 'bronze'),
  ('combo_10', 'Durdurulamaz', 'Tek oyunda arka arkaya 10 doğru cevap ver.', 'Zap', 'combo', 220, 'combo', 10, 'gold'),
  ('streak_3', '3 Günlük Seri', 'Üst üste 3 gün boyunca oyun oyna.', 'Calendar', 'streak', 100, 'streak_days', 3, 'bronze'),
  ('streak_7', 'Haftalık Disiplin', 'Üst üste 7 gün boyunca serini koru.', 'Flame', 'streak', 250, 'streak_days', 7, 'silver'),
  ('streak_30', 'Demir İrade', 'Üst üste 30 gün boyunca serini bozma.', 'Award', 'streak', 800, 'streak_days', 30, 'diamond'),
  ('daily_first', 'Günün Yarışmacısı', 'Bir Günlük Meydan Okumayı tamamla.', 'Sun', 'daily', 120, 'daily_challenge', 1, 'silver'),
  ('endless_15', 'Sonsuzluk Yolcusu', 'Sonsuz Modda tek seferde en az 15 doğru cevaba ulaş.', 'Infinity', 'endless', 300, 'endless_score', 15, 'platinum'),
  ('arena_duel', 'Düellocu', 'Gerçek zamanlı 1v1 Arena yarışmasına katıl.', 'Swords', 'social', 150, 'multiplayer_play', 1, 'silver'),
  ('level_5', 'Yükselen Yıldız', 'Seviye 5''e ulaş.', 'Star', 'level', 150, 'level', 5, 'silver'),
  ('level_10', 'Grandmaster', 'Seviye 10''a ulaş.', 'Shield', 'level', 500, 'level', 10, 'platinum')
on conflict (code) do update set
  title = excluded.title,
  description = excluded.description,
  xp_reward = excluded.xp_reward;

-- 3. Daily & Weekly Tasks
insert into public.daily_tasks (code, title, description, task_type, target_count, xp_reward, period) values
  ('daily_play_3', 'Günde 3 Oyun Oyna', 'Herhangi bir modda bugün 3 oyun tamamla.', 'games_played', 3, 75, 'daily'),
  ('daily_correct_15', '15 Doğru Cevap', 'Bugün toplam 15 soruyu doğru yanıtla.', 'correct_answers', 15, 80, 'daily'),
  ('daily_high_acc', 'Keskin Nişancı', 'En az %80 doğruluk oranıyla bir oyun bitir.', 'high_accuracy_game', 1, 90, 'daily'),
  ('daily_brain', 'Zihin Egzersizi', 'Bugün bir Mantık veya Hafıza oyunu tamamla.', 'logic_or_memory', 1, 85, 'daily'),
  ('daily_challenge_task', 'Günün Meydan Okuması', 'Bugünkü Günlük Meydan Okumaya katıl.', 'daily_challenge', 1, 100, 'daily'),
  ('weekly_play_15', 'Haftalık Maraton', 'Bu hafta toplam 15 oyun tamamla.', 'games_played', 15, 250, 'weekly'),
  ('weekly_correct_100', 'Haftalık Bilgi Avı', 'Bu hafta 100 doğru cevaba ulaş.', 'correct_answers', 100, 300, 'weekly'),
  ('weekly_combo_3', 'Kombo Ustası', 'Bu hafta 3 farklı oyunda 5+ kombo yap.', 'combo_streak', 3, 220, 'weekly')
on conflict (code) do update set
  title = excluded.title,
  description = excluded.description,
  target_count = excluded.target_count,
  xp_reward = excluded.xp_reward;

-- 4. Curated Turkish Questions (100 high-quality questions — 10 per General Knowledge category)
do $$
declare
  c_tarih uuid := (select id from public.quiz_categories where slug = 'tarih');
  c_cografya uuid := (select id from public.quiz_categories where slug = 'cografya');
  c_bilim uuid := (select id from public.quiz_categories where slug = 'bilim');
  c_teknoloji uuid := (select id from public.quiz_categories where slug = 'teknoloji');
  c_spor uuid := (select id from public.quiz_categories where slug = 'spor');
  c_sanat uuid := (select id from public.quiz_categories where slug = 'sanat');
  c_sinema uuid := (select id from public.quiz_categories where slug = 'sinema');
  c_edebiyat uuid := (select id from public.quiz_categories where slug = 'edebiyat');
  c_muzik uuid := (select id from public.quiz_categories where slug = 'muzik');
  c_guncel uuid := (select id from public.quiz_categories where slug = 'guncel');
begin
  if (select count(*) from public.questions) >= 80 then
    return;
  end if;

  insert into public.questions (category_id, question_text, options, correct_option_index, explanation, difficulty, time_limit_seconds) values
  -- TARİH (10)
  (c_tarih, 'İstanbul hangi yıl Fatih Sultan Mehmet tarafından fethedilmiştir?', '["1451", "1453", "1459", "1461"]'::jsonb, 1, 'İstanbul, 29 Mayıs 1453 tarihinde Fatih Sultan Mehmet tarafından fethedilerek Orta Çağ kapanıp Yeni Çağ açılmıştır.', 'easy', 20),
  (c_tarih, 'Türkiye Büyük Millet Meclisi (TBMM) hangi tarihte açılmıştır?', '["19 Mayıs 1919", "23 Nisan 1920", "30 Ağustos 1922", "29 Ekim 1923"]'::jsonb, 1, 'TBMM, 23 Nisan 1920 tarihinde Ankara''da açılmıştır.', 'easy', 20),
  (c_tarih, 'Tarihte bilinen ilk yazılı antlaşma olarak kabul edilen Kadeş Antlaşması hangi iki devlet arasında imzalanmıştır?', '["Sümerler ve Babiller", "Hititler ve Mısırlılar", "Asurlular ve Urartular", "Persler ve Yunanlar"]'::jsonb, 1, 'Kadeş Antlaşması MÖ 1259 yılında Hitit İmparatorluğu ile Antik Mısır arasında imzalanmıştır.', 'medium', 20),
  (c_tarih, 'Anadolu''nun kapılarını Türklere açan Malazgirt Meydan Muharebesi hangi yılda gerçekleşmiştir?', '["1040", "1071", "1176", "1243"]'::jsonb, 1, 'Sultan Alparslan komutasındaki Büyük Selçuklu ordusu 26 Ağustos 1071''de Malazgirt''te zafer kazanmıştır.', 'easy', 20),
  (c_tarih, 'Magna Carta Libertatum (Büyük Özgürlük Fermanı) 1215 yılında hangi ülkede imzalanmıştır?', '["Fransa", "İngiltere", "İspanya", "Almanya"]'::jsonb, 1, 'Magna Carta, 1215''te İngiltere Kralı Yurtsuz John tarafından imzalanarak kralın yetkilerini sınırlayan ilk anayasal belge olmuştur.', 'medium', 20),
  (c_tarih, 'Osmanlı Devleti''nde ilk matbaayı kuran İbrahim Müteferrika bu girişimi hangi dönemde gerçekleştirmiştir?', '["Yükselme Dönemi", "Lale Devri", "Tanzimat Dönemi", "Meşrutiyet Dönemi"]'::jsonb, 1, 'İlk Türk matbaası 1727 yılında Lale Devri''nde (III. Ahmet dönemi) kurulmuştur.', 'medium', 20),
  (c_tarih, 'Orhun Yazıtları hangi Türk devletine aittir?', '["Asya Hun Devleti", "II. Göktürk Devleti", "Uygur Devleti", "Karahanlılar"]'::jsonb, 1, 'Orhun Yazıtları, 8. yüzyılda II. Göktürk (Kutluk) Devleti döneminde Bilge Kağan, Kültigin ve Tonyukuk adına dikilmiştir.', 'medium', 20),
  (c_tarih, 'Fransız İhtilali hangi yılda başlamıştır?', '["1776", "1789", "1804", "1815"]'::jsonb, 1, 'Fransız İhtilali, 14 Temmuz 1789''da Bastille Hapishanesi''nin basılmasıyla başlamıştır.', 'easy', 20),
  (c_tarih, 'Antik dünyanın yedi harikasından günümüze kadar ayakta kalmayı başaran tek yapı hangisidir?', '["Babil''in Asma Bahçeleri", "Keops Piramidi", "İskenderiye Feneri", "Efes Artemis Tapınağı"]'::jsonb, 1, 'Mısır''daki Gize Büyük Piramidi (Keops Piramidi) antik dünyanın yedi harikasından günümüze ulaşan tek eserdir.', 'easy', 20),
  (c_tarih, 'Lozan Barış Antlaşması hangi tarihte imzalanmıştır?', '["11 Ekim 1922", "24 Temmuz 1923", "29 Ekim 1923", "3 Mart 1924"]'::jsonb, 1, 'Lozan Barış Antlaşması 24 Temmuz 1923 tarihinde İsviçre''nin Lozan kentinde imzalanmıştır.', 'medium', 20),

  -- COĞRAFYA (10)
  (c_cografya, 'Türkiye''nin yüzölçümü bakımından en büyük ili hangisidir?', '["Ankara", "Konya", "Sivas", "Erzurum"]'::jsonb, 1, 'Konya, yaklaşık 40.838 km² yüzölçümüyle Türkiye''nin en geniş ilidir.', 'easy', 20),
  (c_cografya, 'Dünyanın su hacmi bakımından en büyük nehri hangisidir?', '["Nil Nehri", "Amazon Nehri", "Yangtze Nehri", "Mississippi Nehri"]'::jsonb, 1, 'Güney Amerika''daki Amazon Nehri, taşıdığı su hacmi (debi) bakımından dünyanın açık ara en büyük nehridir.', 'easy', 20),
  (c_cografya, 'Avustralya''nın başkenti hangi şehirdir?', '["Sidney", "Melbourne", "Kanberra", "Brisbane"]'::jsonb, 2, 'Sidney ve Melbourne arasındaki rekabet sonucunda 1908''de Kanberra başkent olarak seçilmiştir.', 'easy', 20),
  (c_cografya, 'Türkiye sınırları içinde doğup yine Türkiye sınırları içinde denize dökülen en uzun akarsu hangisidir?', '["Fırat", "Kızılırmak", "Sakarya", "Yeşilırmak"]'::jsonb, 1, 'Kızılırmak (1.355 km), Sivas''tan doğup Bafra''dan Karadeniz''e dökülen ve tamamı Türkiye içinde olan en uzun nehirdir.', 'medium', 20),
  (c_cografya, 'Dünyanın en derin okyanus çukuru olan Mariana Çukuru hangi okyanusta yer alır?', '["Atlas Okyanusu", "Hint Okyanusu", "Büyük (Pasifik) Okyanus", "Arktik Okyanus"]'::jsonb, 2, 'Mariana Çukuru yaklaşık 10.994 metre derinliğiyle Pasifik Okyanusu''nun batısında bulunur.', 'easy', 20),
  (c_cografya, 'Hangi ülke hem Asya hem de Avrupa kıtasında toprağa sahip değildir?', '["Türkiye", "Rusya", "Kazakistan", "Ukrayna"]'::jsonb, 3, 'Ukrayna tamamen Avrupa kıtasında yer alır; Türkiye, Rusya ve Kazakistan kıtalararası ülkelerdir.', 'hard', 25),
  (c_cografya, 'Yüzölçümü bakımından dünyanın en büyük gölü (kapalı su kütlesi) hangisidir?', '["Superior Gölü", "Hazar Denizi", "Victoria Gölü", "Baykal Gölü"]'::jsonb, 1, 'Hazar Denizi, yaklaşık 371.000 km² yüzey alanıyla dünyanın en büyük gölüdür.', 'medium', 20),
  (c_cografya, 'Afrika kıtasının en yüksek dağı hangisidir?', '["Kenya Dağı", "Kilimanjaro Dağı", "Atlas Dağları", "Ras Dashen"]'::jsonb, 1, 'Tanzanya''daki Kilimanjaro Dağı 5.895 metre yüksekliğiyle Afrika''nın en yüksek zirvesidir.', 'easy', 20),
  (c_cografya, 'Türkiye''de en fazla il ile sınırı bulunan ilimiz hangisidir?', '["Konya", "Ankara", "Sivas", "Kayseri"]'::jsonb, 0, 'Konya, 9 farklı il ile komşu olarak Türkiye''de en fazla komşu ile sahip ildir (Ankara 7, Sivas 8).', 'hard', 25),
  (c_cografya, 'Ekvator çizgisi aşağıdaki ülkelerden hangisinden geçmez?', '["Ekvador", "Kenya", "Endonezya", "Meksika"]'::jsonb, 3, 'Meksika tamamen Kuzey Yarımküre''de, Yengeç Dönencesi civarındadır; Ekvator çizgisi geçmez.', 'medium', 20),

  -- BİLİM (10)
  (c_bilim, 'Periyodik tabloda sembolü "Au" olan element hangisidir?', '["Gümüş", "Altın", "Alüminyum", "Argon"]'::jsonb, 1, 'Altının kimyasal sembolü Latince "Aurum" kelimesinden gelen Au''dur.', 'easy', 20),
  (c_bilim, 'Güneş sistemindeki en büyük gezegen hangisidir?', '["Satürn", "Jüpiter", "Neptün", "Uranüs"]'::jsonb, 1, 'Jüpiter, Güneş sistemindeki diğer tüm gezegenlerin toplam kütlesinin iki katından daha büyük bir gaz devidir.', 'easy', 20),
  (c_bilim, 'İnsan vücudunda kanı temizleyen ve idrar oluşturan organ hangisidir?', '["Karaciğer", "Böbrek", "Dalak", "Pankreas"]'::jsonb, 1, 'Böbrekler kanı süzerek metabolik atıkları ve fazla suyu idrar yoluyla vücuttan uzaklaştırır.', 'easy', 20),
  (c_bilim, 'Işığın boşluktaki hızı saniyede yaklaşık kaç kilometredir?', '["150.000 km/s", "300.000 km/s", "450.000 km/s", "1.000.000 km/s"]'::jsonb, 1, 'Işık boşlukta saniyede tam olarak 299.792,458 kilometre (yaklaşık 300.000 km/s) hızla yayılır.', 'easy', 20),
  (c_bilim, 'DNA''nın çift sarmal yapısını 1953 yılında keşfeden bilim insanları ikilisi kimlerdir?', '["Marie ve Pierre Curie", "James Watson ve Francis Crick", "Isaac Newton ve Robert Hooke", "Charles Darwin ve Gregor Mendel"]'::jsonb, 1, 'Watson ve Crick, Rosalind Franklin''in X-ışını kırınım verilerinden de yararlanarak DNA''nın çift sarmal modelini ortaya koymuştur.', 'medium', 20),
  (c_bilim, 'Hücrenin enerji santrali olarak bilinen organel hangisidir?', '["Ribozom", "Golgi Aygıtı", "Mitokondri", "Lizozom"]'::jsonb, 2, 'Mitokondri, hücresel solunum yoluyla ATP enerjisinin büyük kısmını üretir.', 'easy', 20),
  (c_bilim, 'Dünya atmosferinde hacimce en yüksek oranda bulunan gaz hangisidir?', '["Oksijen", "Karbondioksit", "Azot", "Argon"]'::jsonb, 2, 'Atmosferin yaklaşık %78''i azot (N2), %21''i oksijen (O2) gazından oluşur.', 'easy', 20),
  (c_bilim, 'Mutlak sıfır (0 Kelvin) sıcaklığı yaklaşık kaç Santigrat dereceye eşittir?', '["-100 °C", "-196 °C", "-273,15 °C", "-373,15 °C"]'::jsonb, 2, 'Mutlak sıfır, termodinamik olarak ulaşılabilecek en düşük sıcaklık olup -273,15 °C''dir.', 'medium', 20),
  (c_bilim, 'Aşağıdaki gezegenlerden hangisi kendi ekseni etrafında diğer gezegenlerin çoğuna göre ters yönde (doğudan batıya) döner?', '["Mars", "Venüs", "Merkür", "Jüpiter"]'::jsonb, 1, 'Venüs (ve yana yatık ekseniyle Uranüs) retrograd yani ters yönde döner; Venüs''te Güneş batıdan doğar.', 'hard', 25),
  (c_bilim, 'Penisilini 1928 yılında tesadüfen keşfeden bilim insanı kimdir?', '["Louis Pasteur", "Alexander Fleming", "Robert Koch", "Edward Jenner"]'::jsonb, 1, 'İskoç bakteriyolog Alexander Fleming, küf mantarının bakterileri öldürdüğünü fark ederek penisilini keşfetmiştir.', 'medium', 20),

  -- TEKNOLOJİ (10)
  (c_teknoloji, 'World Wide Web (WWW) sistemini 1989 yılında CERN''de geliştiren bilgisayar bilimci kimdir?', '["Alan Turing", "Tim Berners-Lee", "Vint Cerf", "Linus Torvalds"]'::jsonb, 1, 'Sir Tim Berners-Lee, HTTP, HTML ve ilk web tarayıcısını geliştirerek modern web''in temelini atmıştır.', 'easy', 20),
  (c_teknoloji, 'HTTP protokolünde "404" durum kodu ne anlama gelir?', '["Sunucu Hatası", "Yetkisiz Erişim", "Kaynak Bulunamadı", "İstek Zaman Aşımı"]'::jsonb, 2, 'HTTP 404 Not Found, istemcinin talep ettiği kaynağın sunucuda bulunamadığını belirtir.', 'easy', 20),
  (c_teknoloji, 'Linux çekirdeğini 1991 yılında geliştirmeye başlayan yazılımcı kimdir?', '["Richard Stallman", "Ken Thompson", "Linus Torvalds", "Dennis Ritchie"]'::jsonb, 2, 'Linus Torvalds, Helsinki Üniversitesi''nde öğrenciyken Linux çekirdeğinin ilk sürümünü geliştirmiştir.', 'easy', 20),
  (c_teknoloji, 'Bir bayt (Byte) standart bilgisayar mimarisinde kaç bitten (bit) oluşur?', '["4", "8", "16", "32"]'::jsonb, 1, '1 Byte = 8 bit olup 256 farklı değer (0–255) temsil edebilir.', 'easy', 15),
  (c_teknoloji, 'Modern Büyük Dil Modellerinin (LLM) temelini oluşturan "Attention Is All You Need" makalesi hangi mimariyi tanıtmıştır?', '["CNN", "RNN", "Transformer", "GAN"]'::jsonb, 2, '2017 yılında Google araştırmacıları tarafından yayımlanan makale Transformer mimarisini tanıtmıştır.', 'medium', 20),
  (c_teknoloji, 'İnternet üzerindeki alan adlarını IP adreslerine çeviren sistemin adı nedir?', '["DHCP", "DNS", "SMTP", "FTP"]'::jsonb, 1, 'DNS (Domain Name System), insan tarafından okunabilir alan adlarını makinelerin kullandığı IP adreslerine çözer.', 'easy', 20),
  (c_teknoloji, 'Git sürüm kontrol sistemi ilk olarak hangi projenin geliştirilmesi için oluşturulmuştur?', '["Apache Web Server", "Linux Çekirdeği", "Chromium", "PostgreSQL"]'::jsonb, 1, 'Linus Torvalds, 2005 yılında Linux çekirdeğinin dağıtık geliştirilmesi için Git''i yazmıştır.', 'medium', 20),
  (c_teknoloji, 'Veritabanlarında ACID prensibindeki "I" harfi neyi ifade eder?', '["Integrity", "Isolation", "Indexing", "Immutability"]'::jsonb, 1, 'ACID: Atomicity, Consistency, Isolation (Yalıtım), Durability anlamına gelir.', 'hard', 25),
  (c_teknoloji, 'TypeScript programlama dili hangi şirket tarafından geliştirilip açık kaynak olarak sunulmuştur?', '["Google", "Meta", "Microsoft", "JetBrains"]'::jsonb, 2, 'TypeScript, Anders Hejlsberg liderliğinde Microsoft tarafından geliştirilmiştir.', 'easy', 20),
  (c_teknoloji, 'Bir algoritmanın girdi boyutu iki katına çıktığında işlem sayısının yalnızca sabit bir adım arttığı zaman karmaşıklığı hangisidir?', '["O(1)", "O(log n)", "O(n)", "O(n log n)"]'::jsonb, 1, 'Logaritmik karmaşıklıkta O(log n) (örneğin ikili arama), veri iki katına çıktığında yalnızca 1 ek adım gerekir.', 'hard', 25),

  -- SPOR (10)
  (c_spor, 'FIFA Dünya Kupası''nı tarihte en çok kazanan milli takım hangisidir?', '["Almanya", "İtalya", "Brezilya", "Arjantin"]'::jsonb, 2, 'Brezilya, 5 kez (1958, 1962, 1970, 1994, 2002) FIFA Dünya Kupası''nı kazanarak rekoru elinde tutmaktadır.', 'easy', 20),
  (c_spor, 'Modern Olimpiyat Oyunları 1896 yılında ilk kez hangi şehirde düzenlenmiştir?', '["Paris", "Atina", "Londra", "Roma"]'::jsonb, 1, 'İlk modern Olimpiyat Oyunları 1896 yılında Yunanistan''ın başkenti Atina''da yapılmıştır.', 'easy', 20),
  (c_spor, 'Basketbolda NBA kurallarına göre bir hücum süresi kaç saniyedir?', '["20 saniye", "24 saniye", "30 saniye", "35 saniye"]'::jsonb, 1, 'Hem NBA hem de FIBA kurallarında bir takım topu 24 saniye içinde çembere atmak zorundadır.', 'easy', 20),
  (c_spor, 'Türkiye A Milli Futbol Takımı, 2002 FIFA Dünya Kupası''nı kaçıncı sırada tamamlamıştır?', '["İkinci", "Üçüncü", "Dördüncü", "Beşinci"]'::jsonb, 1, 'Türkiye, Güney Kore''yi 3-2 yenerek 2002 FIFA Dünya Kupası''nda dünya üçüncüsü olmuştur.', 'easy', 20),
  (c_spor, 'Teniste "Grand Slam" turnuvalarından çim kortta oynanan tek turnuva hangisidir?', '["Roland Garros", "Wimbledon", "Avustralya Açık", "ABD Açık"]'::jsonb, 1, 'Wimbledon çim kortta, Roland Garros toprak kortta, Avustralya ve ABD Açık ise sert kortta oynanır.', 'medium', 20),
  (c_spor, '100 metre erkekler dünya rekorunu 9.58 saniye ile elinde tutan atlet kimdir?', '["Carl Lewis", "Yohan Blake", "Usain Bolt", "Tyson Gay"]'::jsonb, 2, 'Usain Bolt, 2009 Berlin Dünya Atletizm Şampiyonası''nda 9.58 saniye ile dünya rekorunu kırmıştır.', 'easy', 20),
  (c_spor, 'Satrançta başlangıç pozisyonunda bir oyuncunun toplam kaç taşı bulunur?', '["12", "14", "16", "18"]'::jsonb, 2, 'Her oyuncu 8 piyon, 2 kale, 2 at, 2 fil, 1 vezir ve 1 şah olmak üzere toplam 16 taşla başlar.', 'easy', 15),
  (c_spor, 'Olimpiyat halkaları toplam kaç renkten oluşur ve kaç kıtayı simgeler?', '["4", "5", "6", "7"]'::jsonb, 1, 'Mavi, sarı, siyah, yeşil ve kırmızı olmak üzere 5 halka, dünyanın 5 yerleşik kıtasının birliğini simgeler.', 'easy', 20),
  (c_spor, 'Formula 1 tarihinde 7 dünya şampiyonluğu bulunan iki pilot kimlerdir?', '["Ayrton Senna ve Alain Prost", "Michael Schumacher ve Lewis Hamilton", "Sebastian Vettel ve Max Verstappen", "Niki Lauda ve Juan Manuel Fangio"]'::jsonb, 1, 'Michael Schumacher ve Lewis Hamilton yedişer kez Formula 1 Dünya Sürücüler Şampiyonu olmuştur.', 'medium', 20),
  (c_spor, 'Türkiye''ye halterde ilk olimpiyat altın madalyasını 1988 Seul Olimpiyatları''nda kazandıran efsane sporcu kimdir?', '["Halil Mutlu", "Naim Süleymanoğlu", "Taner Sağır", "Nurcan Taylan"]'::jsonb, 1, '"Cep Herkülü" lakaplı Naim Süleymanoğlu 1988, 1992 ve 1996 olimpiyatlarında üst üste 3 altın madalya kazanmıştır.', 'easy', 20),

  -- SANAT (10)
  (c_sanat, '"Mona Lisa" ve "Son Akşam Yemeği" eserlerinin yaratıcısı Rönesans ustası kimdir?', '["Michelangelo", "Leonardo da Vinci", "Raphael", "Donatello"]'::jsonb, 1, 'Leonardo da Vinci, hem Mona Lisa hem de Milano''daki Son Akşam Yemeği başyapıtlarını yaratmıştır.', 'easy', 20),
  (c_sanat, '"Kaplumbağa Terbiyecisi" tablosu hangi ünlü Türk ressama aittir?', '["İbrahim Çallı", "Osman Hamdi Bey", "Şeker Ahmet Paşa", "Abidin Dino"]'::jsonb, 1, 'Osman Hamdi Bey, 1906 yılında yaptığı Kaplumbağa Terbiyecisi ile Türk resim tarihinin en ikonik eserlerinden birine imza atmıştır.', 'easy', 20),
  (c_sanat, '"Yıldızlı Gece" (The Starry Night) tablosunu yapan Hollandalı post-empresyonist ressam kimdir?', '["Claude Monet", "Vincent van Gogh", "Rembrandt", "Johannes Vermeer"]'::jsonb, 1, 'Vincent van Gogh, Yıldızlı Gece tablosunu 1889 yılında Saint-Rémy-de-Provence''da yapmıştır.', 'easy', 20),
  (c_sanat, 'Mimar Sinan''ın "ustalık eserim" olarak nitelendirdiği cami hangisidir?', '["Şehzade Camii", "Süleymaniye Camii", "Selimiye Camii", "Mihrimah Sultan Camii"]'::jsonb, 2, 'Mimar Sinan, Şehzade''yi çıraklık, Süleymaniye''yi kalfalık, Edirne''deki Selimiye Camii''ni ise ustalık eseri olarak tanımlamıştır.', 'easy', 20),
  (c_sanat, 'Eriyen saatleriyle ünlü "Belleğin Azmi" tablosu hangi sürrealist sanatçıya aittir?', '["René Magritte", "Salvador Dalí", "Pablo Picasso", "Joan Miró"]'::jsonb, 1, 'Salvador Dalí, 1931 tarihli Belleğin Azmi (The Persistence of Memory) tablosuyla sürrealizmin simgesi olmuştur.', 'medium', 20),
  (c_sanat, 'İspanya İç Savaşı''nın yıkımını anlatan "Guernica" tablosu kimin eseridir?', '["Francisco Goya", "Pablo Picasso", "Diego Velázquez", "El Greco"]'::jsonb, 1, 'Pablo Picasso, 1937''de Guernica kasabasının bombalanmasına tepki olarak bu anıtsal kübist eseri yapmıştır.', 'medium', 20),
  (c_sanat, 'Vatikan''daki Sistina Şapeli''nin tavan fresklerini yapan sanatçı kimdir?', '["Leonardo da Vinci", "Michelangelo", "Sandro Botticelli", "Bernini"]'::jsonb, 1, 'Michelangelo, 1508-1512 yılları arasında Sistina Şapeli''nin tavanını, ünlü "Adem''in Yaratılışı" sahnesiyle birlikte boyamıştır.', 'medium', 20),
  (c_sanat, 'Geleneksel Türk kitap sanatlarında suyun üzerine boya damlatılarak yapılan süsleme sanatına ne ad verilir?', '["Tezhip", "Hat", "Ebru", "Minyatür"]'::jsonb, 2, 'Ebru, kitreli su yüzeyine serpilen boyaların kağıda aktarılmasıyla yapılan geleneksel bir sanattır.', 'easy', 15),
  (c_sanat, '"Çığlık" (The Scream) adlı ünlü dışavurumcu tablo hangi Norveçli ressama aittir?', '["Edvard Munch", "Gustav Klimt", "Egon Schiele", "Paul Gauguin"]'::jsonb, 0, 'Edvard Munch, 1893 yılında Çığlık tablosunu yapmıştır.', 'medium', 20),
  (c_sanat, 'Barselona''daki yapımı 1882''den beri süren ikonik "Sagrada Família" bazilikasının mimarı kimdir?', '["Santiago Calatrava", "Antoni Gaudí", "Le Corbusier", "Frank Lloyd Wright"]'::jsonb, 1, 'Katalan modernist mimar Antoni Gaudí, ömrünün son yıllarını tamamen Sagrada Família''ya adamıştır.', 'medium', 20),

  -- SİNEMA (10)
  (c_sinema, '2020 yılında En İyi Film Oscar''ını kazanan ilk İngilizce olmayan film hangisidir?', '["Roma", "Parazit (Parasite)", "Amour", "Crouching Tiger, Hidden Dragon"]'::jsonb, 1, 'Bong Joon-ho''nun yönettiği Güney Kore filmi Parazit, En İyi Film Oscar''ını kazanan ilk yabancı dilde filmdir.', 'easy', 20),
  (c_sinema, '"Kış Uykusu" filmiyle 2014 Cannes Film Festivali''nde Altın Palmiye kazanan Türk yönetmen kimdir?', '["Zeki Demirkubuz", "Nuri Bilge Ceylan", "Fatih Akın", "Ferzan Özpetek"]'::jsonb, 1, 'Nuri Bilge Ceylan, Kış Uykusu ile Yılmaz Güney''in Yol filminden sonra Türkiye''ye ikinci Altın Palmiye''yi kazandırmıştır.', 'easy', 20),
  (c_sinema, '"Baba" (The Godfather) üçlemesinin yönetmeni kimdir?', '["Martin Scorsese", "Francis Ford Coppola", "Steven Spielberg", "Brian De Palma"]'::jsonb, 1, 'Francis Ford Coppola, Mario Puzo''nun romanından uyarladığı Baba serisini yönetmiştir.', 'easy', 20),
  (c_sinema, '"Başlangıç" (Inception) ve "Yıldızlararası" (Interstellar) filmlerinin yönetmeni kimdir?', '["Denis Villeneuve", "Christopher Nolan", "Ridley Scott", "James Cameron"]'::jsonb, 1, 'Christopher Nolan, bilim kurgu ve zaman kavramı odaklı bu başyapıtların senaristi ve yönetmenidir.', 'easy', 20),
  (c_sinema, 'Türk sinemasının klasiği "Hababam Sınıfı" hangi yazarın aynı adlı eserinden uyarlanmıştır?', '["Aziz Nesin", "Rıfat Ilgaz", "Orhan Kemal", "Muzaffer İzgü"]'::jsonb, 1, 'Hababam Sınıfı, Rıfat Ilgaz''ın 1957 yılında yayımlanan eserinden Ertem Eğilmez tarafından sinemaya uyarlanmıştır.', 'easy', 20),
  (c_sinema, '11 Oscar ödülü kazanarak rekoru paylaşan filmlerden biri hangisi DEĞİLDİR?', '["Ben-Hur", "Titanic", "Yüzüklerin Efendisi: Kralın Dönüşü", "Avatar"]'::jsonb, 3, 'Ben-Hur (1959), Titanic (1997) ve Kralın Dönüşü (2003) 11''er Oscar kazanmıştır; Avatar 3 Oscar almıştır.', 'hard', 25),
  (c_sinema, 'Animasyon devi Studio Ghibli''nin kurucularından olan ve "Ruhların Kaçışı" filmini yöneten Japon usta kimdir?', '["Akira Kurosawa", "Hayao Miyazaki", "Makoto Shinkai", "Mamoru Hosoda"]'::jsonb, 1, 'Hayao Miyazaki''nin Ruhların Kaçışı (Spirited Away) filmi En İyi Animasyon Oscar''ını kazanmıştır.', 'medium', 20),
  (c_sinema, '"Esaretin Bedeli" (The Shawshank Redemption) filmi hangi ünlü yazarın kısa romanından uyarlanmıştır?', '["Stephen King", "John Grisham", "Chuck Palahniuk", "Cormac McCarthy"]'::jsonb, 0, 'Film, Stephen King''in "Rita Hayworth and Shawshank Redemption" adlı novellasından uyarlanmıştır.', 'medium', 20),
  (c_sinema, '"Selvi Boylum Al Yazmalım" filminde "Sevgi neydi? Sevgi emekti" repliğiyle hafızalara kazınan başrol oyuncuları kimlerdir?', '["Tarık Akan ve Gülşen Bubikoğlu", "Kadir İnanır ve Türkan Şoray", "Cüneyt Arkın ve Filiz Akın", "Ediz Hun ve Hülya Koçyiğit"]'::jsonb, 1, 'Cengiz Aytmatov''un eserinden uyarlanan 1977 yapımı filmde Kadir İnanır ve Türkan Şoray başrolleri paylaşmıştır.', 'easy', 20),
  (c_sinema, 'Sinema tarihinin ilk uzun metrajlı tamamen bilgisayar animasyonu (CGI) filmi olan "Oyuncak Hikayesi" hangi yıl vizyona girdi?', '["1991", "1995", "1998", "2001"]'::jsonb, 1, 'Pixar tarafından üretilen Oyuncak Hikayesi (Toy Story) 1995 yılında sinema tarihini değiştirmiştir.', 'medium', 20),

  -- EDEBİYAT (10)
  (c_edebiyat, '"İnce Memed" roman serisinin yazarı kimdir?', '["Orhan Kemal", "Yaşar Kemal", "Kemal Tahir", "Fakir Baykurt"]'::jsonb, 1, 'Yaşar Kemal''in dört ciltlik İnce Memed destanı Türk edebiyatının dünyaca tanınan başyapıtlarındandır.', 'easy', 20),
  (c_edebiyat, 'Nobel Edebiyat Ödülü''nü kazanan ilk Türk yazar kimdir?', '["Yaşar Kemal", "Orhan Pamuk", "Sabahattin Ali", "Oğuz Atay"]'::jsonb, 1, 'Orhan Pamuk, 2006 yılında Nobel Edebiyat Ödülü''ne layık görülmüştür.', 'easy', 20),
  (c_edebiyat, '"Suç ve Ceza" ile "Karamazov Kardeşler" romanlarının Rus yazarı kimdir?', '["Lev Tolstoy", "Fyodor Dostoyevski", "Anton Çehov", "İvan Turgenyev"]'::jsonb, 1, 'Fyodor Dostoyevski, psikolojik derinliği yüksek bu iki klasik romanın yazarıdır.', 'easy', 20),
  (c_edebiyat, '"Tutunamayanlar" romanının yazarı kimdir?', '["Yusuf Atılgan", "Oğuz Atay", "Ahmet Hamdi Tanpınar", "Peyami Safa"]'::jsonb, 1, 'Oğuz Atay''ın 1971-72''de yayımlanan Tutunamayanlar romanı Türk edebiyatında postmodernizmin öncüsü kabul edilir.', 'easy', 20),
  (c_edebiyat, '"1984" ve "Hayvan Çiftliği" distopik eserlerinin yazarı kimdir?', '["Aldous Huxley", "Ray Bradbury", "George Orwell", "H.G. Wells"]'::jsonb, 2, 'George Orwell, totaliter rejimleri eleştiren 1984 ve Hayvan Çiftliği ile 20. yüzyıla damga vurmuştur.', 'easy', 20),
  (c_edebiyat, '"Kürk Mantolu Madonna" romanının yazarı kimdir?', '["Reşat Nuri Güntekin", "Sabahattin Ali", "Yakup Kadri Karaosmanoğlu", "Halide Edib Adıvar"]'::jsonb, 1, 'Sabahattin Ali''nin 1943 yılında yayımlanan Kürk Mantolu Madonna romanı Türk edebiyatının en çok okunan eserlerindendir.', 'easy', 20),
  (c_edebiyat, '"Saatleri Ayarlama Enstitüsü" romanı hangi yazarımıza aittir?', '["Ahmet Hamdi Tanpınar", "Attilâ İlhan", "Tarık Buğra", "Sait Faik Abasıyanık"]'::jsonb, 0, 'Ahmet Hamdi Tanpınar, Doğu-Batı çatışmasını ironik bir dille işlediği bu eseri 1961''de kitaplaştırmıştır.', 'medium', 20),
  (c_edebiyat, '"Yüzyıllık Yalnızlık" romanıyla büyülü gerçekçilik akımının zirvesine çıkan Kolombiyalı yazar kimdir?', '["Jorge Luis Borges", "Gabriel García Márquez", "Mario Vargas Llosa", "Pablo Neruda"]'::jsonb, 1, '1982 Nobel Edebiyat Ödüllü Gabriel García Márquez, Buendía ailesinin hikayesini Yüzyıllık Yalnızlık''ta anlatmıştır.', 'medium', 20),
  (c_edebiyat, 'İstiklâl Marşı''nın şairi Mehmet Âkif Ersoy''un tüm şiirlerini topladığı kitabının adı nedir?', '["Çile", "Safahat", "Memleketimden İnsan Manzaraları", "Otuz Beş Yaş"]'::jsonb, 1, 'Safahat, yedi kitaptan oluşan Mehmet Âkif Ersoy külliyatıdır (İstiklâl Marşı''nı milletine armağan ettiği için kitaba koymamıştır).', 'medium', 20),
  (c_edebiyat, '"Sefiller" (Les Misérables) ve "Notre Dame''ın Kamburu" eserlerinin Fransız yazarı kimdir?', '["Honoré de Balzac", "Victor Hugo", "Émile Zola", "Alexandre Dumas"]'::jsonb, 1, 'Victor Hugo, 19. yüzyıl Fransız romantizminin en büyük yazarlarından biridir.', 'easy', 20),

  -- MÜZİK (10)
  (c_muzik, 'İşitme duyusunu kaybettikten sonra bile "9. Senfoni"yi besteleyen ünlü klasik müzik bestecisi kimdir?', '["Wolfgang Amadeus Mozart", "Ludwig van Beethoven", "Johann Sebastian Bach", "Franz Schubert"]'::jsonb, 1, 'Beethoven, 1824''te ilk kez seslendirilen 9. Senfoni''yi tamamen sağır olduğu dönemde tamamlamıştır.', 'easy', 20),
  (c_muzik, '"Dört Mevsim" (Le quattro stagioni) keman konçertolarının İtalyan bestecisi kimdir?', '["Giuseppe Verdi", "Antonio Vivaldi", "Giacomo Puccini", "Gioachino Rossini"]'::jsonb, 1, 'Barok dönemin büyük ustası Antonio Vivaldi, Dört Mevsim''i 1723 civarında bestelemiştir.', 'easy', 20),
  (c_muzik, 'Anadolu rock müziğinin öncülerinden "Dağlar Dağlar" ve "Gülpembe" şarkılarının efsane sanatçısı kimdir?', '["Cem Karaca", "Barış Manço", "Erkin Koray", "Fikret Kızılok"]'::jsonb, 1, 'Barış Manço, hem müziği hem de kültürel mirasıyla Türk müzik tarihinin unutulmaz isimlerindendir.', 'easy', 15),
  (c_muzik, 'Standart bir piyanoda toplam kaç tuş bulunur?', '["76", "84", "88", "92"]'::jsonb, 2, 'Standart modern piyanoda 52 beyaz ve 36 siyah olmak üzere toplam 88 tuş yer alır.', 'medium', 20),
  (c_muzik, '"Bohemian Rhapsody" şarkısı hangi efsanevi İngiliz rock grubuna aittir?', '["The Beatles", "Pink Floyd", "Queen", "Led Zeppelin"]'::jsonb, 2, 'Freddie Mercury tarafından yazılan Bohemian Rhapsody, Queen''in 1975 tarihli "A Night at the Opera" albümünde yer alır.', 'easy', 20),
  (c_muzik, 'Türk sanat müziğinde ve Türk halk müziğinde kullanılan, 72 telli olabilen vurmalı/mızraplı yayvan çalgı hangisidir?', '["Bağlama", "Kanun", "Ud", "Tambur"]'::jsonb, 1, 'Kanun, genellikle 24-26 perdeli ve her seste üçlü tel düzeniyle toplam 72-78 tele sahip bir mızraplı çalgıdır.', 'medium', 20),
  (c_muzik, 'Müzik teorisinde bir oktav kaç tam ve yarım adımdan (toplam kaç yarım tondan) oluşur?', '["8 yarım ton", "10 yarım ton", "12 yarım ton", "14 yarım ton"]'::jsonb, 2, 'Batı müziğinin eşit tampere sisteminde bir oktav 12 yarım tona bölünmüştür.', 'hard', 25),
  (c_muzik, '2003 yılında "Everyway That I Can" şarkısıyla Türkiye''ye Eurovision birinciliğini getiren sanatçı kimdir?', '["Şebnem Paker", "Sertab Erener", "Manga", "Hadise"]'::jsonb, 1, 'Sertab Erener, Letonya''nın başkenti Riga''da yapılan 2003 Eurovision Şarkı Yarışması''nı kazanmıştır.', 'easy', 20),
  (c_muzik, '"Kuğu Gölü" ve "Fındıkkıran" balelerinin müziklerini besteleyen Rus besteci kimdir?', '["Sergei Rachmaninoff", "Pyotr İlyiç Çaykovski", "İgor Stravinski", "Dmitri Şostakoviç"]'::jsonb, 1, 'Çaykovski, romantik dönemin en sevilen bale ve senfoni bestecilerinden biridir.', 'medium', 20),
  (c_muzik, 'Caz müziğinin doğduğu şehir olarak kabul edilen ABD kenti hangisidir?', '["Chicago", "New Orleans", "New York", "Memphis"]'::jsonb, 1, 'Caz müziği 19. yüzyıl sonu ve 20. yüzyıl başında New Orleans''ta blues ve ragtime etkileşimiyle doğmuştur.', 'medium', 20),

  -- GÜNCEL GENEL BİLGİLER (10)
  (c_guncel, 'Birleşmiş Milletler (BM) genel merkezi hangi şehirde yer almaktadır?', '["Cenevre", "New York", "Brüksel", "Viyana"]'::jsonb, 1, 'BM Genel Merkezi ABD''nin New York şehrinde, Manhattan adasında bulunmaktadır.', 'easy', 20),
  (c_guncel, 'Kahve çekirdeğinin dünyadaki en büyük üreticisi olan ülke hangisidir?', '["Kolombiya", "Etiyopya", "Brezilya", "Vietnam"]'::jsonb, 2, 'Brezilya, dünya kahve üretiminin yaklaşık üçte birini tek başına karşılamaktadır.', 'medium', 20),
  (c_guncel, 'Avrupa Birliği''nin ortak para birimi Euro hangi yılda fiziki banknot ve madeni para olarak dolaşıma girmiştir?', '["1999", "2002", "2004", "2007"]'::jsonb, 1, 'Euro 1999''da kaydi para olarak başlamış, 1 Ocak 2002''de fiziki banknot ve madeni para olarak kullanıma girmiştir.', 'hard', 25),
  (c_guncel, 'Türkiye''nin ilk uzay yolcusu (astronotu) olarak 2024 yılında Uluslararası Uzay İstasyonu''na giden isim kimdir?', '["Tuva Cihangir Atasever", "Alper Gezeravcı", "Canan Dağdeviren", "Aziz Sancar"]'::jsonb, 1, 'Alper Gezeravcı, Ocak 2024''te Axiom-3 misyonuyla uzaya çıkan ilk Türk astronot olmuştur.', 'easy', 20),
  (c_guncel, 'UNESCO Dünya Mirası Listesi''nde yer alan ve insanlık tarihinin bilinen en eski tapınak kompleksi sayılan Göbeklitepe hangi ilimizdedir?', '["Mardin", "Şanlıurfa", "Gaziantep", "Adıyaman"]'::jsonb, 1, 'Şanlıurfa''daki Göbeklitepe yaklaşık 12.000 yıllık geçmişiyle arkeoloji tarihini yeniden yazmıştır.', 'easy', 20),
  (c_guncel, 'Dünyada en çok konuşulan ana dil (native speakers) hangisidir?', '["İngilizce", "İspanyolca", "Mandarin Çincesi", "Hintçe"]'::jsonb, 2, 'Mandarin Çincesi 900 milyondan fazla ana dil konuşuru ile dünyada birinci sıradadır.', 'easy', 20),
  (c_guncel, 'James Webb Uzay Teleskobu hangi elektromanyetik spektrum bölgesinde gözlem yapmak üzere tasarlanmıştır?', '["Radyo Dalgaları", "Kızılötesi (Infrared)", "X-Işınları", "Gama Işınları"]'::jsonb, 1, 'James Webb Uzay Teleskobu, evrenin ilk galaksilerini incelemek için ağırlıklı olarak kızılötesi dalga boylarında gözlem yapar.', 'medium', 20),
  (c_guncel, 'Satranç, Go ve strateji oyunlarında insan şampiyonları yenen DeepMind sisteminin adı nedir?', '["Watson", "AlphaGo", "Deep Blue", "Stockfish"]'::jsonb, 1, 'Google DeepMind tarafından geliştirilen AlphaGo, 2016''da dünya Go şampiyonu Lee Sedol''u yenmiştir.', 'medium', 20),
  (c_guncel, 'Bir insanın normal dinlenme halindeki kalp atış hızı dakikada genellikle hangi aralıktadır?', '["30 - 50", "60 - 100", "110 - 140", "140 - 170"]'::jsonb, 1, 'Sağlıklı bir yetişkinde dinlenme nabzı dakikada 60 ila 100 atım arasındadır.', 'easy', 20),
  (c_guncel, 'Japonya''nın geleneksel kağıt katlama sanatına ne ad verilir?', '["İkebana", "Origami", "Bonsai", "Kintsugi"]'::jsonb, 1, 'Origami ("ori" katlamak, "kami" kağıt), kesme ve yapıştırma olmadan kağıt katlama sanatıdır.', 'easy', 15);
end;
$$;

-- 5. Initialize today's Daily Challenge from the seeded questions
select private.ensure_daily_challenge(current_date);
