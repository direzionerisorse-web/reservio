// app/r/[slug]/page.tsx
export const dynamic = "force-dynamic";

import PublicRestaurantClient from "./PublicRestaurantClient";

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <PublicRestaurantClient slug={slug} />;
}
