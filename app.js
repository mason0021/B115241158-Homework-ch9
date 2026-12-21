/* ==========================================================================
   工地進度甘特圖與里程碑視覺化系統 — 核心程式
   整合 AI Skills：
   1. diagram-design (references/type-gantt.md 甘特圖版面、階段分組與色票規範)
   2. mermaid-diagrams (Mermaid gantt 語法自動編譯、即時渲染與 .mmd 匯出)
   ========================================================================== */

(() => {
  "use strict";

  const STORAGE_KEY = "construction_gantt_app_v1";
  const THEME_KEY = "construction_gantt_theme_v1";
  const TITLE_KEY = "construction_gantt_title_v1";

  const STATUS_META = {
    in_progress: { label: "進行中", short: "進行中" },
    delayed: { label: "已延遲（紅燈警示）", short: "已延遲" },
    completed: { label: "已完成", short: "已完成" },
  };

  const PHASE_ORDER = [
    "前期準備",
    "基礎工程",
    "結構工程",
    "防水與裝修",
    "機電與驗收",
  ];

  // 預設示範資料（涵蓋題目所有指定工項、里程碑與三種狀態）
  const DEFAULT_TASKS = [
    {
      id: "t-01",
      type: "task",
      phase: "前期準備",
      name: "整地放樣",
      start: "2026-10-05",
      duration: 14,
      vendor: "大安綜合營造",
      status: "completed",
      progress: 100,
      note: "基地高程測量、界樁確認與施工圍籬搭設完成。",
    },
    {
      id: "m-01",
      type: "milestone",
      phase: "前期準備",
      name: "開工動土典禮",
      start: "2026-10-19",
      duration: 0,
      vendor: "業主與監造團隊",
      status: "completed",
      progress: 100,
      note: "完成建照申報開工與動土儀式。",
    },
    {
      id: "t-02",
      type: "task",
      phase: "基礎工程",
      name: "連續壁與擋土支撐",
      start: "2026-10-20",
      duration: 22,
      vendor: "宏基大地基礎工程",
      status: "completed",
      progress: 100,
      note: "周邊監測儀器設置與地下連續壁施工查驗合格。",
    },
    {
      id: "t-03",
      type: "task",
      phase: "基礎工程",
      name: "基礎開挖",
      start: "2026-11-11",
      duration: 24,
      vendor: "宏基大地基礎工程",
      status: "delayed",
      progress: 80,
      note: "受連續豪雨影響抽水與土方外運進度落後 6 天，已加派抽水機趕工。",
    },
    {
      id: "t-04",
      type: "task",
      phase: "結構工程",
      name: "地下室結構",
      start: "2026-12-03",
      duration: 32,
      vendor: "永固鋼構工程",
      status: "in_progress",
      progress: 55,
      note: "B2–B1 柱牆鋼筋綁紮、模板組立與混凝土澆置作業中。",
    },
    {
      id: "t-05",
      type: "task",
      phase: "結構工程",
      name: "地上主體鋼構吊裝",
      start: "2027-01-02",
      duration: 28,
      vendor: "永固鋼構工程",
      status: "in_progress",
      progress: 20,
      note: "鋼構廠加工已進場驗料，分區塔吊安裝中。",
    },
    {
      id: "m-02",
      type: "milestone",
      phase: "結構工程",
      name: "上樑典禮",
      start: "2027-01-30",
      duration: 0,
      vendor: "業主與監造團隊",
      status: "in_progress",
      progress: 0,
      note: "主體結構封頂關鍵里程碑，預定邀請業主與結構技師共同見證。",
    },
    {
      id: "t-06",
      type: "task",
      phase: "防水與裝修",
      name: "屋頂防水",
      start: "2027-01-25",
      duration: 18,
      vendor: "頂尖防水科技",
      status: "delayed",
      progress: 35,
      note: "進口高分子防水卷材清關延誤，亮紅燈追蹤並已啟動備援材料商。",
    },
    {
      id: "t-07",
      type: "task",
      phase: "防水與裝修",
      name: "外牆帷幕與室內裝修",
      start: "2027-02-04",
      duration: 26,
      vendor: "立鼎室內裝修",
      status: "in_progress",
      progress: 10,
      note: "鋁帷幕單元吊掛與公共梯廳隔間放樣。",
    },
    {
      id: "t-08",
      type: "task",
      phase: "機電與驗收",
      name: "機電消防系統測試",
      start: "2027-02-18",
      duration: 16,
      vendor: "華泰機電工程",
      status: "in_progress",
      progress: 0,
      note: "高低壓送電、消防撒水與緊急發電機聯動試車。",
    },
    {
      id: "m-03",
      type: "milestone",
      phase: "機電與驗收",
      name: "竣工驗收",
      start: "2027-03-08",
      duration: 0,
      vendor: "業主與監造團隊",
      status: "in_progress",
      progress: 0,
      note: "全棟竣工查驗、缺失改善複驗與使用執照核發。",
    },
  ];

  // 應用程式狀態
  const state = {
    tasks: [],
    filterStatus: "all",
    searchQuery: "",
    zoom: "normal", // compact | normal | wide
    viewMode: "interactive", // interactive | mermaid | both
    theme: "light",
  };

  // DOM 參照
  const el = {
    projectTitle: document.getElementById("projectTitle"),
    projectDateRange: document.getElementById("projectDateRange"),
    delayAlertBanner: document.getElementById("delayAlertBanner"),
    delayAlertSummary: document.getElementById("delayAlertSummary"),
    btnFocusDelayed: document.getElementById("btnFocusDelayed"),

    kpiTotal: document.getElementById("kpiTotal"),
    kpiTotalSub: document.getElementById("kpiTotalSub"),
    kpiOverallBar: document.getElementById("kpiOverallBar"),
    kpiOverallPct: document.getElementById("kpiOverallPct"),
    kpiInProgress: document.getElementById("kpiInProgress"),
    kpiDelayed: document.getElementById("kpiDelayed"),
    kpiDelayedSub: document.getElementById("kpiDelayedSub"),
    kpiCompleted: document.getElementById("kpiCompleted"),
    kpiMilestones: document.getElementById("kpiMilestones"),
    kpiNextMilestone: document.getElementById("kpiNextMilestone"),

    countAll: document.getElementById("countAll"),
    countInProgress: document.getElementById("countInProgress"),
    countDelayed: document.getElementById("countDelayed"),
    countCompleted: document.getElementById("countCompleted"),
    countMilestone: document.getElementById("countMilestone"),

    searchInput: document.getElementById("searchInput"),
    todayLabel: document.getElementById("todayLabel"),

    interactiveGanttPanel: document.getElementById("interactiveGanttPanel"),
    mermaidGanttPanel: document.getElementById("mermaidGanttPanel"),
    ganttSvgHost: document.getElementById("ganttSvgHost"),
    ganttEmptyState: document.getElementById("ganttEmptyState"),
    btnClearFilters: document.getElementById("btnClearFilters"),

    mermaidRenderTarget: document.getElementById("mermaidRenderTarget"),
    mermaidCodePreview: document.getElementById("mermaidCodePreview"),
    btnCopyMermaid: document.getElementById("btnCopyMermaid"),
    btnDownloadMermaid: document.getElementById("btnDownloadMermaid"),

    taskTableBody: document.getElementById("taskTableBody"),
    ganttTooltip: document.getElementById("ganttTooltip"),

    btnAddTask: document.getElementById("btnAddTask"),
    btnExportSvg: document.getElementById("btnExportSvg"),
    btnExportJson: document.getElementById("btnExportJson"),
    btnResetDemo: document.getElementById("btnResetDemo"),
    btnThemeToggle: document.getElementById("btnThemeToggle"),
    iconSun: document.getElementById("iconSun"),
    iconMoon: document.getElementById("iconMoon"),
    inputImportJson: document.getElementById("inputImportJson"),

    modalBackdrop: document.getElementById("taskModalBackdrop"),
    modalTitle: document.getElementById("modalTitle"),
    taskForm: document.getElementById("taskForm"),
    fieldId: document.getElementById("fieldId"),
    fieldType: document.getElementById("fieldType"),
    fieldPhase: document.getElementById("fieldPhase"),
    fieldName: document.getElementById("fieldName"),
    fieldStart: document.getElementById("fieldStart"),
    fieldDuration: document.getElementById("fieldDuration"),
    durationGroup: document.getElementById("durationGroup"),
    computedEndDate: document.getElementById("computedEndDate"),
    fieldVendor: document.getElementById("fieldVendor"),
    fieldStatus: document.getElementById("fieldStatus"),
    fieldProgress: document.getElementById("fieldProgress"),
    progressGroup: document.getElementById("progressGroup"),
    progressLabel: document.getElementById("progressLabel"),
    fieldNote: document.getElementById("fieldNote"),
    btnDeleteInModal: document.getElementById("btnDeleteInModal"),
    btnCloseModal: document.getElementById("btnCloseModal"),
    btnCancelModal: document.getElementById("btnCancelModal"),
    toast: document.getElementById("toast"),
  };

  /* -------------------- 日期工具函式 -------------------- */
  function parseDate(str) {
    const [y, m, d] = str.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d));
  }

  function formatDate(date) {
    const y = date.getUTCFullYear();
    const m = String(date.getUTCMonth() + 1).padStart(2, "0");
    const d = String(date.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function formatShortDate(date) {
    const m = date.getUTCMonth() + 1;
    const d = date.getUTCDate();
    return `${m}/${d}`;
  }

  function addDays(date, days) {
    const next = new Date(date.getTime());
    next.setUTCDate(next.getUTCDate() + days);
    return next;
  }

  function diffDays(a, b) {
    return Math.round((b.getTime() - a.getTime()) / 86400000);
  }

  function getEndDateStr(task) {
    if (task.type === "milestone") return task.start;
    const dur = Math.max(1, Number(task.duration) || 1);
    return formatDate(addDays(parseDate(task.start), dur - 1));
  }

  function getTodayDate() {
    const now = new Date();
    return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  }

  /* -------------------- 資料持久化 -------------------- */
  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          state.tasks = parsed;
        } else {
          state.tasks = structuredClone(DEFAULT_TASKS);
        }
      } else {
        state.tasks = structuredClone(DEFAULT_TASKS);
      }
    } catch {
      state.tasks = structuredClone(DEFAULT_TASKS);
    }

    const savedTitle = localStorage.getItem(TITLE_KEY);
    if (savedTitle) {
      el.projectTitle.textContent = savedTitle;
    }

    const savedTheme = localStorage.getItem(THEME_KEY);
    if (savedTheme === "dark" || savedTheme === "light") {
      state.theme = savedTheme;
    }
    applyTheme(state.theme);
  }

  function saveTasks() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.tasks));
    } catch {
      // 忽略瀏覽器無痕模式限制
    }
  }

  function applyTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute("data-theme", theme);
    el.iconSun.style.display = theme === "light" ? "block" : "none";
    el.iconMoon.style.display = theme === "dark" ? "block" : "none";
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {}
  }

  /* -------------------- Toast 提示 -------------------- */
  let toastTimer = null;
  function showToast(message) {
    el.toast.textContent = message;
    el.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.hidden = true;
    }, 2600);
  }

  /* -------------------- 篩選與排序 -------------------- */
  function getFilteredTasks() {
    const q = state.searchQuery.trim().toLowerCase();
    return state.tasks
      .filter((t) => {
        if (state.filterStatus === "milestone") {
          if (t.type !== "milestone") return false;
        } else if (state.filterStatus !== "all") {
          if (t.status !== state.filterStatus) return false;
        }

        if (q) {
          const hay = `${t.name} ${t.vendor} ${t.phase} ${t.note || ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const pa = PHASE_ORDER.indexOf(a.phase);
        const pb = PHASE_ORDER.indexOf(b.phase);
        const phaseDiff = (pa === -1 ? 99 : pa) - (pb === -1 ? 99 : pb);
        if (phaseDiff !== 0) return phaseDiff;
        const dateDiff = parseDate(a.start) - parseDate(b.start);
        if (dateDiff !== 0) return dateDiff;
        return (a.type === "milestone" ? 1 : 0) - (b.type === "milestone" ? 1 : 0);
      });
  }

  /* -------------------- 更新 KPI 與紅燈警戒 -------------------- */
  function renderStats() {
    const all = state.tasks;
    const total = all.length;
    const inProgress = all.filter((t) => t.status === "in_progress").length;
    const delayedList = all.filter((t) => t.status === "delayed");
    const delayed = delayedList.length;
    const completed = all.filter((t) => t.status === "completed").length;
    const milestones = all.filter((t) => t.type === "milestone");

    const regularTasks = all.filter((t) => t.type !== "milestone");
    const totalDays = regularTasks.reduce((acc, t) => acc + Math.max(1, Number(t.duration) || 1), 0);
    const weightedPct =
      totalDays > 0
        ? Math.round(
            regularTasks.reduce(
              (acc, t) => acc + Math.max(1, Number(t.duration) || 1) * (Number(t.progress) || 0),
              0
            ) / totalDays
          )
        : 0;

    el.kpiTotal.textContent = total;
    el.kpiTotalSub.textContent = `含 ${milestones.length} 個里程碑`;
    el.kpiOverallBar.style.width = `${weightedPct}%`;
    el.kpiOverallPct.textContent = `${weightedPct}%`;

    el.kpiInProgress.textContent = inProgress;
    el.kpiDelayed.textContent = delayed;
    el.kpiCompleted.textContent = completed;
    el.kpiMilestones.textContent = milestones.length;

    el.countAll.textContent = total;
    el.countInProgress.textContent = inProgress;
    el.countDelayed.textContent = delayed;
    el.countCompleted.textContent = completed;
    el.countMilestone.textContent = milestones.length;

    // 專案整體起迄日期
    if (all.length > 0) {
      const starts = all.map((t) => parseDate(t.start));
      const ends = all.map((t) => parseDate(getEndDateStr(t)));
      const minD = new Date(Math.min(...starts));
      const maxD = new Date(Math.max(...ends));
      const span = diffDays(minD, maxD) + 1;
      el.projectDateRange.textContent = `${formatDate(minD)} ～ ${formatDate(maxD)}（總工期 ${span} 日曆天）`;
    } else {
      el.projectDateRange.textContent = "尚無工程項目";
    }

    // 下一個未完成里程碑
    const upcomingMs = milestones
      .filter((m) => m.status !== "completed")
      .sort((a, b) => parseDate(a.start) - parseDate(b.start));
    if (upcomingMs.length > 0) {
      el.kpiNextMilestone.textContent = `下個節點：${upcomingMs[0].name} (${upcomingMs[0].start})`;
    } else if (milestones.length > 0) {
      el.kpiNextMilestone.textContent = "所有里程碑皆已達成";
    } else {
      el.kpiNextMilestone.textContent = "尚未設定里程碑";
    }

    // 紅燈延遲警戒橫幅
    if (delayed > 0) {
      const names = delayedList.map((d) => `「${d.name}」(${d.vendor})`).join("、");
      el.delayAlertSummary.textContent = `目前有 ${delayed} 項工程已延遲：${names}，請立即追蹤趕工！`;
      el.kpiDelayedSub.textContent = `延遲項：${delayedList[0].name}${delayed > 1 ? ` 等 ${delayed} 項` : ""}`;
      el.delayAlertBanner.hidden = false;
    } else {
      el.delayAlertBanner.hidden = true;
      el.kpiDelayedSub.textContent = "目前無延遲工項，進度正常";
    }
  }

  /* -------------------- 互動式 SVG 甘特圖渲染器 --------------------
     參考 diagram-design Skill 的 type-gantt.md 佈局與色票原則：
     - 左側固定標籤欄（工項名 + 廠商副標）
     - 階段分組背景帶（eyebrow 階段標記）
     - 時間軸由左至右，含月份標頭與週刻度
     - 延遲工項加掛紅燈脈衝點與警示斜線紋理
     - 里程碑使用金色菱形標記 + 旗標文字 + 垂直對齊虛線
  ------------------------------------------------------------------ */
  function escapeXml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderInteractiveGantt(tasks) {
    const today = getTodayDate();
    el.todayLabel.textContent = formatDate(today);

    if (tasks.length === 0) {
      el.ganttSvgHost.innerHTML = "";
      el.ganttEmptyState.hidden = false;
      return;
    }
    el.ganttEmptyState.hidden = true;

    const cs = getComputedStyle(document.documentElement);
    const col = {
      paper: cs.getPropertyValue("--paper-card").trim(),
      paper2: cs.getPropertyValue("--paper-2").trim(),
      ink: cs.getPropertyValue("--ink").trim(),
      muted: cs.getPropertyValue("--muted").trim(),
      soft: cs.getPropertyValue("--soft").trim(),
      rule: cs.getPropertyValue("--rule").trim(),
      ruleSolid: cs.getPropertyValue("--rule-solid").trim(),
      progress: cs.getPropertyValue("--progress").trim(),
      progressBg: cs.getPropertyValue("--progress-bg").trim(),
      delayed: cs.getPropertyValue("--delayed").trim(),
      delayedBg: cs.getPropertyValue("--delayed-bg").trim(),
      completed: cs.getPropertyValue("--completed").trim(),
      completedBg: cs.getPropertyValue("--completed-bg").trim(),
      milestone: cs.getPropertyValue("--milestone").trim(),
      todayLine: cs.getPropertyValue("--today-line").trim(),
    };

    // 計算時間軸範圍（前後各留緩衝天數）
    const startDates = tasks.map((t) => parseDate(t.start));
    const endDates = tasks.map((t) => parseDate(getEndDateStr(t)));
    let minDate = addDays(new Date(Math.min(...startDates)), -5);
    let maxDate = addDays(new Date(Math.max(...endDates)), 12);
    const totalDays = Math.max(30, diffDays(minDate, maxDate));

    const leftColW = 240;
    const rightPad = 24;
    const viewportW = Math.max(960, (el.ganttSvgHost.parentElement?.clientWidth || 1340) - 30);
    let timelineW;
    let pxPerDay;
    if (state.zoom === "normal") {
      // 標準模式自動貼合容器寬度，確保全工期與所有里程碑一次完整呈現在畫面中
      timelineW = Math.max(760, viewportW - leftColW - rightPad);
      pxPerDay = timelineW / totalDays;
    } else if (state.zoom === "compact") {
      pxPerDay = 4.6;
      timelineW = Math.max(660, Math.round(totalDays * pxPerDay));
    } else {
      pxPerDay = 10.5;
      timelineW = Math.max(960, Math.round(totalDays * pxPerDay));
    }
    const svgW = leftColW + timelineW + rightPad;

    const headerH = 62;
    const phaseHeaderH = 26;
    const rowH = 44;

    // 依階段分組
    const groups = [];
    const groupMap = new Map();
    for (const task of tasks) {
      if (!groupMap.has(task.phase)) {
        const g = { phase: task.phase, items: [] };
        groupMap.set(task.phase, g);
        groups.push(g);
      }
      groupMap.get(task.phase).items.push(task);
    }

    // 計算每列 Y 座標
    let cursorY = headerH + 10;
    const layoutGroups = groups.map((g) => {
      const startY = cursorY;
      cursorY += phaseHeaderH;
      const rows = g.items.map((item) => {
        const y = cursorY;
        cursorY += rowH;
        return { item, y };
      });
      const height = cursorY - startY + 6;
      cursorY += 10;
      return { phase: g.phase, startY, height, rows };
    });

    const svgH = cursorY + 24;

    const xOf = (dateObj) => leftColW + diffDays(minDate, dateObj) * pxPerDay;

    // 1. 建構月份區塊與週線
    let gridSvg = "";
    let monthHeaderSvg = "";
    let tickSvg = "";

    // 逐月標頭
    let mCursor = new Date(Date.UTC(minDate.getUTCFullYear(), minDate.getUTCMonth(), 1));
    while (mCursor <= maxDate) {
      const nextMonth = new Date(Date.UTC(mCursor.getUTCFullYear(), mCursor.getUTCMonth() + 1, 1));
      const segStart = mCursor < minDate ? minDate : mCursor;
      const segEnd = nextMonth > maxDate ? maxDate : nextMonth;
      const x1 = xOf(segStart);
      const x2 = xOf(segEnd);
      const w = x2 - x1;
      if (w > 22) {
        const label = `${mCursor.getUTCFullYear()} 年 ${mCursor.getUTCMonth() + 1} 月`;
        monthHeaderSvg += `
          <rect x="${x1}" y="6" width="${w}" height="24" fill="${col.paper2}" stroke="${col.rule}" stroke-width="1"/>
          <text x="${x1 + 8}" y="22" fill="${col.ink}" font-size="11" font-weight="600" font-family="Geist, 'Noto Sans TC', sans-serif">${label}</text>
        `;
      }
      mCursor = nextMonth;
    }

    // 畫輔助直格線（依據像素密度自動選擇 7 天或 14 天刻度，避免與今日基準標籤重疊）
    const showToday = today >= minDate && today <= maxDate;
    const todayX = showToday ? xOf(today) : -9999;
    const stepDays = pxPerDay < 6.4 ? 14 : 7;
    for (let d = 0; d <= totalDays; d += stepDays) {
      const cur = addDays(minDate, d);
      const x = leftColW + d * pxPerDay;
      gridSvg += `<line x1="${x}" y1="${headerH}" x2="${x}" y2="${svgH - 16}" stroke="${col.rule}" stroke-width="1"/>`;
      if (!showToday || Math.abs(x + 12 - todayX) > 42) {
        tickSvg += `<text x="${x + 3}" y="49" fill="${col.soft}" font-size="10" font-family="'Geist Mono', monospace">${formatShortDate(cur)}</text>`;
      }
    }

    // 2. 階段背景區與每一列工項
    let rowsSvg = "";
    for (const grp of layoutGroups) {
      rowsSvg += `
        <rect x="8" y="${grp.startY}" width="${svgW - 18}" height="${grp.height}" rx="8"
              fill="${state.theme === "dark" ? "rgba(245,245,245,0.025)" : "rgba(36,41,56,0.022)"}"
              stroke="${col.rule}" stroke-width="1"/>
        <text x="20" y="${grp.startY + 17}" fill="${col.soft}" font-size="10" font-weight="600"
              letter-spacing="0.14em" font-family="'Geist Mono', 'Noto Sans TC', sans-serif">PHASE · ${escapeXml(grp.phase)}</text>
      `;

      for (const { item, y } of grp.rows) {
        const isMilestone = item.type === "milestone";
        const isDelayed = item.status === "delayed";
        const isCompleted = item.status === "completed";

        // 左側工項名稱與廠商副標
        const statusIndicator = isMilestone
          ? `<polygon points="24,${y + 13} 29,${y + 18} 24,${y + 23} 19,${y + 18}" fill="${col.milestone}"/>`
          : isDelayed
          ? `<circle class="svg-beacon" cx="24" cy="${y + 18}" r="4.5" fill="${col.delayed}"/>`
          : isCompleted
          ? `<circle cx="24" cy="${y + 18}" r="4" fill="${col.completed}"/>`
          : `<circle cx="24" cy="${y + 18}" r="4" fill="${col.progress}"/>`;

        const nameTrunc = item.name.length > 13 ? item.name.slice(0, 12) + "…" : item.name;
        const vendorTrunc = item.vendor.length > 14 ? item.vendor.slice(0, 13) + "…" : item.vendor;

        rowsSvg += `
          <line x1="16" y1="${y + rowH}" x2="${svgW - 18}" y2="${y + rowH}" stroke="${col.rule}" stroke-width="0.8" stroke-dasharray="2 3"/>
          ${statusIndicator}
          <text x="36" y="${y + 19}" fill="${isDelayed ? col.delayed : col.ink}" font-size="12" font-weight="600"
                font-family="Geist, 'Noto Sans TC', sans-serif">${escapeXml(nameTrunc)}</text>
          <text x="36" y="${y + 34}" fill="${col.soft}" font-size="10"
                font-family="Geist, 'Noto Sans TC', sans-serif">${escapeXml(vendorTrunc)}${
                  isMilestone ? " · 里程碑" : ` · ${item.duration}天`
                }</text>
        `;

        if (isMilestone) {
          const cx = xOf(parseDate(item.start));
          const cy = y + 22;
          const msLabel = `★ ${item.name} (${item.start.slice(5)})`;
          const pillW = Math.max(118, item.name.length * 13 + 74);
          const placeLeft = cx + 16 + pillW > svgW - 12;
          const pillX = placeLeft ? Math.max(leftColW + 6, cx - 16 - pillW) : cx + 16;
          // 里程碑垂直虛線＋金色菱形與外光暈＋自適應左右防裁切旗標
          rowsSvg += `
            <g class="gantt-milestone-group" data-task-id="${item.id}">
              <line x1="${cx}" y1="${headerH}" x2="${cx}" y2="${svgH - 18}"
                    stroke="${col.milestone}" stroke-width="1" stroke-dasharray="3 4" opacity="0.45"/>
              <polygon points="${cx},${cy - 12} ${cx + 12},${cy} ${cx},${cy + 12} ${cx - 12},${cy}"
                       fill="${col.milestone}" stroke="${col.paper}" stroke-width="2"/>
              <polygon points="${cx},${cy - 5} ${cx + 5},${cy} ${cx},${cy + 5} ${cx - 5},${cy}"
                       fill="#ffffff" opacity="0.85"/>
              <rect x="${pillX}" y="${cy - 11}" width="${pillW}" height="22" rx="5"
                    fill="${state.theme === "dark" ? "rgba(251,191,36,0.18)" : "rgba(217,119,6,0.14)"}"
                    stroke="${col.milestone}" stroke-width="1"/>
              <text x="${pillX + pillW / 2}" y="${cy + 4}" text-anchor="middle" fill="${col.milestone}" font-size="11" font-weight="700"
                    font-family="Geist, 'Noto Sans TC', sans-serif">${escapeXml(msLabel)}</text>
            </g>
          `;
        } else {
          const sDate = parseDate(item.start);
          const dur = Math.max(1, Number(item.duration) || 1);
          const bx = xOf(sDate);
          const bw = Math.max(18, dur * pxPerDay);
          const by = y + 9;
          const bh = 26;
          const pct = Math.max(0, Math.min(100, Number(item.progress) || 0));
          const fillW = Math.round((bw * pct) / 100);

          const strokeC = isDelayed ? col.delayed : isCompleted ? col.completed : col.progress;
          const bgFill = isDelayed ? col.delayedBg : isCompleted ? col.completedBg : col.progressBg;
          const solidFill = isDelayed ? col.delayed : isCompleted ? col.completed : col.progress;

          const barLabel = isDelayed
            ? `⚠ ${item.name} (${pct}%)`
            : `${item.name} (${pct}%)`;
          const estLabelW = item.name.length * 12 + (isDelayed ? 58 : 44);
          const showInside = bw >= estLabelW + 16;
          const overflowsRight = !showInside && bx + bw + 8 + estLabelW > svgW - 12;
          const labelX = showInside ? bx + 10 : overflowsRight ? bx - 8 : bx + bw + 8;
          const labelAnchor = overflowsRight ? "end" : "start";
          const labelColor = showInside ? col.ink : strokeC;

          rowsSvg += `
            <g class="gantt-task-group" data-task-id="${item.id}">
              <!-- 背景條 -->
              <rect class="gantt-bar-outline" x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="6"
                    fill="${bgFill}" stroke="${strokeC}" stroke-width="${isDelayed ? 1.8 : 1.3}"/>
              ${
                isDelayed
                  ? `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="6" fill="url(#delayedHatch)" opacity="0.45"/>`
                  : ""
              }
              <!-- 實際完成進度填充 -->
              ${
                fillW > 0
                  ? `<rect x="${bx}" y="${by}" width="${fillW}" height="${bh}" rx="6" fill="${solidFill}" opacity="${
                      state.theme === "dark" ? 0.36 : 0.24
                    }"/>`
                  : ""
              }
              <!-- 左側狀態實心色條 -->
              <rect x="${bx}" y="${by}" width="5" height="${bh}" rx="2.5" fill="${solidFill}"/>
              ${
                isDelayed
                  ? `<circle class="svg-beacon" cx="${bx + bw - 9}" cy="${by + 8}" r="3.6" fill="#ef4444" stroke="#ffffff" stroke-width="1"/>`
                  : ""
              }
              <text x="${labelX}" y="${by + 17}" text-anchor="${labelAnchor}" fill="${labelColor}" font-size="11" font-weight="600"
                    font-family="Geist, 'Noto Sans TC', sans-serif">${escapeXml(barLabel)}</text>
            </g>
          `;
        }
      }
    }

    // 3. 今日進度基準線
    let todaySvg = "";
    if (today >= minDate && today <= maxDate) {
      const tx = xOf(today);
      todaySvg = `
        <line x1="${tx}" y1="30" x2="${tx}" y2="${svgH - 12}" stroke="${col.todayLine}" stroke-width="1.8" stroke-dasharray="5 4"/>
        <rect x="${tx - 32}" y="33" width="64" height="19" rx="4" fill="${col.todayLine}"/>
        <text x="${tx}" y="46" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="700" font-family="Geist, 'Noto Sans TC', sans-serif">今日基準</text>
      `;
    }

    const svgMarkup = `
      <svg id="mainGanttSvg" xmlns="http://www.w3.org/2000/svg" width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}">
        <defs>
          <pattern id="delayedHatch" width="8" height="8" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="0" y2="8" stroke="${col.delayed}" stroke-width="2" opacity="0.35"/>
          </pattern>
        </defs>
        <rect width="${svgW}" height="${svgH}" fill="${col.paper}" rx="8"/>
        <!-- 左側欄標題 -->
        <rect x="8" y="6" width="${leftColW - 14}" height="48" rx="6" fill="${col.paper2}" stroke="${col.rule}"/>
        <text x="20" y="27" fill="${col.ink}" font-size="11.5" font-weight="700" font-family="Geist, 'Noto Sans TC', sans-serif">工程作業項目 / 負責廠商</text>
        <text x="20" y="43" fill="${col.soft}" font-size="10" font-family="'Geist Mono', 'Noto Sans TC', sans-serif">共顯示 ${tasks.length} 筆（點擊可編輯）</text>

        <!-- 時間軸標頭 -->
        ${monthHeaderSvg}
        ${tickSvg}
        <line x1="8" y1="${headerH}" x2="${svgW - 10}" y2="${headerH}" stroke="${col.ruleSolid}" stroke-width="1.2"/>
        <line x1="${leftColW}" y1="6" x2="${leftColW}" y2="${svgH - 12}" stroke="${col.ruleSolid}" stroke-width="1.2"/>

        <!-- 垂直格線 -->
        ${gridSvg}

        <!-- 階段與工項 -->
        ${rowsSvg}

        <!-- 今日基準線 -->
        ${todaySvg}
      </svg>
    `;

    el.ganttSvgHost.innerHTML = svgMarkup;

    // 綁定互動事件（點擊編輯 + 懸停 Tooltip）
    const taskById = new Map(state.tasks.map((t) => [t.id, t]));
    el.ganttSvgHost.querySelectorAll("[data-task-id]").forEach((node) => {
      const id = node.getAttribute("data-task-id");
      const task = taskById.get(id);
      if (!task) return;

      node.addEventListener("click", () => openModal(task));
      node.addEventListener("mouseenter", (evt) => showTooltip(evt, task));
      node.addEventListener("mousemove", (evt) => moveTooltip(evt));
      node.addEventListener("mouseleave", hideTooltip);
    });
  }

  /* -------------------- Tooltip 控制 -------------------- */
  function showTooltip(evt, task) {
    const end = getEndDateStr(task);
    const statusLabel = STATUS_META[task.status]?.label || task.status;
    el.ganttTooltip.innerHTML = `
      <div class="tt-title">${task.type === "milestone" ? "◆ " : ""}${escapeXml(task.name)}</div>
      <div class="tt-meta">
        階段：${escapeXml(task.phase)}<br/>
        廠商：${escapeXml(task.vendor)}<br/>
        日期：${task.type === "milestone" ? task.start : `${task.start} ～ ${end}（${task.duration} 天）`}<br/>
        狀態：${escapeXml(statusLabel)}${task.type === "milestone" ? "" : ` · 完成 ${task.progress}%`}
        ${task.note ? `<br/>備註：${escapeXml(task.note)}` : ""}
      </div>
    `;
    el.ganttTooltip.hidden = false;
    moveTooltip(evt);
  }

  function moveTooltip(evt) {
    const pad = 14;
    let x = evt.clientX + pad;
    let y = evt.clientY + pad;
    const rect = el.ganttTooltip.getBoundingClientRect();
    if (x + rect.width > window.innerWidth - 10) {
      x = evt.clientX - rect.width - pad;
    }
    if (y + rect.height > window.innerHeight - 10) {
      y = evt.clientY - rect.height - pad;
    }
    el.ganttTooltip.style.left = `${x}px`;
    el.ganttTooltip.style.top = `${y}px`;
  }

  function hideTooltip() {
    el.ganttTooltip.hidden = true;
  }

  /* -------------------- Mermaid 甘特圖引擎 --------------------
     套用 mermaid-diagrams Skill 語法規範：
     - 使用 gantt / dateFormat / axisFormat / section / milestone / crit / done / active
  ------------------------------------------------------------- */
  function buildMermaidGanttSyntax(tasks) {
    const title = (el.projectTitle.textContent || "工地進度甘特圖").replace(/:/g, " -").trim();
    const lines = [
      `%% 由 mermaid-diagrams AI Skill 規範自動產生之工地進度甘特圖`,
      `gantt`,
      `    title ${title}`,
      `    dateFormat YYYY-MM-DD`,
      `    axisFormat %m/%d`,
      `    todayMarker stroke-width:2px,stroke:#bf4520,opacity:0.85`,
    ];

    const grouped = new Map();
    for (const t of tasks) {
      if (!grouped.has(t.phase)) grouped.set(t.phase, []);
      grouped.get(t.phase).push(t);
    }

    let idx = 1;
    for (const [phase, items] of grouped.entries()) {
      lines.push(``);
      lines.push(`    section ${phase}`);
      for (const item of items) {
        const safeName = `${item.name} (${item.vendor})`.replace(/[:,#;]/g, " ");
        const safeId = `item${idx++}`;
        if (item.type === "milestone") {
          const tag = item.status === "completed" ? "done, milestone" : "crit, milestone";
          lines.push(`    ★ ${safeName} :${tag}, ${safeId}, ${item.start}, 0d`);
        } else {
          const dur = Math.max(1, Number(item.duration) || 1);
          const tag =
            item.status === "completed"
              ? "done"
              : item.status === "delayed"
              ? "crit, active"
              : "active";
          lines.push(`    ${safeName} :${tag}, ${safeId}, ${item.start}, ${dur}d`);
        }
      }
    }

    return lines.join("\n");
  }

  let mermaidRenderSeq = 0;
  async function renderMermaidGantt(tasks) {
    const code = buildMermaidGanttSyntax(tasks);
    el.mermaidCodePreview.textContent = code;

    if (state.viewMode === "interactive") return;

    if (tasks.length === 0) {
      el.mermaidRenderTarget.innerHTML = `<p style="color:var(--soft)">無符合篩選條件的工項可產生 Mermaid 甘特圖。</p>`;
      return;
    }

    if (typeof window.mermaid === "undefined") {
      el.mermaidRenderTarget.innerHTML = `<p style="color:var(--soft)">目前為離線環境，無法載入 Mermaid CDN；下方已為您產生完整 <code>.mmd</code> 語法，可直接複製使用。</p>`;
      return;
    }

    try {
      window.mermaid.initialize({
        startOnLoad: false,
        theme: state.theme === "dark" ? "dark" : "default",
        securityLevel: "loose",
        gantt: {
          fontSize: 13,
          barHeight: 26,
          barGap: 6,
          topPadding: 48,
          leftPadding: 140,
          gridLineStartPadding: 35,
        },
      });
      const renderId = `mermaid-gantt-${++mermaidRenderSeq}`;
      const { svg } = await window.mermaid.render(renderId, code);
      el.mermaidRenderTarget.innerHTML = svg;
    } catch (err) {
      el.mermaidRenderTarget.innerHTML = `<p style="color:var(--delayed)">Mermaid 渲染發生錯誤：${escapeXml(err.message || err)}</p>`;
    }
  }

  /* -------------------- 工程項目表格渲染 -------------------- */
  function renderTable(tasks) {
    if (tasks.length === 0) {
      el.taskTableBody.innerHTML = `
        <tr>
          <td colspan="10" style="text-align:center;padding:28px;color:var(--soft)">
            查無符合篩選條件的工程項目
          </td>
        </tr>
      `;
      return;
    }

    el.taskTableBody.innerHTML = tasks
      .map((t) => {
        const isMs = t.type === "milestone";
        const isDelayed = t.status === "delayed";
        const end = getEndDateStr(t);
        const statusDot =
          t.status === "delayed"
            ? `<span class="beacon-dot"></span>`
            : t.status === "completed"
            ? `<span class="status-dot dot-completed"></span>`
            : `<span class="status-dot dot-progress"></span>`;

        const barColor =
          t.status === "delayed"
            ? "var(--delayed)"
            : t.status === "completed"
            ? "var(--completed)"
            : "var(--progress)";

        return `
          <tr class="${isDelayed ? "row-delayed" : ""}">
            <td>
              <span class="type-badge ${isMs ? "type-milestone" : "type-task"}">
                ${isMs ? "◆ 里程碑" : "工項"}
              </span>
            </td>
            <td><span class="phase-tag">${escapeXml(t.phase)}</span></td>
            <td class="task-name-cell">
              ${escapeXml(t.name)}
              ${t.note ? `<span class="task-note-preview">${escapeXml(t.note)}</span>` : ""}
            </td>
            <td>${escapeXml(t.vendor)}</td>
            <td class="mono-cell">${t.start}</td>
            <td class="mono-cell">${end}</td>
            <td class="mono-cell">${isMs ? "里程碑" : `${t.duration} 天`}</td>
            <td>
              <button class="status-pill status-${t.status}" data-quick-status="${t.id}" title="點擊快速切換進度狀態">
                ${statusDot}
                <span>${STATUS_META[t.status]?.short || t.status}</span>
              </button>
            </td>
            <td>
              ${
                isMs
                  ? `<span class="mono-cell" style="color:var(--milestone)">${t.status === "completed" ? "已達成" : "待達成"}</span>`
                  : `<div class="mini-progress">
                      <div class="mini-progress-track">
                        <div class="mini-progress-fill" style="width:${t.progress}%;background:${barColor}"></div>
                      </div>
                      <span class="mono-cell">${t.progress}%</span>
                    </div>`
              }
            </td>
            <td style="text-align:right">
              <div class="action-group">
                <button class="btn btn-ghost btn-sm" data-edit-id="${t.id}">編輯</button>
                <button class="btn btn-danger-outline btn-sm" data-delete-id="${t.id}">刪除</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");

    // 綁定表格快速操作
    el.taskTableBody.querySelectorAll("[data-edit-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const task = state.tasks.find((x) => x.id === btn.dataset.editId);
        if (task) openModal(task);
      });
    });

    el.taskTableBody.querySelectorAll("[data-delete-id]").forEach((btn) => {
      btn.addEventListener("click", () => deleteTask(btn.dataset.deleteId));
    });

    el.taskTableBody.querySelectorAll("[data-quick-status]").forEach((btn) => {
      btn.addEventListener("click", () => cycleStatus(btn.dataset.quickStatus));
    });
  }

  /* -------------------- 核心渲染入口 -------------------- */
  function renderAll() {
    renderStats();
    const filtered = getFilteredTasks();

    el.interactiveGanttPanel.hidden = state.viewMode === "mermaid";
    el.mermaidGanttPanel.hidden = state.viewMode === "interactive";

    if (state.viewMode !== "mermaid") {
      renderInteractiveGantt(filtered);
    }
    renderMermaidGantt(filtered);
    renderTable(filtered);
  }

  /* -------------------- CRUD 操作 -------------------- */
  function openModal(task = null) {
    if (task) {
      el.modalTitle.textContent = task.type === "milestone" ? "編輯工程里程碑" : "編輯工程項目";
      el.fieldId.value = task.id;
      el.fieldType.value = task.type;
      el.fieldPhase.value = task.phase;
      el.fieldName.value = task.name;
      el.fieldStart.value = task.start;
      el.fieldDuration.value = task.type === "milestone" ? 0 : task.duration;
      el.fieldVendor.value = task.vendor;
      el.fieldStatus.value = task.status;
      el.fieldProgress.value = task.progress;
      el.fieldNote.value = task.note || "";
      el.btnDeleteInModal.hidden = false;
    } else {
      el.modalTitle.textContent = "新增工程項目 / 里程碑";
      el.fieldId.value = "";
      el.fieldType.value = "task";
      el.fieldPhase.value = "結構工程";
      el.fieldName.value = "";
      el.fieldStart.value = formatDate(getTodayDate());
      el.fieldDuration.value = 14;
      el.fieldVendor.value = "";
      el.fieldStatus.value = "in_progress";
      el.fieldProgress.value = 0;
      el.fieldNote.value = "";
      el.btnDeleteInModal.hidden = true;
    }

    syncModalFields();
    el.modalBackdrop.hidden = false;
    el.fieldName.focus();
  }

  function closeModal() {
    el.modalBackdrop.hidden = true;
  }

  function syncModalFields() {
    const isMs = el.fieldType.value === "milestone";
    el.durationGroup.style.opacity = isMs ? "0.45" : "1";
    el.fieldDuration.disabled = isMs;
    el.progressGroup.style.display = isMs ? "none" : "flex";
    el.progressLabel.textContent = `${el.fieldProgress.value}%`;

    const startVal = el.fieldStart.value;
    if (!startVal) {
      el.computedEndDate.textContent = "—";
      return;
    }
    if (isMs) {
      el.computedEndDate.textContent = `${startVal} (里程碑)`;
    } else {
      const dur = Math.max(1, Number(el.fieldDuration.value) || 1);
      el.computedEndDate.textContent = formatDate(addDays(parseDate(startVal), dur - 1));
    }
  }

  function handleSaveTask(evt) {
    evt.preventDefault();
    const isMs = el.fieldType.value === "milestone";
    const status = el.fieldStatus.value;
    let progress = isMs ? (status === "completed" ? 100 : 0) : Number(el.fieldProgress.value);
    if (status === "completed") progress = 100;

    const payload = {
      id: el.fieldId.value || `item-${Date.now()}`,
      type: el.fieldType.value,
      phase: el.fieldPhase.value,
      name: el.fieldName.value.trim(),
      start: el.fieldStart.value,
      duration: isMs ? 0 : Math.max(1, Number(el.fieldDuration.value) || 1),
      vendor: el.fieldVendor.value.trim(),
      status,
      progress,
      note: el.fieldNote.value.trim(),
    };

    if (!payload.name || !payload.start || !payload.vendor) {
      showToast("請填寫完整工項名稱、開始日期與負責廠商");
      return;
    }

    const idx = state.tasks.findIndex((t) => t.id === payload.id);
    if (idx >= 0) {
      state.tasks[idx] = payload;
      showToast(`已更新「${payload.name}」`);
    } else {
      state.tasks.push(payload);
      showToast(`已新增「${payload.name}」`);
    }

    saveTasks();
    closeModal();
    renderAll();
  }

  function deleteTask(id) {
    const target = state.tasks.find((t) => t.id === id);
    if (!target) return;
    if (!confirm(`確定要刪除「${target.name}」嗎？`)) return;
    state.tasks = state.tasks.filter((t) => t.id !== id);
    saveTasks();
    closeModal();
    renderAll();
    showToast(`已刪除「${target.name}」`);
  }

  function cycleStatus(id) {
    const task = state.tasks.find((t) => t.id === id);
    if (!task) return;
    const order = ["in_progress", "delayed", "completed"];
    const next = order[(order.indexOf(task.status) + 1) % order.length];
    task.status = next;
    if (next === "completed") {
      task.progress = 100;
    } else if (task.progress === 100) {
      task.progress = 75;
    }
    saveTasks();
    renderAll();
    showToast(`「${task.name}」狀態已切換為：${STATUS_META[next].label}`);
  }

  /* -------------------- 匯出 / 匯入工具 -------------------- */
  function downloadFile(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function exportCurrentSvg() {
    const svgEl =
      state.viewMode === "mermaid"
        ? el.mermaidRenderTarget.querySelector("svg")
        : document.getElementById("mainGanttSvg");

    if (!svgEl) {
      showToast("目前沒有可匯出的甘特圖 SVG");
      return;
    }
    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(svgEl);
    downloadFile(svgStr, "construction-gantt-chart.svg", "image/svg+xml;charset=utf-8");
    showToast("已下載甘特圖 SVG 向量檔");
  }

  /* -------------------- 事件綁定 -------------------- */
  function setFilterStatus(status) {
    state.filterStatus = status;
    document.querySelectorAll(".filter-pills .pill").forEach((p) => {
      const active = p.dataset.status === status;
      p.classList.toggle("active", active);
      p.setAttribute("aria-selected", String(active));
    });
    renderAll();
  }

  function bindEvents() {
    // 專案標題即時儲存
    el.projectTitle.addEventListener("blur", () => {
      const txt = el.projectTitle.textContent.trim() || "工地進度甘特圖";
      el.projectTitle.textContent = txt;
      try {
        localStorage.setItem(TITLE_KEY, txt);
      } catch {}
      renderMermaidGantt(getFilteredTasks());
    });

    // 篩選膠囊
    document.querySelectorAll(".filter-pills .pill").forEach((btn) => {
      btn.addEventListener("click", () => setFilterStatus(btn.dataset.status));
    });

    // KPI 卡片快速點擊篩選
    document.querySelectorAll(".kpi-card[data-filter-jump]").forEach((card) => {
      card.addEventListener("click", () => setFilterStatus(card.dataset.filterJump));
    });

    // 紅燈警戒橫幅按鈕
    el.btnFocusDelayed.addEventListener("click", () => setFilterStatus("delayed"));

    // 搜尋
    el.searchInput.addEventListener("input", (e) => {
      state.searchQuery = e.target.value;
      renderAll();
    });

    // 清除篩選
    el.btnClearFilters.addEventListener("click", () => {
      state.searchQuery = "";
      el.searchInput.value = "";
      setFilterStatus("all");
    });

    // 時間尺度切換
    document.querySelectorAll("[data-zoom]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.zoom = btn.dataset.zoom;
        document.querySelectorAll("[data-zoom]").forEach((b) => b.classList.toggle("active", b === btn));
        renderAll();
      });
    });

    // 檢視模式切換
    document.querySelectorAll("[data-view]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.viewMode = btn.dataset.view;
        document.querySelectorAll("[data-view]").forEach((b) => b.classList.toggle("active", b === btn));
        renderAll();
      });
    });

    // 主題切換
    el.btnThemeToggle.addEventListener("click", () => {
      applyTheme(state.theme === "light" ? "dark" : "light");
      renderAll();
    });

    // 新增 / Modal 控制
    el.btnAddTask.addEventListener("click", () => openModal(null));
    el.btnCloseModal.addEventListener("click", closeModal);
    el.btnCancelModal.addEventListener("click", closeModal);
    el.modalBackdrop.addEventListener("click", (e) => {
      if (e.target === el.modalBackdrop) closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !el.modalBackdrop.hidden) closeModal();
    });

    el.fieldType.addEventListener("change", syncModalFields);
    el.fieldStart.addEventListener("change", syncModalFields);
    el.fieldDuration.addEventListener("input", syncModalFields);
    el.fieldProgress.addEventListener("input", syncModalFields);
    el.fieldStatus.addEventListener("change", () => {
      if (el.fieldStatus.value === "completed") {
        el.fieldProgress.value = 100;
        syncModalFields();
      }
    });

    el.taskForm.addEventListener("submit", handleSaveTask);
    el.btnDeleteInModal.addEventListener("click", () => deleteTask(el.fieldId.value));

    // 匯出 / 重置 / 匯入
    el.btnExportSvg.addEventListener("click", exportCurrentSvg);
    el.btnExportJson.addEventListener("click", () => {
      downloadFile(
        JSON.stringify({ projectTitle: el.projectTitle.textContent, tasks: state.tasks }, null, 2),
        "construction-schedule.json",
        "application/json;charset=utf-8"
      );
      showToast("已匯出工程排程 JSON 備份");
    });

    el.inputImportJson.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          const list = Array.isArray(parsed) ? parsed : parsed.tasks;
          if (!Array.isArray(list)) throw new Error("格式不正確");
          state.tasks = list;
          if (parsed.projectTitle) {
            el.projectTitle.textContent = parsed.projectTitle;
          }
          saveTasks();
          renderAll();
          showToast(`成功匯入 ${list.length} 筆工程資料`);
        } catch {
          showToast("匯入失敗：請確認為有效的排程 JSON 檔案");
        }
      };
      reader.readAsText(file);
      e.target.value = "";
    });

    el.btnResetDemo.addEventListener("click", () => {
      if (!confirm("要還原為預設的信義商辦大樓範例工地資料嗎？")) return;
      state.tasks = structuredClone(DEFAULT_TASKS);
      el.projectTitle.textContent = "信義商辦大樓新建工程 — 施工進度甘特圖";
      saveTasks();
      setFilterStatus("all");
      showToast("已還原預設範例資料");
    });

    // Mermaid 複製與下載
    el.btnCopyMermaid.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(el.mermaidCodePreview.textContent);
        showToast("已複製 Mermaid 甘特圖語法");
      } catch {
        showToast("瀏覽器限制剪貼簿存取，請手動複製下方程式碼");
      }
    });

    el.btnDownloadMermaid.addEventListener("click", () => {
      downloadFile(el.mermaidCodePreview.textContent, "schedule.mmd", "text/plain;charset=utf-8");
      showToast("已下載 schedule.mmd");
    });

    // 視窗寬度調整時自動重算標準模式時間軸寬度
    let resizeTimer = null;
    window.addEventListener("resize", () => {
      if (state.zoom !== "normal" || state.viewMode === "mermaid") return;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => renderInteractiveGantt(getFilteredTasks()), 150);
    });
  }

  /* -------------------- 初始化 -------------------- */
  loadState();
  bindEvents();
  renderAll();
})();
