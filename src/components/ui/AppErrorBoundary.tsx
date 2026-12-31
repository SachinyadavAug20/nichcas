import { Component, type ErrorInfo, type ReactNode } from 'react';
import { OSWindow } from './OSWindow';

interface AppErrorBoundaryProps {
  children: ReactNode;
  /** Optional label shown in the recovery window (e.g. tool name). */
  scope?: string;
}

interface AppErrorBoundaryState {
  error: Error | null;
}

/** Local storage keys owned by NIHCAS that should be cleared on a hard reset. */
const APP_STORAGE_KEYS = ['nihcas.session.v1', 'nihcas.prefs.v1', 'nihcas.studio.v1'];

/**
 * Sticker-Pack OS 9 recovery boundary. If any render throws (including a
 * React #185 state loop), the app shows a crisp recovery window instead of a
 * silent blank lilac canvas.
 */
export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('NIHCAS caught a render error:', error, info.componentStack);
  }

  private resetLocalState = (): void => {
    try {
      for (const key of APP_STORAGE_KEYS) window.localStorage.removeItem(key);
    } catch {
      // Storage can be blocked; the reload still recovers in-memory state.
    }
    window.location.assign('/');
  };

  private goHome = (): void => {
    this.setState({ error: null });
    window.location.assign('/');
  };

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    const message = error.message || 'Unknown render error';

    return (
      <div className="app-error-boundary" role="alert">
        <OSWindow
          title="SYSTEM.ERR"
          titleMeta={this.props.scope ? `component caught · ${this.props.scope}` : 'component caught'}
          tone="pink"
          className="app-error-boundary__window"
          footer={
            <>
              <span className="mono">■ RECOVERY MODE</span>
              <span className="mono">NO DATA LEFT THE TAB</span>
            </>
          }
        >
          <div className="app-error-boundary__body">
            <h1 className="app-error-boundary__title">SOMETHING CRASHED THE STAGE.</h1>
            <p className="app-error-boundary__copy">
              A component threw while rendering. Reset local state to clear a bad saved draft or head back home.
            </p>
            <pre className="app-error-boundary__message mono">{message}</pre>
            <div className="app-error-boundary__actions">
              <button type="button" className="btn btn--primary" onClick={this.resetLocalState}>
                RESET LOCAL STATE
              </button>
              <button type="button" className="btn btn--ghost" onClick={this.goHome}>
                BACK TO HOME
              </button>
            </div>
          </div>
        </OSWindow>
      </div>
    );
  }
}
