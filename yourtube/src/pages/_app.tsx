import React, { useState } from "react";
import Header from "@/components/Header";
import Sidebar from "@/components/Sidebar";
import OtpModal from "@/components/OtpModal";
import { Toaster } from "@/components/ui/sonner";
import "@/styles/globals.css";
import type { AppProps } from "next/app";
import { UserProvider } from "../lib/AuthContext";

export default function App({ Component, pageProps }: AppProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const toggleMenu = () => {
    if (window.innerWidth >= 768) setCollapsed((c) => !c);
    else setMobileOpen((o) => !o);
  };

  return (
    <UserProvider>
      <div className="min-h-screen bg-white text-black dark:bg-neutral-950 dark:text-white">
        <title>Your-Tube Clone</title>
        <Header onMenuClick={toggleMenu} />
        <Toaster />
        <OtpModal />
        <div className="flex">
          <Sidebar
            mobileOpen={mobileOpen}
            collapsed={collapsed}
            onClose={() => setMobileOpen(false)}
          />
          <div className="flex-1 min-w-0">
            <Component {...pageProps} />
          </div>
        </div>
      </div>
    </UserProvider>
  );
}