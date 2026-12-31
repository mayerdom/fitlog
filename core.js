(function (root) {
  "use strict";

  const DAY_MS = 86400000;
  const DEFAULT_EXERCISES = [
    { id: "push-ups", name: "Push-ups", goal: 100, suggestions: [10, 20, 30] },
    { id: "pull-ups", name: "Pull-ups", goal: 20, suggestions: [3, 5, 8] },
    { id: "biceps-curls", name: "Biceps curls", goal: 40, suggestions: [10, 12, 15] }
  ];

  function dateString(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }

  function parseDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(year, month - 1, day);
    return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null;
  }

  function todayString(now) {
    return dateString(now || new Date());
  }

  function daysInMonth(year, monthIndex) {
    return new Date(year, monthIndex + 1, 0).getDate();
  }

  function mondayOf(date) {
    const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    result.setDate(result.getDate() - ((result.getDay() + 6) % 7));
    return result;
  }

  function addDays(date, amount) {
    const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    result.setDate(result.getDate() + amount);
    return result;
  }

  function calendarDaysBetween(start, end) {
    const startUtc = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
    const endUtc = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
    return Math.round((endUtc - startUtc) / DAY_MS);
  }

  function periodStart(view, anchor) {
    if (view === "week") return mondayOf(anchor);
    if (view === "month") return new Date(anchor.getFullYear(), anchor.getMonth(), 1);
    return new Date(anchor.getFullYear(), 0, 1);
  }

  function periodEnd(view, start) {
    if (view === "week") return addDays(start, 6);
    if (view === "month") return new Date(start.getFullYear(), start.getMonth() + 1, 0);
    return new Date(start.getFullYear(), 11, 31);
  }

  function shiftPeriod(view, anchor, amount) {
    if (view === "week") return addDays(anchor, amount * 7);
    if (view === "month") return new Date(anchor.getFullYear(), anchor.getMonth() + amount, 1);
    return new Date(anchor.getFullYear() + amount, 0, 1);
  }

  function entryTotal(entries, exerciseId, date) {
    return entries.reduce((total, entry) =>
      total + (entry.exerciseId === exerciseId && entry.date === date ? entry.reps : 0), 0);
  }

  function exercisesWithEntries(exercises, entries) {
    const exerciseIds = new Set(entries.map(entry => entry.exerciseId));
    return exercises.filter(exercise => exerciseIds.has(exercise.id));
  }

  function loggableExercises(exercises) {
    return exercises.filter(exercise => !exercise.archived && !exercise.inactive);
  }

  function formatRange(view, start, end) {
    const monthYear = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" });
    if (view === "week") {
      const sameMonth = start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear();
      const first = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(start);
      const last = new Intl.DateTimeFormat(undefined, { month: sameMonth ? undefined : "short", day: "numeric", year: "numeric" }).format(end);
      return `${first} – ${last}`;
    }
    if (view === "month") return monthYear.format(start);
    return String(start.getFullYear());
  }

  function getStatistics(exercise, entries, view, anchor, now) {
    const today = parseDate(todayString(now));
    const start = periodStart(view, anchor);
    const end = periodEnd(view, start);
    const isCurrent = today >= start && today <= end;
    const elapsedEnd = isCurrent ? today : end;
    const days = Math.max(0, calendarDaysBetween(start, elapsedEnd) + 1);
    let bars = [];
    let total = 0;

    if (view === "week" || view === "month") {
      const count = view === "week" ? 7 : daysInMonth(start.getFullYear(), start.getMonth());
      bars = Array.from({ length: count }, (_, index) => {
        const date = addDays(start, index);
        const dateKey = dateString(date);
        const value = date > today ? null : entryTotal(entries, exercise.id, dateKey);
        if (value !== null) total += value;
        return {
          date: dateKey,
          label: view === "week"
            ? new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(date)
            : String(date.getDate()),
          longLabel: new Intl.DateTimeFormat(undefined, { month: "long", day: "numeric", year: "numeric" }).format(date),
          value
        };
      });
    } else {
      bars = Array.from({ length: 12 }, (_, monthIndex) => {
        const monthStart = new Date(start.getFullYear(), monthIndex, 1);
        const monthEnd = new Date(start.getFullYear(), monthIndex + 1, 0);
        const isFuture = monthStart > today;
        const elapsed = isFuture ? 0 : (monthEnd > today ? today.getDate() : monthEnd.getDate());
        let monthTotal = 0;
        for (let day = 1; day <= elapsed; day++) {
          monthTotal += entryTotal(entries, exercise.id, dateString(new Date(start.getFullYear(), monthIndex, day)));
        }
        total += monthTotal;
        return {
          date: dateString(monthStart),
          label: new Intl.DateTimeFormat(undefined, { month: "short" }).format(monthStart),
          longLabel: new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(monthStart),
          value: isFuture ? null : (elapsed ? monthTotal / elapsed : null)
        };
      });
    }

    const denominator = days;
    const average = denominator ? total / denominator : 0;
    return {
      view,
      start,
      end,
      label: formatRange(view, start, end),
      bars,
      total,
      days: denominator,
      average,
      goal: exercise.goal
    };
  }

  function createInitialData(now) {
    return {
      version: 1,
      exercises: DEFAULT_EXERCISES.map(exercise => ({ ...exercise, suggestions: [...exercise.suggestions] })),
      entries: [],
      selectedExerciseId: DEFAULT_EXERCISES[0].id,
      createdAt: todayString(now)
    };
  }

  function upgradeDefaultExercises(data) {
    const exercises = data.exercises;
    const bicepsIndex = exercises.findIndex(exercise => exercise.id === "biceps-curls");
    if (bicepsIndex !== -1) {
      if (bicepsIndex !== 2) {
        const [biceps] = exercises.splice(bicepsIndex, 1);
        exercises.splice(Math.min(2, exercises.length), 0, biceps);
      }
      return data;
    }
    const squatIndex = exercises.findIndex(exercise => exercise.id === "squats" && exercise.name === "Squats" &&
      exercise.goal === 50 && exercise.suggestions.length === 3 &&
      exercise.suggestions.every((value, index) => value === [10, 20, 30][index]));
    const hasSquatHistory = data.entries.some(entry => entry.exerciseId === "squats");
    const biceps = { id: "biceps-curls", name: "Biceps curls", goal: 40, suggestions: [10, 12, 15] };
    if (squatIndex !== -1 && !hasSquatHistory) {
      exercises.splice(squatIndex, 1);
      if (data.selectedExerciseId === "squats") data.selectedExerciseId = biceps.id;
    }
    exercises.splice(Math.min(2, exercises.length), 0, biceps);
    return data;
  }

  function validateData(data) {
    if (!data || data.version !== 1 || !Array.isArray(data.exercises) || !Array.isArray(data.entries)) {
      throw new Error("This file is not a supported fitlog backup.");
    }
    if (data.exercises.length === 0) throw new Error("A backup must contain at least one exercise.");
    const exerciseIds = new Set();
    for (const exercise of data.exercises) {
      if (!exercise || typeof exercise.id !== "string" || !exercise.id || exerciseIds.has(exercise.id) ||
          typeof exercise.name !== "string" || !exercise.name.trim() ||
          !Number.isInteger(exercise.goal) || exercise.goal < 0 || exercise.goal > 1000000 ||
          (exercise.archived !== undefined && typeof exercise.archived !== "boolean") ||
          (exercise.inactive !== undefined && typeof exercise.inactive !== "boolean") ||
          !Array.isArray(exercise.suggestions) || exercise.suggestions.length !== 3 ||
          exercise.suggestions.some(value => !Number.isInteger(value) || value < 0 || value > 1000000)) {
        throw new Error("The backup contains an invalid exercise.");
      }
      exerciseIds.add(exercise.id);
    }
    const entryIds = new Set();
    for (const entry of data.entries) {
      if (!entry || typeof entry.id !== "string" || !entry.id || entryIds.has(entry.id) ||
          !exerciseIds.has(entry.exerciseId) || !parseDate(entry.date) ||
          !Number.isInteger(entry.reps) || entry.reps < 0 || entry.reps > 1000000) {
        throw new Error("The backup contains an invalid workout entry.");
      }
      entryIds.add(entry.id);
    }
    if (data.selectedExerciseId && !exerciseIds.has(data.selectedExerciseId)) {
      throw new Error("The backup has an invalid selected exercise.");
    }
    return true;
  }

  const api = {
    DEFAULT_EXERCISES,
    addDays,
    calendarDaysBetween,
    createInitialData,
    dateString,
    daysInMonth,
    entryTotal,
    exercisesWithEntries,
    getStatistics,
    loggableExercises,
    mondayOf,
    parseDate,
    periodStart,
    shiftPeriod,
    todayString,
    upgradeDefaultExercises,
    validateData
  };
  root.FitlogCore = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
