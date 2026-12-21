import { redirect } from "next/navigation";
import { identity, authorize } from "@/lib/server/auth";
import { Dashboard } from "./Dashboard";
export default async function Admin() {
  try {
    const user = await identity();
    await authorize(user);
  } catch {
    redirect("/admin/login");
  }
  return <Dashboard />;
}
