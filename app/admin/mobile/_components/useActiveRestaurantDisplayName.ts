"use client";

import { useEffect, useMemo, useState } from "react";

import { useRestaurantStore } from "@/lib/store";
import {
  resolveRestaurantDisplayName,
  safeStr,
} from "@/components/assistant-widget/restaurant";

const DEFAULT_RESTAURANT_DISPLAY_NAME = "ristorante attivo";

export function useActiveRestaurantDisplayName(
  fallback = DEFAULT_RESTAURANT_DISPLAY_NAME,
) {


  const storeName = useRestaurantStore((state: any) =>
    safeStr(
      state?.restaurantName ||
        state?.restaurant_name ||
        state?.restaurantDisplayName ||
        state?.selectedRestaurantName ||
        state?.selectedRestaurant?.name ||
        state?.selectedRestaurant?.restaurantName ||
        state?.selectedRestaurant?.restaurant_name ||
        state?.selectedRestaurant?.display_name ||
        state?.selectedRestaurant?.displayName ||
        state?.restaurant?.name ||
        state?.restaurant?.restaurantName ||
        state?.restaurant?.restaurant_name ||
        state?.restaurant?.display_name ||
        state?.restaurant?.displayName ||
        state?.currentRestaurant?.name ||
        state?.currentRestaurant?.restaurantName ||
        state?.currentRestaurant?.restaurant_name ||
        state?.currentRestaurant?.display_name ||
        state?.currentRestaurant?.displayName ||
        state?.activeRestaurant?.name ||
        state?.activeRestaurant?.restaurantName ||
        state?.activeRestaurant?.display_name ||
        state?.activeRestaurant?.displayName ||
        state?.tenant?.restaurant_name ||
        state?.tenant?.restaurantName ||
        state?.tenant?.display_name ||
        state?.tenant?.displayName ||
        state?.tenant?.name ||
        "",
    ),
  );

  const storeSlug = useRestaurantStore((state: any) =>
    safeStr(
      state?.restaurantSlug ||
        state?.restaurant_slug ||
        state?.selectedRestaurantSlug ||
        state?.selectedRestaurant?.slug ||
        state?.selectedRestaurant?.restaurantSlug ||
        state?.restaurant?.slug ||
        state?.restaurant?.restaurantSlug ||
        state?.currentRestaurant?.slug ||
        state?.currentRestaurant?.restaurantSlug ||
        state?.activeRestaurant?.slug ||
        state?.activeRestaurant?.restaurantSlug ||
        state?.tenant?.restaurant_slug ||
        state?.tenant?.restaurantSlug ||
        state?.tenant?.slug ||
        "",
    ),
  );

  const resolvedName = useMemo(() => {
    return (
      resolveRestaurantDisplayName({
        storeName,
        storeSlug,
      }) ||
      safeStr(fallback, DEFAULT_RESTAURANT_DISPLAY_NAME) ||
      DEFAULT_RESTAURANT_DISPLAY_NAME
    );
  }, [fallback, storeName, storeSlug]);

  const [displayName, setDisplayName] = useState(
    safeStr(fallback, DEFAULT_RESTAURANT_DISPLAY_NAME),
  );

  useEffect(() => {
    setDisplayName(resolvedName);
  }, [resolvedName]);

  return displayName;
}