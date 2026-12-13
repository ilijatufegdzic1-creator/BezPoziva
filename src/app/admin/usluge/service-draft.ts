import { type Currency, type Service, parsePrice } from "@/lib/booking";

export type ServiceDraft = {
  name: string;
  duration: string;
  amount: string;
  currency: Currency;
  category: string;
  details: string;
};

export const emptyServiceDraft = (): ServiceDraft => ({
  name: "",
  duration: "",
  amount: "",
  currency: "RSD",
  category: "",
  details: "",
});

export const draftFromService = (item: Service): ServiceDraft => ({
  name: item.name,
  duration: String(item.duration),
  ...parsePrice(item.price),
  category: item.category,
  details: item.details,
});
