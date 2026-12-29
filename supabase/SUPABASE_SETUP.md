# ZihinArena — Supabase Kurulum & Güvenlik Rehberi

Bu doküman ZihinArena platformunun Supabase PostgreSQL, Auth, Realtime, Storage ve Row Level Security (RLS) altyapısının sıfırdan veya mevcut bir Supabase projesine nasıl kurulacağını adım adım açıklar.

---

## 1. Supabase Projesi Oluşturma

1. [Supabase Dashboard](https://supabase.com/dashboard) üzerinden yeni bir proje oluşturun (PostgreSQL 15+ önerilir).
2. **Project Settings → API** ekranından yalnızca şu iki **public (herkese açık istemci)** bilgisini alın:
   - **Project URL** (`VITE_SUPABASE_URL`)
   - **Publishable key** (`sb_publishable_...`) veya legacy **anon public key** (`VITE_SUPABASE_PUBLISHABLE_KEY`)

> **KRİTİK GÜVENLİK UYARISI:** `service_role` veya `sb_secret_...` anahtarını **ASLA** frontend koduna, `.env` dosyasına veya GitHub Pages build değişkenlerine koymayın. ZihinArena tüm güvenlik kontrollerini RLS + sunucu tarafı PostgreSQL RPC fonksiyonlarıyla sağlar.

---

## 2. SQL Migration Dosyalarını Çalıştırma

`supabase/migrations/` klasöründeki 5 migration dosyasını sırayla çalıştırın (Supabase CLI `supabase db push` veya Dashboard → SQL Editor):

1. `20261229000001_initial_schema.sql`
   - 20+ tablo (`profiles`, `user_settings`, `quiz_categories`, `questions`, `quiz_sessions`, `quiz_answers`, `user_statistics`, `user_xp`, `achievements`, `user_achievements`, `daily_challenges`, `daily_challenge_results`, `daily_tasks`, `user_daily_tasks`, `friendships`, `multiplayer_rooms`, `multiplayer_participants`, `multiplayer_answers`, `leaderboard_snapshots`, `question_reports`, `user_complaints`)
   - Tüm Foreign Key indexleri, CHECK kısıtları, `updated_at` trigger'ları ve Realtime yayını.
2. `20261229000002_rls_and_security.sql`
   - `private.is_admin()` ve `private.is_profile_public()` yardımcıları
   - `profiles` tablosunda `role`, `total_xp`, `total_score`, `level`, `current_streak` alanlarının istemciden değiştirilmesini engelleyen `trg_protect_profile_sensitive_columns` koruma trigger'ı
   - Tüm tablolarda eksiksiz Row Level Security (RLS) politikaları (`questions` tablosuna normal kullanıcıların doğrudan `SELECT` erişimi kapalıdır — cevap anahtarları asla istemciye sızmaz!)
   - `avatars` Storage bucket ve kullanıcı klasörü izolasyon politikaları (`INSERT`, `SELECT`, `UPDATE`, `DELETE`)
3. `20261229000003_game_rpcs.sql`
   - Sunucu otoriteli quiz oturumu (`start_quiz_session`), anlık cevap doğrulama (`submit_quiz_answer`), oturum tamamlama (`complete_quiz_session`), sonsuz mod (`fetch_next_endless_question`)
   - Anti-farming çarpanı (aynı kategori/modu 1 saatte 3+ kez oynayanlarda kademeli %50 / %15 çarpan) ve saatlik rate-limit
   - Mantık/Hafıza oyun kaydı (`submit_brain_game_result`)
   - 1v1 Multiplayer sunucu puan doğrulama RPC'leri (`create_multiplayer_room`, `join_multiplayer_room`, `start_multiplayer_room`, `get_multiplayer_questions`, `submit_multiplayer_answer`)
   - Canlı liderlik tablosu (`get_leaderboard`), misafir modu (`get_guest_questions`, `check_guest_answer`), güvenli hesap silme (`delete_my_account`) ve Admin RPC'leri.
4. `20261229000004_seed_content.sql`
   - 21 kategori (10 Genel Kültür + 6 Mantık + 5 Hafıza), 100 özenle hazırlanmış Türkçe soru, 18 başarım, 8 günlük/haftalık görev ve bugünün Günlük Meydan Okuması.
5. `20261229000005_harden_rpc_grants.sql`
   - Kayıt trigger fonksiyonunu `private` şemasına taşır ve tüm oturum gerektiren RPC'lerden `PUBLIC` / `anon` yürütme yetkisini kaldırır.

---

## 3. Supabase Auth Ayarları (GitHub Pages Uyumlu)

**Authentication → URL Configuration** bölümünden:
- **Site URL**: `https://<kullanici-adin>.github.io/<repo-adin>/`
- **Redirect URLs**:
  - `http://localhost:5173/**`
  - `https://<kullanici-adin>.github.io/<repo-adin>/**`

**Authentication → Providers → Email**:
- **Confirm email**: Üretim ortamında açık tutun (e-posta doğrulama).
- **Leaked password protection**: Güvenlik için Supabase Dashboard → Auth → Attack Protection altından etkinleştirmeniz önerilir.

---

## 4. İlk Admin Kullanıcısını Yetkilendirme

Admin rolü güvenlik gereği **istemci arayüzünden veya kayıt formundan atanamaz**. İlk yöneticinizi oluşturmak için kullanıcı kayıt olduktan sonra yalnızca Supabase SQL Editor (postgres yetkisiyle) üzerinden şu komutu çalıştırın:

```sql
update public.profiles
set role = 'admin'
where username = 'SENIN_KULLANICI_ADIN';
```

Bunun ardından kullanıcı çıkış yapmadan sayfayı yenilediğinde sol menüde **Admin Paneli** otomatik olarak görünür.
