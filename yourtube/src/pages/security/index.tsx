import React, { useEffect, useState } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useUser, getDeviceId } from "@/lib/AuthContext";
import axiosInstance from "@/lib/axiosinstance";

const STATUS: any = {
  success: { label: "Successful login", cls: "text-green-700" },
  otp_required: { label: "OTP requested", cls: "text-amber-600" },
  otp_failed: { label: "Failed OTP attempt", cls: "text-red-600" },
};

export default function SecurityPage() {
  const { user } = useUser();
  const [history, setHistory] = useState<any[]>([]);
  const [devices, setDevices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [current, setCurrent] = useState("");

  const load = async () => {
    if (!user) return;
    try {
      const res = await axiosInstance.get(`/user/security/${user._id}`);
      setHistory(res.data.history);
      setDevices(res.data.devices);
    } catch (e) {
      toast.error("Could not load security details");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setCurrent(getDeviceId());
  }, []);

  useEffect(() => {
    if (user) load();
    else setLoading(false);
  }, [user]);

  const remove = async (did: string) => {
    try {
      await axiosInstance.delete(`/user/trusted/${user._id}/${did}`);
      toast.success("Device removed. OTP will be required on it next time.");
      await load();
    } catch (e) {
      toast.error("Could not remove device");
    }
  };

  if (!user) return <main className="flex-1 p-6">Please sign in to view account security.</main>;
  if (loading) return <main className="flex-1 p-6">Loading...</main>;

  return (
    <main className="flex-1 min-w-0 p-4 sm:p-6 space-y-8">
      <h1 className="text-2xl font-semibold">Account security</h1>

      <section className="space-y-3">
        <h2 className="text-lg font-medium">Trusted devices</h2>
        {devices.length === 0 ? (
          <p className="text-sm text-gray-500 italic">No trusted devices.</p>
        ) : (
          devices.map((d) => {
            const expired = new Date(d.expiresAt) < new Date();
            return (
              <div key={d._id} className="border rounded-lg p-3 flex flex-wrap items-center gap-2 justify-between">
                <div className="text-sm space-y-0.5 min-w-0">
                  <p className="font-medium">
                    {d.browser} on {d.os} ({d.device})
                    {d.deviceid === current && (
                      <span className="ml-2 text-xs bg-green-100 text-green-800 px-2 py-0.5 rounded-full">
                        This device
                      </span>
                    )}
                  </p>
                  <p className="text-gray-500">
                    IP {d.ip} • last used {d.lastused ? format(new Date(d.lastused), "dd MMM yyyy, HH:mm") : "-"}
                  </p>
                  <p className="text-gray-500">
                    {expired ? "Trust expired" : `Trusted until ${format(new Date(d.expiresAt), "dd MMM yyyy")}`}
                  </p>
                </div>
                <Button variant="secondary" size="sm" onClick={() => remove(d._id)}>
                  Remove
                </Button>
              </div>
            );
          })
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-medium">Login history</h2>
        {history.length === 0 ? (
          <p className="text-sm text-gray-500 italic">No login activity yet.</p>
        ) : (
          history.map((h) => (
            <div key={h._id} className="border rounded-lg p-3 text-sm space-y-0.5">
              <p className={`font-medium ${STATUS[h.status]?.cls || ""}`}>
                {STATUS[h.status]?.label || h.status}
              </p>
              <p className="text-gray-500 break-words">
                {format(new Date(h.createdAt), "dd MMM yyyy, HH:mm")} • {h.browser} on {h.os} ({h.device}) • IP {h.ip}
                {h.city ? ` • ${h.city}, ${h.state}, ${h.country}` : ""}
              </p>
            </div>
          ))
        )}
      </section>
    </main>
  );
}