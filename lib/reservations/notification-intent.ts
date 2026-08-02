import type { NotificationMethod } from "@/lib/services/notification.service";

export type ProviderNotificationIntent = {
  requested: boolean;
  method: NotificationMethod | null;
};

export function resolveProviderNotificationIntent(args: {
  notificationMethod?: NotificationMethod;
  sendWhatsApp?: boolean;
  forceResendWhatsApp?: boolean;
}): ProviderNotificationIntent {
  if (args.notificationMethod) {
    return { requested: true, method: args.notificationMethod };
  }

  if (args.sendWhatsApp || args.forceResendWhatsApp) {
    return { requested: true, method: "whatsapp" };
  }

  return { requested: false, method: null };
}
