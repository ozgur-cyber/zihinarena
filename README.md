# ZihinArena — Profesyonel Bilgi Yarışması, Zekâ Oyunları & Kişisel Gelişim Platformu

**ZihinArena**, modern SaaS ürün kalitesinde tasarlanmış; gerçek kullanıcı kayıt/giriş sistemi, 6 farklı oyun modu (21 kategori/oyun), sunucu tarafı doğrulamalı puan/XP/kombo mekaniği, gerçek zamanlı 1v1 multiplayer düellolar, kapsamlı performans grafikleri ve güvenli admin paneli sunan tam kapsamlı bir web platformudur.

---

## Öne Çıkan Özellikler

- **Gerçek Kullanıcı & Profil Sistemi (Supabase Auth):** E-posta + parola ile kayıt, e-posta doğrulama, şifremi unuttum/yenileme, oturum saklama, Supabase Storage avatar yükleme, herkese açık/gizli profil ayarı, güvenli hesap silme ve misafir deneme modu.
- **6 Kapsamlı Oyun Modu:**
  1. **Genel Kültür (10 Kategori):** Tarih, Coğrafya, Bilim, Teknoloji, Spor, Sanat, Sinema, Edebiyat, Müzik, Güncel Genel Bilgiler (100+ Türkçe soru).
  2. **Mantık Oyunları (6 Oyun):** Sayı Dizileri, Mantıksal Çıkarım, Şekil Örüntüleri, Problem Çözme, Matematiksel Bulmacalar, Dikkat Testi (Stroop).
  3. **Hafıza Oyunları (5 Oyun):** Kart Eşleştirme, Sayı Hafızası, Kelime Hafızası, Görsel Hafıza Matrisi, Kısa Süreli Bellek (Simon).
  4. **Hızlı Quiz (6 Varyant):** 10 Soruluk Test, 20 Soruluk Maraton, Süreli Test (15 sn), Hızlı Cevap Modu (10 sn), Kategori Quiz, Karışık Quiz.
  5. **Günlük Meydan Okuma:** Her gün yenilenen 10 soruluk resmi yarışma, tek hak ve günlük liderlik tablosu.
  6. **Sonsuz Mod:** Yanlış cevap verene kadar sınırsız soru akışı ve kombo rekoru.
- **Oyunlaştırma & Adil Skor Motoru:** Sunucu tarafında hesaplanan XP, seviye eğrisi, hız bonusu, kombo bonusu, günlük seri (streak), günlük/haftalık görevler, 18 başarım/rozet ve aynı kategoride puan kasmayı önleyen **anti-farming çarpanı**.
- **Gerçek Zamanlı 1v1 Arena & Sosyal Sistem (Supabase Realtime):** Oda oluşturma, 6 haneli oda koduyla katılma, canlı güncellenen skor tablosu, sunucu doğrulamalı 1v1 puanlama, kullanıcı arama ve arkadaşlık sistemi.
- **Kişisel İstatistikler & Grafikler (Recharts):** Günlük/haftalık/aylık XP gelişim grafikleri, kategori başarı oranları, ortalama cevap süresi, doğruluk oranı ve tam oyun geçmişi.
- **Güvenli Admin Paneli:** Soru ekleme/düzenleme/silme, kategori yönetimi, günlük challenge oluşturma, kullanıcı listesi, hatalı soru bildirimleri ve kullanıcı şikâyetleri moderasyonu.
- **Premium Tasarım & Erişilebilirlik:** Koyu lacivert/siyah/mor tema (varsayılan Dark Mode + Light Mode desteği), masaüstü sidebar, tablet uyumlu üst bar, mobil alt navigasyon, klavye kısayolları (`1-4` & `Enter`), skeleton yükleme ekranları ve çevrimdışı bağlantı uyarısı.

---

## Teknoloji Yığını

| Katman | Teknoloji |
|---|---|
| Frontend | React 19, TypeScript, Vite 6 |
| Tasarım & İkon | Tailwind CSS v4, Lucide React |
| Animasyon & Grafik | Framer Motion, Recharts |
| State Management | Zustand |
| Backend & DB | Supabase (PostgreSQL 17, Auth, Realtime, Storage, RLS, PL/pgSQL RPC) |
| Hosting & CI/CD | GitHub Pages + GitHub Actions |

---

## Kurulum (Yerel Geliştirme)

### 1. Depoyu Klonlayın ve Paketleri Kurun

```bash
git clone https://github.com/<kullanici-adin>/zihinarena.git
cd zihinarena
npm install
```

### 2. Ortam Değişkenlerini Ayarlayın

`.env.example` dosyasını `.env` olarak kopyalayın ve Supabase public bilgilerinizi girin:

```bash
cp .env.example .env
```

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_YOUR_PUBLIC_KEY
VITE_BASE_PATH=/zihinarena/
```

### 3. Supabase Veritabanını Hazırlayın

`supabase/migrations/` altındaki 5 SQL dosyasını sırayla Supabase projenizde uygulayın. Ayrıntılı kurulum ve ilk Admin kullanıcısı yetkilendirmesi için [`supabase/SUPABASE_SETUP.md`](./supabase/SUPABASE_SETUP.md) rehberini inceleyin.

### 4. Geliştirme Sunucusunu Başlatın

```bash
npm run dev
```

---

## GitHub Pages Otomatik Deployment

Proje, `.github/workflows/deploy.yml` iş akışı ve `public/404.html` SPA yönlendirme çözümü ile GitHub Pages için hazır durumdadır.

### Adım Adım Yayınlama

1. Projeyi GitHub'da bir repository'ye (`main` branch) push edin.
2. Repository → **Settings → Pages → Build and deployment → Source** seçeneğini **GitHub Actions** yapın.
3. Repository → **Settings → Secrets and variables → Actions → Variables** sekmesinden aşağıdaki **public** değişkenleri ekleyin:
   - `VITE_SUPABASE_URL`: Supabase Proje URL'niz (`https://xxxx.supabase.co`)
   - `VITE_SUPABASE_PUBLISHABLE_KEY`: Supabase **Publishable** (veya legacy `anon`) anahtarınız
   - *(Opsiyonel)* `VITE_BASE_PATH`: Varsayılan olarak otomatik `/<repo-adi>/` kullanılır; özel alan adı kullanıyorsanız `/` yapabilirsiniz.
4. `main` branch'ine her push yaptığınızda GitHub Actions projeyi TypeScript kontrolünden geçirip otomatik olarak build alır ve GitHub Pages'e yayınlar.

### Public Config vs Secrets Ayrımı

- **Public Config (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`):** Tarayıcıdaki React istemcisinin Supabase Data API ve Auth ile konuşabilmesi için gereklidir. Veritabanı güvenliği bu anahtarın gizliliğine değil, tüm tablolarda aktif olan **PostgreSQL Row Level Security (RLS)** ve sunucu tarafı **RPC doğrulamalarına** dayanır.
- **Secrets (`service_role` / `sb_secret_...`, veritabanı parolası):** **Hiçbir zaman** `VITE_` önekiyle, frontend kodunda veya GitHub Pages build çıktısında kullanılmamalıdır.

---

## Güvenlik Mimarisi

- `questions` tablosu normal kullanıcıların doğrudan `SELECT` erişimine kapalıdır; sorular yalnızca cevap anahtarı temizlenmiş olarak `start_quiz_session` / `get_guest_questions` RPC'leri üzerinden gönderilir.
- Tüm quiz, mantık/hafıza ve 1v1 multiplayer skorları sunucu tarafında hesaplanır; istemciden skor veya XP kabul edilmez.
- `profiles` tablosundaki `role`, `total_xp`, `total_score`, `level` ve `current_streak` alanları doğrudan istemci güncellemesine karşı veritabanı trigger'ı ile kilitlidir.
- Her kullanıcının özel verileri (`user_settings`, `quiz_answers`, `user_xp`, `user_daily_tasks`) yalnızca `auth.uid()` eşleşmesiyle izole edilir.
