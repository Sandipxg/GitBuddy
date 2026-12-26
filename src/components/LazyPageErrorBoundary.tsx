import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export default class LazyPageErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Failed to load a page.", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="error-message" role="alert">
          <strong className="error-message__title">This page could not be loaded</strong>
          <p>Check your connection, then reload the page.</p>
          <button type="button" className="error-message__retry" onClick={() => window.location.reload()}>
            Reload page
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
