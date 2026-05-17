export const dynamic = "force-dynamic";

import PublicMenuClient from "@/app/m/[token]/PublicMenuClient";

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  return <PublicMenuClient restaurantSlug={slug} />;
}
