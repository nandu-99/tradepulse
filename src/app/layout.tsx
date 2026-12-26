import "driver.js/dist/driver.css";
import "./globals.css";
import { GeistSans } from "geist/font/sans";
import { Navigation } from "@/components/navigation";
import { ThemeProvider } from "next-themes";
export const metadata = {
  title: "TradePulse | Trading operations",
  description: "Investigate synthetic orders and replay execution delays.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={GeistSans.className}>
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem={false}
        >
          <div className="lg:flex print:block">
            <a
              href="#main-content"
              className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-card focus:p-3 print:hidden"
            >
              Skip to main content
            </a>
            <Navigation />
            <div className="min-w-0 flex-1">
              <main
                id="main-content"
                tabIndex={-1}
                className="wrap space-y-4 py-6"
              >
                {children}
              </main>
            </div>
          </div>
        </ThemeProvider>
      </body>
    </html>
  );
}
