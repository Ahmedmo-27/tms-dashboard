import type { Metadata } from "next";
import { preconnect } from "react-dom";
import "./globals.css";
import { Providers } from "@/lib/store/provider";
import { Toaster } from "react-hot-toast";
import { PageProgressBar } from "@/components/ui/loading/page-progress-bar";

export const metadata: Metadata = {
  title: "TMS Dashboard",
  description: "TMS Dashboard",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Open the API connection while the page's scripts are still loading.
  const apiUrl = process.env.NEXT_PUBLIC_TMS_API_URL;
  if (apiUrl) preconnect(new URL(apiUrl).origin, { crossOrigin: "use-credentials" });

  return (
    <html lang="en" className="dark">
      <body
        className="antialiased"
      >
        <PageProgressBar />
        <Toaster position="top-right" reverseOrder={false} />
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}
