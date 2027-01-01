
import { fireEvent, render, screen, within } from "@testing-library/react";
import { navigate } from "../lib/router";
import NotFound from "./NotFound";

vi.mock("../lib/router", async (importOriginal) => {
    const actual = await importOriginal<typeof import("../lib/router")>();
    return {
        ...actual,
        navigate: vi.fn(),
    };
});

describe("NotFound", () => {
    afterEach(() => {
        vi.clearAllMocks();
    });

    it("shows the 404 heading and updates the document title", () => {
        render(<NotFound />);

        expect(
            screen.getByRole("heading", { name: "This page doesn't exist" }),
        ).toBeInTheDocument();

        expect(document.title).toBe("Page not found · GitBuddy");
    });

    it("shows all four helpful links with the correct paths", () => {
        render(<NotFound />);

        const navigation = screen.getByRole("navigation", {
            name: "Explore GitBuddy",
        });

        const links = within(navigation).getAllByRole("link");

        expect(links).toHaveLength(4);

        expect(links.map((link) => link.textContent)).toEqual([
            "Home",
            "Leaderboard",
            "Repo Buddy",
            "Programs",
        ]);

        expect(links.map((link) => link.getAttribute("href"))).toEqual([
            "/app",
            "/leaderboard",
            "/repo",
            "/programs",
        ]);
    });

    it("applies the primary button style only to the Home link", () => {
        render(<NotFound />);

        const navigation = screen.getByRole("navigation", {
            name: "Explore GitBuddy",
        });

        const links = within(navigation).getAllByRole("link");

        expect(links[0]).toHaveClass("btn", "btn--primary");

        for (const link of links.slice(1)) {
            expect(link).toHaveClass("btn");
            expect(link).not.toHaveClass("btn--primary");
        }
    });

    it("navigates in-app when a link is clicked normally", () => {
        render(<NotFound />);

        fireEvent.click(screen.getByRole("link", { name: "Home" }));

        expect(navigate).toHaveBeenCalledWith({ name: "home" });
    });

    it("leaves Ctrl-click to the browser", () => {
        render(<NotFound />);

        fireEvent.click(screen.getByRole("link", { name: "Home" }), {
            ctrlKey: true,
        });

        expect(navigate).not.toHaveBeenCalled();
    });

    it("leaves Cmd-click to the browser", () => {
        render(<NotFound />);

        fireEvent.click(screen.getByRole("link", { name: "Home" }), {
            metaKey: true,
        });

        expect(navigate).not.toHaveBeenCalled();
    });
});
