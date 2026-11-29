import React, { useEffect, useState } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useUser } from "@/lib/AuthContext";
import axiosInstance from "@/lib/axiosinstance";

const loadRazorpay = () =>
  new Promise<boolean>((resolve) => {
    if ((window as any).Razorpay) return resolve(true);
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function SubscriptionPage() {
  const { user } = useUser();
  const [plans, setPlans] = useState<any>(null);
  const [periods, setPeriods] = useState<any>({});
  const [period, setPeriod] = useState("monthly");
  const [mine, setMine] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  const refresh = async () => {
    if (!user) return;
    const [m, h] = await Promise.all([
      axiosInstance.get(`/subscription/me/${user._id}`),
      axiosInstance.get(`/subscription/history/${user._id}`),
    ]);
    setMine(m.data);
    setHistory(h.data);
  };

  useEffect(() => {
    axiosInstance.get("/subscription/plans").then((r) => {
      setPlans(r.data.plans);
      setPeriods(r.data.periods);
    });
  }, []);

  useEffect(() => {
    if (user) refresh().catch(() => toast.error("Could not load subscription"));
  }, [user]);

  // network toot jaye to verify 3 baar try hota hai
  const verify = async (resp: any, orderId: string) => {
    for (let i = 0; i < 3; i++) {
      try {
        const r = await axiosInstance.post("/subscription/verify", {
          userid: user._id,
          orderId,
          paymentId: resp.razorpay_payment_id,
          signature: resp.razorpay_signature,
        });
        toast.success(
          r.data.emailSent === false
            ? "Plan activated. Invoice email could not be sent."
            : "Payment successful. Invoice sent to your email."
        );
        await refresh();
        return;
      } catch (e: any) {
        if (e?.response?.status === 400) {
          toast.error(e.response.data.message);
          return;
        }
        await sleep(1500);
      }
    }
    toast.error("Network problem while confirming. Refresh this page; your plan will update if the payment succeeded.");
  };

  const buy = async (plan: string) => {
    if (!user) return toast.error("Please sign in first");
    setBusy(plan);
    const ok = await loadRazorpay();
    if (!ok) {
      toast.error("Could not load the payment gateway. Check your connection.");
      setBusy(null);
      return;
    }
    try {
      const { data } = await axiosInstance.post("/subscription/order", {
        userid: user._id, plan, period,
      });
      const Razorpay = (window as any).Razorpay;
      const rzp = new Razorpay({
        key: data.keyId,
        amount: data.amount,
        currency: data.currency,
        name: "YourTube",
        description: `${plans[plan].name} plan (${period})`,
        order_id: data.orderId,
        prefill: { name: user.name, email: user.email },
        theme: { color: "#dc2626" },
        handler: (resp: any) => verify(resp, data.orderId),
        modal: {
          ondismiss: async () => {
            await axiosInstance.post("/subscription/failed", {
              userid: user._id, orderId: data.orderId, cancelled: true,
            }).catch(() => {});
            toast.info("Payment cancelled");
            await refresh().catch(() => {});
            setBusy(null);
          },
        },
      });
      rzp.on("payment.failed", async (r: any) => {
        await axiosInstance.post("/subscription/failed", {
          userid: user._id, orderId: data.orderId,
          reason: r?.error?.description || "Payment failed",
        }).catch(() => {});
        toast.error(r?.error?.description || "Payment failed. You can try again.");
      });
      rzp.open();
    } catch (e: any) {
      toast.error(e?.response?.data?.message || "Could not start the payment");
      setBusy(null);
    }
  };

  const cancel = async () => {
    if (!confirm("Cancel renewal? You keep access until the plan expires.")) return;
    try {
      await axiosInstance.post("/subscription/cancel", { userid: user._id });
      toast.success("Renewal cancelled. Access continues until expiry.");
      await refresh();
    } catch (e: any) {
      toast.error(e?.response?.data?.message || "Could not cancel");
    }
  };

  if (!user) return <main className="flex-1 p-6">Please sign in to manage your subscription.</main>;
  if (!plans || !mine) return <main className="flex-1 p-6">Loading...</main>;

  const rank = (p: string) => plans[p].rank;
  const label = (p: string) => {
    if (mine.plan === p) return "Renew";
    return rank(p) > rank(mine.plan) ? "Upgrade" : "Downgrade";
  };

  return (
    <main className="flex-1 min-w-0 p-4 sm:p-6 space-y-8">
      <h1 className="text-2xl font-semibold">Subscription</h1>

      <section className="border rounded-lg p-4 space-y-2">
        <h2 className="text-lg font-medium">Your plan: {plans[mine.plan].name}</h2>
        {mine.plan === "free" ? (
          <p className="text-sm text-gray-600">
            You are on the Free plan. {mine.status === "expired" ? "Your previous plan has expired." : ""}
          </p>
        ) : (
          <div className="text-sm text-gray-600 space-y-1">
            <p>Billing period: {mine.period}</p>
            <p>Started: {format(new Date(mine.startDate), "dd MMM yyyy")}</p>
            <p>Valid until: {format(new Date(mine.expiryDate), "dd MMM yyyy")} ({mine.daysLeft} days left)</p>
            <p>
              {mine.autorenew
                ? `Next renewal: ${format(new Date(mine.nextRenewal), "dd MMM yyyy")}`
                : "Renewal is off. The plan will move to Free after expiry."}
            </p>
            {mine.autorenew && (
              <Button variant="secondary" size="sm" onClick={cancel}>Cancel subscription</Button>
            )}
          </div>
        )}
        <ul className="text-sm list-disc pl-5">
          {mine.features.map((f: string) => <li key={f}>{f}</li>)}
        </ul>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-medium mr-2">Compare plans</h2>
          {Object.keys(periods).map((p) => (
            <Button key={p} size="sm" variant={period === p ? "default" : "secondary"} onClick={() => setPeriod(p)}>
              {p[0].toUpperCase() + p.slice(1)}
            </Button>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {Object.keys(plans).map((key) => {
            const p = plans[key];
            const current = mine.plan === key;
            return (
              <div key={key} className={`border rounded-lg p-4 flex flex-col gap-3 ${current ? "border-red-500" : ""}`}>
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold">{p.name}</h3>
                  {current && <span className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full">Current</span>}
                </div>
                <p className="text-2xl font-semibold">
                  {p.price[period] === 0 ? "Free" : `Rs ${p.price[period]}`}
                  {p.price[period] > 0 && <span className="text-sm font-normal text-gray-500"> / {period}</span>}
                </p>
                <ul className="text-sm space-y-1 flex-1 list-disc pl-5">
                  {p.features.map((f: string) => <li key={f}>{f}</li>)}
                </ul>
                {key !== "free" && (
                  <Button onClick={() => buy(key)} disabled={busy === key}>
                    {busy === key ? "Processing..." : label(key)}
                  </Button>
                )}
              </div>
            );
          })}
        </div>
        <p className="text-xs text-gray-500">Test mode: no real money is charged.</p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-medium">Billing history</h2>
        {history.length === 0 ? (
          <p className="text-sm text-gray-500 italic">No payments yet.</p>
        ) : (
          history.map((h) => (
            <div key={h._id} className="border rounded-lg p-3 text-sm space-y-0.5">
              <p className="font-medium">
                {plans[h.plan]?.name} ({h.period}) - Rs {h.amount} -{" "}
                <span className={h.status === "paid" ? "text-green-700" : "text-red-600"}>{h.status}</span>
              </p>
              <p className="text-gray-500 break-words">
                {format(new Date(h.createdAt), "dd MMM yyyy, HH:mm")}
                {h.invoice ? ` • ${h.invoice}` : ""}
                {h.paymentid ? ` • Payment ${h.paymentid}` : ""}
                {h.failreason ? ` • ${h.failreason}` : ""}
              </p>
            </div>
          ))
        )}
      </section>
    </main>
  );
}