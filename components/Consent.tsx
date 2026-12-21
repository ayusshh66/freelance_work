"use client";
import { useState } from "react";
import { useSite } from "./Site";
export function Consent() {
  const { managed } = useSite();
  const [choice, set] = useState("");
  if (!managed) return null;
  function choose(value: string) {
    try {
      localStorage.setItem("jb-counts", value);
      set(value === "yes" ? "Enabled" : "Disabled");
    } catch {
      set("Storage unavailable");
    }
  }
  return (
    <details style={{ maxWidth: 300 }}>
      <summary style={{ cursor: "pointer" }}>Privacy choices</summary>
      <p>
        Allow anonymous counts of product views, bag additions and checkout clicks? Off by default. Change
        this preference at any time.
      </p>
      <button onClick={() => choose("yes")}>Allow counts</button> ·{" "}
      <button onClick={() => choose("no")}>Decline</button>
      <p role="status">{choice}</p>
    </details>
  );
}
