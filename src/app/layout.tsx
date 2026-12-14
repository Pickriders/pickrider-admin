import type { Metadata } from "next";
import "./globals.css";
import { adminDigits, clashDisplay, faktumTest, montserrat } from "@/styles/fonts";
import { ThemeProvider } from "@/providers/ThemeProvider";
import { cn } from "@/lib/utils";
import Provider from "@/providers/provider";
import { Toaster } from "@/components/ui/sonner";

export const metadata: Metadata = {
  title: {
    default: "Pickriders Admin",
    template: "%s | Pickriders Admin",
  },
  description: "Platform administration for Pickriders — orders, riders, businesses, finances.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(clashDisplay.variable, montserrat.variable, faktumTest.variable, adminDigits.variable)}
    >
      <head>
        {/* The default interface font is self-hosted (globals.css); preload its latin file. */}
        <link
          rel="preload"
          href="/assets/fonts/urbanist/urbanist-latin.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        {/* The other selectable fonts (Google Fonts) load on demand when an admin picks one: see lib/admin/fonts.ts. */}
      </head>
      <body suppressHydrationWarning className="font-sans">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <Provider>
            <Toaster position="top-center" closeButton />
            {children}
          </Provider>
        </ThemeProvider>
      </body>
    </html>
  );
}
