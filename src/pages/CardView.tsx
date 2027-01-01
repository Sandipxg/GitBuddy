import { IdCard, Trophy } from "lucide-react";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { onNavClick } from "../lib/navClick";

/** A shared rank card (`/card/:login`). Behind sign-in, like the rest of the app. */
export default function CardView({ username }: { username: string }) {
  useDocumentTitle(`@${username}'s card`);
  return (
    <div className="dashboard me-page">
      <section className="hero hero--compact me-hero">
        <span className="eyebrow">Shared card</span>
        <h1>@{username} on GitBuddy</h1>
        <p>Rank, Pulse, league and badges from the last 12 months of GitHub activity.</p>
      </section>
      <section className="content">
        <div className="card me-shared">
          <img className="me-card" src={`/api/card?user=${encodeURIComponent(username)}`} alt={`GitBuddy rank card for @${username}`} width={480} />
          <div className="me-actions me-actions--center">
            <a className="btn btn--primary" href="/me" onClick={onNavClick({ name: "me" })}>
              <IdCard size={16} aria-hidden /> Get your own card
            </a>
            <a className="btn" href="/leaderboard" onClick={onNavClick({ name: "leaderboard" })}>
              <Trophy size={16} aria-hidden /> See the leaderboard
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
