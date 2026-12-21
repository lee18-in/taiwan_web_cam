# LLM_MEMORY.md — 工作記憶 (Taiwan Web Cam War Room)

層級: L3 工作記憶（規則見 AGENTS.md）

此檔案為跨 LLM、跨機器、跨平台的協作記憶庫。主要紀錄專案架構、技術細節、已實現功能、已知限制與後續開發方向，供後續接手的 AI 助手快速理解上下文。

## A. 目前狀態（每次交接必更新）

- 目前階段: plan（user 2026-12-21 一次授權切 plan 遷移 v22，完成後切回 build；前 build）
- 最後更新: 2026-12-21 09:59 / 當時階段: plan
- 交接基準 commit: 56de7b5 [build] 封存最舊交接日誌 3 筆（v22 遷移前防膨脹）
- 進行中任務: **B2 工程介面寫回 JSON 規劃（〈已定案〉，主體已實作並合併 main（user 豁免審閱）；「加入精選」與 CCTV 修正檔合併待 CCTV 主表落地，見 B2 區）**；另：v2 颱風戰情室（56 支 YouTube 鏡頭君）已審結上線；本機 `.env` 已配置 TDX API Key（僅本機離線建表用、不進版控／前端），完成全台監視器資料源調查與點數估算（詳見 `COMPONENT_MAP.md`）。待使用者確認是否切 `[plan]` 啟動下一期「全台道路 CCTV 整合」。
- 待辦事項（下一期草案，尚未定案，動碼前請先確認階段與方案）:
  1. **離線全台 CCTV 建表與盤點腳本（~0.02 點）**：本機讀取 `.env` 整合「高公局國道 XML（1,935 支，0 點）＋公路局省道 XML（2,354 支，0 點）＋TDX 22 縣市市區／縣道（開 `gzip`、每 15 秒 1 縣避 `5 次/分` 限流）」，裁切產出只含 `id / name / county / lat / lng / url / snapshotUrl / provider / source` 的純靜態檔（如 `public/cctv-roads.json`），同步盤點各縣市支數、HTTPS 相容性（過濾或標記純 `http://` 混合內容）、串流格式（MJPEG／HLS／Snapshot）與空縣市名單。
  2. **多串流播放器擴充**：於 `VideoCard.tsx`、`FocusTheaterModal.tsx` 依 `stream.provider` 分流，補上 MJPEG 元件（縮圖優先、開播 `<img src>`、卸載清 `src=''` 釋放連線防佔滿同網域連線上限）與必要時 HLS 支援，外連亦改依 `provider` 導向。
  3. **數千點位地圖分層與拆檔效能設計**：保留 `src/data/webcams.json`（56 支 YouTube 鏡頭君）與每日 `check-webcams.mjs` 巡檢不變；道路 CCTV 獨立拆檔按需載入，設計「道路監視器開關」與 `zoom >= 11` 視野渲染／抽稀，避免全島視角紅海與 `WarRoomMap` 全表 `forEach` 拖慢。
  4. **低耗點維護策略**：平時瀏覽與看畫面全走本機靜態表直連原主機（0 點）；單支失效僅單縣刷新（`~0.0007 點`），全盤僅季更或半年更（年耗 `< 0.08 點`）。
- 阻塞點: 無
> 長期架構、已校正氣象座標、外部資源實測台帳（含 Carto 浮水印踩坑與 Esri/NLSC 替代方案）與建置部署實況已更新於 `COMPONENT_MAP.md`。
---

## B. 路線 A 大改版規劃（〈已定案〉 — v2 建置完成）

- **定案授權**：使用者於 `2026-11-20 11:52` 親自簽結 `0ee8a5a` 並切 `[build]`；於 `2026-11-20 13:51` 明示豁免中途審閱並拍板 UX 簡化為「氣象圖層嚴格單選互斥（點啥顯示啥、其他全關）＋動態風場獨立開關＋底圖一鍵循環」。
- **里程碑完成進度**：
  - [x] **Phase 1–4**：Vite 6 + React 19 + TS + Tailwind v4 + Zustand + Leaflet 6 層三明治全量落地，舊版原樣保存於 `public/legacy.html`。
  - [x] **UX 簡化與風場大瘦身**：移除 `WeatherDrawer` 多層疊加與手動透明度滑桿，改為底部 `WeatherQuickBar` 一鍵單選列；`WindFlowCanvas` 改採 36×28 螢幕空間預計算網格＋5 色桶批次描邊＋30fps＋分頁隱藏暫停。

---

## B2. 工程介面 GitHub 寫回 JSON（〈已定案〉— user 2026-12-11 15:37 回「1A／build開工／推」）

- 裁定摘要: 範圍＝全部可能互動（鏡頭清單／校正邊界／CCTV 修正檔）；PAT＋Contents API 直寫 `main`（2A）；不修憲，改 README＋COMPONENT_MAP 提示（user 本人 commit 免審、agent 禁操作工程頁）；CCTV 與 YT 型別統一、檔案分開＋加入精選（1A）。
- 已定案契約與格式全文: `COMPONENT_MAP.md` §一.4（勿在此重複）。
- 剩餘項: (1)「加入精選」UI、(2) 前端載入 `cctv-overrides.json` 合併 — 皆待 CCTV 主表（A 區待辦 1）落地後做。

---

<!-- 中／長期目標屬 L1，見同 dir COMPONENT_MAP.md〈專案根本法〉 -->

## C. 交接日誌(只追加,不刪改;最新在最上,每筆一個小節)

### 2026-12-21 09:59 [plan] Claude Code (Opus 5.5) 雲端

- 完成了什麼: user 12-21 授權 v22 遷移；依 D42 整份覆蓋 Online v21→v22（舊版留存 Git hash `077c595`）；補配套 0 檔；無待審已覆蓋交接基準為 `56de7b5`。
- 驗證方式: ①③ finalize 已驗；②完成（§一 v2 結構契約、§二 外部資源驗證台帳、§三 建置測試部署→L2；CMAP 無決策段（已定案規劃仍在 LLM B…）；④不適用（已核§二 §三 環境條目：TDX 點數、.env、Node 版本、部署流程皆本專案）；AGENTS.md 與 bundled v22 逐 byte 一致（16,234 B）。
- 下一個 agent 該做什麼: 本次改動需要審閱：`git diff 56de7b5..HEAD` 核對 Online v22 條文一致且 A 區進行中任務未改寫。等待 new session（或 `/clear` 清空 context，建議換模型）審閱。
- 地雷警告: 禁自審；未經 user 明示不 push；配套警告 無；hooksPath 保留。

### 2026-12-17 11:04 [build] Claude Code (Opus 5.5)

- 完成了什麼: 自母倉 `Andy_AI_AGENT_WorkFlow` 同步模板 6 雙 hook 至 `hook-rev: 1`（D52 五檢：日誌時間、鎖定區保護、md 相對連結、韓文、已刪字串殘留；缺 perl 自動略過）；`AGENTS.md` 未變（仍 v21）。經 `workflow_upgrade.py --apply`。
- 驗證方式: 本倉 hook 與母倉 `cmp` byte 一致；母倉 `run_tests.py` 5/5 PASS（hooks 87）。使用者已審閱結案（母倉 user 2026-12-17 11:03「我看過 直接部屬」）。
- 下一個 agent 該做什麼: 無。若 D52 誤擋：修內容或改走 `[plan]`，禁 `--no-verify`；誤報回報母倉（D52 步驟⑤試行 2 週統計）。
- 地雷警告: 新 hook 依賴 perl（macOS/Git for Windows 內建）。

### 2026-12-11 16:27 [build] Claude Code

- 完成了什麼: user 選 1B：`TopHudBar` 加扳手連結 `?debug=admin`（舊版鈕右側，手機亦顯示）。另確認 user 實機寫入成功（`8a156d7` 僅 29 行尾零數字變動、`f1165a6` 部署 success）。
- 驗證方式: `tsc` OK；`npm test` 27/27；`npm run build` OK；Playwright 桌機點擊開啟工程頁、390px 手機可見。
- 下一個 agent 該做什麼: 使用者於 16:27 選擇方案時已同意「改完直接合併 main」，視同明示豁免本次審閱。無其他待辦（CCTV 精選待主表）。
- 地雷警告: 無。

### 2026-12-11 15:42 [build] Claude Code

- 完成了什麼: B2 主體實作：`calibration.json` 抽檔；`adminSchema.ts` 3 檔驗證＋白名單＋`formatJson`；`githubContents.ts`；`?debug=admin` `AdminPanel`（lazy）；`enabled` 軟停用（App 濾除、巡檢略過非 YT）；`cctv-overrides.json` 空檔；演算法測試改凍結快照；README 用法＋COMPONENT_MAP 契約。為何改：見 COMPONENT_MAP §一.4。
- 驗證方式: `tsc` OK；`npm test` 27/27；`npm run build` AdminPanel 獨立 chunk 16 KB；Playwright（mock api.github.com）驗壞權杖擋、格式錯誤提示、409 衝突→覆蓋、commit 前綴與 `main`、PAT 僅 sessionStorage。未對真 GitHub 寫入。
- 下一個 agent 該做什麼: 使用者於 2026-12-11 16:01 明示豁免本次審閱（「直接併 MAIN，只有我在用」），已合併 PR #2 至 `main`。待 user 實機點測 `?debug=admin`（真 PAT 寫入未驗證）；未做：「加入精選」與 overrides 合併（待 CCTV 主表）。
- 地雷警告: 首次寫回 webcams.json 尾零數字變動屬預期。

### 2026-12-11 15:37 [build] Claude Code

- 完成了什麼: user 裁 CCTV/YT「型別統一、檔案分開＋加入精選」（1A），回「build開工」→ B2 標〈已定案〉、切 `[build]`；B2 補 JSON 格式草案。
- 驗證方式: 未驗證（純記憶檔）。
- 下一個 agent 該做什麼: 依 B2 分步實作（calibration.json 抽檔→schema 驗證→Contents API client→`?debug=admin` 工程頁→README/COMPONENT_MAP 契約）。
- 地雷警告: 無。

### 2026-12-11 15:28 [plan] Claude Code

- 完成了什麼: user 指示切 `[plan]`，並定工程介面寫回 JSON 範圍為「全部以後可能互動」；新增 B2 規劃草案（PAT＋Contents API、範圍 4 項、合規待決 2 項）。無待審，覆寫基準 `e5f0be0`（`d6b314b`/`077c595` 為純憲法同步免審）。
- 驗證方式: 未驗證（純規劃，未動 code）；`grep` 確認 `webcams.json` 為 `App.tsx:3` build-time import、校正邊界為 `mapLayers.ts:56` TS 常數。
- 下一個 agent 該做什麼: user 已裁「不修憲（README＋COMPONENT_MAP 提示）」＋2A 直寫 main；待 user 標 B2〈已定案〉並切 `[build]` 後實作。
- 地雷警告: 雲端容器 fresh clone 時 `core.hooksPath` 為空，本 session 再設 `scripts/hooks`＋`chmod +x`。

### 2026-12-03 14:44 [build] Claude Code

- 完成了什麼: new session 審〈阻塞點〉`e5960d7..dbf1fc8`**通過**：v15 已由 v20 取代（A 類已簽結）；CCTV 台帳本機可驗事實皆符（`.gitignore:9` 擋 `.env`、`vite.config.ts` 無 `envPrefix`、`webcam.ts` 預留 `provider`、`VideoCard`/`FocusTheaterModal` 未分流、`WarRoomMap.tsx` `webcams.forEach`、巡檢僅 YouTube oEmbed）；合併刪除之 07～11-18 舊日誌已摘入 D 區。移出〈阻塞點〉，覆寫基準 `0a5f857`。
- 驗證方式: `git check-ignore -v`、`grep`；外部 CCTV 支數（1,935／2,354／121）因容器 proxy 擋政府主機未重測，沿 11-26 紀錄。
- 下一個 agent 該做什麼: 等 user 決定是否切 `[plan]` 啟動「全台道路 CCTV 整合」。
- 地雷警告: 本 session 設 `core.hooksPath=scripts/hooks`（原空）並 `chmod +x`。

### 2026-11-30 15:37 [build] Claude Code (Opus 5.5)

- 完成了什麼: user 選 `2A` 簽結 A 類（純 Online 升版、`pre-commit` 同步、升版日誌清理），記**使用者已審閱結案**，自〈阻塞點〉移除對應 2 項；B／C 類未簽結，守原交接基準（僅改本檔免審）。
- 驗證方式: 全倉 35 份 `AGENTS.md` 與 8 份 `pre-commit` 和母倉 `cmp` 一致；未跑 test（未動 code）。
- 下一個 agent 該做什麼: 由 new session 審閱〈阻塞點〉所列待審項。
- 地雷警告: 無。

### 2026-11-27 21:45 [build] Antigravity (Gemini 4 Hydrogen)

- 完成了什麼: 依 `1A` 從母倉(`36e5a6a`)同步修復 macOS Bash 3.2.57 相容之 `scripts/hooks/pre-commit`（抽 `is_exempt_const_file()`），依 §0 下壓 `14:50` 待審入〈阻塞點〉並守原基準 `e5960d7`。為何改：修 macOS `/bin/sh` 語法錯。
- 驗證方式: `cmp -s` 與母倉 `pre-commit` 一致(6,143 B)；`/bin/sh -n` 過；`hooksPath=scripts/hooks`；`<16KB`/`<10KB`/`<=1200B`。
- 下一個 agent 該做什麼: 本次改動需要審閱：`git diff d1bda39..HEAD -- scripts/hooks/pre-commit` 核與母倉一致並併審〈阻塞點〉。等待 new session（或 `/clear` 清空 context）審閱。
- 地雷警告: 依 1A 帶待審推遠端(D42，push≠審結)；禁自審。

## D. 已封存結論（自〈交接日誌〉壓縮搬入，唯讀）

- 2026-11-24～11-27 交接日誌 3 筆原文已移同 dir `ARCHIVE.md`〈2026-11-24～11-27 封存：交接日誌 3 筆原文（v22 遷移前防膨脹）〉。

> - 2026-11-20 09:21～16:29（已於 16:29 審結，基準 `3de418e`，紅線與實測台帳存 `COMPONENT_MAP.md`）：完成 v2 路線 A 颱風戰情室 Phase 1–4 建置（舊單檔存 `public/legacy.html`、56 支鏡頭）、單選互斥氣象列與 36×28 查表低 CPU 風場、4 項防凍屏修復（RainViewer `<=2` 層、禁 `<App />` `move`/`zoom` `setState`、750ms 防抖＋`about:blank` 卸載、`updateWhenZooming: false`），`npm test` 12/12 與 Headless Chrome 桌機／手機壓測全過。
> 2026-11-24 / 2026-11-26 壓縮 2026-07-06～2026-11-18 純工作流導入／升版與簽結舊日誌（專案技術脈絡與環境實測台帳均已載於 `COMPONENT_MAP.md`）：
> - 2026-07-06：導入 Playbook v2 工作流並安裝啟用 `scripts/hooks/*`。
> - 2026-08-25：升級 Playbook Online v9（覆蓋前 hash `e36fac6`）、更新 `scripts/hooks/*`、補 `.gitattributes`（`eol=lf`）與遷移「交接基準 commit」。
> - 2026-09-14、2026-10-22、2026-10-28：依序升級 Playbook Online v10、v11（覆蓋前 `8e6860a`）與 v12（覆蓋前 `61eef4a`）。
> - 2026-11-18：升級 Playbook Online v13（覆蓋前 `62e133a`），並於同日 19:39 經使用者明示簽結（`2f921c1`）。

---

> 專案技術脈絡（建置、測試、部署與程式碼慣例）依 `AGENTS.md` §0 統一維護於 `COMPONENT_MAP.md`。
