import { useEffect, useState } from "react";

const BASE_URL = "http://127.0.0.1:5000";
const API_TX = `${BASE_URL}/api/transactions`;
const API_LOGIN = `${BASE_URL}/api/login`;
const API_REGISTER = `${BASE_URL}/api/register`;
const API_CLEAR = `${BASE_URL}/api/transactions/clear`;

function App() {
  // auth state
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const [mode, setMode] = useState("login"); // "login" or "register"
  const [error, setError] = useState("");

  // finance state
  const [transactions, setTransactions] = useState([]);
  const [amount, setAmount] = useState("");
  const [type, setType] = useState("expense");
  const [category, setCategory] = useState("");
  const [note, setNote] = useState("");
  const [showHistory, setShowHistory] = useState(false);

  const isAuthed = !!token;

  // ---------- helper: authorized fetch ----------
  const authFetch = async (url, options = {}) => {
    const headers = {
      ...(options.headers || {}),
      Authorization: `Bearer ${token}`,
    };

    if (
      options.method &&
      options.method !== "GET" &&
      !headers["Content-Type"]
    ) {
      headers["Content-Type"] = "application/json";
    }

    return fetch(url, { ...options, headers });
  };

  // ---------- load transactions ----------
  const fetchTransactions = async () => {
    if (!token) return;
    try {
      const res = await authFetch(API_TX);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not load data");
        setTransactions([]);
        return;
      }
      setTransactions(data);
    } catch {
      setError("Could not load data");
    }
  };

  useEffect(() => {
    if (token) {
      fetchTransactions();
    }
    // eslint-disable-next-line
  }, [token]);

  // ---------- login / register ----------
  const handleAuth = async (e) => {
    e.preventDefault();
    setError("");

    if (!username || !password) {
      setError("Enter username and password");
      return;
    }

    try {
      if (mode === "register") {
        const res = await fetch(API_REGISTER, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username, password }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Error registering");
          return;
        }
      }

      const res = await fetch(API_LOGIN, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Login failed");
        return;
      }

      setToken(data.token);
      setError("");
      setPassword("");
      fetchTransactions();
    } catch {
      setError("Error talking to server");
    }
  };

  const handleLogout = () => {
    setToken("");
    setTransactions([]);
    setError("");
    setShowHistory(false);
  };

  // ---------- add transaction ----------
  const handleAdd = async (e) => {
    e.preventDefault();
    setError("");

    if (!amount || isNaN(amount)) {
      setError("Enter a valid amount");
      return;
    }

    try {
      const res = await authFetch(API_TX, {
        method: "POST",
        body: JSON.stringify({
          amount,
          type,
          category,
          note,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Error adding");
        return;
      }

      setTransactions((prev) => [...prev, data]);
      setAmount("");
      setCategory("");
      setNote("");
      setType("expense");
    } catch {
      setError("Error talking to server");
    }
  };

  // ---------- delete transaction ----------
  const handleDelete = async (id) => {
    setError("");
    try {
      const res = await authFetch(`${API_TX}/${id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Error deleting");
        return;
      }
      setTransactions((prev) => prev.filter((t) => t.id !== id));
    } catch {
      setError("Error talking to server");
    }
  };

  // ---------- clear current ----------
  const handleClearCurrent = async () => {
    setError("");
    try {
      const res = await authFetch(API_CLEAR, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Error clearing");
        return;
      }
      fetchTransactions();
    } catch {
      setError("Error talking to server");
    }
  };

  // ---------- derived values ----------
  const sorted = [...transactions].sort((a, b) => b.id - a.id);

  const visible = showHistory
    ? sorted
    : sorted.filter((t) => t.active !== false);

  const income = visible
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + t.amount, 0);

  const expense = visible
    .filter((t) => t.type === "expense")
    .reduce((sum, t) => sum + t.amount, 0);

  const balance = income - expense;

  // ========== UI ==========

  // not logged in → login/register
  if (!isAuthed) {
    return (
      <div style={styles.app}>
        <div style={styles.card}>
          <div>
            <h1 style={styles.title}>Finance Tracker</h1>

            <div style={styles.tabRow}>
              <button
                style={{
                  ...styles.smallButton,
                  backgroundColor:
                    mode === "login" ? "#2563eb" : "#111827",
                  color:
                    mode === "login" ? "#ffffff" : "#e5e7eb",
                }}
                onClick={() => {
                  setMode("login");
                  setError("");
                }}
              >
                Login
              </button>
              <button
                style={{
                  ...styles.smallButton,
                  backgroundColor:
                    mode === "register" ? "#2563eb" : "#111827",
                  color:
                    mode === "register" ? "#ffffff" : "#e5e7eb",
                }}
                onClick={() => {
                  setMode("register");
                  setError("");
                }}
              >
                Register
              </button>
            </div>

            <form
              onSubmit={handleAuth}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 8,
                marginTop: 8,
              }}
            >
              <input
                style={styles.input}
                placeholder="Username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
              <input
                style={styles.input}
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button style={styles.button} type="submit">
                {mode === "login"
                  ? "Login"
                  : "Register + Login"}
              </button>
            </form>

            {error && <div style={styles.error}>{error}</div>}
          </div>

          <footer style={styles.footer}>
            © Developed by{" "}
            <a
              href="https://github.com/arjuncodes"
              target="_blank"
              rel="noreferrer"
              style={{ color: "#2563eb" }}
            >
              Arjun
            </a>
          </footer>
        </div>
      </div>
    );
  }

  // logged in → tracker
  return (
    <div style={styles.app}>
      <div style={styles.card}>
        <div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <h1 style={styles.title}>Finance Tracker</h1>
            <div style={{ textAlign: "right" }}>
              <div style={styles.small}>Logged in</div>
              <button
                style={styles.smallButton}
                onClick={handleLogout}
              >
                Logout
              </button>
            </div>
          </div>

          <div style={styles.summary}>
            <div>
              <div style={styles.label}>Income</div>
              <div
                style={{
                  ...styles.amount,
                  color: "#22c55e",
                }}
              >
                ${income.toFixed(2)}
              </div>
            </div>
            <div>
              <div style={styles.label}>Expense</div>
              <div
                style={{
                  ...styles.amount,
                  color: "#ef4444",
                }}
              >
                ${expense.toFixed(2)}
              </div>
            </div>
            <div>
              <div style={styles.label}>Balance</div>
              <div
                style={{
                  ...styles.amount,
                  color:
                    balance >= 0
                      ? "#22c55e"
                      : "#ef4444",
                }}
              >
                ${balance.toFixed(2)}
              </div>
            </div>
          </div>

          <div style={styles.tabRow}>
            <button
              style={{
                ...styles.smallButton,
                backgroundColor:
                  !showHistory ? "#2563eb" : "#111827",
                color:
                  !showHistory ? "#ffffff" : "#e5e7eb",
              }}
              onClick={() => setShowHistory(false)}
            >
              Current
            </button>
            <button
              style={{
                ...styles.smallButton,
                backgroundColor:
                  showHistory ? "#2563eb" : "#111827",
                color:
                  showHistory ? "#ffffff" : "#e5e7eb",
              }}
              onClick={() => setShowHistory(true)}
            >
              History
            </button>
            {!showHistory && (
              <button
                style={{
                  ...styles.smallButton,
                  backgroundColor: "#ef4444",
                  color: "#ffffff",
                }}
                onClick={handleClearCurrent}
              >
                Clear Current
              </button>
            )}
          </div>

          <form
            onSubmit={handleAdd}
            style={styles.form}
          >
            <input
              style={styles.input}
              placeholder="Amount"
              value={amount}
              onChange={(e) =>
                setAmount(e.target.value)
              }
            />
            <select
              style={styles.select}
              value={type}
              onChange={(e) =>
                setType(e.target.value)
              }
            >
              <option value="expense">
                Expense
              </option>
              <option value="income">
                Income
              </option>
            </select>
            <input
              style={styles.input}
              placeholder="Category"
              value={category}
              onChange={(e) =>
                setCategory(e.target.value)
              }
            />
            <input
              style={styles.input}
              placeholder="Note (optional)"
              value={note}
              onChange={(e) =>
                setNote(e.target.value)
              }
            />
            <button
              style={styles.button}
              type="submit"
            >
              Add
            </button>
          </form>

          {error && (
            <div style={styles.error}>{error}</div>
          )}

          <div style={styles.list}>
            {visible.length === 0 && (
              <div style={styles.empty}>
                {showHistory
                  ? "No history yet."
                  : "No current transactions yet."}
              </div>
            )}

            {visible.map((t) => (
              <div
                key={t.id}
                style={{
                  ...styles.row,
                  borderColor:
                    t.type === "income"
                      ? "#22c55e33"
                      : "#ef444433",
                }}
              >
                <div>
                  <div
                    style={{
                      fontWeight: 600,
                      color:
                        t.type === "income"
                          ? "#22c55e"
                          : "#ef4444",
                    }}
                  >
                    {t.type === "income"
                      ? "+"
                      : "-"}
                    ${t.amount.toFixed(2)}
                  </div>
                  <div
                    style={styles.small}
                  >
                    {t.category ||
                      "No category"}
                    {t.note
                      ? ` • ${t.note}`
                      : ""}
                  </div>
                  {t.timestamp && (
                    <div
                      style={styles.small}
                    >
                      {t.timestamp}
                    </div>
                  )}
                </div>
                <button
                  style={styles.delete}
                  onClick={() =>
                    handleDelete(t.id)
                  }
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>

        <footer style={styles.footer}>
          © Developed by{" "}
          <a
            href="https://github.com/arjuncodes"
            target="_blank"
            rel="noreferrer"
            style={{ color: "#2563eb" }}
          >
            Arjun
          </a>
        </footer>
      </div>
    </div>
  );
}

const styles = {
  app: {
    minHeight: "100vh",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#020817",
    color: "#e5e7eb",
    fontFamily:
      "system-ui, -apple-system, BlinkMacSystemFont",
    padding: "16px",
  },
  card: {
    width: "95%",
    maxWidth: "1400px",
    height: "90vh",
    backgroundColor: "#020817",
    borderRadius: "16px",
    padding: "20px",
    border: "1px solid #111827",
    boxShadow:
      "0 18px 40px rgba(15,23,42,0.7)",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
  },
  footer: {
    textAlign: "center",
    fontSize: "12px",
    color: "#9ca3af",
    marginTop: "16px",
    paddingTop: "10px",
    borderTop: "1px solid #1f2937",
  },
  title: {
    fontSize: "24px",
    fontWeight: 700,
    marginBottom: "8px",
  },
  tabRow: {
    display: "flex",
    gap: "8px",
    marginBottom: "10px",
  },
  smallButton: {
    padding: "6px 10px",
    borderRadius: "8px",
    border: "1px solid #374151",
    backgroundColor: "#111827",
    color: "#e5e7eb",
    fontSize: "11px",
    cursor: "pointer",
  },
  summary: {
    display: "flex",
    justifyContent:
      "space-between",
    gap: "12px",
    marginBottom: "14px",
  },
  label: {
    fontSize: "12px",
    color: "#9ca3af",
  },
  amount: {
    fontSize: "18px",
    fontWeight: 700,
  },
  form: {
    display: "grid",
    gridTemplateColumns:
      "1fr 1fr",
    gap: "8px",
    marginBottom: "12px",
  },
  input: {
    padding: "8px",
    borderRadius: "8px",
    border: "1px solid #374151",
    backgroundColor: "#020817",
    color: "#e5e7eb",
    fontSize: "12px",
    outline: "none",
  },
  select: {
    padding: "8px",
    borderRadius: "8px",
    border: "1px solid #374151",
    backgroundColor: "#020817",
    color: "#e5e7eb",
    fontSize: "12px",
    outline: "none",
  },
  button: {
    gridColumn: "span 2",
    padding: "9px",
    borderRadius: "8px",
    border: "none",
    backgroundColor: "#2563eb",
    color: "#ffffff",
    fontWeight: 600,
    cursor: "pointer",
    marginTop: "4px",
  },
  error: {
    color: "#f97316",
    fontSize: "12px",
    marginTop: "6px",
  },
  list: {
    marginTop: "8px",
    display: "flex",
    flexDirection: "column",
    gap: "6px",
    flex: 1,
    overflowY: "auto",
  },
  row: {
    display: "flex",
    justifyContent:
      "space-between",
    alignItems: "center",
    padding: "8px",
    borderRadius: "8px",
    backgroundColor: "#020817",
    border: "1px solid #111827",
  },
  delete: {
    border: "none",
    background: "transparent",
    color: "#6b7280",
    cursor: "pointer",
    fontSize: "14px",
  },
  small: {
    fontSize: "11px",
    color: "#9ca3af",
  },
  empty: {
    fontSize: "12px",
    color: "#6b7280",
    textAlign: "center",
    padding: "8px 0",
  },
};

export default App;
