import React, { useState } from "react";
import { useRouter } from "next/router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useUser } from "@/lib/AuthContext";

const newRoomId = () => {
  const c = "abcdefghjkmnpqrstuvwxyz23456789";
  let s = "";
  for (let i = 0; i < 10; i++) s += c[Math.floor(Math.random() * c.length)];
  return s;
};

export default function CallLobby() {
  const { user } = useUser();
  const router = useRouter();
  const [code, setCode] = useState("");

  if (!user) return <main className="flex-1 p-6">Please sign in to start or join a video call.</main>;

  const join = () => {
    const id = code.trim().split("/").filter(Boolean).pop() || "";
    if (!/^[\w-]{4,40}$/.test(id)) return toast.error("Enter a valid meeting link or room ID");
    router.push(`/call/${id}`);
  };

  return (
    <main className="flex-1 min-w-0 p-4 sm:p-6 max-w-xl space-y-6">
      <h1 className="text-2xl font-semibold">Video call</h1>
      <div className="border rounded-lg p-4 space-y-3">
        <p className="text-sm text-gray-600">Start a new meeting and share the link. You become the host.</p>
        <Button onClick={() => router.push(`/call/${newRoomId()}`)}>New meeting</Button>
      </div>
      <div className="border rounded-lg p-4 space-y-3">
        <p className="text-sm text-gray-600">Join with a meeting link or room ID.</p>
        <div className="flex gap-2">
          <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Meeting link or room ID" />
          <Button variant="secondary" onClick={join}>Join</Button>
        </div>
      </div>
    </main>
  );
}