import React, { useEffect, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useUser } from "@/lib/AuthContext";
import axiosInstance from "@/lib/axiosinstance";

const REASON_LABEL: any = {
  spam: "Spam",
  harassment: "Harassment",
  offensive: "Offensive content",
};

export default function AdminPage() {
  const { user } = useUser();
  const [tab, setTab] = useState<"reports" | "logs">("reports");
  const [reports, setReports] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [denied, setDenied] = useState(false);

  const headers = { "x-user-id": user?._id };

  const load = async () => {
    if (!user) return;
    try {
      const [r, l] = await Promise.all([
        axiosInstance.get("/comment/admin/reports", { headers }),
        axiosInstance.get("/comment/admin/logs", { headers }),
      ]);
      setReports(r.data);
      setLogs(l.data);
      setDenied(false);
    } catch (error: any) {
      if ([401, 403].includes(error?.response?.status)) setDenied(true);
      else toast.error(error?.response?.data?.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) load();
    else setLoading(false);
  }, [user]);

  const resolve = async (id: string, action: "dismiss" | "remove") => {
    try {
      await axiosInstance.post(
        `/comment/admin/resolve/${id}`,
        { action, note: notes[id] || "" },
        { headers }
      );
      toast.success(
        action === "remove" ? "Comment removed" : "Reports dismissed"
      );
      await load();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Something went wrong");
    }
  };

  if (!user) {
    return <main className="flex-1 p-6">Please sign in to continue.</main>;
  }
  if (loading) return <main className="flex-1 p-6">Loading...</main>;
  if (denied) {
    return (
      <main className="flex-1 p-6">
        <h1 className="text-xl font-semibold mb-2">Access denied</h1>
        <p className="text-gray-600">Admin access is required for this page.</p>
      </main>
    );
  }

  return (
    <main className="flex-1 p-4 sm:p-6 space-y-6 min-w-0">
      <h1 className="text-2xl font-semibold">Comment Moderation</h1>

      <div className="flex gap-2">
        <Button
          variant={tab === "reports" ? "default" : "secondary"}
          onClick={() => setTab("reports")}
        >
          Reported comments ({reports.length})
        </Button>
        <Button
          variant={tab === "logs" ? "default" : "secondary"}
          onClick={() => setTab("logs")}
        >
          Moderation logs ({logs.length})
        </Button>
      </div>

      {tab === "reports" && (
        <div className="space-y-4">
          {reports.length === 0 ? (
            <p className="text-sm text-gray-500 italic">
              No comments are waiting for review.
            </p>
          ) : (
            reports.map((item) => (
              <div key={item.comment._id} className="border rounded-lg p-4 space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-medium">{item.comment.usercommented}</span>
                  <span className="text-gray-500">
                    {formatDistanceToNow(new Date(item.comment.commentedon))} ago
                  </span>
                  <span className="ml-auto text-red-600 font-medium">
                    {item.reportcount} report{item.reportcount > 1 ? "s" : ""}
                  </span>
                </div>
                <p className="text-sm break-words bg-gray-50 rounded p-3">
                  {item.comment.commentbody}
                </p>
                <div className="flex flex-wrap gap-2 text-xs">
                  {Object.entries(item.reasons).map(([k, v]: any) => (
                    <span key={k} className="px-2 py-1 rounded-full bg-gray-100">
                      {REASON_LABEL[k] || k}: {v}
                    </span>
                  ))}
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Input
                    placeholder="Moderator note (optional)"
                    value={notes[item.comment._id] || ""}
                    onChange={(e) =>
                      setNotes({ ...notes, [item.comment._id]: e.target.value })
                    }
                  />
                  <Button
                    variant="secondary"
                    onClick={() => resolve(item.comment._id, "dismiss")}
                  >
                    Dismiss
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() => resolve(item.comment._id, "remove")}
                  >
                    Remove comment
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "logs" && (
        <div className="space-y-3">
          {logs.length === 0 ? (
            <p className="text-sm text-gray-500 italic">No moderation actions yet.</p>
          ) : (
            logs.map((l) => (
              <div key={l._id} className="border rounded-lg p-3 text-sm space-y-1">
                <div className="flex flex-wrap gap-2">
                  <span
                    className={`font-medium ${
                      l.action === "remove" ? "text-red-600" : "text-green-700"
                    }`}
                  >
                    {l.action === "remove" ? "Removed" : "Dismissed"}
                  </span>
                  <span className="text-gray-500">
                    by {l.adminemail} • {formatDistanceToNow(new Date(l.createdAt))} ago
                  </span>
                </div>
                <p className="break-words text-gray-700">
                  Original comment: {l.originalbody}
                </p>
                <p className="text-gray-500">
                  Reports resolved: {l.reportsresolved}
                  {l.note ? ` • Note: ${l.note}` : ""}
                </p>
              </div>
            ))
          )}
        </div>
      )}
    </main>
  );
}