import React from "react";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || "Unexpected rendering error.",
    };
  }

  componentDidCatch(error, info) {
    console.error("React ErrorBoundary caught exception:", error, info?.componentStack);
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: "" });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center px-4 py-12">
          <div className="max-w-md w-full rounded-3xl border border-stone-200 bg-white p-8 text-center shadow-lg">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-[#971A28] border border-rose-200">
              <AlertTriangle size={26} />
            </div>
            <h1 className="text-xl font-bold text-[#18191C]">
              Display Interrupted
            </h1>
            <p className="mt-2 text-sm text-stone-600 leading-relaxed">
              An unexpected error prevented this view from displaying cleanly.
              You can retry rendering or return to the homepage.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-2 rounded-full bg-[#971A28] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#7E1420] transition cursor-pointer"
              >
                <RefreshCw size={14} />
                Reload Page
              </button>
              <a
                href="/"
                onClick={this.handleReset}
                className="inline-flex items-center gap-2 rounded-full border border-stone-300 bg-white px-5 py-2.5 text-xs font-semibold text-stone-700 hover:bg-stone-50 transition"
              >
                <Home size={14} />
                Return Home
              </a>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;
