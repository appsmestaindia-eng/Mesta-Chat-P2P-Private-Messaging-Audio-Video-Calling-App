import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  failed: boolean;
}

/**
 * Local error boundary.
 *
 * This replaces the Sentry ErrorBoundary. Sentry is a third-party telemetry SDK
 * and MestaChat must not ship error reports — which carry stack traces, URLs and
 * component names — to an external service by default. Errors stay on the device.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Kept local on purpose. No network call, no third-party destination.
    console.error('Render error', error.message, info.componentStack);
  }

  render(): ReactNode {
    if (this.state.failed) {
      return <p>Something went wrong. Please refresh the page.</p>;
    }
    return this.props.children;
  }
}
