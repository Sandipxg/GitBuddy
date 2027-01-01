import { render, screen } from "@testing-library/react";
import RepoAuditPanel from "./RepoAuditPanel";
import { repo } from "../test/fixtures";

const repos = [
  repo({ name: "alpha", description: "Has everything", homepage: "https://alpha.dev" }),
  repo({ name: "beta", description: null, homepage: null }),
];

const fill = (name: string) => screen.getByRole("progressbar", { name }).firstElementChild as HTMLElement;

describe("RepoAuditPanel", () => {
  it("colours every bar with a design token, so it follows the theme", () => {
    render(<RepoAuditPanel repos={repos} />);
    expect(fill("Original Projects").style.backgroundColor).toBe("var(--accent-blue)");
    expect(fill("Documentation Rate").style.backgroundColor).toBe("var(--purple)");
    expect(fill("Open Source Rate").style.backgroundColor).toBe("var(--accent-green)");
    expect(fill("Homepage Rate").style.backgroundColor).toBe("var(--orange)");
  });

  it("shows each rate as the bar's value and width", () => {
    render(<RepoAuditPanel repos={repos} />);
    for (const name of ["Documentation Rate", "Homepage Rate"]) {
      expect(screen.getByRole("progressbar", { name })).toHaveAttribute("aria-valuenow", "50");
      expect(fill(name).style.width).toBe("50%");
    }
  });

  it("renders nothing without repositories", () => {
    const { container } = render(<RepoAuditPanel repos={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
