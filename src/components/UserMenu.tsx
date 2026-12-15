import { useEffect, useRef, useState } from "react";
import { Award, ChevronsUpDown, LogOut, Settings, UserRoundSearch } from "lucide-react";
import { authClient, signOut } from "../lib/authClient";
import { navigate } from "../lib/router";

/** Signed-in user's avatar and name, with account actions. Sits in the sidebar footer. */
export default function UserMenu({ onSettings, onNavigate }: { onSettings: () => void; onNavigate?: () => void }) {
  const { data } = authClient.useSession();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const user = data?.user;
  if (!user) return null;
  const login = user.login ?? null;

  const go = (fn: () => void) => () => {
    setOpen(false);
    fn();
    onNavigate?.();
  };

  return (
    <div className="user-menu" ref={ref}>
      {open && (
        <div className="user-menu__pop" role="menu">
          {login && (
            <>
              <button type="button" role="menuitem" onClick={go(() => navigate({ name: "analyze", username: login }))}>
                <UserRoundSearch size={15} aria-hidden /> Analyze my profile
              </button>
              <button type="button" role="menuitem" onClick={go(() => navigate({ name: "contributions", username: login }))}>
                <Award size={15} aria-hidden /> My contributions
              </button>
            </>
          )}
          <button type="button" role="menuitem" onClick={go(onSettings)}>
            <Settings size={15} aria-hidden /> Settings
          </button>
          <hr />
          <button
            type="button"
            role="menuitem"
            className="user-menu__danger"
            onClick={go(async () => {
              await signOut();
              navigate({ name: "landing" });
            })}
          >
            <LogOut size={15} aria-hidden /> Sign out
          </button>
        </div>
      )}
      <button type="button" className="user-menu__button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {user.image ? (
          <img src={user.image} alt="" width={28} height={28} referrerPolicy="no-referrer" />
        ) : (
          <span className="user-menu__initial">{(user.name || login || "?").slice(0, 1).toUpperCase()}</span>
        )}
        <span className="user-menu__who">
          <strong>{user.name || login}</strong>
          {login && <span>@{login}</span>}
        </span>
        <ChevronsUpDown size={14} aria-hidden />
      </button>
    </div>
  );
}
