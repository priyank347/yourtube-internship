import { onAuthStateChanged, signInWithPopup, signOut } from "firebase/auth";
import { useState, useRef, createContext, useEffect, useContext } from "react";
import { toast } from "sonner";
import { provider, auth } from "./firebase";
import axiosInstance from "./axiosinstance";

const UserContext = createContext();

export const getDeviceId = () => {
  try {
    let id = localStorage.getItem("yt-device");
    if (!id) {
      id =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : Date.now() + "-" + Math.random().toString(36).slice(2);
      localStorage.setItem("yt-device", id);
    }
    return id;
  } catch {
    return "unknown-device";
  }
};

export const UserProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [otpPending, setOtpPending] = useState(null);
  const freshSignIn = useRef(false);

  const login = (userdata) => {
    setUser(userdata);
    localStorage.setItem("user", JSON.stringify(userdata));
  };

  const logout = async () => {
    setUser(null);
    setOtpPending(null);
    localStorage.removeItem("user");
    if (typeof document !== "undefined") {
      document.documentElement.classList.remove("dark");
    }
    try {
      await signOut(auth);
    } catch (error) {
      console.error("Error during sign out:", error);
    }
  };

  // sirf popup kholta hai, baaki kaam neeche wala listener karta hai
  const handlegooglesignin = async () => {
    freshSignIn.current = true;
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      freshSignIn.current = false;
      console.error(error);
    }
  };

  const changeTheme = async (theme) => {
    if (!user) return;
    try {
      const res = await axiosInstance.patch(`/user/theme/${user._id}`, { theme });
      login(res.data);
    } catch (e) {
      console.error(e);
    }
  };

  const verifyOtp = async (code, trust) => {
    if (!otpPending) return { ok: false, message: "No verification pending" };
    try {
      const res = await axiosInstance.post("/user/verify-otp", {
        userid: otpPending.userid,
        code,
        trust,
        deviceid: getDeviceId(),
      });
      setOtpPending(null);
      login(res.data.result);
      return { ok: true };
    } catch (e) {
      return { ok: false, message: e?.response?.data?.message || "Verification failed" };
    }
  };

  const resendOtp = async () => {
    if (!otpPending) return { ok: false, message: "No verification pending" };
    try {
      await axiosInstance.post("/user/resend-otp", {
        userid: otpPending.userid,
        deviceid: getDeviceId(),
      });
      return { ok: true };
    } catch (e) {
      return { ok: false, message: e?.response?.data?.message || "Could not resend code" };
    }
  };

  // theme apply karna
  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.classList.toggle("dark", user?.theme === "dark");
  }, [user?.theme]);

  useEffect(() => {
    const unsubcribe = onAuthStateChanged(auth, async (firebaseuser) => {
      if (firebaseuser) {
        const record = freshSignIn.current;
        freshSignIn.current = false;
        try {
          const response = await axiosInstance.post("/user/login", {
            email: firebaseuser.email,
            name: firebaseuser.displayName,
            image: firebaseuser.photoURL || "https://github.com/shadcn.png",
            record,
            deviceid: getDeviceId(),
          });
          if (response.data.otpRequired) {
            setOtpPending({ userid: response.data.userid, email: response.data.email });
          } else {
            login(response.data.result);
          }
        } catch (error) {
          console.error(error);
          toast.error(error?.response?.data?.message || "Sign in failed");
          logout();
        }
      }
    });
    return () => unsubcribe();
  }, []);

  return (
    <UserContext.Provider
      value={{
        user, login, logout, handlegooglesignin, changeTheme,
        otpPending, verifyOtp, resendOtp, cancelOtp: logout,
      }}
    >
      {children}
    </UserContext.Provider>
  );
};

export const useUser = () => useContext(UserContext);