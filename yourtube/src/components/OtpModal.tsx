import React, { useState } from "react";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { useUser } from "@/lib/AuthContext";

export default function OtpModal() {
  const { otpPending, verifyOtp, resendOtp, cancelOtp } = useUser();
  const [code, setCode] = useState("");
  const [trust, setTrust] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!otpPending) return null;

  const submit = async () => {
    setBusy(true);
    setError("");
    const r = await verifyOtp(code.trim(), trust);
    if (!r.ok) setError(r.message || "Verification failed");
    else setCode("");
    setBusy(false);
  };

  const resend = async () => {
    const r = await resendOtp();
    if (r.ok) toast.success("A new code was sent to your email");
    else toast.error(r.message);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white text-black rounded-lg p-5 sm:p-6 w-full max-w-sm space-y-4">
        <h2 className="text-lg font-semibold">Verify it's you</h2>
        <p className="text-sm text-gray-600">
          We noticed a sign-in from a new device, browser or location. Enter the
          6-digit code sent to {otpPending.email}.
        </p>
        <Input
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          placeholder="6-digit code"
          inputMode="numeric"
          maxLength={6}
        />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={trust}
            onChange={(e) => setTrust(e.target.checked)}
          />
          Trust this device for 30 days
        </label>
        <div className="flex flex-wrap gap-2 justify-between">
          <Button variant="ghost" onClick={cancelOtp}>
            Cancel
          </Button>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={resend}>
              Resend code
            </Button>
            <Button onClick={submit} disabled={code.length !== 6 || busy}>
              Verify
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}