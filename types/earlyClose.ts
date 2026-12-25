import type { RestaurantId } from "@/lib/restaurants";

export type EarlyClose = {
    date: string;
    closeTime: string;
};

export type PublicEarlyClose = EarlyClose & {
    restaurantId: RestaurantId;
};
