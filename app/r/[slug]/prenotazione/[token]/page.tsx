// app/r/[slug]/prenotazione/[token]/page.tsx

import PublicManageReservationClient from "./PublicManageReservationClient";

export const dynamic = "force-dynamic";

export default async function PublicManageReservationPage({
  params,
}: {
  params: Promise<{ slug: string; token: string }>;
}) {
  const { slug, token } = await params;

  return <PublicManageReservationClient slug={slug} token={token} />;
}