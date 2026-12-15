import { navigate } from "../lib/router";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

export default function NotFound() {
  useDocumentTitle("Page not found");
  return (
    <div className="dashboard not-found">
      <div className="not-found__card">
        <span className="eyebrow">Error 404</span>
        <h1>This page doesn't exist</h1>
        <p>The link may be broken, or the page may have moved.</p>
        <div className="hero-pdf-row">
          <button type="button" className="btn btn--primary" onClick={() => navigate({ name: "home" })}>
            Go to the app
          </button>
          <button type="button" className="btn" onClick={() => navigate({ name: "landing" })}>
            Back to the homepage
          </button>
        </div>
      </div>
    </div>
  );
}
