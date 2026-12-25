import { queryOptions } from "@tanstack/react-query";
import axios from "axios";

import { isValidDateFormat, isValidSlotFormat } from "@/lib/deliveryTime";
import { isRestaurantId } from "@/lib/restaurants";
import type { PublicEarlyClose } from "@/types/earlyClose";

const earlyClosesClient = axios.create({
    baseURL: process.env.NEXT_PUBLIC_API_URL,
});

function isPublicEarlyClose(value: unknown): value is PublicEarlyClose {
    if (typeof value !== "object" || value === null) return false;

    const { restaurantId, date, closeTime } = value as Record<string, unknown>;

    return (
        isRestaurantId(restaurantId) &&
        typeof date === "string" &&
        isValidDateFormat(date) &&
        typeof closeTime === "string" &&
        isValidSlotFormat(closeTime)
    );
}

export const getPublicEarlyCloses = async (): Promise<PublicEarlyClose[]> => {
    const { data } = await earlyClosesClient.get<unknown>(
        "/api/restaurants/early-closes"
    );

    if (!Array.isArray(data) || !data.every(isPublicEarlyClose)) {
        throw new Error("Invalid early closes response");
    }

    return data;
};

export const earlyClosesQuery = queryOptions({
    queryKey: ["early-closes"],
    queryFn: getPublicEarlyCloses,
    refetchInterval: 60_000,
});
