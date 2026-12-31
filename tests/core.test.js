"use strict";

const assert = require("node:assert/strict");
const Core = require("../core.js");

const exercise = { id: "push-ups", goal: 100 };
const entries = [
  { id: "a", exerciseId: exercise.id, date: "2024-02-01", reps: 100 },
  { id: "b", exerciseId: exercise.id, date: "2024-02-02", reps: 100 },
  { id: "c", exerciseId: exercise.id, date: "2024-02-29", reps: 110 },
  { id: "d", exerciseId: "pull-ups", date: "2024-02-01", reps: 500 }
];

assert.equal(Core.daysInMonth(2024, 1), 29);
assert.equal(Core.daysInMonth(2023, 1), 28);
assert.equal(Core.calendarDaysBetween(new Date(2024, 2, 9), new Date(2024, 2, 11)), 2);
assert.equal(Core.parseDate("2024-02-29").getDate(), 29);
assert.equal(Core.parseDate("2023-02-29"), null);
assert.equal(Core.entryTotal(entries, exercise.id, "2024-02-01"), 100);
assert.deepEqual(Core.exercisesWithEntries([
  { id: "push-ups" },
  { id: "pull-ups" },
  { id: "squats" }
], entries).map(item => item.id), ["push-ups", "pull-ups"]);

const month = Core.getStatistics(exercise, entries, "month", new Date(2024, 1, 1), new Date(2024, 2, 5));
assert.equal(month.bars.length, 29);
assert.equal(month.total, 310);
assert.equal(month.days, 29);
assert.equal(month.average, 310 / 29);
assert.equal(month.bars[28].value, 110);

const yearEntries = [
  { id: "jan", exerciseId: exercise.id, date: "2024-01-31", reps: 3317 },
  { id: "feb", exerciseId: exercise.id, date: "2024-02-01", reps: 100 }
];
const year = Core.getStatistics(exercise, yearEntries, "year", new Date(2024, 0, 1), new Date(2024, 1, 2));
assert.equal(year.bars.length, 12);
assert.equal(year.bars[0].value, 3317 / 31);
assert.equal(year.bars[1].value, 50);
assert.equal(year.bars[2].value, null);
assert.equal(year.average, 3417 / 33);

const week = Core.getStatistics(exercise, entries, "week", new Date(2024, 1, 1), new Date(2024, 1, 2));
assert.equal(week.bars.length, 7);
assert.equal(week.days, 5);
assert.equal(week.total, 200);
assert.equal(week.average, 40);

const backup = Core.createInitialData(new Date(2024, 0, 1));
assert.equal(Core.validateData(backup), true);
assert.deepEqual(backup.exercises[2], {
  id: "biceps-curls",
  name: "Biceps curls",
  goal: 40,
  suggestions: [10, 12, 15]
});
const legacy = {
  ...backup,
  exercises: backup.exercises.slice(0, 2).concat([{ id: "squats", name: "Squats", goal: 50, suggestions: [10, 20, 30] }]),
  selectedExerciseId: "squats"
};
assert.equal(Core.upgradeDefaultExercises(legacy).selectedExerciseId, "biceps-curls");
assert.equal(legacy.exercises[2].id, "biceps-curls");
const legacyWithHistory = {
  ...backup,
  exercises: backup.exercises.slice(0, 2).concat([{ id: "squats", name: "Squats", goal: 50, suggestions: [10, 20, 30] }]),
  entries: [{ id: "squat-set", exerciseId: "squats", date: "2024-01-01", reps: 12 }]
};
Core.upgradeDefaultExercises(legacyWithHistory);
assert.deepEqual(legacyWithHistory.exercises.map(exercise => exercise.id), [
  "push-ups", "pull-ups", "biceps-curls", "squats"
]);
assert.equal(legacyWithHistory.entries[0].exerciseId, "squats");
const archivedExercise = { ...backup.exercises[0], archived: true };
const archivedData = {
  ...backup,
  exercises: [archivedExercise],
  entries: [{ id: "archived-workout", exerciseId: archivedExercise.id, date: "2024-01-01", reps: 25 }]
};
assert.equal(Core.validateData(archivedData), true);
assert.deepEqual(Core.exercisesWithEntries([archivedExercise], archivedData.entries), [archivedExercise]);
const inactiveExercise = { ...backup.exercises[1], inactive: true };
assert.equal(Core.validateData({
  ...backup,
  exercises: [inactiveExercise],
  selectedExerciseId: inactiveExercise.id,
  entries: [{ id: "inactive-workout", exerciseId: inactiveExercise.id, date: "2024-01-01", reps: 8 }]
}), true);
assert.deepEqual(Core.exercisesWithEntries([inactiveExercise], [{ id: "inactive-workout", exerciseId: inactiveExercise.id }]), [inactiveExercise]);
assert.deepEqual(Core.loggableExercises([backup.exercises[0], inactiveExercise]), [backup.exercises[0]]);
const reactivatedExercise = { ...inactiveExercise, inactive: false };
assert.deepEqual(Core.loggableExercises([backup.exercises[0], reactivatedExercise]), [backup.exercises[0], reactivatedExercise]);
assert.deepEqual(Core.loggableExercises([{ ...backup.exercises[0], archived: true }, reactivatedExercise]), [reactivatedExercise]);
const archivedStats = Core.getStatistics(archivedExercise, archivedData.entries, "month", new Date(2024, 0, 1), new Date(2024, 0, 1));
assert.equal(archivedStats.total, 25);
assert.throws(() => Core.validateData({
  ...archivedData,
  exercises: [{ ...archivedExercise, archived: "yes" }]
}), /invalid exercise/);
assert.throws(() => Core.validateData({ version: 1, exercises: [], entries: [] }), /at least one exercise/);
assert.throws(() => Core.validateData({ ...backup, entries: [{ id: "bad", exerciseId: "missing", date: "2024-01-01", reps: 2 }] }), /invalid workout entry/);

console.log("Core tests passed.");
