import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useExportableAvatarSrc } from "./useExportableAvatarSrc";

const URL_A = "https://avatars.githubusercontent.com/u/1";
const URL_B = "https://avatars.githubusercontent.com/u/2";

function stubFetch(ok = true) {
  // A plain object, so blob() returns jsdom's Blob, which jsdom's FileReader can read.
  const fetchMock = vi.fn(async () => ({ ok, blob: async () => new Blob(["png"], { type: "image/png" }) }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useExportableAvatarSrc", () => {
  it("is ready straight away without an avatar", () => {
    const fetchMock = stubFetch();
    const { result } = renderHook(() => useExportableAvatarSrc(""));
    expect(result.current).toEqual({ src: "", exportReady: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows the URL while loading, then a data URL once it's ready", async () => {
    stubFetch();
    const { result } = renderHook(() => useExportableAvatarSrc(URL_A));
    expect(result.current).toEqual({ src: URL_A, exportReady: false });
    await waitFor(() => expect(result.current.exportReady).toBe(true));
    expect(result.current.src).toMatch(/^data:image\/png;base64,/);
  });

  it("falls back to the URL when the fetch fails", async () => {
    stubFetch(false);
    const { result } = renderHook(() => useExportableAvatarSrc(URL_A));
    await waitFor(() => expect(result.current.exportReady).toBe(true));
    expect(result.current.src).toBe(URL_A);
  });

  it("is not ready again when the avatar changes", async () => {
    stubFetch();
    const { result, rerender } = renderHook(({ url }) => useExportableAvatarSrc(url), { initialProps: { url: URL_A } });
    await waitFor(() => expect(result.current.exportReady).toBe(true));
    rerender({ url: URL_B });
    expect(result.current).toEqual({ src: URL_B, exportReady: false });
    await waitFor(() => expect(result.current.exportReady).toBe(true));
  });
});
