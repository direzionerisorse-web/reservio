import { headers } from "next/headers";
import { redirect } from "next/navigation";

import MarketingHomePage from "@/components/marketing/MarketingHomePage";
import { getRequestHost, isAppHost } from "@/lib/server/host";

export const dynamic = "force-dynamic";

export default async function Page() {
  const requestHeaders = await headers();
  const host = getRequestHost(requestHeaders);

  if (isAppHost(host)) {
    redirect("/login");
  }

  return <MarketingHomePage />;
}
