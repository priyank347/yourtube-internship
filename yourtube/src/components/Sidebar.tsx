import {
  Home,
  Compass,
  PlaySquare,
  Clock,
  ThumbsUp,
  History,
  User,
  Download,
  CreditCard,
  Video,
  ShieldCheck,
  X,
} from "lucide-react";
import Link from "next/link";
import React, { useState } from "react";
import { Button } from "./ui/button";
import Channeldialogue from "./channeldialogue";
import { useUser } from "@/lib/AuthContext";

const Sidebar = ({ mobileOpen, onClose, collapsed }: any) => {
  const { user } = useUser();
  const [isdialogeopen, setisdialogeopen] = useState(false);

  const item = (href: string, Icon: any, label: string) => (
    <Link href={href} onClick={onClose}>
      <Button variant="ghost" className="w-full justify-start">
        <Icon className="w-5 h-5 mr-3" />
        {label}
      </Button>
    </Link>
  );

  const nav = (
    <nav className="space-y-1">
      {item("/", Home, "Home")}
      {item("/explore", Compass, "Explore")}
      {item("/subscriptions", PlaySquare, "Subscriptions")}
      {user && (
        <div className="border-t pt-2 mt-2 space-y-1">
          {item("/history", History, "History")}
          {item("/liked", ThumbsUp, "Liked videos")}
          {item("/watch-later", Clock, "Watch later")}
          {item("/downloads", Download, "Downloads")}
          {item("/subscription", CreditCard, "Subscription")}
          {item("/call", Video, "Video call")}
          {item("/security", ShieldCheck, "Account security")}
          {user?.channelname ? (
            item(`/channel/${user._id}`, User, "Your channel")
          ) : (
            <div className="px-2 py-1.5">
              <Button
                variant="secondary"
                size="sm"
                className="w-full"
                onClick={() => setisdialogeopen(true)}
              >
                Create Channel
              </Button>
            </div>
          )}
        </div>
      )}
    </nav>
  );

  return (
    <>
      {/* desktop / tablet */}
      <aside
        className={`${
          collapsed ? "hidden" : "hidden md:block"
        } w-64 shrink-0 bg-white border-r min-h-screen p-2`}
      >
        {nav}
      </aside>

      {/* mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={onClose} />
          <aside className="absolute left-0 top-0 h-full w-64 bg-white p-2 overflow-y-auto shadow-lg">
            <div className="flex justify-end mb-1">
              <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close menu">
                <X className="w-5 h-5" />
              </Button>
            </div>
            {nav}
          </aside>
        </div>
      )}

      <Channeldialogue
        isopen={isdialogeopen}
        onclose={() => setisdialogeopen(false)}
        mode="create"
      />
    </>
  );
};

export default Sidebar;