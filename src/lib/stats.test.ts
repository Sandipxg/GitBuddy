import { median } from "./stats";

describe("median", () => {
  it.each([
    [[], null],
    [[5], 5],
    [[10, 1, 2], 2],
    [[4, 1, 3, 2], 2.5],
  ])("%j → %s", (values, expected) => {
    expect(median(values)).toBe(expected);
  });

  it("leaves the input order alone", () => {
    const values = [3, 1, 2];
    median(values);
    expect(values).toEqual([3, 1, 2]);
  });
});
