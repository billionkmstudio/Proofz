# Proofz v0.3.0 部署說明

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

## 三、（建議）每日上限，保護額度

1. Cloudflare → Storage & Databases → KV → 建立 namespace，例如 `proofz-kv`。
2. Pages 專案 → Settings → Bindings → 新增 KV binding，名稱 `PROOFZ_KV`，選剛才的 namespace。
3. 新增變數 `DAILY_LIMIT`，例如 `300`。

另外每個 IP 每分鐘最多 5 次（程式內已設定）。

## 四、英國用戶的合規注意

Google 的 Gemini API 條款對服務英國、歐盟和瑞士用戶的產品有特別規定，要求使用付費服務（Paid Services）。正式公開前：

- 在該 API key 所屬的 Google Cloud 專案啟用 Billing；付費層的內容不會用來改進 Google 產品。
- 設定預算提醒，例如每月 £5。Flash-Lite 每次檢查成本極低。
- 私隱政策寫明：選擇 AI 視覺檢查時，縮細的相片會傳送給 Google Gemini 分析，Proofz 不儲存。

在測試階段先用免費額度試，沒有問題。
