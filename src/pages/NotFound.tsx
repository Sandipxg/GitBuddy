import { navigate } from "../lib/router";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

export default function NotFound() {
  useDocumentTitle("Page not found");
  return (
    <div className="dashboard not-found">
      <section className="hero">
        <h1>404</h1>
        <p>This page doesn't exist.</p>
        <button type="button" className="btn btn--primary" onClick={() => navigate({ name: "home" })}>
          Go home
        </button>
      </section>
    </div>
  );
}
