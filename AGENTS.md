# 密尺 — 給 agent 的契約

這是一個 Vue 3 密碼生成器。畫面、命令列與測試共用同一套密碼目錄與產生器。做法對齊 [Craft Anything](https://github.com/storytold/craft-anything) 的分工：行為在核心，面板只負責操作，沒有畫面也能跑檢查。

## 佈局

- `src/domain/`：純邏輯。不要 import Vue、DOM 或 IndexedDB。測試與 `scripts/generate.mjs` 直接用這裡。
- `src/domain/catalog.js`：唯一的密碼種類清單（7 類、43 格）。新的一格只加在這裡。
- `src/browser/`：剪貼簿與 IndexedDB（資料庫名稱 `tools-password-generator`）。只有瀏覽器會用。
- `src/components/`、`src/App.vue`、`src/styles.css`、`index.html`：Vue 面板、主題初始化與設計 token。
- `checks/self-test.mjs`：目錄順序、字元分類、產生器與 CLI 行為檢查。
- `craft.json`：這個專案的請求、狀態與怎麼跑。
- `README.md`：給使用者的繁體中文說明文件。

## 指令

```bash
npm install
npm test
npm run dev          # http://127.0.0.1:5173
npm run generate     # 列出全部預設，id、類別、標籤、bits
npm run generate -- digits-12
npm run build
npm run preview      # http://127.0.0.1:4173
```

## 規則

1. 常見密碼組合固定在最上面，方便直接複製。其餘類別由該類最弱的一格決定，必須由高到低：含特殊符號、易讀、字母 + 數字、純字母、好記詞組、純數字。類別裡面的格子保持寫入順序，不另外重排。`npm test` 會擋下打亂的類別順序。
2. 產生密碼只用 `crypto.getRandomValues`。不要用 `Math.random`。
3. 點預設格會複製該格目前顯示的密碼，並新增一筆 IndexedDB（若該格尚未有顯示密碼才即時產生），且新保存的項目預設展開顯示；若該密碼已存在於「已保存」中，則不重複寫入，改為展開並高亮該筆既有項目。保存或高亮後，該預設格會以與按右鍵相同的換新動畫換上一組新密碼。從「已保存」或「再複製」複製時，不要再寫入一筆。在預設格上按右鍵只換掉那一格畫面上的密碼。
4. 密碼只放在這個瀏覽器的 IndexedDB（`tools-password-generator`），沒有後端，也沒有加密。不要加帳號或上傳。
5. 介面文字用繁體中文。
6. 寬度 360px 時按鈕維持直向可點；960px 以上「已保存」固定在右側。這個斷點寫在 `src/styles.css` 與 `src/App.vue` 的 `matchMedia`，兩邊要一起改。手機端不允許任意縮放：`index.html` 的 viewport meta 維持 `maximum-scale=1, user-scalable=no`，`src/styles.css` 在 `html, body` 設定 `touch-action: manipulation`，並透過 `src/browser/zoom-guard.js` 攔截手機端的 `gesturestart`、`gesturechange` 與多指 `touchmove`。
7. 顏色、間距、圓角用 `src/styles.css` 的 token，不要在元件裡散落新的色碼，除非是強度計量那條隨 `--p` 變化的 hsl。淺／深色主題透過 `data-theme` 與 `localStorage`（`mishu-theme`）同步，`index.html` 啟動腳本與 `src/App.vue` 需保持一致。
8. 不要另加 UI 框架。狀態放在 `App.vue` 就夠了。

## 檢查

改 `src/domain/` 或目錄後跑 `npm test`。改畫面後跑 `npm run build`，並在瀏覽器點一格，確認剪貼簿、畫面上的密碼，以及「已保存」出現同一筆。
