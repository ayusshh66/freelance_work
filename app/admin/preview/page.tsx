import { redirect } from "next/navigation";
import { identity } from "@/lib/server/auth";
import { readSite } from "@/lib/server/site";
import { Shell } from "@/components/Site";
import Home from "@/app/page";
export default async function Preview() {
  const value = await identity()
    .then(readSite)
    .catch(() => null);

  if (!value) redirect("/admin/login");
  return (
    <Shell preview value={value}>
      <Home />
    </Shell>
  );
}
