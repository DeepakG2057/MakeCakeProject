import { Component } from "react";
import { useLocation } from "react-router-dom";

class LoadError extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  static getDerivedStateFromProps(props, state) {
    if (props.routeKey !== state.routeKey) {
      return { routeKey: props.routeKey, failed: false };
    }
    return null;
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <section role="alert" style={{ textAlign: "center", padding: "2rem" }}>
        <p>Could not display {this.props.label}.</p>
        <button type="button" onClick={() => window.location.reload()}>
          Reload page
        </button>
      </section>
    );
  }
}

export default function LoadBoundary({ children, label = "this page" }) {
  const { pathname } = useLocation();
  return <LoadError routeKey={pathname} label={label}>{children}</LoadError>;
}
