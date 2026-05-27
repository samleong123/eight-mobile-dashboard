"use client";

import { useEffect, useState, FormEvent } from "react";
import axios from "axios";
import Swal from "sweetalert2";
import withReactContent from "sweetalert2-react-content";

const MySwal = withReactContent(Swal);

// Types based on the API responses from EightAPI.txt
interface AccountDetails {
  lastName: string;
  firstName: string;
  mobileNumber: string;
  plan: string;
  serialNumber: string;
  simType: string;
  email: string;
  contactMobile: string;
  esimStatus: string;
  blockNumber: string;
  unitNumber: string;
  streetName: string;
  postcode: string;
  buildingName: string;
  svcId: string;
}

interface Inclusion {
  inclusionType: string;
  unitsType: string;
  allowance: string;
  remaining: string;
  walletType: string;
  guiMetadata: string | null;
}

interface ServiceDetails {
  currentPlan: {
    startDate: string;
    endDate: string;
    inclusions: Inclusion[];
  };
  acctExpiry: string;
  mainBalance: string;
}

interface UsageRecord {
  type: string;
  eventType: string;
  description: string;
  transactedAt: string;
  amountUsed?: string;
  secondsUsed?: string;
  destNumber?: string;
  cost: string;
  fromPack: string;
  country: string;
}

export default function Home() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [screen, setScreen] = useState<"login" | "otp" | "dashboard">("login");
  const [activeTab, setActiveTab] = useState<"overview" | "usage" | "profile">(
    "overview"
  );
  const [usageCategory, setUsageCategory] = useState<"gprs" | "sms" | "call">(
    "gprs"
  );

  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [token, setToken] = useState<string | null>(null);

  const [accountDetails, setAccountDetails] = useState<AccountDetails | null>(
    null
  );
  const [serviceDetails, setServiceDetails] = useState<ServiceDetails | null>(
    null
  );
  const [usageData, setUsageData] = useState<{ [key: string]: UsageRecord[] }>({
    gprs: [],
    sms: [],
    call: [],
  });

  const [usagePage, setUsagePage] = useState(1);
  const USAGE_LIMIT = 5;

  const API_BASE =
    process.env.NEXT_PUBLIC_API_BASE?.trim() || "/api/v1";
  
  const HEADERS = {
    accept: "application/json",
    "cache-control": "no-cache",
    "content-type": "application/json",
  };

  useEffect(() => {
    // Theme init
    const savedTheme = localStorage.getItem("theme_mode");
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const isDark = savedTheme === "dark" || (!savedTheme && prefersDark);
    
    setIsDarkMode(isDark);
    if (isDark) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }

    // Auth check
    const savedToken = localStorage.getItem("eight_session_token");
    if (savedToken) {
      setToken(savedToken);
      setIsAuthenticated(true);
      setScreen("dashboard");
      fetchDashboardData(savedToken);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleTheme = () => {
    const newDarkMode = !isDarkMode;
    setIsDarkMode(newDarkMode);
    if (newDarkMode) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("theme_mode", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("theme_mode", "light");
    }
  };

  const getAlertColors = () => {
    return {
      background: document.documentElement.classList.contains("dark")
        ? "#2d2e30"
        : "#ffffff",
      color: document.documentElement.classList.contains("dark")
        ? "#f8fafc"
        : "#1e293b",
    };
  };

  const sanitizeDigits = (value: string, maxLen: number) =>
    value.replace(/\D/g, "").slice(0, maxLen);

  const toTitleCase = (value: string) =>
    value
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean)
      .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
      .join(" ");

  const getDisplayName = () => {
    if (!accountDetails) return "";
    const first = toTitleCase(accountDetails.firstName || "");
    const last = toTitleCase(accountDetails.lastName || "");
    return [first, last].filter(Boolean).join(" ").trim();
  };

  const handleRequestOTP = async () => {
    const cleanPhone = sanitizeDigits(phone, 8);
    setPhone(cleanPhone);
    if (cleanPhone.length !== 8) {
      MySwal.fire({
        icon: "error",
        title: "Invalid mobile number",
        text: "Enter your 8-digit mobile number.",
        ...getAlertColors(),
      });
      return;
    }

    try {
      await axios.post(
        `${API_BASE}/login`,
        { username: cleanPhone },
        { headers: HEADERS }
      );
      MySwal.fire({
        icon: "success",
        title: "Verification code sent",
        ...getAlertColors(),
        confirmButtonColor: "#1a73e8",
        toast: true,
        position: "bottom-start",
        showConfirmButton: false,
        timer: 3000,
      });
      setScreen("otp");
    } catch (error: any) {
      console.error(error);
      MySwal.fire({
        icon: "error",
        title: "Failed to request OTP",
        text: error.response?.data?.message || error.message,
        ...getAlertColors(),
      });
    }
  };

  const handleRequestOTPSubmit = (e: FormEvent) => {
    e.preventDefault();
    void handleRequestOTP();
  };

  const handleVerifyOTP = async () => {
    const cleanPhone = sanitizeDigits(phone, 8);
    const cleanOtp = sanitizeDigits(otp, 6);
    setPhone(cleanPhone);
    setOtp(cleanOtp);

    if (cleanPhone.length !== 8) {
      MySwal.fire({
        icon: "error",
        title: "Invalid mobile number",
        text: "Enter your 8-digit mobile number.",
        ...getAlertColors(),
      });
      return;
    }

    if (cleanOtp.length !== 6) {
      MySwal.fire({
        icon: "error",
        title: "Invalid OTP",
        text: "Enter the 6-digit OTP you received.",
        ...getAlertColors(),
      });
      return;
    }

    try {
      const response = await axios.post(
        `${API_BASE}/login/otp/validate`,
        { username: cleanPhone, token: cleanOtp },
        { headers: HEADERS }
      );
      if (response.data?.code === 0 && response.data?.data?.token) {
        const newToken = response.data.data.token;
        setToken(newToken);
        localStorage.setItem("eight_session_token", newToken);
        setIsAuthenticated(true);

        MySwal.fire({
          icon: "success",
          title: "Signed in successfully",
          ...getAlertColors(),
          confirmButtonColor: "#1a73e8",
          timer: 1500,
          showConfirmButton: false,
        });

        await fetchDashboardData(newToken);
        setScreen("dashboard");
      } else {
        throw new Error(response.data?.message || "Invalid Response");
      }
    } catch (error: any) {
      console.error(error);
      MySwal.fire({
        icon: "error",
        title: "Invalid OTP",
        text: error.response?.data?.message || error.message,
        ...getAlertColors(),
      });
    }
  };

  const handleVerifyOTPSubmit = (e: FormEvent) => {
    e.preventDefault();
    void handleVerifyOTP();
  };

  const fetchDashboardData = async (authToken: string) => {
    try {
      const authHeaders = { ...HEADERS, Authorization: `Bearer ${authToken}` };

      // 1. Get Account Details
      const accRes = await axios.get(`${API_BASE}/service/account/details`, {
        headers: authHeaders,
      });
      const accountData = accRes.data?.data?.[0];
      setAccountDetails(accountData);

      if (accountData?.svcId) {
        // 2. Get Service Details
        const svcRes = await axios.get(
          `${API_BASE}/service/${accountData.svcId}`,
          { headers: authHeaders }
        );
        setServiceDetails(svcRes.data?.data);

        // 3. Fetch Usage Details
        await fetchUsageData(authToken, accountData.svcId);
      }
    } catch (error: any) {
      console.error(error);
      if (error.response?.status === 401) {
          handleLogout();
      }
    }
  };

  const fetchUsageData = async (authToken: string, svcId: string) => {
    try {
      const authHeaders = { ...HEADERS, Authorization: `Bearer ${authToken}` };
      
      // Calculate date range (last 30 days)
      const endDate = new Date().toISOString().split("T")[0];
      const startDateObj = new Date();
      startDateObj.setDate(startDateObj.getDate() - 30);
      const startDate = startDateObj.toISOString().split("T")[0];

      const fetchCategory = async (cat: string) => {
        const res = await axios.get(
          `${API_BASE}/service/${svcId}/history/usage?event=${cat}&startDate=${startDate}&endDate=${endDate}&rows=50&offset=0`,
          { headers: authHeaders }
        );
        return res.data?.data || [];
      };

      const [gprs, sms, call] = await Promise.all([
        fetchCategory("data"),
        fetchCategory("messages"),
        fetchCategory("calls"),
      ]);

      setUsageData({ gprs, sms, call });
    } catch (error) {
      console.error("Failed to fetch usage:", error);
    }
  };


  const handleLogout = () => {
    MySwal.fire({
      title: "Sign out?",
      text: "You can sign back in at any time.",
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#1a73e8",
      cancelButtonColor: "#5f6368",
      confirmButtonText: "Sign out",
      ...getAlertColors(),
    }).then((result) => {
      if (result.isConfirmed) {
        localStorage.removeItem("eight_session_token");
        setIsAuthenticated(false);
        setToken(null);
        setPhone("");
        setOtp("");
        setAccountDetails(null);
        setServiceDetails(null);
        setScreen("login");
      }
    });
  };

  // Helper formatting functions
  const parseGuiMetadata = (meta: string | null, type: string) => {
    if (!meta) {
      return type === "gprs"
        ? "Roaming Data"
        : type === "sms"
        ? "Roaming SMS"
        : "Roaming Minutes";
    }
    const segments = meta.split(",");
    if (segments.length >= 3) {
      return segments.slice(2).join(",");
    }
    return meta;
  };

  const formatAllowance = (
    remaining: string,
    allowance: string,
    units: string
  ) => {
    if (units === "kb") {
      const remGB = (parseInt(remaining) / 1048576).toFixed(2);
      const allGB = (parseInt(allowance) / 1048576).toFixed(2);
      return `${remGB} GB left of ${allGB} GB`;
    } else if (units === "seconds") {
      const remMins = Math.floor(parseInt(remaining) / 60);
      const allMins = Math.floor(parseInt(allowance) / 60);
      return `${remMins} Mins left of ${allMins} Mins`;
    } else {
      return `${remaining} left of ${allowance} SMS`;
    }
  };

  const formatDataUsage = (kbValue?: string) => {
    if (kbValue === undefined || kbValue === null || kbValue === "") {
      return "-";
    }

    const rawValue = Number(kbValue);
    if (!Number.isFinite(rawValue)) {
      return `${kbValue} KB`;
    }

    const units = ["KB", "MB", "GB", "TB", "PB"];
    let value = rawValue;
    let unitIndex = 0;

    while (value >= 1024 && unitIndex < units.length - 1) {
      value /= 1024;
      unitIndex += 1;
    }

    const formatted =
      value % 1 === 0 ? value.toString() : value.toFixed(value >= 10 ? 1 : 2);
    return `${formatted} ${units[unitIndex]}`;
  };

  const getProfileInitials = () => {
     if (!accountDetails) return "8";
     const l = accountDetails.lastName?.trim() || "";
     const f = accountDetails.firstName?.trim() || "";
     if (f && l) return (f[0] + l[0]).toUpperCase();
     if (l) return l.substring(0, 2).toUpperCase();
     if (f) return f.substring(0, 2).toUpperCase();
     return "8";
  }

  // --- Render Sections --- //
  return (
    <>
      {/* HEADER */}
      {screen === "dashboard" && (
        <header className="border-b border-google-gray-border bg-white dark:border-google-dark-border dark:bg-google-dark-card sticky top-0 z-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between h-16">
              <div className="flex items-center space-x-3">
                <span className="font-bold text-lg tracking-tight text-slate-700 dark:text-slate-300">
                  <span className="text-google-red">eight Mobile</span> Account Dashboard
                </span>
              </div>

              <div className="flex items-center space-x-3">
                <button
                  onClick={toggleTheme}
                  className="p-2.5 rounded-full hover:bg-slate-100 dark:hover:bg-google-dark-bg text-slate-500 dark:text-slate-400 transition"
                  aria-label="Toggle theme"
                >
                  <i
                    className={
                      isDarkMode ? "fa-solid fa-sun text-lg" : "fa-solid fa-moon text-lg"
                    }
                  ></i>
                </button>

                <span className="h-5 w-px bg-slate-200 dark:bg-google-dark-border"></span>

                <button
                  onClick={handleLogout}
                  className="text-xs font-semibold px-4 py-2 border border-google-gray-border dark:border-google-dark-border rounded-full hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                >
                  Sign Out
                </button>

                <div className="w-8 h-8 rounded-full bg-google-blue text-white flex items-center justify-center font-bold text-sm select-none shadow-sm uppercase">
                  {getProfileInitials()}
                </div>
              </div>
            </div>
          </div>
        </header>
      )}

      {/* MAIN WRAPPER */}
      <main className="flex-grow max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col justify-center">
        {/* LOGIN SCREEN */}
        {screen === "login" && (
          <div className="max-w-md w-full mx-auto bg-white dark:bg-google-dark-card border border-google-gray-border dark:border-google-dark-border p-8 rounded-2xl">
            <div className="text-center mb-8">
              <div className="inline-flex p-3 rounded-full bg-slate-50 dark:bg-google-dark-bg border border-google-gray-border dark:border-google-dark-border mb-3">
                <div className="grid grid-cols-2 gap-1.5 w-6 h-6">
                  <span className="w-2.5 h-2.5 rounded-full bg-google-blue"></span>
                  <span className="w-2.5 h-2.5 rounded-full bg-google-red"></span>
                  <span className="w-2.5 h-2.5 rounded-full bg-google-green"></span>
                  <span className="w-2.5 h-2.5 rounded-full bg-google-yellow"></span>
                </div>
              </div>
              <h2 className="text-xl font-normal text-slate-900 dark:text-white tracking-tight mt-1">
                Sign in
              </h2>
              <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
                Use your 8-digit mobile number
              </p>
            </div>

            <form
              onSubmit={handleRequestOTPSubmit}
              className="space-y-6"
              noValidate
            >
              <div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400 font-medium">
                    +65
                  </div>
                  <input
                    type="tel"
                    required
                    maxLength={8}
                    pattern="[0-9]{8}"
                    inputMode="numeric"
                    autoComplete="tel"
                    placeholder="Enter 8-digit phone"
                    value={phone}
                    onChange={(e) => setPhone(sanitizeDigits(e.target.value, 8))}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void handleRequestOTP();
                      }
                    }}
                    className="w-full bg-white dark:bg-google-dark-bg border border-google-gray-border dark:border-google-dark-border text-slate-900 dark:text-white rounded-lg py-3.5 pl-14 pr-4 focus:outline-none focus:ring-1 focus:ring-google-blue focus:border-google-blue transition-all duration-150 font-sans text-base"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end text-sm">
                <button
                  type="button"
                  onClick={() => void handleRequestOTP()}
                  className="px-6 py-2 bg-google-blue hover:bg-google-blue-hover text-white font-medium text-sm rounded-md transition duration-150"
                >
                  Next
                </button>
              </div>
            </form>
          </div>
        )}

        {/* OTP SCREEN */}
        {screen === "otp" && (
          <div className="max-w-md w-full mx-auto bg-white dark:bg-google-dark-card border border-google-gray-border dark:border-google-dark-border p-8 rounded-2xl">
            <div className="text-center mb-8">
              <div className="inline-flex p-3 rounded-full bg-slate-50 dark:bg-google-dark-bg border border-google-gray-border dark:border-google-dark-border mb-3">
                <i className="fa-solid fa-lock text-google-blue text-xl"></i>
              </div>
              <h2 className="text-xl font-normal text-slate-900 dark:text-white tracking-tight mt-1">
                2-Step Verification
              </h2>
              <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
                Enter code sent to{" "}
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  +{phone}
                </span>
              </p>
            </div>

            <form onSubmit={handleVerifyOTPSubmit} className="space-y-6" noValidate>
              <div>
                <input
                  type="text"
                  required
                  maxLength={6}
                  pattern="[0-9]{6}"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="Enter 6-digit code"
                  value={otp}
                  onChange={(e) => setOtp(sanitizeDigits(e.target.value, 6))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleVerifyOTP();
                    }
                  }}
                  className="w-full text-center bg-white dark:bg-google-dark-bg border border-google-gray-border dark:border-google-dark-border text-slate-900 dark:text-white rounded-lg py-3.5 px-4 focus:outline-none focus:ring-1 focus:ring-google-blue focus:border-google-blue transition-all duration-150 tracking-wider font-mono text-xl font-bold"
                />
              </div>

              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setScreen("login")}
                  className="text-google-blue hover:text-google-blue-hover text-sm font-medium transition"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => void handleVerifyOTP()}
                  className="px-6 py-2 bg-google-blue hover:bg-google-blue-hover text-white font-medium text-sm rounded-md transition duration-150"
                >
                  Verify
                </button>
              </div>
            </form>
          </div>
        )}

        {/* DASHBOARD SCREEN */}
        {screen === "dashboard" && accountDetails && serviceDetails && (
          <div className="space-y-8">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 border-b border-google-gray-border dark:border-google-dark-border pb-px">
              <nav className="flex space-x-6 overflow-x-auto">
                {(["overview", "usage", "profile"] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`tab-btn px-1 py-4 text-sm font-medium transition border-b-2 ${
                      activeTab === tab
                        ? "border-google-blue text-google-blue"
                        : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                    }`}
                  >
                    {tab === "overview" && "Home"}
                    {tab === "usage" && "Usage details"}
                    {tab === "profile" && "Personal info"}
                  </button>
                ))}
              </nav>

              <div className="flex items-center py-2 sm:py-0">
                <span className="text-xs bg-slate-100 dark:bg-google-dark-card text-slate-600 dark:text-slate-300 px-3 py-1.5 border border-google-gray-border dark:border-google-dark-border rounded-full font-medium">
                  Balance:{" "}
                  <strong className="text-slate-800 dark:text-emerald-400">
                    ${parseFloat(serviceDetails.mainBalance).toFixed(2)} SGD
                  </strong>
                </span>
              </div>
            </div>

            {/* TAB 1: OVERVIEW */}
            {activeTab === "overview" && (
              <div className="space-y-6">
                <div className="bg-white dark:bg-google-dark-card border border-google-gray-border dark:border-google-dark-border rounded-2xl p-6 sm:p-8">
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-center">
                    <div className="lg:col-span-2 space-y-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="bg-blue-50 text-google-blue dark:bg-blue-950/40 dark:text-blue-400 text-xs font-medium px-3 py-1 rounded-full border border-blue-200 dark:border-blue-900">
                          {accountDetails.plan}
                        </span>
                        <span className="bg-slate-50 dark:bg-google-dark-bg text-slate-600 dark:text-slate-300 text-xs font-mono px-3 py-1 border border-google-gray-border dark:border-google-dark-border rounded-full">
                          {accountDetails.simType}
                        </span>
                      </div>
                      <div>
                        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                          Welcome Back, {getDisplayName()}!
                        </h1>
                        <h2 className="text-2xl font-normal text-slate-900 dark:text-white">
                          +{accountDetails.mobileNumber}
                        </h2>
                        <p className="text-slate-500 dark:text-slate-400 text-xs mt-1">
                          SIM Serial:{" "}
                          <span className="font-mono">
                            {accountDetails.serialNumber.trim() || "-"}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="bg-google-gray-bg dark:bg-google-dark-bg border border-google-gray-border dark:border-google-dark-border rounded-xl p-5 flex flex-col justify-between">
                      <div className="space-y-1">
                        <span className="text-[15px] font-bold text-google-red dark:text-google-red/80 uppercase">
                          {accountDetails.plan}
                        </span>
                        <div className="text-xs text-slate-600 dark:text-slate-300">
                          Started:{" "}
                          <span className="font-mono text-slate-900 dark:text-slate-100">
                            {serviceDetails.currentPlan.startDate.split(" ")[0]}
                          </span>
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-300">
                          Expires:{" "}
                          <span className="font-mono text-slate-900 dark:text-slate-100">
                            {serviceDetails.currentPlan.endDate.split(" ")[0]}
                          </span>
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-300">
                          Plan Expiry:{" "}
                          <span className="font-mono text-slate-900 dark:text-slate-100">
                            {serviceDetails.acctExpiry.split(" ")[0]}
                          </span>
                        </div>
                      </div>
                      <div className="border-t border-google-gray-border dark:border-google-dark-border mt-4 pt-3 flex justify-between items-center text-xs">
                        <span className="text-slate-400 font-medium">Status</span>
                        <span className="text-google-green font-medium flex items-center">
                          <span className="w-1.5 h-1.5 bg-google-green rounded-full mr-1.5 animate-pulse"></span>
                          Active
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="text-base font-normal text-slate-700 dark:text-slate-300">
                    Service allowances
                  </h3>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {serviceDetails.currentPlan.inclusions.map((inc, i) => {
                      const title = parseGuiMetadata(
                        inc.guiMetadata,
                        inc.inclusionType
                      );
                      const pct = Math.min(
                        100,
                        Math.max(
                          0,
                          Math.round(
                            (parseInt(inc.remaining) / parseInt(inc.allowance)) *
                              100
                          )
                        )
                      );
                      const desc = formatAllowance(
                        inc.remaining,
                        inc.allowance,
                        inc.unitsType
                      );

                      let icon = "fa-wifi";
                      let iconColor = "text-google-blue";
                      let progressColor = "bg-google-blue";

                      if (inc.inclusionType === "sms") {
                        icon = "fa-envelope";
                        iconColor = "text-google-green";
                        progressColor = "bg-google-green";
                      } else if (inc.inclusionType === "call") {
                        icon = "fa-phone";
                        iconColor = "text-google-red";
                        progressColor = "bg-google-red";
                      }

                      const radius = 30;
                      const strokeDasharray = 2 * Math.PI * radius;
                      const strokeDashoffset =
                        strokeDasharray - (strokeDasharray * pct) / 100;

                      return (
                        <div
                          key={i}
                          className="bg-white dark:bg-google-dark-card border border-google-gray-border dark:border-google-dark-border p-6 rounded-2xl flex flex-col justify-between space-y-4 hover:shadow-md transition duration-150"
                        >
                          <div className="flex items-start justify-between">
                            <div className="space-y-1 pr-2">
                              <span className="text-[10px] font-bold tracking-wider text-slate-400 dark:text-slate-500 uppercase">
                                {inc.walletType} {inc.inclusionType}
                              </span>
                              <h4 className="text-slate-900 dark:text-white font-medium text-sm leading-tight">
                                {title}
                              </h4>
                            </div>
                            <div
                              className={`p-2.5 bg-slate-50 dark:bg-google-dark-bg rounded-full ${iconColor}`}
                            >
                              <i className={`fa-solid ${icon}`}></i>
                            </div>
                          </div>

                          <div className="w-full">
                            <div className="flex items-center space-x-4 lg:hidden">
                              <div className="relative flex items-center justify-center">
                                <svg className="w-16 h-16 transform -rotate-90">
                                  <circle
                                    cx="32"
                                    cy="32"
                                    r={radius}
                                    className="stroke-slate-100 dark:stroke-slate-900"
                                    strokeWidth="4.5"
                                    fill="transparent"
                                  />
                                  <circle
                                    cx="32"
                                    cy="32"
                                    r={radius}
                                    className={
                                      inc.inclusionType === "sms"
                                        ? "stroke-google-green"
                                        : inc.inclusionType === "call"
                                        ? "stroke-google-red"
                                        : "stroke-google-blue"
                                    }
                                    strokeWidth="4.5"
                                    fill="transparent"
                                    strokeDasharray={strokeDasharray}
                                    strokeDashoffset={strokeDashoffset}
                                    strokeLinecap="round"
                                  />
                                </svg>
                                <span className="absolute font-mono text-xs font-semibold text-slate-800 dark:text-white">
                                  {pct}%
                                </span>
                              </div>
                              <div>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                  {desc}
                                </p>
                              </div>
                            </div>

                            <div className="hidden lg:block space-y-2">
                              <div className="flex justify-between items-baseline text-xs">
                                <span className="text-slate-500 dark:text-slate-400 font-medium">
                                  {desc}
                                </span>
                                <span className="font-mono font-bold text-slate-800 dark:text-white">
                                  {pct}%
                                </span>
                              </div>
                              <div className="w-full bg-slate-100 dark:bg-google-dark-bg rounded-full h-1.5">
                                <div
                                  className={`h-1.5 rounded-full ${progressColor}`}
                                  style={{ width: `${pct}%` }}
                                ></div>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: USAGE DETAILS */}
            {activeTab === "usage" && (
              <div className="space-y-6">
                <div className="bg-white dark:bg-google-dark-card border border-google-gray-border dark:border-google-dark-border rounded-2xl p-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                    <div>
                      <h3 className="text-lg font-normal text-slate-900 dark:text-white">
                        Transaction details
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Review call, text message, and data connection history.
                      </p>
                    </div>

                    <div className="flex bg-google-gray-bg dark:bg-google-dark-bg p-1 border border-google-gray-border dark:border-google-dark-border rounded-full self-start">
                      {(["gprs", "sms", "call"] as const).map((cat) => (
                        <button
                          key={cat}
                          onClick={() => {
                            setUsageCategory(cat);
                            setUsagePage(1);
                          }}
                          className={`usage-filter-btn px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                            usageCategory === cat
                              ? "bg-google-blue text-white"
                              : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                          }`}
                        >
                          {cat === "gprs" && "Data"}
                          {cat === "sms" && "SMS"}
                          {cat === "call" && "Calls"}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-google-gray-border dark:divide-google-dark-border text-sm">
                      <thead className="bg-google-gray-bg dark:bg-google-dark-bg">
                        <tr>
                          <th className="px-6 py-3.5 text-left text-xs font-semibold text-slate-500 dark:text-slate-400">
                            Date / Time
                          </th>
                          <th className="px-6 py-3.5 text-left text-xs font-semibold text-slate-500 dark:text-slate-400">
                            {usageCategory === "gprs"
                              ? "Volume"
                              : usageCategory === "sms"
                              ? "Destination"
                              : "Duration"}
                          </th>
                          <th className="px-6 py-3.5 text-left text-xs font-semibold text-slate-500 dark:text-slate-400">
                            Description
                          </th>
                          <th className="px-6 py-3.5 text-left text-xs font-semibold text-slate-500 dark:text-slate-400">
                            Country
                          </th>
                          <th className="px-6 py-3.5 text-left text-xs font-semibold text-slate-500 dark:text-slate-400">
                            {usageCategory === "gprs"
                              ? "Package Source"
                              : usageCategory === "sms"
                              ? "Protocol"
                              : "Destination Number"}
                          </th>
                          <th className="px-6 py-3.5 text-left text-xs font-semibold text-slate-500 dark:text-slate-400">
                            Cost
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-google-dark-border/60">
                        {usageData[usageCategory]
                          ?.slice(
                            (usagePage - 1) * USAGE_LIMIT,
                            usagePage * USAGE_LIMIT
                          )
                          .map((item, idx) => (
                            <tr
                              key={idx}
                              className="hover:bg-slate-50 dark:hover:bg-google-dark-bg/50 transition text-slate-700 dark:text-slate-300"
                            >
                              <td className="px-6 py-4 whitespace-nowrap font-mono text-xs text-slate-500">
                                {item.transactedAt}
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap font-semibold text-slate-900 dark:text-slate-100">
                                {usageCategory === "gprs"
                                  ? formatDataUsage(item.amountUsed)
                                  : usageCategory === "sms"
                                  ? item.destNumber
                                  : `${item.secondsUsed}s`}
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap text-xs text-slate-500 dark:text-slate-400">
                                {item.description}
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap text-xs">
                                {item.country}
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap text-xs text-slate-500 dark:text-slate-400">
                                {usageCategory === "gprs"
                                  ? item.fromPack === "yes"
                                    ? "From Package"
                                    : "Pay-As-You-Go"
                                  : usageCategory === "sms"
                                  ? item.eventType
                                  : item.destNumber}
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap text-xs font-mono text-slate-900 dark:text-emerald-400 font-bold">
                                ${item.cost}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-100 dark:border-google-dark-border mt-6 pt-4">
                    <div className="text-xs text-slate-500">
                      Page <span className="font-bold">{usagePage}</span>
                    </div>
                    <div className="flex space-x-2">
                      <button
                        onClick={() => setUsagePage((p) => Math.max(1, p - 1))}
                        disabled={usagePage === 1}
                        className="px-4 py-2 border border-google-gray-border dark:border-google-dark-border rounded-md text-xs font-semibold bg-white dark:bg-google-dark-card text-slate-600 dark:text-slate-300 disabled:opacity-50 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                      >
                        Previous
                      </button>
                      <button
                        onClick={() => setUsagePage((p) => p + 1)}
                        disabled={
                          (usageData[usageCategory]?.length || 0) <=
                          usagePage * USAGE_LIMIT
                        }
                        className="px-4 py-2 border border-google-gray-border dark:border-google-dark-border rounded-md text-xs font-semibold bg-white dark:bg-google-dark-card text-slate-600 dark:text-slate-300 disabled:opacity-50 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: PERSONAL INFO */}
            {activeTab === "profile" && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="bg-white dark:bg-google-dark-card border border-google-gray-border dark:border-google-dark-border p-6 rounded-2xl space-y-4">
                  <div className="flex items-center space-x-4">
                    <div className="w-12 h-12 bg-google-gray-bg dark:bg-google-dark-bg text-google-blue border border-google-gray-border dark:border-google-dark-border rounded-full flex items-center justify-center text-lg">
                      <i className="fa-regular fa-id-card"></i>
                    </div>
                    <div>
                      <h4 className="text-lg font-normal text-slate-900 dark:text-white">
                        {getDisplayName()}
                      </h4>
                      <p className="text-xs text-google-blue font-medium uppercase tracking-wider">
                        Account holder
                      </p>
                    </div>
                  </div>

                  <hr className="border-google-gray-border dark:border-google-dark-border" />

                  <div className="space-y-4 pt-2">
                    <div>
                      <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                        Email address
                      </span>
                      <span className="text-sm text-slate-800 dark:text-slate-200">
                        {accountDetails.email}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                        Contact mobile
                      </span>
                      <span className="text-sm text-slate-800 dark:text-slate-200">
                        {accountDetails.contactMobile}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                        SIM card delivery
                      </span>
                      <span className="text-sm text-slate-800 dark:text-slate-200">
                        {accountDetails.simType}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                        eSIM installation status
                      </span>
                      <span className="inline-block mt-1 font-mono text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/10 px-2.5 py-0.5 rounded text-[10px] border border-indigo-100 dark:border-indigo-950">
                        {accountDetails.esimStatus}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="bg-white dark:bg-google-dark-card border border-google-gray-border dark:border-google-dark-border p-6 rounded-2xl lg:col-span-2">
                  <h3 className="text-lg font-normal text-slate-900 dark:text-white mb-6">
                    Registered address
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div className="bg-google-gray-bg dark:bg-google-dark-bg p-4 border border-google-gray-border dark:border-google-dark-border rounded-lg">
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                        Block
                      </label>
                      <div className="text-base text-slate-800 dark:text-slate-200 font-medium mt-1">
                        {accountDetails.blockNumber}
                      </div>
                    </div>
                    <div className="bg-google-gray-bg dark:bg-google-dark-bg p-4 border border-google-gray-border dark:border-google-dark-border rounded-lg">
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                        Unit
                      </label>
                      <div className="text-base text-slate-800 dark:text-slate-200 font-medium mt-1">
                        {accountDetails.unitNumber}
                      </div>
                    </div>
                    <div className="bg-google-gray-bg dark:bg-google-dark-bg p-4 border border-google-gray-border dark:border-google-dark-border rounded-lg">
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                        Street
                      </label>
                      <div className="text-base text-slate-800 dark:text-slate-200 mt-1">
                        {accountDetails.streetName}
                      </div>
                    </div>
                    <div className="bg-google-gray-bg dark:bg-google-dark-bg p-4 border border-google-gray-border dark:border-google-dark-border rounded-lg">
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                        Postal Code
                      </label>
                      <div className="text-base text-slate-800 dark:text-slate-200 font-medium mt-1">
                        {accountDetails.postcode}
                      </div>
                    </div>
                    <div className="bg-google-gray-bg dark:bg-google-dark-bg p-4 border border-google-gray-border dark:border-google-dark-border rounded-lg sm:col-span-2">
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                        Building Name
                      </label>
                      <div className="text-base text-slate-800 dark:text-slate-200 mt-1">
                        {accountDetails.buildingName?.trim() || "N/A"}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="bg-white dark:bg-google-dark-card border-t border-google-gray-border dark:border-google-dark-border py-8 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="text-center md:text-left">
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">
              Powered by{" "}
              <a
                href="https://www.samsam123.name.my"
                className="font-medium text-slate-700 dark:text-slate-300 hover:text-google-blue dark:hover:text-google-blue transition"
              >
                Sam Sam
              </a>
            </p>
            <p className="text-[11px] text-slate-400 dark:text-slate-500">
              This website is not affiliated with{" "}
              <a
                href="https://www.eight.com.sg"
                className="font-medium text-slate-700 dark:text-slate-300 hover:text-google-blue dark:hover:text-google-blue transition"
              >
                Eight Telecom
              </a>
              . All data is routed directly to{" "}
              <a
                href="https://www.eight.com.sg/"
                className="font-medium text-slate-700 dark:text-slate-300 hover:text-google-blue dark:hover:text-google-blue transition"
              >
                Eight Telecom
              </a>
              , and no personal information is stored locally.
            </p>
          </div>
          <div className="flex items-center">
            <a
              href="https://github.com/samleong123/eight-mobile-dashboard"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center space-x-2 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition bg-slate-50 dark:bg-google-dark-bg px-3 py-1.5 rounded-full border border-google-gray-border dark:border-google-dark-border"
            >
              <i className="fa-brands fa-github text-sm"></i>
              <span>Source Code</span>
            </a>
          </div>
        </div>
      </footer>
    </>
  );
}
