# SS-02 Portal — Hỗ Trợ Team SS-02 (Supabase Realtime + GitHub Pages)

Ứng dụng web nội bộ cho **Team SS-02**:
- **Frontend:** React 19 + TypeScript + Tailwind CSS v4, publish trên **GitHub Pages** (`https://softwaresupport-fastboy.github.io/Team-SS02-Portal/`).
- **Backend & Database:** **Supabase** (PostgreSQL + Google OAuth + Row Level Security + Storage lưu ảnh + **Realtime WebSocket** cập nhật tức thời `< 150ms`).

---

## 1. Cài đặt Supabase (~3 phút)

1. Tạo project mới trên [Supabase](https://supabase.com/dashboard).
2. Vào **SQL Editor → New query** → dán toàn bộ file `SUPABASE/schema.sql` → bấm **Run** (tự tạo 2 bảng `users`, `records`, bật RLS, bật Realtime, tạo Storage bucket `record-images`, seed sẵn 9 thành viên SS-02).
3. *(Tùy chọn)* Chạy thêm `SUPABASE/seed_real_data.sql` trong SQL Editor để nạp sẵn 43 mục Doc / Clip / SS thật.
4. Bật **Google OAuth**:
   - Vào **Supabase → Authentication → Providers → Google → Enable**.
   - Dán **Client ID** và **Client Secret** từ Google Cloud Console vào, copy **Callback URL** (`https://<project-ref>.supabase.co/auth/v1/callback`).
   - Quay lại **Google Cloud Console → Clients → Web application → Authorized redirect URIs → Add URI** → dán Callback URL đó → **Save**.
5. Cấu hình URL Redirect trong **Supabase → Authentication → URL Configuration**:
   - **Site URL:** `https://softwaresupport-fastboy.github.io/Team-SS02-Portal/`
   - **Redirect URLs:** thêm `https://softwaresupport-fastboy.github.io/Team-SS02-Portal/**` và `http://localhost:5173/**`.

---

## 2. Gắn biến trên GitHub & Publish

1. Vào **Supabase → Settings → API**, copy **Project URL** và **anon / publishable key**.
2. Vào GitHub repo `Team-SS02-Portal` → **Settings → Secrets and variables → Actions → tab Variables**, tạo 2 biến:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. Đẩy toàn bộ thư mục **`GITHUB/`** (bao gồm cả `.github/workflows/deploy.yml`) lên nhánh `main` → GitHub Actions tự build & publish.
