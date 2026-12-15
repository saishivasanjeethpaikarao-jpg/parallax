import { describe, expect, it } from "vitest";

import { filterTasks } from "./TaskPicker";

describe("filterTasks", () => {
  const tasks = [
    { title: "Clean up" },
    { title: "Parallax Update" },
    { title: "Investment report" },
    { title: "Report drafts" },
  ];

  it("returns the original order when the query is empty", () => {
    expect(filterTasks(tasks, "").map((task) => task.title)).toEqual(tasks.map((task) => task.title));
    expect(filterTasks(tasks, "   ").map((task) => task.title)).toEqual(tasks.map((task) => task.title));
  });

  it("matches titles case-insensitively", () => {
    // the query was left naming the old product after the rebrand; the title is "Parallax Update" now, and the mixed
    // case here is what proves the match ignores case
    expect(filterTasks(tasks, "PARALLAX u").map((task) => task.title)).toEqual(["Parallax Update"]);
  });

  it("ranks prefix hits ahead of substring hits, keeping input order in each tier", () => {
    expect(filterTasks(tasks, "report").map((task) => task.title)).toEqual([
      "Report drafts",
      "Investment report",
    ]);
  });

  it("returns nothing when nothing matches", () => {
    expect(filterTasks(tasks, "zzzz")).toEqual([]);
  });
});
