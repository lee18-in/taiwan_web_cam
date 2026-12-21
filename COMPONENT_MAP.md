# COMPONENT_MAP.md — 長期架構與契約地圖 (Taiwan Web Cam War Room)

層級: L1+L2（L1＝〈六十秒進入狀況〉＋〈專案根本法〉；L2＝〈專案環境〉；規則見 AGENTS.md §0）

> 編碼規範：UTF-8／繁體中文。本檔**僅存已驗證事實與已定案決策**，嚴禁寫入未驗證猜想與未定案討論；門檻上限 16 KB。

## 六十秒進入狀況

- **專案**：台灣即時影像戰情室（`https://github.com/lee18-in/taiwan_web_cam`｜Live：`https://lee18-in.github.io/taiwan_web_cam/`）。
- **核心目標**：結合台灣暗黑地圖、全台 56 處「鏡頭君」YouTube 即時影像、動態風場與雙軌氣象圖層，專為「颱風／豪雨時點開即掌握風雨與現場畫面」打造。
- **v2 現代化架構（路線 A，已落地）**：Vite 6 + React 19 + TypeScript (Strict) + Tailwind CSS v4 + Zustand (LocalStorage 持久化) + Leaflet 1.9.4 (`preferCanvas: true`)，編譯至 `./dist` 由 `.github/workflows/static.yml` 免費部署至 GitHub Pages。
- **舊版保留契約（使用者 2026-11-20 明示）**：原始 1,166 行單檔版本已原樣保存於 `public/legacy.html`（打包後於 `/taiwan_web_cam/legacy.html` 持續可用，頂部 HUD 具「舊版」切換連結）。
- **最高紅線**：100% 部署於 GitHub Free（GitHub Pages + Actions），零付費後端、零付費 API Key；視覺體驗採高張力戰情室規格。

---

## 專案根本法（L1；僅 `[plan]` 可刪改）

<!-- LOCKED:START -->

### 最終目標

- （待 user 定案）

### 長期目標

### 中期目標

### 系統架構

- Vite＋TypeScript 靜態站，GitHub Pages 部署；v2 結構與跨模組契約見〈專案環境〉。

### 核心決策與否決

- **工程介面 GitHub 寫回 JSON（user 2026-12-11 15:37 定案）**：範圍＝全部可能互動（鏡頭清單／校正邊界／CCTV 修正檔）；PAT＋Contents API 直寫 `main`（2A）；不修憲，改 README＋COMPONENT_MAP 提示（user 本人 commit 免審、agent 禁操作工程頁）；CCTV 與 YT 型別統一、檔案分開＋加入精選（1A）。 契約全文見〈專案環境〉「工程介面寫回 JSON 契約」。

### 本專案例外條款

- （無）

### 本專案相關職人主題

- （無）
<!-- LOCKED:END -->

## 專案環境（L2；隨時更新）

### 子檔指路表

| 子檔 path | 觸發情境 |
|-|-|
| （無） | |

### v2 系統結構與跨模組契約

#### 1. 6 層「戰情三明治」地圖分層（`src/components/map/WarRoomMap.tsx`）
| 層級 | Leaflet Pane / 層 | z-index | 內容與契約 |
|---|---|---|---|
| Layer 6 | `markerPane` + SVG Overlay | `440–450+` | Canvas 未入選紅點、活躍發光聲納標記、節點復用 45° 戰術脈衝雷射連線（`ConnectorOverlay.tsx`） |
| Layer 5 | `labels-overlay` | `380` | **內政部國土測繪中心 `NLSC EMAP2` 透明繁體中文地名與國道路網**（浮於所有雲圖與雷達之上，避免雨帶蓋字） |
| Layer 4 | `weather-wind` | `350` | `WindFlowCanvas.ts`（Open-Meteo 6×6 網格→36×28 螢幕查表、5 色桶批次描邊、30fps＋分頁隱藏暫停之低 CPU 動態風場流線；獨立開關） |
| Layer 3 | `weather-radar` | `320` | 嚴格單選互斥降水層：RainViewer 2 小時透明動態雨帶（`maxNativeZoom: 7`）或 CWA 雷達／累積雨量（依底圖自動配最佳透明度） |
| Layer 2 | `weather-cloud` | `300` | 嚴格單選互斥雲系層：CWA 5 種衛星雲圖或地面等壓天氣圖（自動配最佳透明度與 `mix-blend-mode: screen`） |
| Layer 1 | `tilePane` | `200` | 3 種免費無浮水印底圖循環切換（Esri 暗黑畫布、Esri 衛星實景、NLSC 台灣繁中電子地圖） |

#### 2. 核心模組分工與契約
- **資料層**：`src/data/webcams.json`（完整遷移 56 筆，含 `id`/`region`/`county`/`tags`/`stream`，已以腳本比對 `public/legacy.html` 100% 吻合）、`src/data/mapLayers.ts`（3 底圖、8 CWA 圖層自動最佳透明度、5 組已校正邊界）。
- **極簡操作契約（使用者 2026-11-20 明示定案）**：廢除複雜圖層抽屜、多層疊加與手動透明度滑桿；由 `WeatherQuickBar.tsx` 採**嚴格單選互斥（「點啥顯示啥、其他全關」）**，唯獨「動態風場」維持獨立開關、「底圖」一鍵循環切換。
- **純演算法層（`src/core/`，100% Vitest 單元測試覆蓋）**：`cameraSelector.ts`（釘選優先上限 4 支＋`level` 升冪＋距離排序＋離線自動遞補＋遮擋排除）、`spatialSorter.ts`（左右牆均衡切分與北→南排序）、`connectorGeometry.ts`（45° 戰術折線）、`urlSync.ts`（分享連結編解碼）。
- **零重載影片牆（`DesktopVideoPool.tsx`）**：所有顯示中 `VideoCard` 維持於**單一扁平 React 清單（DOM 順序依 `cam.id` 字典序固定）**，透過 CSS `transform: translate3d(x,y,0)` 定位至左右牆格位，確保拖動地圖或跨牆換位時不觸發 `insertBefore` 與 YouTube iframe 重載。預設前 4 順位自動錯峰直播，其餘格位採縮圖延遲啟動（可切換全直播滿載）。
- **SVG 座標與行動端契約**：`ConnectorOverlay.tsx` 直接訂閱 Leaflet `move`/`zoom` 並以快取 `getBoundingClientRect()` ＋原生 DOM `setAttribute` 繪製（拖曳縮放期間 **0 次 React 重繪**，嚴禁在根元件 `<App />` 綁 `move`/`zoom` `setState`）；手機版（`<= 1024px`）採滿版地圖＋三段式 `MobileBottomSheet.tsx`（同時最多自動播 2 支省電）。
- **防凍屏／防記憶體洩漏硬性紅線（2026-11-20 實測修復）**：
  1. RainViewer 地圖同時掛載上限嚴格為 **2 層**（當前幀＋下一幀預載），切換時立即 `removeLayer` 舊幀並設 `keepBuffer: 0, updateWhenZooming: false`；拖曳縮放中暫停時間軸推進。
  2. 底圖與置頂地名層一律設 `keepBuffer: 1, updateWhenZooming: false, updateWhenIdle: true`。
  3. 視角鏡頭切換防抖須為 **750ms**（`movestart`/`zoomstart` 取消計時），且 `YouTubeLivePlayer` 卸載時先將子 `iframe.src = 'about:blank'` 再 `destroy()` 立即釋放 Chromium MSE 解碼記憶體；`VideoCard` 包裝 `React.memo`。
- **開發校正工具（`CalibrationDrawer.tsx`）**：採 `React.lazy` 動態載入，僅於 `?debug=calib` 或圖層面板入口載入；調整結果即時存 LocalStorage 並提供 JSON 複製。

#### 3. 已校正 CWA 氣象疊圖邊界（`DEFAULT_CALIBRATION_BOUNDS`）
| 群組 | 對應 CWA 圖資 | 已校正邊界 `[[s, w], [n, e]]` |
|---|---|---|
| `radar` | 雷達回波 `CV1_TW_3600.png` | `[[20.455, 118.000], [26.480, 124.000]]` |
| `rainfall` | 累積雨量 `QZJ.jpg` | `[[21.505, 119.195], [25.900, 123.575]]` |
| `sat1350` | 衛星可見光／真實色 `1350` | `[[19.030, 115.925], [28.215, 126.070]]` |
| `sat800` | 衛星彩色／色調強化／黑白 `800` | `[[19.050, 115.935], [28.195, 126.055]]` |
| `sfc` | 地面等壓天氣圖 `SFCcombo.jpg` | `[[-0.340, 80.630], [56.690, 167.995]]` |

#### 4. 工程介面寫回 JSON 契約（2026-12-11 定案，B2）
- **入口**：`?debug=admin` → `src/components/dev/AdminPanel.tsx`（`React.lazy` 獨立 chunk）；驗證 `src/core/adminSchema.ts`（純函式＋`tests/unit/admin.test.ts`）；API `src/services/githubContents.ts`（Contents API 直寫 `main`，sha 衝突 409/422 → `GitHubConflictError`）。
- **白名單（唯一可寫，新增須同步 `ADMIN_FILES` 與本表）**：`src/data/webcams.json`、`src/data/calibration.json`（`mapLayers.ts` `DEFAULT_CALIBRATION_BOUNDS` 來源）、`public/cctv-overrides.json`。禁 `public/health.json`（巡檢 bot 專屬）與任何 code/config/workflow。
- **認證**：Fine-grained PAT（單 repo、Contents RW＋Actions RO），僅存 `sessionStorage`，禁 `localStorage`。否決 OAuth Web Flow（token 交換需 client secret 且無 CORS → 必後端，違零後端紅線）。
- **治理契約（user 裁定不修憲）**：`[maintain] 工程介面更新 <檔名>` commit＝user 本人資料改動，非 agent 行為 → 接手 agent **免審、免補日誌、不當未記錄意圖**；**紅線：agent 一律禁操作工程頁（含瀏覽器代操）**，agent 改資料走一般 commit 流程。
- **CCTV 與 YT（user 裁 1A）**：型別統一（`Webcam.stream.provider`）、檔案分開；精選 CCTV 以 `provider: "mjpeg"`＋`https://` url 複製進 `webcams.json`；CCTV 主表由腳本重建，人工修正只寫 `cctv-overrides.json`。
- **格式**：`formatJson` 深度 <2 展開、更深單行內聯（比照既有手排）；首次寫回 `webcams.json` 僅尾零數字（如 `24.1370`→`24.137`）會變動。
- **測試解耦**：演算法測試改讀 `tests/fixtures/webcams.fixture.json` 凍結快照；線上 `webcams.json` 只跑 schema 驗證 → 工程頁增刪鏡頭不致 CI 擋部署。
- **巡檢**：`check-webcams.mjs` 只檢 `enabled !== false` 且 `provider === 'youtube'`；前端 `App.tsx` 濾除 `enabled: false`。

---

### 外部資源與環境驗證台帳（2026-11-20 實測）

| 對象 / 機制 | 實測結果 | 架構契約 / 踩坑結論 |
|---|---|---|
| **CartoDB Basemaps (`basemaps.cartocdn.com`)** | 雖回傳 `HTTP 200`，但**實機截圖揭露圖片已印上 `API KEY REQUIRED` 浮水印**（重大踩坑！） | **否決棄用**！全面改採下方經實圖檢視零浮水印之 Esri / NLSC 圖磚。 |
| **Esri Dark Gray Base & World Imagery** | `World_Dark_Gray_Base`、`World_Imagery` 實圖檢視純淨無浮水印、`200 OK`、免 Key | 採用為預設「暗黑戰情」與「衛星實景」底圖。 |
| **內政部國土測繪中心 `NLSC EMAP` & `EMAP2`** | 帶 GitHub Pages Referer 回 `200 OK`；`EMAP2` 實圖檢視為 RGBA 透明繁體中文縣市地名＋國道路網 | 採用 `EMAP` 為繁中底圖、`EMAP2` 為 Layer 5 置頂地名層。 |
| **中央氣象署 8 張圖資 (`www.cwa.gov.tw/Data/...`)** | 瀏覽器直連 `200 OK` 但**無 `Access-Control-Allow-Origin` 標頭**；且 `CV1_TW_3600.png` 含不透明灰底 | 必須以 Leaflet DOM `<img>`（加 `referrerPolicy="no-referrer"`）疊圖，禁 WebGL 跨網域貼圖；預設雷達改採透明底 RainViewer，CWA 雷達保留於圖層面板（預設透明度 `0.38` 防泛白）。 |
| **Open-Meteo API** | 多座標批次查詢 `200 OK`、CORS `*`、免 Key | 驅動動態風場 6×6 網格與每鏡頭即時風雨遙測，快取 10 分鐘。 |
| **RainViewer API & Tilecache** | 過去 13 幀雷達路徑與 z6/z7 PNG 圖磚 `200 OK`、CORS `*`、背景全透明、免 Key | 作為預設 2 小時動態雨帶時間軸來源（`maxNativeZoom: 7`）。 |
| **YouTube oEmbed (`scripts/check-webcams.mjs`)** | 實測 56/56 支鏡頭皆回傳 `HTTP 200`，耗時約 2 秒 | 搭配 `.github/workflows/webcam-health.yml` 每日自動巡檢輸出 `public/health.json`；執行期另由 YouTube Iframe API `onError` 遞補。 |
| **Git Hooks & `.gitignore`** | `core.hooksPath=scripts/hooks`（雲端容器 fresh clone 時為空，每 session 須自檢重設）；`git check-ignore -v node_modules dist .env` 皆命中 `.gitignore` | 每次 commit 須同步更新 `LLM_MEMORY.md` 並守 §3 標籤，禁 `--no-verify`。 |

#### 全台道路監視器（CCTV）外部資料源與本機密鑰實測台帳（2026-11-26 實測）

- **全台監視器入口現況**：政府**無單一民眾統一入口**（依權責分屬公路局 [168](https://168.thb.gov.tw/)、高公局 [1968](https://1968.freeway.gov.tw/)、22 縣市交通局、水利署 `fhy.wra.gov.tw/fhyv2/monitor/cctvTable`、農村水保署 `246.ardswc.gov.tw`、觀光署 `taiwan.net.tw/m1.aspx?sNo=0042331`、氣象署 `cwa.gov.tw`；警政治安／科技執法不公開）。民間整合入口為 `tw.live`、`findpubliccam.com`、`twipcam.com`、`ictwlive.com`、`ocam.live`、`1968services.tw`（今日實測皆 `HTTP 200`）。
- **三層官方資料源實測（可收齊 URL、經緯度、名稱）**：

| 來源層 | 官方端點與認證 | 實測支數／格式 | 費率與頻率限制 |
|---|---|---|---|
| **國道（高公局）** | `https://tisvcloud.freeway.gov.tw/history/motc20/CCTV.xml`（免 Key） | **1,935 支**（XML；含 `VideoStreamURL`、座標、路段；如 `https://cctvn.freeway.gov.tw/...`） | **0 點**；建議擷取間隔 ≥ 40 秒 |
| **省道／快速公路（公路局）** | 下載頁 `https://thbapp.thb.gov.tw/opendata/`；清單 `https://cctv-maintain.thb.gov.tw/opendataCCTVs.xml`（免 Key） | **2,354 支**（XML；8 台分流 `cctv-ss01`～`ss08.thb.gov.tw:443`；MJPEG `multipart/x-mixed-replace;boundary=DIGIEVER`，網址後加 `/snapshot` 抓靜態圖）。實測 `T17-28K+850`（鹿港鹿草路5段）與 `T19-2K+600`（彰化中華西路／中央路口）皆 HTTPS `200 OK` 免登入直連 | **0 點**；官方規範間隔 ≥ 60 秒 |
| **22 縣市市區／縣道（TDX）** | `GET https://tdx.transportdata.tw/api/basic/v2/Road/Traffic/CCTV/City/{City}?$format=JSON`（須會員 OAuth2 Token；非訪客） | 實測 `ChanghuaCounty` 1 次呼叫回 **121 支**（`CCTVs` 陣列外包 dict；含 `changhuatc.chtraffic.gov.tw` 與 `cctv-traffic.chcg.gov.tw:49443`）。實測 `CCTV106`（和美線東路五段／縣139）為 HTTPS MJPEG `boundary=--DigifortBoundary`，另支援 `GetSnapShot` | 免費基礎會員 **3 點／月**、**5 次／分鐘**限流；計費基準 `1,500 次/點` 或 `150 MB/點` |

- **點數估算與省點實證**：國道＋省道直抓 XML 為 **0 點**；僅 22 縣市走 TDX，全抓 1 輪固定 **22 次呼叫（`0.0147 點`）**，加 `Accept-Encoding: gzip` 流量估 `0.4～0.7 MB（~0.005 點）`，單輪約 **`0.015～0.02 點`**（最保守高估 ≤ `0.05 點`）。落地靜態清單後，瀏覽器直連各縣市串流主機看畫面為 **0 點**；單縣故障補抓僅 `~0.0007 點`，季更年耗 `< 0.08 點`。
- **本機 `.env` 安全配置與紅線（2026-11-26 驗證）**：TDX API Key 已自 `buswatch/.env` 複製至本倉 `.env`（`chmod 600`、`cmp -s` 一致、`git check-ignore -v .env` 命中 `.gitignore:9`）。`vite.config.ts` 未自訂 `envPrefix`（僅注入 `VITE_*`），`TDX_CLIENT_ID`／`TDX_CLIENT_SECRET` **不會**進入 `dist/`；`.env` 僅供本機離線建表腳本使用，嚴禁進版控或暴露給前端，以維持 100% GitHub Free 零付費 Key 紅線。
- **既有架構整合前置檢核（2026-11-26 盤點）**：(1) `src/types/webcam.ts` 已預留 `provider: 'youtube' | 'hls' | 'mjpeg'` 與 `url?: string`，但 `VideoCard.tsx`／`FocusTheaterModal.tsx` 尚未依 `provider` 分流；(2) `WarRoomMap.tsx` 現採全表 `forEach` 掛紅點，若導入數千支道路 CCTV 須拆檔按需載入並加視野／縮放控管，避免首屏膨脹與全島紅海；(3) `scripts/check-webcams.mjs` 僅驗 YouTube oEmbed，道路清單應與 `webcams.json` 分離；(4) GitHub Pages 為 HTTPS，入表須標記或過濾純 `http://`（Mixed Content）串流。

---

### 建置、測試與部署實況

- **本地環境**：Node.js `v26.13.1` / npm `11.20.0`（位於 `/opt/homebrew/bin`）。
- **常用指令**：
  - 開發預覽：`npm run dev`
  - 單元測試：`npm test`（Vitest，27 項：核心 12＋工程介面 15）
  - 生產建置：`npm run build`（`tsc --noEmit && vite build`，輸出 `./dist` 含 `dist/legacy.html`）
  - 鏡頭巡檢：`npm run check:webcams`（更新 `public/health.json`）
- **部署流程**：`.github/workflows/static.yml` 於 `main` push 自動執行 `npm ci → npm test → npm run build` 並將 `./dist` 部署至 GitHub Pages（Vite `base: '/taiwan_web_cam/'`）。
- **慣例**：全專案採用 UTF-8 繁體中文；`README.md` 為人類向文件不寫規劃待辦。
