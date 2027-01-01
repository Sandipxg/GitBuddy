import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import ChartTable from "./ChartTable";

describe("ChartTable", () => {
  it("exposes the chart's numbers as a captioned table", () => {
    render(<ChartTable caption="Repositories created per year" columns={["Year", "Repositories"]} rows={[["2025", 3]]} />);
    expect(screen.getByRole("table", { name: "Repositories created per year" })).toBeTruthy();
    expect(screen.getByRole("rowheader", { name: "2025" })).toBeTruthy();
    expect(screen.getByRole("cell", { name: "3" })).toBeTruthy();
  });
});
