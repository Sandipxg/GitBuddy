import { routeForQuery } from "./search";

describe("routeForQuery", () => {
  it("sends repositories to Repo Buddy", () => {
    expect(routeForQuery("vercel/next.js")).toEqual({ name: "repo", owner: "vercel", repo: "next.js" });
    expect(routeForQuery("https://github.com/facebook/react")).toEqual({ name: "repo", owner: "facebook", repo: "react" });
  });

  it("sends usernames to the profile analyzer", () => {
    expect(routeForQuery("torvalds")).toEqual({ name: "analyze", username: "torvalds" });
    expect(routeForQuery("@gaearon")).toEqual({ name: "analyze", username: "gaearon" });
    expect(routeForQuery("https://github.com/sindresorhus")).toEqual({ name: "analyze", username: "sindresorhus" });
  });

  it("rejects empty and invalid input", () => {
    expect(routeForQuery("")).toBeNull();
    expect(routeForQuery("not a user!")).toBeNull();
  });
});
