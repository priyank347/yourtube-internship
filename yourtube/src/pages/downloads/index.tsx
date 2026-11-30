import React, { useEffect, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { useUser } from "@/lib/AuthContext";
import axiosInstance from "@/lib/axiosinstance";

const STATUS: any = {
  completed: { label: "Completed", cls: "text-green-700" },
  started: { label: "In progress", cls: "text-amber-600" },
  interrupted: { label: "Interrupted", cls: "text-red-600" },
  failed: { label: "Failed", cls: "text-red-600" },
};

const size = (b: number) =>
  !b ? "-" : b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.round(b / 1024)} KB`;

export default function DownloadsPage() {
  const { user } = useUser();
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    if (!user) return;
    axiosInstance.get(`/download/me/${user._id}`).then((r) => setData(r.data)).catch(() => { });
  }, [user]);

  if (!user) return <main className="flex-1 p-6">Please sign in to see your downloads.</main>;
  if (!data) return <main className="flex-1 p-6">Loading...</main>;

  return (
    <main className="flex-1 min-w-0 p-4 sm:p-6 space-y-6">
      <h1 className="text-2xl font-semibold">Downloads</h1>

      <div className="border rounded-lg p-4 text-sm space-y-1">
        <p>Current plan: <span className="font-medium capitalize">{data.plan}</span></p>
        <p>
          Remaining today:{" "}
          <span className="font-medium">
            {data.limit >= 999 ? "Unlimited" : `${data.remaining} of ${data.limit}`}
          </span>
        </p>
        <p>
          Remaining this month:{" "}
          <span className="font-medium">
            {data.monthLimit >= 9999 ? "Unlimited" : `${data.monthRemaining} of ${data.monthLimit}`}
          </span>
        </p>
        <p className="text-gray-500">
          Quota resets at {format(new Date(data.resetsAt), "dd MMM yyyy, HH:mm")} (midnight IST).
        </p>
        {data.plan === "free" && (
          <Link href="/subscription" className="text-blue-600 underline">Upgrade for more downloads</Link>
        )}
      </div>

      {data.items.length === 0 ? (
        <p className="text-sm text-gray-500 italic">No downloads yet.</p>
      ) : (
        <div className="space-y-3">
          {data.items.map((d: any) => (
            <div key={d._id} className="border rounded-lg p-3 flex gap-3 flex-col sm:flex-row">
              <div className="w-full sm:w-44 aspect-video bg-gray-100 rounded overflow-hidden shrink-0">
                {d.videoid?.filepath && (
                  <video
                    src={`${process.env.BACKEND_URL}/${d.videoid.filepath}#t=0.5`}
                    preload="metadata"
                    muted
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
              <div className="text-sm space-y-0.5 min-w-0">
                <p className="font-medium break-words">{d.videoid?.videotitle || "Video removed"}</p>
                <p className={STATUS[d.status]?.cls}>{STATUS[d.status]?.label || d.status}</p>
                <p className="text-gray-500">
                  {format(new Date(d.createdAt), "dd MMM yyyy, HH:mm")} • {size(d.filesize)}
                </p>
                <p className="text-gray-500">
                  Plan used: <span className="capitalize">{d.plan}</span>
                  {!d.counted && " • did not use quota"}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}