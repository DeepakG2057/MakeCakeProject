import { lazy, Suspense } from "react";

import {
  BrowserRouter,
  Routes,
  Route,
} from "react-router-dom";

import Home from "./pages/Home";

import ProtectedRoute from "./components/ProtectedRoute";
import LoadBoundary from "./components/LoadBoundary";

// PUBLIC PAGES

const PublicPages = lazy(
  () => import("./pages/PublicPages")
);

// AUTHENTICATION PAGES

const Login = lazy(
  () => import("./pages/Login")
);

const Register = lazy(
  () => import("./pages/Register")
);

const ForgotPassword = lazy(
  () => import("./pages/ForgotPassword")
);

const ResetPassword = lazy(
  () => import("./pages/ResetPassword")
);

// PROTECTED PAGES

const Layout = lazy(
  () => import("./components/Layout")
);

const Dashboard = lazy(
  () => import("./pages/Dashboard")
);

const Products = lazy(
  () => import("./pages/Products")
);

const Inventory = lazy(
  () => import("./pages/Inventory")
);

const Sales = lazy(
  () => import("./pages/Sales")
);

const Customers = lazy(
  () => import("./pages/Customers")
);

const Expenses = lazy(
  () => import("./pages/Expenses")
);

const Settings = lazy(
  () => import("./pages/Settings")
);

const Billing = lazy(
  () => import("./pages/Billing")
);

// PUBLIC BUSINESS ROUTES

const publicBusinessRoutes = [
  "/about",
  "/pricing",
  "/privacy-policy",
  "/terms",
  "/refund-policy",
  "/contact",
];

// LAZY LOADING WRAPPER

function Page({ children }) {
  return (
    <LoadBoundary>
      <Suspense
        fallback={
          <div
            role="status"
            style={{
              padding: "2rem",
              textAlign: "center",
              color: "var(--text-secondary)",
            }}
          >
            Loading page...
          </div>
        }
      >
        {children}
      </Suspense>
    </LoadBoundary>
  );
}

// MAIN APPLICATION

export default function App() {
  return (
    <BrowserRouter>
      <Routes>

        {/* LANDING PAGE */}

        <Route
          path="/"
          element={<Home />}
        />

        {/* BUSINESS AND LEGAL PAGES */}

        {publicBusinessRoutes.map((path) => (
          <Route
            key={path}
            path={path}
            element={
              <Page>
                <PublicPages />
              </Page>
            }
          />
        ))}

        {/* AUTHENTICATION */}

        <Route
          path="/login"
          element={
            <Page>
              <Login />
            </Page>
          }
        />

        <Route
          path="/register"
          element={
            <Page>
              <Register />
            </Page>
          }
        />

        {/* PASSWORD RECOVERY */}

        <Route
          path="/forgot-password"
          element={
            <Page>
              <ForgotPassword />
            </Page>
          }
        />

        <Route
          path="/reset-password/:token"
          element={
            <Page>
              <ResetPassword />
            </Page>
          }
        />

        {/* PROTECTED APPLICATION */}

        <Route
          element={
            <ProtectedRoute>
              <Page>
                <Layout />
              </Page>
            </ProtectedRoute>
          }
        >

          <Route
            path="/dashboard"
            element={
              <Page>
                <Dashboard />
              </Page>
            }
          />

          <Route
            path="/products"
            element={
              <Page>
                <Products />
              </Page>
            }
          />

          <Route
            path="/inventory"
            element={
              <Page>
                <Inventory />
              </Page>
            }
          />

          <Route
            path="/sales"
            element={
              <Page>
                <Sales />
              </Page>
            }
          />

          <Route
            path="/customers"
            element={
              <Page>
                <Customers />
              </Page>
            }
          />

          <Route
            path="/expenses"
            element={
              <Page>
                <Expenses />
              </Page>
            }
          />

          <Route
            path="/settings"
            element={
              <Page>
                <Settings />
              </Page>
            }
          />

          <Route
            path="/billing"
            element={
              <Page>
                <Billing />
              </Page>
            }
          />

        </Route>

      </Routes>
    </BrowserRouter>
  );
}