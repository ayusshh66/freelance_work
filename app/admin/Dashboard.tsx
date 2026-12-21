"use client";
import { useEffect, useState, useCallback } from "react";
import {
  Menu,
  Bell,
  ExternalLink,
  LayoutDashboard,
  Package,
  Boxes,
  Warehouse,
  Truck,
  Users,
  ChartColumn,
  Images,
  BookOpen,
  Ticket,
  History,
  Shield,
  Settings2,
  LogOut,
  RefreshCw,
} from "lucide-react";
import { formatPrice as price, availablePack } from "@/lib/catalog";
import { confirmed, stages, type Board, type Report } from "@/lib/store";
import { call, Context, useBoard, errorText, date, localDate, type Run } from "./client";
import { Table, Csv, Field } from "./Controls";
import { Products, Inventory } from "./Products";
import { Orders, Customers } from "./Orders";
import { Settings, Promotions, Library, Content, Collections } from "./Content";
const pages = [
  ["Overview", LayoutDashboard, Summary],
  ["Products", Package, Products],
  ["Collections", Boxes, Collections],
  ["Inventory", Warehouse, Inventory],
  ["Orders", Truck, Orders],
  ["Customers", Users, Customers],
  ["Analytics", ChartColumn, Analytics],
  ["Media Library", Images, Library],
  ["Website Content", BookOpen, Content],
  ["Promotions", Ticket, Promotions],
  ["Activity Logs", History, Logs],
  ["Administrators", Shield, Administrators],
  ["Settings", Settings2, Settings],
] as const;
function alerts(d: Board) {
  return d.inventory
    .filter((i) => i.stock !== null && i.stock <= (i.threshold ?? d.threshold))
    .map((i) => {
      const p = d.products.find((p) => p.id === i.product);
      return (
        p?.name +
        " · " +
        p?.variants.find((v) => v.id === i.variant)?.label +
        " · " +
        (i.stock === 0 ? "Out of stock" : i.stock + " left")
      );
    });
}
export function Dashboard() {
  const [data, set] = useState<Board>(),
    [page, choose] = useState("Overview"),
    [fold, toggle] = useState(false),
    [mobile, menu] = useState(false),
    [notes, panel] = useState(false),
    [message, notify] = useState(""),
    [busy, wait] = useState(false);
  const refresh = useCallback(async () => {
    try {
      set(await call("board"));
    } catch (e) {
      notify(errorText(e));
    }
  }, []);
  useEffect(() => {
    queueMicrotask(() => void refresh());
    const onShow = () => {
      void refresh();
    };
    window.addEventListener("focus", onShow);
    return () => window.removeEventListener("focus", onShow);
  }, [refresh]);
  useEffect(() => {
    const timer = setTimeout(() => notify(""), 7500);
    return () => clearTimeout(timer);
  }, [message]);
  function go(name: string) {
    choose(name);
    menu(false);
    panel(false);
    window.scrollTo(0, 0);
  }
  const run: Run = async (op, input, question) => {
    if (busy || (question && !confirm(question))) return false;
    wait(true);
    try {
      await call(op, input);
      notify("Changes saved.");
      if (!["verify", "password"].includes(op)) await refresh();
      return true;
    } catch (e) {
      notify(errorText(e));
      return false;
    } finally {
      wait(false);
    }
  };
  if (!data)
    return (
      <main className="studio empty">
        <h2>Store studio</h2>
        <p>{message || "Opening your workspace…"}</p>
        <button onClick={refresh}>Retry</button> <a href="/admin/login">Sign in again</a>
      </main>
    );
  const visible = pages.filter(([name]) =>
    data.me.role === "viewer"
      ? ["Overview", "Analytics", "Settings"].includes(name)
      : name !== "Administrators" || data.me.role === "super",
  );
  const [title, , View] = visible.find(([name]) => name === page) ?? visible[0];
  const notices = [
    ...alerts(data),
    ...data.orders
      .filter((o) => o.status === "awaiting_whatsapp" || o.status === "confirmed")
      .map((o) => o.reference + " · " + stages[o.status]),
    ...data.audit
      .filter((a) => a.entity === "security")
      .slice(0, 6)
      .map((a) => date(a.created_at) + " · " + a.action),
  ];
  return (
    <Context.Provider value={{ data, run, refresh, notify, go }}>
      <div className={"studio frame" + (fold ? " fold" : "") + (mobile ? " mobile" : "")}>
        <aside>
          <div className="brand">
            <strong>JB</strong>
            <span>STORE STUDIO</span>
          </div>
          <nav>
            {visible.map(([name, Icon]) => (
              <button
                key={name}
                aria-current={title === name ? "page" : undefined}
                title={name}
                onClick={() => go(name)}
              >
                <Icon size={17} />
                <span>{name}</span>
              </button>
            ))}
          </nav>
          <button
            title="Sign out"
            onClick={async () => {
              try {
                await call("logout");
              } finally {
                location.replace("/admin/login");
              }
            }}
          >
            <LogOut size={17} />
            <span>Sign out</span>
          </button>
        </aside>
        {mobile && <button className="shade" aria-label="Close navigation" onClick={() => menu(false)} />}
        <div className="desk">
          <header>
            <button title="Toggle menu" onClick={() => (innerWidth <= 820 ? menu(!mobile) : toggle(!fold))}>
              <Menu size={20} />
            </button>
            <span>Studio / {title}</span>
            <a href="/" target="_blank" rel="noreferrer">
              View store <ExternalLink size={15} />
            </a>
            <button title="Refresh" onClick={refresh}>
              <RefreshCw size={16} />
            </button>
            <button title="Notifications" onClick={() => panel(!notes)}>
              <Bell size={17} />
              {notices.length}
            </button>
            <button title={data.me.email} onClick={() => go("Settings")}>
              {data.me.email[0].toUpperCase()}
            </button>
          </header>
          {notes && (
            <section className="notices">
              <h2>Store notifications</h2>
              {notices.length ? notices.map((n, i) => <p key={i}>{n}</p>) : "No alerts."}
            </section>
          )}
          <main>
            <small>HOUSE OF JANKIBALLABH · {data.me.role}</small>
            <h1>{title}</h1>
            <fieldset disabled={busy}>
              <View key={page} />
            </fieldset>
          </main>
        </div>
        {(message || busy) && (
          <button role="status" className="toast" onClick={() => notify("")}>
            {busy ? "Saving…" : message}
          </button>
        )}
      </div>
    </Context.Provider>
  );
}
function Summary() {
  return <Analytics overview />;
}
function Analytics({ overview = false }: { overview?: boolean }) {
  const { data: d, go } = useBoard();
  const [end, to] = useState(() => localDate(new Date())),
    [start, from] = useState(() => localDate(new Date(Date.now() - 29 * 86400000))),
    [unit, set] = useState("Day");
  const events = (d.events ?? []).filter((e) => e.day >= start && e.day <= end);
  const reports = d.reports.filter((o) => {
    const day = localDate(new Date(o.created_at));
    return day >= start && day <= end;
  });
  const total = (r: Report[]) => r.filter(confirmed).reduce((a, o) => a + o.total, 0);
  const days = Date.parse(end) - Date.parse(start) + 86400000;
  const prev = d.reports.filter((o) => {
    const t = Date.parse(localDate(new Date(o.created_at)));
    return t < Date.parse(start) && t >= Date.parse(start) - days;
  });
  const revenue = total(reports),
    paid = reports.reduce((a, o) => a + o.paid - o.refunded, 0),
    sales = reports.filter(confirmed),
    pending = reports.filter((o) => o.status === "awaiting_whatsapp");
  const trend = new Map<
    string,
    { period: string; orders: number; confirmed: number; value: number; net: number }
  >();
  const rank = new Map<string, number>();
  for (const o of reports) {
    const dt = new Date(o.created_at);
    if (unit === "Week") dt.setDate(dt.getDate() - ((dt.getDay() + 6) % 7));
    const k = localDate(dt).slice(0, unit === "Month" ? 7 : 10);
    const v = trend.get(k) || { period: k, orders: 0, confirmed: 0, value: 0, net: 0 };
    v.orders++;
    v.net += o.paid - o.refunded;
    if (confirmed(o)) {
      v.confirmed++;
      v.value += o.total;
      for (const i of o.items) rank.set(i.name, (rank.get(i.name) || 0) + i.quantity);
    }
    trend.set(k, v);
  }
  const series = Array.from(trend.values()).sort((a, b) => a.period.localeCompare(b.period));
  const max = Math.max(...series.map((v) => v.value), 1),
    peak = Math.max(...series.map((v) => v.orders), 1);
  const low = alerts(d);
  const stats: [string, string | number][] = [
    ["Confirmed value", price(revenue)],
    ["Receipts less refunds", price(paid)],
    ["Recorded requests", reports.length],
    ["Pending enquiries", pending.length],
    ["Confirmed orders", sales.length],
    ["Registered customers", d.registered],
  ];
  if (d.me.role !== "viewer") {
    const active = d.products.filter((p) => p.published);
    stats.push(
      ["Published", active.length],
      ["Drafts", d.products.filter((p) => !p.published && !p.archived).length],
      [
        "Sold out",
        active.filter((p) => p.availability === "sold_out" || !p.variants.some(availablePack)).length,
      ],
      ["Low or empty packs", low.length],
    );
  }
  return (
    <>
      <div className="tools">
        <Field type="date" label="From" value={start} set={from} />
        <Field type="date" label="Through" value={end} set={to} />
        <Field label="Group by" options={["Day", "Week", "Month"]} value={unit} set={set} />
        <Csv name="sales" items={series} />
        {overview && d.me.role !== "viewer" && (
          <>
            <button className="primary" onClick={() => go("Orders")}>
              Manage orders
            </button>
            <button onClick={() => go("Products")}>Edit catalogue</button>
          </>
        )}
      </div>
      <div className="metrics">
        {stats.map(([k, v]) => (
          <section key={k}>
            <span>{k}</span>
            <strong>{v}</strong>
          </section>
        ))}
      </div>
      <p>
        Orders grouped by request date, using current status and receipts. Catalogue and customer counts are
        current. {prev.length > 0 && "Previous period confirmed value " + price(total(prev)) + "."}
      </p>
      <div className="columns">
        <section>
          <h2>Confirmed value & requests</h2>
          {series.length ? (
            <>
              <p>
                {sales.length} of {reports.length} recorded requests confirmed (
                {Math.round((sales.length / reports.length) * 100)}%).
              </p>
              <div className="chart">
                {series.map((v) => (
                  <div key={v.period}>
                    <span>{v.period}</span>
                    <div>
                      <i style={{ width: (v.value / max) * 100 + "%" }} />
                      <i style={{ width: (v.orders / peak) * 100 + "%" }} />
                    </div>
                    <strong>
                      {price(v.value)} · {v.orders}
                    </strong>
                  </div>
                ))}
              </div>
              <small>Olive · INR &nbsp; Brass · Requests &nbsp; Independent scales</small>
            </>
          ) : (
            <p>No requests recorded in this period.</p>
          )}
        </section>
        <section>
          <h2>Top selling packs</h2>
          <Table heads={["Product", "Packs"]} rows={Array.from(rank.entries()).sort((a, b) => b[1] - a[1])} />
        </section>
      </div>
      {!overview && (
        <section>
          <h2>Opt-in storefront activity</h2>
          <p>
            Daily UTC event counts from consenting browsers. These are actions, not unique shoppers. Checkout
            counts clicks before an enquiry is recorded.
          </p>
          <Csv name="activity" items={events} />
          <Table
            heads={["Day", "Product", "Action", "Count"]}
            rows={events.map((e) => [e.day, e.name, e.kind, e.hits])}
          />
        </section>
      )}
      {overview && d.me.role !== "viewer" && (
        <>
          <section>
            <h2>Recent orders</h2>
            <Table
              heads={["Reference", "Stage", "Total", "Date"]}
              rows={d.orders
                .slice(0, 5)
                .map((o) => [o.reference, stages[o.status], price(o.total), date(o.created_at)])}
            />
          </section>
          <div className="columns">
            <section>
              <h2>Inventory alerts</h2>
              {low.length ? low.map((s, i) => <p key={i}>{s}</p>) : "No low counts recorded."}
            </section>
            <section>
              <h2>Recent activity</h2>
              {d.audit.slice(0, 6).map((a) => (
                <p key={a.id}>
                  {date(a.created_at)} · {a.entity} · {a.action}
                </p>
              ))}
            </section>
          </div>
        </>
      )}
    </>
  );
}
function Logs() {
  const { data } = useBoard();
  const [q, set] = useState("");
  return (
    <>
      <Field label="Search recent 2,000 events" value={q} set={set} />
      <Table
        heads={["Date", "Actor", "Action", "Entity", "Changes"]}
        rows={data.audit
          .filter((a) => JSON.stringify(a).toLowerCase().includes(q.toLowerCase()))
          .map((a) => [
            new Date(a.created_at).toLocaleString(),
            data.staff.find((s) => s.id === a.actor)?.email || a.actor || "System",
            a.action,
            a.entity + " · " + a.target,
            JSON.stringify(a.changes),
          ])}
      />
    </>
  );
}
function Administrators() {
  const { data, run } = useBoard();
  return (
    <>
      <form
        className="tools"
        onSubmit={(e) => {
          e.preventDefault();
          void run(
            "role",
            Object.fromEntries(new FormData(e.currentTarget)),
            "Grant or change access for this verified user?",
          );
        }}
      >
        <label>
          Verified email
          <input type="email" name="email" required />
        </label>
        <label>
          Role
          <select name="role">
            <option>viewer</option>
            <option>manager</option>
            <option>super</option>
          </select>
        </label>
        <button className="primary">Assign role</button>
      </form>
      <Table
        heads={["Email", "Role", "Access"]}
        rows={data.staff.map((s) => [
          s.email,
          s.role,
          s.id !== data.me.id ? (
            <button
              key={s.id}
              onClick={() =>
                run("role", { email: s.email, role: "remove" }, "Revoke access for " + s.email + "?")
              }
            >
              Revoke
            </button>
          ) : (
            "You"
          ),
        ])}
      />
    </>
  );
}
