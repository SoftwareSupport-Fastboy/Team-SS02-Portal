# SS-02 Portal — Quản lý & Duyệt Dữ liệu Nội bộ (Google Sheets + GitHub Pages)

Ứng dụng web nội bộ cho **Team SS-02**, chạy hoàn toàn miễn phí với:
- **Frontend:** React 19 + TypeScript + Tailwind CSS v4, publish trên **GitHub Pages** (`https://softwaresupport-fastboy.github.io/Team-SS02-Portal/`).
- **Backend & Database:** **Google Sheets + Google Apps Script Web App**, xác thực **Google Identity Services (ID Token)** và kiểm tra phân quyền **RBAC** (`Admin`, `Manager`, `Member`) ở cả Frontend lẫn Backend.

---

## 1. Cài đặt Backend trên Google Sheets (~2 phút)

1. Tạo một file **Google Sheet** mới (chỉ chia sẻ cho Admin, **không** share cho Member để đảm bảo bảo mật RBAC).
2. Vào **Extensions → Apps Script**.
3. Xóa toàn bộ code mặc định, copy toàn bộ nội dung file `apps-script/Code.gs` dán vào và lưu lại (`Ctrl + S`).
4. Chọn hàm **`setupSheets`** trên thanh công cụ → bấm **Run** → cấp quyền truy cập cho Script.
   - Script sẽ tự tạo 2 tab **`users`** (kèm 9 thành viên Team SS-02) và **`records`** (kèm 4 bản ghi mẫu).
5. Bấm **Deploy → New deployment**:
   - **Select type:** `Web app`
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
   - Bấm **Deploy** → copy **Web app URL** (dạng `https://script.google.com/macros/s/.../exec`).

> **Lưu ý khi chỉnh sửa `Code.gs` sau này:** Phải vào **Deploy → Manage deployments → biểu tượng bút chì (Edit) → Version: New version → Deploy** để URL không đổi và code mới có hiệu lực.

---

## 2. Chạy thử trên máy (Local Dev)

1. Mở file `.env` và dán Web App URL vừa copy vào `VITE_APPS_SCRIPT_URL`:
   ```env
   VITE_GOOGLE_CLIENT_ID=616072276757-nf2kr9luq47ll1vvnvmaa7h13qjboba1.apps.googleusercontent.com
   VITE_APPS_SCRIPT_URL=https://script.google.com/macros/s/YOUR_DEPLOY_ID/exec
   ```
2. Chạy lệnh:
   ```bash
   npm install
   npm run dev
   ```
3. Mở `http://localhost:5173` và đăng nhập bằng Google.

---

## 3. Publish lên GitHub Pages

1. Push toàn bộ dự án lên repo `softwaresupport-fastboy/team-ss02-portal` (nhánh `main`).
2. Vào **Settings → Pages** của repo:
   - Ở mục **Build and deployment → Source**, chọn **GitHub Actions**.
3. Vào **Settings → Secrets and variables → Actions → tab Variables → New repository variable**:
   - `VITE_APPS_SCRIPT_URL`: dán Web App URL của Google Apps Script (`https://script.google.com/macros/s/.../exec`)
   - *(Tùy chọn)* `VITE_GOOGLE_CLIENT_ID`: đã có mặc định trong workflow, có thể thêm nếu muốn thay đổi sau này.
4. Vào tab **Actions** → chạy lại workflow **Deploy SS-02 Portal to GitHub Pages** (hoặc `git push` một commit mới).
5. Sau ~1 phút, web sẽ sẵn sàng tại:
   `https://softwaresupport-fastboy.github.io/Team-SS02-Portal/`
