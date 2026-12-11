# 專案協作指引

## 語言

- 回覆及新增／修改的註解一律使用繁體中文；識別字、Log、錯誤訊息及技術名詞維持英文。

## 資料來源與閱讀順序

- 先讀本檔，再依任務查看 `package.json`、`angular.json` 與相關程式碼、測試。
- 後端 OpenAPI 文件：[OpenAPI](http://192.168.1.193:8081/list-project-backend/v3/api-docs)，涉及後端 API 契約時依需要查閱。
- 不參考 `public/md/`；`README.md` 已標示過時，不作為目前功能或架構的依據。
- `spec/` 為其他 AI 產生、尚未全面驗證的輔助文件，不是已確認的需求或驗收標準。僅在需要時讀取相關篇章，並核對實作與測試。
- 使用者明確需求優先；現有行為以程式碼與測試交叉確認，不將現有實作自動視為正確的業務規則。遇到影響實作的業務歧義時提出確認。
- 不預讀整個專案、全部 spec、skill references 或完整 lockfile；依任務搜尋並讀取必要範圍。忽略建置產物、快取與依賴目錄。

## 專案定位與入口

- 本專案是自定義清單管理系統的 Angular 前端，串接獨立後端服務。
- `src/app/app.routes.ts`：路由；`src/app/app.config.ts`：應用程式 providers。
- `src/app/core/`：共用服務、元件、layout、interceptors 與 tokens。
- `src/app/shared/`：共用工具；`src/app/features/`：功能模組。
- 主要功能為 `theme`、`data-view`、`dataset`、`spider`、`api-request-config`、`replace-value-map`、`setting`。
- `src/environments/`：開發與 production API 位址；`API_BASE_URL` token 由應用程式設定提供。
- 套件版本以 `package.json` 與 lockfile 為準；建置與測試設定以 `angular.json` 為準。

## 修改原則

- 先觀察相關功能的實作與測試，沿用所在模組的模式。專案含有不同階段的寫法，不因單次任務進行全域遷移。
- 保持修改聚焦，不順手重構無關功能、變更 API 契約或升級依賴。
- 新增或修改新增／編輯模式相關程式碼時，統一使用 `src/app/core/model/global.model.ts` 的 `EditMode.CREATE` 與 `EditMode.EDIT`，不另建 `'add' | 'edit'` 等字串聯集或重複 enum；僅調整任務相關範圍，不進行無關的全域遷移。
- 格式遵循 `.prettierrc.json`，維持 TypeScript strict 與 Angular strictTemplates 設定。
- 重構目標與舊資料相容性若無明確依據，不自行杜撰。
- 修改相關功能時，若發現 spec 與實作不符，明確指出差異；需要更新文件時以核對後的內容為準，不全面重寫或複製程式碼型別清單。

## 跨前後端問題診斷

- 涉及 API、排序、綁定或資料同步的 bug，修改前先追查操作請求、回應與畫面狀態的更新流程，區分已觀察到的事實與待驗證的推測。
- 核對相關契約、實際回應或對應版本的後端實作，確認後端是否已處理排序、關聯更新與 transaction；OpenAPI 若只定義輸入輸出型別，不據此推定副作用或原子性。
- 依資料的權責決定修改位置：持久化資料的一致性由後端保證，前端管理顯示與未儲存的編輯狀態；修改前確認是否只是前端未正確套用回應，不以額外寫入請求或本地重排補償未確認的後端行為。
- 區分項目身分、畫面位置與業務順序，確認資料對應依據；重新載入不等於重新排序，也不保證不同來源的陣列位置一致。
- 缺少影響修正方向的證據時，先取得必要的契約、範例資料或後端位置，再修改相關邏輯。mock 依已確認的行為建立；測試與建置通過不等於完成後端契約驗證，交付時說明驗證範圍。

## Angular 寫法優先順序

- 新增或修改相關程式碼時，優先使用目前專案 Angular 版本支援的現代 API；此規則優先於沿用模組中的舊寫法，不為此進行無關的全域遷移。
- Dependency Injection 優先使用欄位 `inject()`，不新增 constructor parameter injection；constructor 可保留必要的初始化邏輯。
- component 內的成員盡量依 `inject()` → 一般物件（obj）與 enum 參照 → signal 狀態與衍生值 → method 的順序排列；若有欄位初始化相依，優先確保初始化順序正確。
- 查詢優先使用 Signal API：`viewChild()`、`viewChildren()`、`contentChild()`、`contentChildren()`；只有確定必定存在的查詢才使用 `.required()`。
- 元件介面優先使用 `input()`、`output()`；需要雙向綁定時使用 `model()`。
- 依需求選擇輸入資料的管理方式：需要欄位驗證、表單狀態（如 `dirty`、`touched`）或多欄位協作時，優先使用 Signal Forms；單純搜尋、篩選或單一值輸入，若只需同步數值，使用 `signal()` 與 template 綁定即可，不為使用 Signal Forms 額外建立 `form()`。
- 使用 Signal Forms 時，資料維持單一來源；在初始化的 injection context 建立 `form()`，不要在 template 呼叫的方法或其他 reactive context 中動態建立 form 或 effect。
- 使用 Signal Forms 的欄位，若 `app-signal-field` 已支援所需控制項與互動，優先使用該共用元件，統一 label、驗證訊息與樣式，避免重複撰寫。程式碼編輯器等特殊控制項使用對應元件；需要自訂事件或版面時先確認共用元件能否保留既有行為，再決定是否使用原生控制項，不為此進行無關的全域替換。
- 狀態與衍生值優先使用 `signal()`、`computed()`；確有相依且可編輯的狀態才使用 `linkedSignal()`。`effect()` 用於必要的副作用，不用來複製可直接衍生的狀態。
- template 優先使用 `@if`、`@for`、`@switch`。非同步流程依需求使用 RxJS、`toSignal()` 或 resource，不為採用新 API 強行改寫。
- 遇到相容性或生命週期限制時，採用可驗證正確的做法，並說明原因，不只因 API 較新就使用。

## 開發與驗證

- 安裝依賴：`npm ci`；啟動開發伺服器：`npm start`。
- 建置驗證：`npx --no-install ng build`。
- 單元測試：`npm test -- --watch=false`；依變更範圍選擇相關測試，必要時執行完整測試。
- `npm run build` 會自動觸發 `postbuild`，再次執行 production 建置並執行 `move-files.js`。該腳本會清空 `C:/code/nginx/html/list-project-angular` 後複製產物；一般驗證使用上述直接呼叫 Angular CLI 的指令。只有任務包含部署時才執行此流程。
- 純文件修改不需要執行 Angular 建置或測試。程式碼修改後執行適當驗證，交付時說明結果與未能驗證的部分。
