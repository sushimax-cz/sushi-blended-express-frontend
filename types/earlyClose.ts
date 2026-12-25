import type { RestaurantId } from "@/lib/restaurants";

export type EarlyClose = {
    date: string;
    closeTime: string;
};

export type PublicEarlyClose = EarlyClose & {
    restaurantId: RestaurantId;
};

export type EarlyCloseRequest = EarlyClose & {
    confirmationToken?: string;
};

export type EarlyCloseConfirmation = {
    replace?: EarlyClose;
    move?: { from: string; to: string };
    orders?: EarlyClose & { times: string[] };
};

export type ConfirmDialogContent = {
    text: string;
    confirmLabel: string;
    cancelLabel: string;
};
