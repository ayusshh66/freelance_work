import { useState, type ReactNode } from "react";
import { csvCell } from "@/lib/store";
import { useBoard } from "./client";
export function Field({
  label,
  value,
  set,
  type = "text",
  options,
  min,
  max,
  required = false,
}: {
  label: string;
  value: string | number | null;
  set: (s: string) => void;
  type?: string;
  options?: string[];
  min?: number;
  max?: number;
  required?: boolean;
}) {
  const props = {
    value: value ?? "",
    onChange: (e: { target: { value: string } }) => set(e.target.value),
    required,
  };
  return (
    <label>
      {label}
      {options ? (
        <select {...props}>
          {options.map((o) => (
            <option key={o} value={o}>
              {o || "None"}
            </option>
          ))}
        </select>
      ) : type === "area" ? (
        <textarea rows={4} {...props} />
      ) : (
        <input {...props} type={type} min={min} max={max} step={type === "number" ? "any" : undefined} />
      )}
    </label>
  );
}
export function Tick({ label, value, set }: { label: string; value: boolean; set: (x: boolean) => void }) {
  return (
    <label className="tick">
      <input type="checkbox" checked={value} onChange={(e) => set(e.target.checked)} />
      {label}
    </label>
  );
}
export function Table({ heads, rows }: { heads: string[]; rows: ReactNode[][] }) {
  const [offset, offsetTo] = useState(0),
    step = 12;
  const page = Math.min(offset, Math.max(0, Math.ceil(rows.length / step) - 1));
  if (!rows.length) return <p className="empty">No records to display.</p>;
  return (
    <>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {heads.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(page * step, page * step + step).map((row, i) => (
              <tr key={i}>
                {row.map((v, j) => (
                  <td key={j} data-label={heads[j]}>
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > step && (
        <div className="tools">
          <button onClick={() => offsetTo(page - 1)} disabled={!page}>
            Previous
          </button>
          {page + 1} / {Math.ceil(rows.length / step)}
          <button disabled={(page + 1) * step >= rows.length} onClick={() => offsetTo(page + 1)}>
            Next
          </button>
        </div>
      )}
    </>
  );
}
export function Csv({ items, name }: { items: object[]; name: string }) {
  return (
    <button
      disabled={!items.length}
      onClick={() => {
        const keys = Array.from(new Set(items.flatMap((o) => Object.keys(o))));
        const lines = [
          keys,
          ...items.map((o) => keys.map((k) => (Object.hasOwn(o, k) ? Reflect.get(o, k) : ""))),
        ];
        const a = document.createElement("a");
        a.href = URL.createObjectURL(
          new Blob(["\ufeff" + lines.map((r) => r.map(csvCell).join(",")).join("\r\n")], {
            type: "text/csv;charset=utf-8",
          }),
        );
        a.download = name + ".csv";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      }}
    >
      Export CSV
    </button>
  );
}
export function Upload({
  onFile,
  video = false,
  multiple = false,
}: {
  onFile?: (url: string) => void;
  video?: boolean;
  multiple?: boolean;
}) {
  const { refresh, notify } = useBoard();
  const [progress, set] = useState("");
  async function upload(files: FileList) {
    if (progress) return;
    try {
      for (const f of Array.from(files).slice(0, multiple ? 20 : 1)) {
        if (f.size > 20971520) throw Error("File exceeds 20 MB.");
        set("Starting…");
        const result = await new Promise<string>((resolve, reject) => {
          const x = new XMLHttpRequest();
          x.open("POST", "/api/admin?op=upload");
          x.setRequestHeader("Content-Type", "application/octet-stream");
          x.setRequestHeader("x-name", encodeURIComponent(f.name));
          x.upload.onprogress = (e) => set(Math.round((e.loaded / f.size) * 100) + "%");
          x.responseType = "json";
          x.onload = () =>
            x.response?.url
              ? resolve(x.response.url)
              : reject(Error(x.response?.error || "Upload unsuccessful. Check host size limits."));
          x.onerror = () => reject(Error("Upload failed."));
          x.send(f);
        });
        onFile?.(result);
      }
      await refresh();
      notify("Media uploaded.");
    } catch (e) {
      notify(String(e));
    } finally {
      set("");
    }
  }
  return (
    <label
      className="drop"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        void upload(e.dataTransfer.files);
      }}
    >
      {progress || "Drop files here or browse"}
      <input
        type="file"
        disabled={!!progress}
        multiple={multiple}
        accept={!onFile ? "image/*,video/*" : video ? "video/mp4,video/webm" : "image/*"}
        onChange={(e) => {
          if (e.target.files) void upload(e.target.files);
          e.target.value = "";
        }}
      />
    </label>
  );
}
export function Pick({
  label,
  value,
  set,
  video = false,
}: {
  label: string;
  value: string;
  set: (s: string) => void;
  video?: boolean;
}) {
  const { data } = useBoard();
  return (
    <div>
      <label>
        {label}
        <select value={value} onChange={(e) => set(e.target.value)}>
          <option value="">None</option>
          {value && !data.media.some((m) => m.url === value) && <option value={value}>Current asset</option>}
          {data.media
            .filter((m) => m.mime.startsWith(video ? "video" : "image"))
            .map((m) => (
              <option key={m.url} value={m.url}>
                {m.label}
              </option>
            ))}
        </select>
      </label>
      <Upload onFile={set} video={video} />
    </div>
  );
}
export const num = (s: string) => (s === "" ? null : Number(s));
export function move<T>(arr: T[], index: number, by: number) {
  const copy = [...arr];
  copy.splice(index + by, 0, ...copy.splice(index, 1));
  return copy;
}
