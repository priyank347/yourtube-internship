import Header from "@/components/Header";
import Sidebar from "@/components/Sidebar";
import OtpModal from "@/components/OtpModal";
import { Toaster } from "@/components/ui/sonner";
import "@/styles/globals.css";
import type { AppProps } from "next/app";
import { UserProvider } from "../lib/AuthContext";
export default function App({ Component, pageProps }: AppProps) {
  return (
    <UserProvider>
      <div className="min-h-screen bg-white text-black dark:bg-neutral-950 dark:text-white">
        <title>Your-Tube Clone</title>
        <Header />
        <Toaster />
        <OtpModal />
        <div className="flex">
          <Sidebar />
          <Component {...pageProps} />
        </div>
      </div>
    </UserProvider>
  );
}