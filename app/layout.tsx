import type { Metadata } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/providers/ThemeProvider";

export const metadata: Metadata = {
  title: {
    default: "TeamOrbit — Project Management, Simplified",
    template: "%s | TeamOrbit",
  },
  description:
    "Plan sprints, track tasks, and keep every project moving — all in one workspace. Everything your team needs to ship.",
  keywords: ["project management", "task tracking", "team collaboration", "kanban", "sprints"],
  openGraph: {
    title: "TeamOrbit — Project Management, Simplified",
    description: "Everything your team needs to ship.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full dark" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* Inline script to apply theme before paint to avoid FOUC */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var mode = localStorage.getItem('teamorbit_appearance') || 'dark';
                  if (mode === 'auto') {
                    mode = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
                  }
                  document.documentElement.classList.remove('light', 'dark');
                  document.documentElement.classList.add(mode);
                  document.documentElement.setAttribute('data-theme-mode', mode);

                  if (mode === 'light') {
                    document.documentElement.style.setProperty('--bg-app', '#f8fafc');
                    document.documentElement.style.setProperty('--bg-sidebar', '#ffffff');
                    document.documentElement.style.setProperty('--bg-header', '#ffffff');
                    document.documentElement.style.setProperty('--bg-surface', '#f1f5f9');
                    document.documentElement.style.setProperty('--bg-surface-hover', '#e2e8f0');
                    document.documentElement.style.setProperty('--bg-card', '#ffffff');
                    document.documentElement.style.setProperty('--bg-card-hover', '#f8fafc');
                    document.documentElement.style.setProperty('--border-color', '#e2e8f0');
                    document.documentElement.style.setProperty('--border-subtle', '#f1f5f9');
                    document.documentElement.style.setProperty('--text-primary', '#0f172a');
                    document.documentElement.style.setProperty('--text-secondary', '#475569');
                    document.documentElement.style.setProperty('--text-muted', '#94a3b8');
                  } else {
                    document.documentElement.style.setProperty('--bg-app', '#0b0c10');
                    document.documentElement.style.setProperty('--bg-sidebar', '#111319');
                    document.documentElement.style.setProperty('--bg-header', '#12141d');
                    document.documentElement.style.setProperty('--bg-surface', '#171a23');
                    document.documentElement.style.setProperty('--bg-surface-hover', '#212532');
                    document.documentElement.style.setProperty('--bg-card', '#1c1f2b');
                    document.documentElement.style.setProperty('--bg-card-hover', '#262a39');
                    document.documentElement.style.setProperty('--border-color', '#272b3a');
                    document.documentElement.style.setProperty('--border-subtle', '#1e2230');
                    document.documentElement.style.setProperty('--text-primary', '#ffffff');
                    document.documentElement.style.setProperty('--text-secondary', '#94a3b8');
                    document.documentElement.style.setProperty('--text-muted', '#64748b');
                  }

                  var themeId = localStorage.getItem('teamorbit_theme') || 'mint';
                  var colors = {
                    black:  { s: '#475569', a: '#334155' },
                    purple: { s: '#7b68ee', a: '#6c5ce7' },
                    blue:   { s: '#0ea5e9', a: '#0284c7' },
                    pink:   { s: '#ec4899', a: '#db2777' },
                    violet: { s: '#a855f7', a: '#9333ea' },
                    indigo: { s: '#6366f1', a: '#4f46e5' },
                    orange: { s: '#ea580c', a: '#c2410c' },
                    teal:   { s: '#0d9488', a: '#0f766e' },
                    bronze: { s: '#9a7b66', a: '#7d614f' },
                    mint:   { s: '#10b981', a: '#059669' }
                  };
                  var c = colors[themeId] || colors.mint;
                  document.documentElement.style.setProperty('--accent-green', c.s);
                  document.documentElement.style.setProperty('--accent-green-hover', c.a);
                } catch(e) {}
              })();
            `,
          }}
        />
      </head>
      <body className="h-full antialiased" suppressHydrationWarning>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}

