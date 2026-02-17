"use client";

import type { ReactNode } from "react";
import { RestaurantProvider } from "@/lib/context/RestaurantContext";

export default function AdminRestaurantProvider({
  children,
}: {
  children: ReactNode;
}) {
  return <RestaurantProvider>{children}</RestaurantProvider>;
}
