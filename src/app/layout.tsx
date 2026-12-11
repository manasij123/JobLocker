import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "JOBLOCKER — Job Application & Exam Date Notifier",
  description:
    "Track job applications organized by date, store notification PDFs and login credentials, and receive proactive AI/website exam date notifications directly below each entry.",
  icons: {
    icon: "/JOBLOCKERLOGO.png",
    shortcut: "/JOBLOCKERLOGO.png",
    apple: "/JOBLOCKERLOGO.png",
  },
};

// Applies the saved theme before first paint to avoid a light/dark flash.
// Defaults to light mode.
const themeInitScript = `(function(){try{var t=localStorage.getItem('joblocker-theme');document.documentElement.setAttribute('data-theme',t==='dark'?'dark':'light');}catch(e){document.documentElement.setAttribute('data-theme','light');}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-theme="light"
      className="h-full antialiased"
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
