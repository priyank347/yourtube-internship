export const PERIODS = { monthly: 30, quarterly: 90, yearly: 365 };

export const PLANS = {
  free: {
    name: "Free", rank: 0,
    price: { monthly: 0, quarterly: 0, yearly: 0 },
    downloadsPerDay: 1, downloadsPerMonth: 10, quality: "480p",
    features: ["Limited premium videos", "480p streaming", "1 download per day (10 per month)", "Limited daily watch time", "Ads shown"],
  },
  bronze: {
    name: "Bronze", rank: 1,
    price: { monthly: 49, quarterly: 129, yearly: 449 },
    downloadsPerDay: 3, downloadsPerMonth: 60, quality: "720p",
    features: ["Premium video access", "720p streaming", "3 downloads per day (60 per month)", "Ad-free viewing"],
  },
  silver: {
    name: "Silver", rank: 2,
    price: { monthly: 99, quarterly: 269, yearly: 899 },
    downloadsPerDay: 5, downloadsPerMonth: 120, quality: "1080p",
    features: ["Unlimited video access", "1080p streaming", "5 downloads per day (120 per month)", "Ad-free viewing", "Priority content access"],
  },
  gold: {
    name: "Gold", rank: 3,
    price: { monthly: 199, quarterly: 549, yearly: 1799 },
    downloadsPerDay: 999, downloadsPerMonth: 9999, quality: "4K",
    features: ["Unlimited video access", "4K and fastest streaming", "Unlimited downloads", "Ad-free viewing", "Exclusive premium courses", "Priority content access"],
  },
};