(function () {
  "use strict";

  const Core = window.FitlogCore;
  const STORAGE_KEY = "fitlog-data-v1";
  const app = document.getElementById("app");
  const dialog = document.getElementById("workout-dialog");
  const toast = document.getElementById("toast");
  let page = "training";
  let statsView = "week";
  let statsAnchor = new Date();
  let showAllEntries = false;
  let toastTimer;
  let data;

  const escapeHTML = value => String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
  const today = () => Core.todayString();
  const fmtNumber = value => new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value);
  const byId = id => data.exercises.find(exercise => exercise.id === id);
  const exerciseName = id => byId(id)?.name || "Unknown exercise";

  function loadData() {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return Core.createInitialData();
    const parsed = JSON.parse(saved);
    Core.validateData(parsed);
    const beforeUpgrade = JSON.stringify(parsed);
    Core.upgradeDefaultExercises(parsed);
    Core.validateData(parsed);
    if (JSON.stringify(parsed) !== beforeUpgrade) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
    }
    return parsed;
  }

  function persist() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  function announce(message) {
    toast.textContent = message;
    toast.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("visible"), 2300);
  }

  function errorPanel(message) {
    app.innerHTML = `<div class="error-panel"><strong>fitlog could not load its saved data.</strong><p>${escapeHTML(message)}</p><p>Your stored data has not been changed.</p></div>`;
  }

  function render() {
    if (!data) return;
    document.querySelectorAll(".bottom-nav button").forEach(button => {
      if (button.dataset.page === page) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
    if (page === "training") renderTraining();
    else if (page === "statistics") renderStatistics();
    else renderSettings();
  }

  function renderTraining() {
    const currentDate = Core.parseDate(today());
    const dayLabel = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }).format(currentDate);
    const cards = Core.loggableExercises(data.exercises).map(exercise => {
      const total = Core.entryTotal(data.entries, exercise.id, today());
      const progress = exercise.goal ? Math.min(total / exercise.goal * 100, 100) : (total ? 100 : 0);
      const goalReached = total >= exercise.goal;
      return `<article class="exercise-card${goalReached ? " goal-met" : ""}" role="button" tabindex="0" data-log-exercise="${escapeHTML(exercise.id)}" aria-label="Log ${escapeHTML(exercise.name)} workout">
        <div class="exercise-card-top"><span class="exercise-name">${escapeHTML(exercise.name)}</span>
        <span class="exercise-progress-label">${fmtNumber(total)} / ${fmtNumber(exercise.goal)} today</span></div>
        <div class="progress-track" role="progressbar" aria-label="${escapeHTML(exercise.name)} daily goal" aria-valuemin="0" aria-valuemax="${exercise.goal || 1}" aria-valuenow="${Math.min(total, exercise.goal)}">
          <div class="progress-fill" style="width:${progress}%"></div>
        </div>
      </article>`;
    }).join("") || `<p class="empty-state">No active daily goals. Reactivate an exercise or add one in Settings.</p>`;
    const cutoff = Core.dateString(Core.addDays(currentDate, -29));
    const recent = [...data.entries]
      .filter(entry => entry.date >= cutoff && entry.date <= today())
      .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || "").localeCompare(a.createdAt || ""));
    const visibleEntries = showAllEntries ? recent : recent.slice(0, 3);
    const recentHTML = visibleEntries.length ? visibleEntries.map(entry => {
      const date = Core.parseDate(entry.date);
      const dateLabel = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(date);
      return `<div class="entry-row">
        <span class="entry-row-name">${escapeHTML(exerciseName(entry.exerciseId))} · ${fmtNumber(entry.reps)}</span>
        <span class="entry-row-meta">${dateLabel}</span>
        <span class="entry-row-actions">
          <button class="entry-icon-button" type="button" data-edit-entry="${escapeHTML(entry.id)}" aria-label="Edit workout" title="Edit">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 5 5 5M4 20l4.2-.8L19.5 7.9a2.1 2.1 0 0 0-3-3L5.2 16.2 4 20Z"/></svg>
          </button>
          <button class="entry-icon-button" type="button" data-delete-entry="${escapeHTML(entry.id)}" aria-label="Delete workout" title="Delete">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/></svg>
          </button>
        </span>
      </div>`;
    }).join("") : `<p class="empty-state">No workouts yet. Log your first set to get started.</p>`;
    const showMore = recent.length > 3
      ? `<button type="button" class="text-button view-more-button" id="toggle-workout-history">${showAllEntries ? "view less" : "view more"}</button>`
      : "";

    app.innerHTML = `<section class="page-heading">
      <div><h1>Training</h1><p class="subheading">${dayLabel}</p></div>
      <button type="button" class="primary-button" id="log-workout">Log Workout</button>
    </section>
    <section><div class="section-header"><h2>Today</h2></div><div class="exercise-list">${cards}</div></section>
    <section class="section"><div class="section-header"><h2>Recent workouts</h2><div class="section-actions">
      <button type="button" class="secondary-button previous-workout-button" id="add-previous-workout">Add previous workout</button>
    </div></div><div class="recent-list">${recentHTML}${showMore}</div></section>`;
    document.getElementById("log-workout").addEventListener("click", () => openExercisePicker("today"));
    document.getElementById("add-previous-workout").addEventListener("click", () => openExercisePicker("previous"));
    app.querySelectorAll("[data-log-exercise]").forEach(card => {
      const log = () => openWorkoutDialog({ exerciseId: card.dataset.logExercise }, "today");
      card.addEventListener("click", log);
      card.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          log();
        }
      });
    });
    document.getElementById("toggle-workout-history")?.addEventListener("click", () => {
      showAllEntries = !showAllEntries;
      renderTraining();
    });
    app.querySelectorAll("[data-edit-entry]").forEach(button => button.addEventListener("click", () => {
      openWorkoutDialog(data.entries.find(entry => entry.id === button.dataset.editEntry));
    }));
    app.querySelectorAll("[data-delete-entry]").forEach(button => button.addEventListener("click", () => {
      const entry = data.entries.find(item => item.id === button.dataset.deleteEntry);
      if (!entry || !confirm(`Delete this ${exerciseName(entry.exerciseId)} workout of ${entry.reps} repetitions?`)) return;
      data.entries = data.entries.filter(item => item.id !== entry.id);
      saveAndRender("Workout deleted.");
    }));
  }

  function chartSVG(stats, goal, width) {
    const bars = stats.bars;
    const chartHeight = 252;
    const top = 22;
    const bottom = 214;
    const left = 42;
    const right = width - 12;
    const plotHeight = bottom - top;
    const maxValue = Math.max(goal, stats.average, ...bars.map(bar => bar.value || 0), 1);
    const rawStep = Math.max(1, maxValue / 4);
    const power = 10 ** Math.floor(Math.log10(rawStep));
    const normalizedStep = rawStep / power;
    const yStep = (normalizedStep <= 1 ? 1 : normalizedStep <= 2 ? 2 : normalizedStep <= 5 ? 5 : 10) * power;
    const axisStep = Math.max(1, yStep);
    const ceiling = Math.max(axisStep * 4, Math.ceil(maxValue / axisStep) * axisStep);
    const y = value => bottom - (value / ceiling) * plotHeight;
    const plotWidth = right - left;
    const step = plotWidth / bars.length;
    const barWidth = Math.min(18, step * 0.58);
    const ticks = [];
    for (let value = 0; value <= ceiling; value += axisStep) ticks.push(value);
    let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${chartHeight}" width="${width}" height="${chartHeight}" role="img" aria-label="${escapeHTML(stats.label)} repetitions chart">`;
    ticks.forEach(value => {
      const yy = y(value);
      svg += `<line x1="${left}" y1="${yy}" x2="${right}" y2="${yy}" stroke="#eee" stroke-width="1"/>`;
      svg += `<text x="${left - 7}" y="${yy + 4}" text-anchor="end" fill="#888" font-size="10">${escapeHTML(fmtNumber(value))}</text>`;
    });
    bars.forEach((bar, index) => {
      const center = left + step * (index + .5);
      const x = center - barWidth / 2;
      const value = bar.value || 0;
      if (bar.value !== null && bar.value > 0) {
        const below = Math.min(value, goal);
        const belowHeight = below / ceiling * plotHeight;
        svg += `<rect x="${x}" y="${bottom - belowHeight}" width="${barWidth}" height="${belowHeight}" rx="3" fill="#c9c9c9"/>`;
        if (value > goal) {
          const aboveHeight = (value - goal) / ceiling * plotHeight;
          svg += `<path d="M${x},${y(value) + 3} Q${x},${y(value)} ${x + 3},${y(value)} H${x + barWidth - 3} Q${x + barWidth},${y(value)} ${x + barWidth},${y(value) + 3} V${y(goal)} H${x} Z" fill="#555"/>`;
        }
      }
      const showLabel = stats.view !== "month" || index === 0 || (index + 1) % 5 === 0;
      if (showLabel) {
        const labelY = chartHeight - 15;
        svg += `<text x="${center}" y="${labelY}" text-anchor="middle" fill="#777" font-size="${stats.view === "month" ? 9 : 10}">${escapeHTML(bar.label)}</text>`;
      }
      svg += `<rect class="chart-hit" data-index="${index}" x="${left + step * index}" y="${top}" width="${step}" height="${bottom - top}" fill="transparent" pointer-events="all"/>`;
    });
    svg += `<line x1="${left}" y1="${y(stats.average)}" x2="${right}" y2="${y(stats.average)}" stroke="#888" stroke-width="1.5" stroke-dasharray="5 5"/>`;
    svg += `<line x1="${left}" y1="${y(goal)}" x2="${right}" y2="${y(goal)}" stroke="#c93636" stroke-width="1.5" stroke-dasharray="5 5"/>`;
    svg += `<g class="chart-tooltip" visibility="hidden" pointer-events="none"><rect x="0" y="0" width="148" height="43" rx="7" fill="#111"/><text class="tooltip-date" x="8" y="17" fill="#fff" font-size="10"></text><text class="tooltip-value" x="8" y="33" fill="#fff" font-size="11" font-weight="700"></text></g>`;
    return `${svg}</svg>`;
  }

  function attachChartInteraction(stats, width) {
    const svg = app.querySelector(".chart-scroll svg");
    if (!svg) return;
    const tooltip = svg.querySelector(".chart-tooltip");
    let timer;
    let activeIndex = null;
    const hide = () => {
      clearTimeout(timer);
      activeIndex = null;
      tooltip.setAttribute("visibility", "hidden");
    };
    svg.querySelectorAll(".chart-hit").forEach(hit => {
      const show = () => {
        const index = Number(hit.dataset.index);
        const bar = stats.bars[index];
        if (!bar || bar.value === null) return;
        activeIndex = index;
        const x = Number(hit.getAttribute("x")) + Number(hit.getAttribute("width")) / 2;
        const y = 25;
        const boxX = Math.max(43, Math.min(width - 192, x - 90));
        tooltip.setAttribute("transform", `translate(${boxX} ${y})`);
        tooltip.querySelector("rect").setAttribute("width", "184");
        tooltip.querySelector(".tooltip-date").textContent = bar.longLabel;
        tooltip.querySelector(".tooltip-value").textContent = stats.view === "year"
          ? `${fmtNumber(bar.value)} reps per day`
          : `${fmtNumber(bar.value)} reps`;
        tooltip.setAttribute("visibility", "visible");
      };
      hit.addEventListener("pointerdown", event => {
        hit.setPointerCapture(event.pointerId);
        clearTimeout(timer);
        timer = setTimeout(show, event.pointerType === "mouse" ? 250 : 350);
      });
      hit.addEventListener("pointerup", hide);
      hit.addEventListener("pointercancel", hide);
      hit.addEventListener("pointerleave", () => {
        if (activeIndex !== null) hide();
        else clearTimeout(timer);
      });
      hit.addEventListener("contextmenu", event => event.preventDefault());
    });
    const chart = svg.closest(".chart-scroll");
    let touchStart;
    chart.addEventListener("touchstart", event => {
      if (event.touches.length !== 1) {
        touchStart = null;
        return;
      }
      touchStart = { x: event.touches[0].clientX, y: event.touches[0].clientY };
    }, { passive: true });
    chart.addEventListener("touchend", event => {
      if (!touchStart || event.changedTouches.length !== 1) return;
      const deltaX = event.changedTouches[0].clientX - touchStart.x;
      const deltaY = event.changedTouches[0].clientY - touchStart.y;
      touchStart = null;
      if (Math.abs(deltaX) < 45 || Math.abs(deltaX) <= Math.abs(deltaY)) return;
      const nextButton = document.getElementById("next-period");
      if (deltaX < 0 && nextButton.disabled) return;
      statsAnchor = Core.shiftPeriod(stats.view, statsAnchor, deltaX > 0 ? -1 : 1);
      renderStatistics();
    }, { passive: true });
    chart.addEventListener("touchcancel", () => { touchStart = null; }, { passive: true });
    window.addEventListener("pointerup", hide, { once: true });
  }

  function renderStatistics() {
    const availableExercises = Core.exercisesWithEntries(data.exercises, data.entries);
    if (!availableExercises.length) {
      app.innerHTML = `<section class="page-heading"><div><h1>Statistics</h1><p class="subheading">One exercise, one clear view.</p></div></section><p class="empty-state">Statistics will appear after you log a workout.</p>`;
      return;
    }
    if (!availableExercises.some(exercise => exercise.id === data.selectedExerciseId)) data.selectedExerciseId = availableExercises[0].id;
    const exercise = byId(data.selectedExerciseId);
    const stats = Core.getStatistics(exercise, data.entries, statsView, statsAnchor, new Date());
    statsAnchor = stats.start;
    const availableWidth = Math.floor(app.getBoundingClientRect().width);
    const width = availableWidth;
    const currentStart = Core.periodStart(statsView, new Date());
    const future = Core.periodStart(statsView, Core.shiftPeriod(statsView, statsAnchor, 1)) > currentStart;
    const exerciseOptions = availableExercises.map(item =>
      `<option value="${escapeHTML(item.id)}" ${item.id === exercise.id ? "selected" : ""}>${escapeHTML(item.name)}</option>`).join("");
    app.innerHTML = `<section class="page-heading"><div><h1>Statistics</h1><p class="subheading">One exercise, one clear view.</p></div></section>
      <div class="stats-controls">
        <select id="stats-exercise" class="select-field" aria-label="Exercise">${exerciseOptions}</select>
        <div class="segmented" role="group" aria-label="Statistics period">
          <button type="button" data-view="week" aria-label="Week" aria-pressed="${statsView === "week"}">W</button>
          <button type="button" data-view="month" aria-label="Month" aria-pressed="${statsView === "month"}">M</button>
          <button type="button" data-view="year" aria-label="Year" aria-pressed="${statsView === "year"}">J</button>
        </div>
      </div>
      <div class="period-nav">
        <button type="button" class="icon-button" id="previous-period" aria-label="Previous period">‹</button>
        <span class="period-label">${escapeHTML(stats.label)}</span>
        <div class="next-period-controls">
          <button type="button" class="today-button" id="today-period">today</button>
          <button type="button" class="icon-button" id="next-period" aria-label="Next period" ${future ? "disabled" : ""}>›</button>
        </div>
      </div>
      <div class="chart-summary">
        <div><div class="small-label">${statsView === "year" ? "Average per day" : "Daily average"}</div><div class="average-number">${fmtNumber(stats.average)} <span class="muted" style="font-size:14px;font-weight:500">reps / day</span></div></div>
        <div class="total-summary"><div class="small-label">Total</div><div class="total-number">${fmtNumber(stats.total)} <span>reps</span></div></div>
      </div>
      <div class="chart-scroll">${chartSVG(stats, exercise.goal, width)}</div>
      <div class="chart-legend">
        <span class="legend-item"><i class="legend-line"></i>Period average</span>
        <span class="legend-item"><i class="legend-line goal"></i>Daily goal · ${fmtNumber(exercise.goal)}</span>
        <span class="legend-item"><i class="legend-square"></i>To goal</span>
        <span class="legend-item"><i class="legend-square over"></i>Above goal</span>
      </div>
      <p class="note" style="margin-top:14px">Days without workouts count as zero. The current period uses elapsed days only; earlier periods use all calendar days. Yearly bars show each month’s average per day.</p>`;

    document.getElementById("stats-exercise").addEventListener("change", event => {
      data.selectedExerciseId = event.target.value;
      try { persist(); } catch (error) { announce(`Could not save selection: ${error.message}`); }
      renderStatistics();
    });
    app.querySelectorAll("[data-view]").forEach(button => button.addEventListener("click", () => {
      statsView = button.dataset.view;
      renderStatistics();
    }));
    document.getElementById("today-period").addEventListener("click", () => {
      statsAnchor = new Date();
      renderStatistics();
    });
    document.getElementById("previous-period").addEventListener("click", () => {
      statsAnchor = Core.shiftPeriod(statsView, statsAnchor, -1);
      renderStatistics();
    });
    document.getElementById("next-period").addEventListener("click", () => {
      if (future) return;
      statsAnchor = Core.shiftPeriod(statsView, statsAnchor, 1);
      renderStatistics();
    });
    attachChartInteraction(stats, width);
  }

  function renderSettings() {
    const visibleExercises = data.exercises.filter(exercise => !exercise.archived);
    const exercises = visibleExercises.map(exercise => `<div class="settings-exercise" data-exercise-id="${escapeHTML(exercise.id)}">
      <div><label class="small-label" for="name-${escapeHTML(exercise.id)}">Exercise</label><input id="name-${escapeHTML(exercise.id)}" data-field="name" maxlength="40" value="${escapeHTML(exercise.name)}" required></div>
      <div><label class="small-label" for="goal-${escapeHTML(exercise.id)}">Daily goal</label><input id="goal-${escapeHTML(exercise.id)}" data-field="goal" type="number" min="0" max="1000000" step="1" inputmode="numeric" value="${exercise.goal}" required></div>
      ${exercise.suggestions.map((value, index) => `<div class="suggestion-field"><label class="small-label" for="suggestion-${escapeHTML(exercise.id)}-${index}">Quick ${index + 1}</label><input id="suggestion-${escapeHTML(exercise.id)}-${index}" data-suggestion="${index}" type="number" min="0" max="1000000" step="1" inputmode="numeric" value="${value}" required></div>`).join("")}
      <div class="exercise-row-actions">
        <button type="button" class="archive-exercise-button" data-archive-exercise="${escapeHTML(exercise.id)}" aria-label="Delete ${escapeHTML(exercise.name)} exercise" title="Delete exercise">×</button>
        <button type="button" class="exercise-activity-button" data-toggle-inactive="${escapeHTML(exercise.id)}">${exercise.inactive ? "Reactivate" : "Inactivate"}</button>
      </div>
    </div>`).join("");
    app.innerHTML = `<section class="page-heading"><div><h1>Settings</h1><p class="subheading">Your exercises and your data stay on this device.</p></div></section>
      <section><div class="section-header"><h2>Exercises</h2></div><form id="settings-form">${exercises || `<p class="empty-state">No active exercises. Add an exercise to start logging again.</p>`}
        <div class="settings-actions" style="margin-top:16px"><button class="secondary-button" type="submit">Save exercise settings</button><button class="secondary-button" type="button" id="add-exercise">Add exercise</button></div>
      </form></section>
      ${data.exercises.some(exercise => exercise.archived || exercise.inactive) ? `<p class="note" style="margin-top:16px">Inactive and deleted exercises are hidden from daily goals and logging. Their workout history remains available in Statistics.</p>` : ""}
      <section class="settings-section"><div class="section-header"><h2>Backup & restore</h2></div>
        <p class="note">Export a copy to keep your training history safe or move it to another device. Import replaces the data currently on this device.</p>
        <div class="settings-actions"><button type="button" class="secondary-button" id="export-data">Export backup</button><button type="button" class="secondary-button" id="import-data">Import backup</button></div>
        <input class="hidden-input" type="file" id="backup-file" accept="application/json,.json">
      </section>
      <section class="settings-section"><div class="section-header"><h2>About fitlog</h2></div><p class="note">A private, offline-first workout log. No account, analytics, ads, or external services. Your current daily goal is used for all historical charts.</p></section>`;

    document.getElementById("settings-form").addEventListener("submit", event => {
      event.preventDefault();
      const updated = [];
      for (const row of app.querySelectorAll(".settings-exercise")) {
        const name = row.querySelector('[data-field="name"]').value.trim();
        const goal = Number(row.querySelector('[data-field="goal"]').value);
        const suggestions = [...row.querySelectorAll("[data-suggestion]")].map(input => Number(input.value));
        if (!name || !Number.isInteger(goal) || goal < 0 || goal > 1000000 ||
            suggestions.some(value => !Number.isInteger(value) || value < 0 || value > 1000000)) {
          announce("Enter a name and whole numbers from 0 to 1,000,000.");
          return;
        }
        updated.push({ ...byId(row.dataset.exerciseId), id: row.dataset.exerciseId, name, goal, suggestions });
      }
      const previous = data.exercises;
      data.exercises = [...updated, ...previous.filter(exercise => exercise.archived)];
      saveAndRender("Exercise settings saved.", previous);
    });
    app.querySelectorAll("[data-archive-exercise]").forEach(button => button.addEventListener("click", () => {
      const exercise = byId(button.dataset.archiveExercise);
      if (!exercise || !confirm(`Remove ${exercise.name} from daily goals and workout logging? Its workout history will remain available in Statistics.`)) return;
      const previous = data.exercises;
      data.exercises = data.exercises.map(item => item.id === exercise.id ? { ...item, archived: true } : item);
      saveAndRender(`${exercise.name} removed. Workout history is preserved.`, previous);
    }));
    app.querySelectorAll("[data-toggle-inactive]").forEach(button => button.addEventListener("click", () => {
      const exercise = byId(button.dataset.toggleInactive);
      if (!exercise) return;
      const previous = data.exercises;
      data.exercises = data.exercises.map(item => item.id === exercise.id ? { ...item, inactive: !item.inactive } : item);
      saveAndRender(exercise.inactive ? `${exercise.name} reactivated.` : `${exercise.name} inactivated.`, previous);
    }));
    document.getElementById("add-exercise").addEventListener("click", openAddExercise);
    document.getElementById("export-data").addEventListener("click", exportData);
    document.getElementById("import-data").addEventListener("click", () => document.getElementById("backup-file").click());
    document.getElementById("backup-file").addEventListener("change", importData);
  }

  function saveAndRender(successMessage, rollback) {
    try {
      persist();
      render();
      announce(successMessage);
    } catch (error) {
      if (rollback) data.exercises = rollback;
      announce(`Could not save data: ${error.message}`);
      render();
    }
  }

  function openExercisePicker(mode) {
    if (!data.exercises.length) {
      announce("Add an exercise in Settings before logging a workout.");
      return;
    }
    const title = mode === "previous" ? "Add previous workout" : "Log workout";
    dialog.className = "dialog";
    const activeExercises = Core.loggableExercises(data.exercises);
    if (!activeExercises.length) {
      announce("Add an exercise in Settings before logging a workout.");
      return;
    }
    dialog.innerHTML = `<div class="dialog-content">
      <div class="dialog-header"><h2 id="workout-title">${title}</h2><button type="button" class="text-button" id="close-workout">Close</button></div>
      <p class="muted" style="font-size:14px">Choose an exercise to continue.</p>
      <div class="exercise-picker">${activeExercises.map(exercise =>
        `<button type="button" class="exercise-choice" data-exercise-id="${escapeHTML(exercise.id)}">
          <span>${escapeHTML(exercise.name)}</span><span aria-hidden="true">›</span>
        </button>`).join("")}</div>
      <div class="dialog-actions"><button type="button" class="secondary-button" id="cancel-workout">Cancel</button></div>
    </div>`;
    const close = () => dialog.close();
    document.getElementById("close-workout").addEventListener("click", close);
    document.getElementById("cancel-workout").addEventListener("click", close);
    dialog.querySelectorAll("[data-exercise-id]").forEach(button => button.addEventListener("click", () => {
      const exercise = byId(button.dataset.exerciseId);
      if (exercise) openWorkoutDialog({ exerciseId: exercise.id }, mode);
    }));
    dialog.showModal();
  }

  function openWorkoutDialog(entry, mode = "edit") {
    const editing = mode === "edit" && Boolean(entry?.id);
    const exercise = byId(entry?.exerciseId || data.selectedExerciseId) || data.exercises[0];
    const includeDate = editing || mode === "previous";
    const dateValue = entry?.date || today();
    dialog.className = "dialog";
    dialog.innerHTML = `<form method="dialog" id="workout-form" class="dialog-content">
      <div class="dialog-header"><h2 id="workout-title">${editing ? "Edit workout" : mode === "previous" ? "Add previous workout" : "Log workout"}</h2><button type="button" class="text-button" id="close-workout" aria-label="Close">Close</button></div>
      <div class="selected-exercise">${escapeHTML(exercise.name)}${includeDate ? "" : "<span>Today</span>"}</div>
      ${includeDate ? `<div class="form-field"><label for="workout-date">Date</label><input class="field" id="workout-date" type="date" max="${today()}" value="${escapeHTML(dateValue)}" required></div>` : ""}
      <div class="form-field"><label for="workout-reps">Repetitions</label><input class="field" id="workout-reps" type="number" min="0" max="1000000" step="1" inputmode="numeric" placeholder="e.g. 20" value="${editing ? entry.reps : ""}" required></div>
      <div class="quick-suggestions" id="workout-suggestions"></div>
      <p class="dialog-error" id="workout-error" hidden></p>
      <div class="dialog-actions"><button type="button" class="secondary-button" id="cancel-workout">Cancel</button><button type="submit" class="primary-button">${editing ? "Save changes" : "Save workout"}</button></div>
    </form>`;
    const form = document.getElementById("workout-form");
    const repsInput = document.getElementById("workout-reps");
    document.getElementById("workout-suggestions").innerHTML = exercise.suggestions.map(value =>
      `<button class="quick-button" type="button" data-reps="${value}">${value}×</button>`).join("");
    document.getElementById("workout-suggestions").querySelectorAll("[data-reps]").forEach(button => {
      button.addEventListener("click", () => { repsInput.value = button.dataset.reps; repsInput.focus(); });
    });
    const close = () => dialog.close();
    document.getElementById("close-workout").addEventListener("click", close);
    document.getElementById("cancel-workout").addEventListener("click", close);
    form.addEventListener("submit", event => {
      event.preventDefault();
      const reps = Number(repsInput.value);
      const dateInput = document.getElementById("workout-date");
      const date = dateInput ? dateInput.value : today();
      const error = document.getElementById("workout-error");
      if (!exercise || !Core.parseDate(date) || date > today() || !Number.isInteger(reps) || reps < 0 || reps > 1000000) {
        error.hidden = false;
        error.textContent = "Choose a valid exercise, past or today's date, and a whole number of repetitions.";
        return;
      }
      const previousEntries = data.entries;
      if (editing) {
        data.entries = data.entries.map(item => item.id === entry.id
          ? { ...item, exerciseId: exercise.id, date, reps } : item);
      } else {
        data.entries = [...data.entries, {
          id: newId(), exerciseId: exercise.id, date, reps, createdAt: new Date().toISOString()
        }];
      }
      try {
        persist();
        dialog.close();
        render();
        announce(editing ? "Workout updated." : "Workout saved.");
      } catch (saveError) {
        data.entries = previousEntries;
        error.hidden = false;
        error.textContent = `Could not save workout: ${saveError.message}`;
      }
    });
    dialog.showModal();
    repsInput.focus();
  }

  function openAddExercise() {
    dialog.className = "dialog";
    dialog.innerHTML = `<form method="dialog" id="add-exercise-form" class="dialog-content">
      <div class="dialog-header"><h2 id="workout-title">Add exercise</h2><button type="button" class="text-button" id="close-workout">Close</button></div>
      <div class="form-field"><label for="new-name">Exercise name</label><input class="field" id="new-name" maxlength="40" required></div>
      <div class="form-field"><label for="new-goal">Daily goal</label><input class="field" id="new-goal" type="number" min="0" max="1000000" step="1" inputmode="numeric" value="30" required></div>
      <div class="form-field"><label>Quick-entry suggestions</label><div class="quick-suggestions">${[1, 2, 3].map(index => `<input class="field" aria-label="Suggestion ${index}" data-new-suggestion type="number" min="0" max="1000000" step="1" inputmode="numeric" value="${index * 10}">`).join("")}</div></div>
      <p class="dialog-error" id="workout-error" hidden></p><div class="dialog-actions"><button type="button" class="secondary-button" id="cancel-workout">Cancel</button><button type="submit" class="primary-button">Add exercise</button></div>
    </form>`;
    document.getElementById("close-workout").addEventListener("click", () => dialog.close());
    document.getElementById("cancel-workout").addEventListener("click", () => dialog.close());
    document.getElementById("add-exercise-form").addEventListener("submit", event => {
      event.preventDefault();
      const name = document.getElementById("new-name").value.trim();
      const goal = Number(document.getElementById("new-goal").value);
      const suggestions = [...dialog.querySelectorAll("[data-new-suggestion]")].map(input => Number(input.value));
      if (!name || !Number.isInteger(goal) || goal < 0 || goal > 1000000 ||
          suggestions.some(value => !Number.isInteger(value) || value < 0 || value > 1000000)) {
        const error = document.getElementById("workout-error");
        error.hidden = false;
        error.textContent = "Enter a name and whole numbers from 0 to 1,000,000.";
        return;
      }
      const previous = data.exercises;
      data.exercises = [...data.exercises, { id: newId(), name, goal, suggestions }];
      try {
        persist();
        dialog.close();
        render();
        announce("Exercise added.");
      } catch (saveError) {
        data.exercises = previous;
        const error = document.getElementById("workout-error");
        error.hidden = false;
        error.textContent = `Could not add exercise: ${saveError.message}`;
      }
    });
    dialog.showModal();
    document.getElementById("new-name").focus();
  }

  function newId() {
    return typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  function exportData() {
    try {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `fitlog-backup-${today()}.json`;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      announce("Backup exported.");
    } catch (error) {
      announce(`Could not export backup: ${error.message}`);
    }
  }

  async function importData(event) {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const incoming = JSON.parse(text);
      Core.validateData(incoming);
      Core.upgradeDefaultExercises(incoming);
      Core.validateData(incoming);
      if (!confirm(`Replace the current fitlog data with this backup? It contains ${incoming.entries.length} workouts.`)) return;
      const previous = data;
      data = incoming;
      try {
        persist();
      } catch (error) {
        data = previous;
        throw error;
      }
      statsAnchor = new Date();
      render();
      announce("Backup imported.");
    } catch (error) {
      announce(`Import failed: ${error.message}`);
    } finally {
      input.value = "";
    }
  }

  document.querySelectorAll(".bottom-nav button").forEach(button => button.addEventListener("click", () => {
    page = button.dataset.page;
    render();
    window.scrollTo(0, 0);
  }));
  window.addEventListener("online", () => document.getElementById("connection-status").textContent = "ONLINE · DATA STAYS LOCAL");
  window.addEventListener("offline", () => document.getElementById("connection-status").textContent = "OFFLINE · DATA STAYS LOCAL");
  if (!navigator.onLine) document.getElementById("connection-status").textContent = "OFFLINE · DATA STAYS LOCAL";

  try {
    data = loadData();
    Core.validateData(data);
    if (!localStorage.getItem(STORAGE_KEY)) persist();
    render();
  } catch (error) {
    errorPanel(error.message || "Browser storage is unavailable.");
  }

  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(error => {
        console.error("Service worker registration failed:", error);
      });
    });
  }
})();
