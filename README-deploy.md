# Proofz v0.4.5 部署說明

## 檔案結構

```
index.html              網頁本身
functions/api/check.js  AI 視覺檢查（Gemini），Cloudflare Pages Function
functions/api/health.js 告訴網頁 AI 視覺檢查有沒有開啟
```

`functions` 資料夾要放在 repo 的根目錄，和 `index.html` 同一層。Cloudflare Pages 會自動把它變成 `/api/check` 和 `/api/health`，不需要另外設定 Worker 或路由。

## 一、免費 AI 模型檢查（不用設定）

上載 `index.html` 即可。模型在用戶的瀏覽器內運行，第一次使用時從 Hugging Face 下載約 200 MB，之後會快取。不需要 API key，也不涉及任何費用。

## 二、AI 視覺檢查（Gemini）

1. 到 Google AI Studio（aistudio.google.com）按「Get API key」建立金鑰。
2. Cloudflare → Workers & Pages → Proofz 專案 → Settings → Variables and Secrets。
3. 新增 Secret：名稱 `GEMINI_API_KEY`，值為剛才的金鑰，環境選 Production。
4. （選填）新增變數 `GEMINI_MODEL`。預設是 `gemini-flash-lite-latest`，會自動使用最新的 Flash-Lite 模型。
5. 重新部署一次（Deployments → Retry deployment，或 push 一個新 commit）。
6. 打開 `https://proofz.billionstudio.app/api/health`，看到 `{"ok":true,...}` 就成功。網頁上的「AI visual check」區塊會自動出現。

沒有設定金鑰時，該區塊會自動隱藏，其他功能照常運作。

## 三、（公開前必做）防濫用：Turnstile + 每日上限

v0.4.0 起，`/api/check` 會：拒絕沒有 Origin 或來自其他網站的請求；每個 IP 每分鐘最多 5 次；
設定了 Turnstile 就先驗證人機；設定了 KV 就再加每人每日及全站每日上限。

### 3a. Cloudflare Turnstile（防機械人，免費）
1. Cloudflare → Turnstile → Add widget。名稱 `Proofz`，Hostname 填 `proofz.billionstudio.app`，Widget mode 選 **Managed**。
2. 複製 **Site Key** 和 **Secret Key**。
3. Pages 專案 → Settings → Variables and Secrets（Production）：
   - 變數 `TURNSTILE_SITE_KEY` = Site Key
   - Secret `TURNSTILE_SECRET` = Secret Key
4. 兩個都設定好才會啟用；少一個就自動關閉，網站照常運作。

### 3b. 每日上限（KV）
1. Cloudflare → Storage & Databases → KV → 建立 namespace，例如 `proofz-kv`。
2. Pages 專案 → Settings → Bindings → 新增 KV binding，名稱 `PROOFZ_KV`，選剛才的 namespace。
3. （選填）變數 `DAILY_LIMIT`（全站每日，預設 300）、`IP_DAILY_LIMIT`（每個訪客每日，預設 20）。
   每人計數只儲存 IP 的單向 hash，2 日後自動刪除（私隱政策已寫明）。

### 3c. Google 那邊的預算上限
Google Cloud Console → Billing → Budgets & alerts，設每月預算提醒（例如 £5）。

設定完重新部署一次（Deployments → Retry deployment）。

## 四、英國用戶的合規注意

Google 的 Gemini API 條款對服務英國、歐盟和瑞士用戶的產品有特別規定，要求使用付費服務（Paid Services）。正式公開前：

- 在該 API key 所屬的 Google Cloud 專案啟用 Billing；付費層的內容不會用來改進 Google 產品。
- 設定預算提醒，例如每月 £5。Flash-Lite 每次檢查成本極低。
- 私隱政策寫明：選擇 AI 視覺檢查時，縮細的相片會傳送給 Google Gemini 分析，Proofz 不儲存。

在測試階段先用免費額度試，沒有問題。

## 五、v0.4.0 新增檔案

| 檔案 | 用途 |
|---|---|
| `privacy.html`、`terms.html` | 私隱政策、使用條款（中英雙語，網址 `/privacy`、`/terms`） |
| `legal.css`、`legal.js` | 上述兩頁的樣式和語言切換 |
| `robots.txt`、`sitemap.xml` | 搜尋引擎用 |
| `favicon.svg`、`favicon-32.png`、`apple-touch-icon.png` | 網站圖示 |
| `og-image.png` | WhatsApp／LinkedIn／X 分享預覽圖 |

**私隱政策假設你已啟用 Gemini 付費層（Billing）。** 如果仍在用免費層，Google 可能用內容改進產品，政策第 2 節那句便不成立：要麼先啟用 Billing，要麼改寫該句。

## 六、（建議）流量統計
Cloudflare → Analytics & Logs → Web Analytics → Add a site → 選 Proofz 的 Pages 專案，用「自動注入」。不用 cookie，不用加 cookie banner。啟用後在私隱政策第 3 節加一句「Cloudflare Web Analytics（不使用 cookie）」。

## 七、（v0.4.4）收費功能假門測試

報告旁邊有「Dispute evidence pack — £1.99」。用戶撳下去會見到「未推出，留低 email」。
用嚟測試有幾多人肯俾錢，未寫任何付款系統。

- 需要 `PROOFZ_KV`（已綁好）。記錄：
  - `fd:view:real:日期` 有幾多人上載咗真相（demo 圖唔計）
  - `fd:click:real|demo:日期` 有幾多人撳咗個掣
  - `fd:signup:real|demo:日期` 有幾多人留低 email
  - `wl:電郵` 等候名單（喺 KV 介面睇，搜尋 `wl:`）
- 睇統計：Pages → Settings → Variables and Secrets 加 Secret `STATS_TOKEN`（一串長隨機字），重新部署，
  然後打開 `https://proofz.billionstudio.app/api/stats?token=你嗰串字`。冇設定時呢頁會回覆 404。
- 點睇結果：`click_rate_real_photos`（撳掣人數 ÷ 上載真相人數）。
  經驗值：fake door 有 3–5% 以上撳、當中有一部分留 email，就值得開始做收費版。至少等 100 個真實上載先判斷。
- KV 免費額度每日 1,000 次寫入。流量大到接近上限時，Cloudflare 會停止寫入（網站照常運作），到時考慮升級 Workers Paid（US$5／月）。

## 八、（v0.4.5）有人登記就 email 通知你

用 Cloudflare Email Service 的 REST API。寄去你自己已驗證的地址免費（Free plan 都得）。
四個變數都設定好才會寄；少一個就唔寄，其他功能照常。同一個 email 重複登記唔會再寄。

1. **驗證收件地址**：Cloudflare → billionstudio.app → Email → Email Routing →
   Destination addresses → 加你想收通知的郵箱，去郵箱撳確認連結。
2. **開通寄件**：同一個 Email 區 → Email Sending → 加 `billionstudio.app`（會自動加 `cf-bounce` 子網域的 DNS 記錄）。
3. **API Token**：右上角頭像 → My Profile → API Tokens → Create Token → Custom token，
   權限選 Account → **Email Sending: Edit**，只限你的帳戶。複製 token（只顯示一次）。
4. **Account ID**：Cloudflare 首頁右邊欄（或 Workers & Pages 概覽）有 Account ID。
5. Pages → Proofz → Settings → Variables and Secrets（Production）：
   - `CF_ACCOUNT_ID`（Text）＝ Account ID
   - `CF_EMAIL_TOKEN`（**Secret**）＝ 第 3 步的 token
   - `NOTIFY_FROM`（Text）＝ `proofz@billionstudio.app`
   - `NOTIFY_TO`（Text）＝ 第 1 步驗證的郵箱
6. 重新部署。用一個新 email 在網站登記測試。收唔到的話：Pages → Functions → Real-time logs，
   搜 `notify failed` 會看到 Cloudflare 回覆的錯誤原因。
