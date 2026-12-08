import React, { Component, ReactNode } from 'react';
import AppErrorScreen from './AppErrorScreen';
import { formatAppError, type FormattedAppError } from '../lib/formatAppError';
import logger from '../utils/logger';
import { reportIssue } from '../utils/reportIssue';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
  formatted?: FormattedAppError;
}

export default class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, formatted: formatAppError(error, 'React ErrorBoundary') };
  }

  componentDidCatch(error: Error, errorInfo: any) {
    const formatted = this.state.formatted ?? formatAppError(error, 'React ErrorBoundary');
    reportIssue(formatted.refCode, `${formatted.detail} ${errorInfo?.componentStack ?? ''}`, error);
    logger.error('ErrorBoundary caught an error:', error, errorInfo);
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: undefined, formatted: undefined });
  };

  render() {
    if (this.state.hasError && this.state.formatted) {
      const formatted = this.state.formatted;
      return (
        <AppErrorScreen
          error={formatted}
          onRetry={this.handleRetry}
          retryLabel="Try again"
        />
      );
    }

    return this.props.children;
  }
}
