export const dynamic = 'force-dynamic'

import { use } from 'react'
import PublicRestaurantClient from './PublicRestaurantClient'

export default function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params)
  return <PublicRestaurantClient slug={slug} />
}
