# ARCHIVE.md — 封存區（唯讀，按需查）

> - **Language and Encoding Standards**: All system files, code annotations, memory files (`LLM_MEMORY.md`), and handover logs for this project are uniformly encoded in **UTF-8** and **Traditional Chinese** by default.

層級: L4 冷封存

## 0. 索引總表

<!-- 格式：- YYYY-MM-DD[～MM-DD]｜#標籤｜錨點：`標題或首句原文`｜極簡摘要(<=40字) -->
- 2026-12-21｜#封存 #plan #v2｜錨點：`原 LLM B 區：路線 A 大改版規劃（v2 建置完成）`｜v2 大改版規劃與里程碑（已完成）
- 2026-11-24～11-27｜#封存 #build #日誌｜錨點：`2026-11-24～11-27 封存：交接日誌 3 筆原文（v22 遷移前防膨脹）`｜v22 遷移前防膨脹，最舊 3 筆

## 2026-11-24～11-27 封存：交接日誌 3 筆原文（v22 遷移前防膨脹）

### 2026-11-24 14:07 [maintain] 使用工具: Antigravity (Gemini 4 Neon)

- 完成了什麼: 依使用者「12全區佈署」指示將本目錄 `AGENTS.md` 自 Online v13 整份覆蓋升級至 v14（無模板外自訂規則；覆蓋前 hash `2f921c1`）；依 §0 將 2026-07-06～10-22 四筆純工作流升級舊日誌壓縮入 D 區使 C 區低於 10 KB；無待審已覆蓋交接基準為 `e5960d7`。為何改：全 12 倉同步 Online v14 憲法。
- 驗證方式: `head -n 2 AGENTS.md` 為 `Playbook-Version: 14` 與 `Playbook-Variant: online`，全文 `10,191 B`/89 行與 `Andy_AI_AGENT_WorkFlow/AGENTS.md` 逐位元組一致。
- 下一個 agent 該做什麼: 本次改動需要審閱：對照 Online v14 模板確認條文一致且 A 區進行中任務未遭改寫與舊日誌壓縮無遺失。等待 `new session`（或 `/clear` 清空 `context`，建議換模型）審閱。
- 地雷警告: 未 push；依 §2.1 本 `context` 禁自審。

### 2026-11-26 09:00 [build] Antigravity

- 完成了什麼: 完成全台道路 CCTV 調查、`.env` 複製（`600`）、待辦與台帳建檔（`COMPONENT_MAP.md`），並依 user 指示 push 前 `merge origin/main`（`117ed89`，收下 Online v15 `AGENTS.md` 與 `public/health.json`）；`LLM_MEMORY.md` 採語意合併留雙方日誌降序重排、將 `11-24` v15/v14 待審下壓〈阻塞點〉並封存 `2026-07`～`11-18` 舊日誌入 D 區。為何改：交接 CCTV 調查並同步遠端後推送（詳 `COMPONENT_MAP.md`）。
- 驗證方式: `git check-ignore -v .env` 命中 `.gitignore:9:.env`、`.env` 未進版控；國道/省道 XML 與 TDX `ChanghuaCounty` 實測 `200 OK`；Python 驗無衝突標記、`LLM_MEMORY.md` < 16 KB、`COMPONENT_MAP.md` 12.5 KB、C 區 < 10 KB、本筆 < 1200 B。
- 下一個 agent 該做什麼: 本次改動需要審閱：`git diff e5960d7..HEAD` 批次核對 v15 升級、`COMPONENT_MAP.md` CCTV 台帳與 `LLM_MEMORY.md` 合併無漏。等待 new session（或 `/clear` 清空 context，建議換模型）審閱，再由 user 決定是否切 `[plan]`。
- 地雷警告: 自檢原 `core.hooksPath` 空已設 `scripts/hooks` 並 `chmod +x`；禁 `.env` 入版控或前端讀 `TDX_*`。

### 2026-11-27 14:50 [build] Antigravity (Gemini 4 Neon)

- 完成了什麼: 依 user「開工 做完再推」將本倉全部工作流同步至 Online v19（D45 純憲法同步免寫記憶）並更新 `scripts/hooks/pre-commit`；依 user 指示清理 v10～v18 純升版洗版日誌與假下壓（保留全部實質專案紀錄與待審）。
- 驗證方式: `AGENTS.md`（13,590 B/95L）與 `scripts/hooks/pre-commit` 與母倉逐 byte 一致；`workflow_scan` v19 clean、`check_hooks` OK、記憶檔全合規。
- 下一個 agent 該做什麼: 本次改動需要審閱：核對 `scripts/hooks/pre-commit` 與記憶清理未傷任何專案待審（日後純同步憲法不再觸碰記憶檔）。等待 new session 審閱。
- 地雷警告: 依 user 明示驗證後推送（D42，push≠審結）；禁自審。

## 原 LLM B 區：路線 A 大改版規劃（v2 建置完成）

> 2026-12-21 v22 記憶分層自 `LLM_MEMORY.md` 逐字搬入。

## B. 路線 A 大改版規劃（〈已定案〉 — v2 建置完成）

- **定案授權**：使用者於 `2026-11-20 11:52` 親自簽結 `0ee8a5a` 並切 `[build]`；於 `2026-11-20 13:51` 明示豁免中途審閱並拍板 UX 簡化為「氣象圖層嚴格單選互斥（點啥顯示啥、其他全關）＋動態風場獨立開關＋底圖一鍵循環」。
- **里程碑完成進度**：
  - [x] **Phase 1–4**：Vite 6 + React 19 + TS + Tailwind v4 + Zustand + Leaflet 6 層三明治全量落地，舊版原樣保存於 `public/legacy.html`。
  - [x] **UX 簡化與風場大瘦身**：移除 `WeatherDrawer` 多層疊加與手動透明度滑桿，改為底部 `WeatherQuickBar` 一鍵單選列；`WindFlowCanvas` 改採 36×28 螢幕空間預計算網格＋5 色桶批次描邊＋30fps＋分頁隱藏暫停。
