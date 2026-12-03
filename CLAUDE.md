# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

- 回覆及新增／修改的註解一律使用繁體中文；識別字、Log、錯誤訊息及技術名詞維持英文。
  協作規則、資料來源優先順序、Angular 寫法偏好與驗證指令皆定義於 AGENTS.md，以下內容為其補充，不重複其中規則：

@AGENTS.md

## 常用指令補充

- 執行單一測試檔：`npm test -- --watch=false --include=src/app/features/data-view/stores/data.store.spec.ts`（`--include` 可為 glob）。
- 測試使用 `@angular/build:unit-test` + Vitest（jsdom），spec 檔與原始碼放在同一目錄。

## 架構重點

- **全 standalone + lazy route**：`app.routes.ts` 以 `loadComponent` 載入各功能頁面；`data.title`（i18n key）與 `data.sidenav` 控制 header 標題與側邊欄顯示。`withComponentInputBinding()` 已啟用，路由參數（如 `table/:name/:version`）直接綁定到元件 `input()`。
- **HTTP**：service 只寫相對路徑；`apiInterceptor` 自動加上 `API_BASE_URL` 前綴（`./assets/` 與絕對 URL 除外）。`errorInterceptor` 統一以 snackbar 顯示錯誤並 rethrow，呼叫端通常不需重複顯示錯誤訊息。
- **i18n**：`@ngx-translate`，語系檔在 `src/assets/i18n/`，fallback 為 `zh-tw`；新增 UI 文字需同步補 key。
- **狀態管理**：
  - `core/stores/layout.store.ts` 為 root 層級的 `@ngrx/signals` `signalStore`，管理 sidenav、標題與目前 theme header 等跨頁狀態。
  - `features/data-view/stores/` 是資料檢視頁（`image-list-view`、`table-view`）的分層 store（Route / Header / Data / Filter / Resource / UIState），在頁面元件的 `providers` 中以元件層級提供，並由 `ListBaseViewStoreAdapter` 統整給頁面使用。修改資料檢視行為時先確認責任落在哪一層 store。
- **核心業務模型**：`theme`（清單主題，含 header、item、dataset 綁定等設定）是資料檢視的定義來源；`dataset` / group dataset 提供資料；`spider`、`api-request-config` 負責資料抓取設定。資料檢視路由以 theme 的 `name` + `version` 定位。
- **共用表單元件**：`core/components/` 中的 `signal-field`、`signal-code-editor`、`signal-date-input` 搭配 Signal Forms 使用；`generic-table`、`select-table`、`message-box` 等為跨功能共用 UI。
- `docs/` 有 spider 與 api-request-config 的設定說明，可依任務參考，但仍需與程式碼交叉確認。
