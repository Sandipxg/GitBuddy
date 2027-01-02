import { expect, it } from "vitest";
import { filterBoard } from "./filterBoard";

const rows = [
  { login: "one", name: "Grace Hopper", rank: 3 },
  { login: "grace", name: null, rank: 72 },
];

it("keeps original ranks and order across name and login matches", () => {
  expect(filterBoard(rows, " Grace ")).toEqual(rows);
  expect(filterBoard(rows, "HOP")).toEqual([rows[0]]);
});

it("restricts @ searches to logins and handles missing names", () => {
  expect(filterBoard(rows, " @GRa ")).toEqual([rows[1]]);
  expect(filterBoard(rows, "absent")).toEqual([]);
});

it("restores all rows when cleared", () => {
  expect(filterBoard(rows, " ")).toEqual(rows);
});
