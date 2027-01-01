import { QueryClient, dehydrate } from "@tanstack/react-query";
import { queryPersister } from "./queryClient";

describe("queryPersister", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    sessionStorage.clear();
  });

  it("drops the oldest entries when storage is full", async () => {
    const client = new QueryClient();
    client.setQueryData(["profile", "old"], "x".repeat(6000), { updatedAt: 1 });
    client.setQueryData(["profile", "new"], "x".repeat(6000), { updatedAt: 2 });

    const setItem = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key, value) {
      if (value.length > 10_000) throw new DOMException("full", "QuotaExceededError");
      setItem.call(this, key, value);
    });

    await queryPersister!.persistClient({ timestamp: 0, buster: "", clientState: dehydrate(client) });
    await vi.runAllTimersAsync();
    const saved = await queryPersister!.restoreClient();
    expect(saved?.clientState.queries.map((q) => q.queryKey)).toEqual([["profile", "new"]]);
  });
});
