import { useState } from "react";
import { formatPrice as price, availablePack } from "@/lib/catalog";
import { confirmed, payment, stages, nextStages, type Order } from "@/lib/store";
import { useBoard, date, localDate } from "./client";
import { Field, Table, Csv, Tick } from "./Controls";
function Manual({ done }: { done: () => void }) {
  const { data, run } = useBoard();
  const packs = data.products
    .filter((p) => p.published && p.availability !== "sold_out")
    .flatMap((p) =>
      p.variants
        .filter(availablePack)
        .map((v) => ({
          id: p.id,
          variantId: v.id,
          label: p.name + " · " + v.label + " · " + price(v.price),
        })),
    );
  const [lines, set] = useState([{ pack: 0, quantity: 1 }]);
  if (!packs.length) return <p>No active packs available.</p>;
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          await run("manual", {
            ...Object.fromEntries(new FormData(e.currentTarget)),
            lines: lines.map((l) => ({ ...packs[l.pack], quantity: l.quantity })),
          })
        )
          done();
      }}
    >
      <section>
        <h2>Manual enquiry</h2>
        <div className="fields">
          <label>
            Customer
            <input name="customer" required />
          </label>
          <label>
            WhatsApp with country code
            <input required name="phone" pattern="[0-9]{8,15}" />
          </label>
          <label>
            Coupon
            <input name="coupon" />
          </label>
        </div>
        {lines.map((l, i) => (
          <div className="tools" key={i}>
            <label>
              Pack
              <select
                value={l.pack}
                onChange={(e) => set(lines.map((n) => (l === n ? { ...l, pack: +e.target.value } : n)))}
              >
                {packs.map((p, i) => (
                  <option key={i} value={i}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>
            <Field
              label="Quantity"
              type="number"
              min={1}
              max={20}
              value={l.quantity}
              set={(s) => set(lines.map((n) => (l === n ? { ...l, quantity: +s } : n)))}
            />
            <button
              type="button"
              disabled={lines.length === 1}
              onClick={() => set(lines.filter((n) => n !== l))}
            >
              Remove
            </button>
          </div>
        ))}
        <div className="tools">
          <button type="button" onClick={() => set([...lines, { pack: 0, quantity: 1 }])}>
            Add line
          </button>
          <button className="primary">Record enquiry</button>
        </div>
      </section>
    </form>
  );
}
function Edit({ initial, done }: { initial: Order; done: () => void }) {
  const { run } = useBoard();
  const [o, set] = useState({
    ...initial,
    courier: initial.courier || "",
    tracking: initial.tracking || "",
    notes: initial.notes || "",
    reviewed: !!initial.reviewed,
  });
  return (
    <section>
      <h2>{o.reference}</h2>
      <p>
        {date(o.created_at)} · {payment(o)} · {price(o.total)}
      </p>
      <Table
        heads={["Snapshot", "Price", "Quantity"]}
        rows={o.items.map((i) => [i.name, price(i.price), i.quantity])}
      />
      {o.coupon && (
        <p>
          {o.coupon} · −{price(o.discount)}
        </p>
      )}
      {!o.validated && (
        <p role="alert">Legacy request. Verify the original and recreate it manually before confirming.</p>
      )}
      <div className="fields">
        <Field
          label="Status"
          value={o.status}
          options={[initial.status, ...nextStages[initial.status]]}
          set={(status) => set({ ...o, status })}
        />
        <Tick
          label="Reviewed · awaiting confirmation"
          value={o.reviewed}
          set={(reviewed) => set({ ...o, reviewed })}
        />
        {(["paid", "refunded"] as const).map((k) => (
          <Field
            key={k}
            label={"Total " + k + " (₹)"}
            type="number"
            min={initial[k]}
            max={o.total}
            value={o[k]}
            set={(s) => set({ ...o, [k]: +s })}
          />
        ))}
        {(["customer", "phone", "courier", "tracking", "notes"] as const).map((k) => (
          <Field
            key={k}
            label={k === "notes" ? "Private notes" : k}
            type={k === "notes" ? "area" : "text"}
            value={o[k]}
            set={(s) => set({ ...o, [k]: s })}
          />
        ))}
      </div>
      <p>
        Confirmed deducts tracked packs. Packed means preparing. Completed means delivered. Cancellation
        returns tracked stock. Record only verified receipts and refunds.
      </p>
      <div className="tools">
        <button
          className="primary"
          onClick={async () => {
            if (await run("order", o, "Record these changes, including payments and stock movements?"))
              done();
          }}
        >
          Record changes
        </button>
        {o.phone && (
          <a href={"https://wa.me/" + o.phone.replace(/\D/g, "")} target="_blank" rel="noreferrer">
            Contact on WhatsApp
          </a>
        )}
      </div>
    </section>
  );
}
export function Orders() {
  const { data } = useBoard();
  const [q, search] = useState(""),
    [filter, set] = useState("All"),
    [from, start] = useState(""),
    [to, end] = useState(""),
    [edit, open] = useState<Order | "new">();
  if (edit)
    return (
      <>
        <button onClick={() => open(undefined)}>← Orders</button>
        {edit === "new" ? (
          <Manual done={() => open(undefined)} />
        ) : (
          <Edit initial={edit} done={() => open(undefined)} />
        )}
      </>
    );
  const orders = data.orders.filter((o) => {
    const d = localDate(new Date(o.created_at));
    return (
      [o.customer, o.reference, o.phone, o.id].join(" ").toLowerCase().includes(q.toLowerCase()) &&
      (filter === "All" || filter === o.status) &&
      d >= from &&
      (!to || d <= to)
    );
  });
  return (
    <>
      <div className="tools">
        <Field label="Search" value={q} set={search} />
        <Field label="Status" options={["All", ...Object.keys(stages)]} value={filter} set={set} />
        <Field label="From" value={from} set={start} type="date" />
        <Field label="Through" value={to} set={end} type="date" />
        <Csv
          name="orders"
          items={orders.map(({ notes, ...rest }) => ({ ...rest, privateNote: notes ? "On file" : "" }))}
        />
        <button className="primary" onClick={() => open("new")}>
          + Manual order
        </button>
      </div>
      <Table
        heads={["Request", "Customer", "Stage", "Payment", "Value", "Received"]}
        rows={orders.map((o) => [
          <button key={o.id} onClick={() => open(o)}>
            {o.reference}
          </button>,
          o.customer,
          o.reviewed && o.status === "awaiting_whatsapp" ? "Awaiting confirmation" : stages[o.status],
          payment(o),
          price(o.total),
          date(o.created_at),
        ])}
      />
    </>
  );
}
export function Customers() {
  const { data } = useBoard();
  const [q, search] = useState(""),
    [filter, set] = useState("All"),
    [id, open] = useState("");
  const list = data.customers
    .filter((c) => [c.email, c.full_name, c.phone].join(" ").toLowerCase().includes(q.toLowerCase()))
    .map((c) => {
      const orders = data.orders.filter((o) => o.user_id === c.id);
      return {
        ...c,
        count: orders.length,
        last: orders[0]?.created_at,
        value: orders.filter(confirmed).reduce((t, o) => t + o.total, 0),
      };
    })
    .filter((c) => filter === "All" || (filter === "Has requests" ? c.count : !c.count));
  return (
    <>
      <div className="tools">
        <Field label="Search" value={q} set={search} />
        <Field label="Filter" value={filter} set={set} options={["All", "Has requests", "No requests"]} />
        <Csv name="customers" items={list} />
      </div>
      {id && (
        <section>
          <button onClick={() => open("")}>Close history</button>
          <h2>{data.customers.find((c) => c.id === id)?.email}</h2>
          <Table
            heads={["Request", "Date", "Stage", "Total"]}
            rows={data.orders
              .filter((o) => o.user_id === id)
              .map((o) => [o.reference, date(o.created_at), stages[o.status], price(o.total)])}
          />
        </section>
      )}
      <Table
        heads={["Name", "Email", "Phone", "Joined", "Last request", "Confirmed value", "History"]}
        rows={list.map((c) => [
          c.full_name,
          c.email,
          c.phone,
          date(c.created_at),
          c.last ? date(c.last) : "—",
          price(c.value),
          <button key={c.id} onClick={() => open(c.id)}>
            {c.count} requests
          </button>,
        ])}
      />
    </>
  );
}
