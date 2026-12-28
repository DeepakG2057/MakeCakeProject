import { lazy, memo, Suspense } from "react";
import LoadBoundary from "./LoadBoundary";

const Charts = lazy(() => import("./BusinessCharts"));

function LazyBusinessCharts(props) {
  return (
    <LoadBoundary label="the charts">
      <Suspense fallback={
        <div role="status" style={{ minHeight: 240, display: "grid", placeItems: "center" }}>
          Loading charts…
        </div>
      }>
        <Charts {...props} />
      </Suspense>
    </LoadBoundary>
  );
}

export default memo(LazyBusinessCharts);
