export type BillingCycle = "monthly" | "weekly" | "yearly";

export type SubscriptionCategory =
  | "Entertainment"
  | "Utilities"
  | "Fitness"
  | "Other";

export type SubscriptionRecord = {
  subscriptionId: string;
  userId: string;
  name: string;
  amount: number;
  billingCycle: BillingCycle;
  nextBillingDate: string; // YYYY-MM-DD
  category: SubscriptionCategory;
  reminderEnabled: boolean;
  createdAt: string;
};
