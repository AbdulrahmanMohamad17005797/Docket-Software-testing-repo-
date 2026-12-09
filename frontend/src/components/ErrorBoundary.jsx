import { Component } from 'react';

/** Last line of defence: a rendering bug shows a message instead of a blank page. */
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error('UI error:', error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="auth-page">
        <div className="card auth-card">
          <h1>Something went wrong</h1>
          <p className="muted">The page hit an unexpected problem. Reloading usually fixes it.</p>
          <button className="primary" onClick={() => window.location.reload()}>Reload</button>
        </div>
      </main>
    );
  }
}
