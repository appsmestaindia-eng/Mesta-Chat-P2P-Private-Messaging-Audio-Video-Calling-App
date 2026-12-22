import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';

interface Props {
  children: ReactNode;
  onRetry: () => void;
}

interface State {
  error: Error | null;
}

/**
 * Keeps an editor render failure inside the editor. The draft is already in
 * localStorage, so reopening restores the user's work instead of reloading the
 * whole app.
 */
export class EditorErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[MovementEditor] render error', error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-background p-6 text-center">
          <p className="text-base font-semibold">The editor hit a problem</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Your draft is saved. Reopen the editor to continue where you left off.
          </p>
          <Button
            type="button"
            onClick={() => {
              this.setState({ error: null });
              this.props.onRetry();
            }}
          >
            Reopen editor
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}
