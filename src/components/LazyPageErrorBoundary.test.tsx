import { render, screen } from "@testing-library/react";
import LazyPageErrorBoundary from "./LazyPageErrorBoundary";

function BrokenPage(): never {
  throw new Error("Chunk failed to load");
}

describe("LazyPageErrorBoundary", () => {
  it("announces a page-load failure and offers a reload action", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    render(
      <LazyPageErrorBoundary>
        <BrokenPage />
      </LazyPageErrorBoundary>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("This page could not be loaded");
    expect(screen.getByRole("button", { name: "Reload page" })).toBeInTheDocument();
  });
});
