# 工地進度甘特圖與里程碑視覺化 App

本專案為 **單元 9 作業《工地進度甘特圖與里程碑視覺化 App》** 成品，套用已部署於本機 AI Agent（Antigravity）之高星等圖表 AI Skills（`mermaid-diagrams` 與 `diagram-design`）打造而成。

## 核心功能

1. **工程作業項目管理（CRUD）**
   - 支援新增、修改與刪除工程作業項目與工程里程碑。
   - 可維護欄位：項目類型（一般工項 / 里程碑）、工程階段、項目名稱（如整地放樣、基礎開挖、地下室結構、屋頂防水）、開始日期、工期天數（自動推算結束日期）、負責廠商、進度狀態、實際完成率與備註。
   - 所有異動即時儲存於瀏覽器 `localStorage`，並支援 JSON 匯出／匯入與一鍵還原預設範例。

2. **雙引擎視覺化甘特圖與里程碑**
   - **互動式工程甘特圖（套用 `diagram-design` 甘特圖規範）**：依工程階段分組顯示時間軸、進度填充條、今日基準線；以金色菱形標記與垂直參考線清楚標示「開工動土典禮」、「上樑典禮」、「竣工驗收」等關鍵里程碑；支援點擊甘特條快速編輯與懸停檢視詳細資訊，並可一鍵匯出 `.svg` 向量圖。
   - **Mermaid 甘特圖引擎（套用 `mermaid-diagrams` Skill 規範）**：即時將目前工項與篩選結果編譯為標準 Mermaid `gantt` 語法並渲染，可複製或下載 `schedule.mmd`。

3. **進度狀態篩選與紅燈延遲警示**
   - 支援快速切換檢視：**全部**、**進行中**、**已延遲（亮紅燈警示）**、**已完成**、**里程碑**，亦可搭配關鍵字與廠商即時搜尋。
   - 延遲工項於頂部警戒橫幅、KPI 卡片、甘特條與清單皆具備閃爍紅燈警示燈號（pulsing red beacon）與斜紋警戒標示。

## 專案檔案結構

- `index.html`：主頁面與互動表單結構
- `styles.css`：高對比淺／深色建築工程儀表板樣式與紅燈警示動畫
- `app.js`：資料管理、互動式 SVG 甘特圖渲染器與 Mermaid 甘特圖編譯器
- `schedule.mmd`：對應之標準 Mermaid 甘特圖語法檔

## 本機執行與免費雲端佈署

- **本機開啟**：直接以瀏覽器開啟 `index.html`，或於專案目錄執行 `npx serve .` / `python -m http.server 8080`。
- **一分鐘免費佈署（取得佈署網址）**：
  - **Netlify Drop**：前往 [https://app.netlify.com/drop](https://app.netlify.com/drop)，直接將本資料夾拖曳上傳即可立即獲得公開網址。
  - **GitHub Pages**：將本資料夾推送至 GitHub Repository，於 Settings → Pages 選擇 `main` 分支根目錄即可發佈。
  - **Vercel**：匯入 GitHub Repository 或執行 `npx vercel` 即可佈署。
