// app/admin/realtime/page.tsx
import { redirect } from "next/navigation";

export default function RealtimeLegacyRedirectPage() {
  redirect("/admin/cockpit-live");
}