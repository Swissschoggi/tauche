import { Component } from "react"

/**
 * Catches lazy-route/import failures (the usual symptom of a stale service
 * worker mixing old and new chunks) and render errors, so the app shows a
 * recoverable message instead of going blank.
 */
export default class RouteErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error("Route failed to render:", error, info)
  }

  render() {
    if (!this.state.error) return this.props.children

    return (
      <div className="page page-narrow">
        <div className="card stack">
          <h2 className="card__title">This page failed to load</h2>
          <p>
            A newer build may be available, or a cached file is out of date.
            Reload to pick up the current version.
          </p>
          <div className="page-header__actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => window.location.reload()}
            >
              Reload
            </button>
          </div>
        </div>
      </div>
    )
  }
}
