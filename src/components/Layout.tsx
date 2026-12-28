import { Outlet } from "react-router-dom";
import NavbarDrift from "@/components/navbars/NavbarDrift";
import FooterDrift from "@/components/sections/footer/FooterDrift";

export default function Layout() {
  return (
    <div className="relative isolate min-h-svh flex flex-col bg-background text-foreground" data-button="default" data-card="filled" data-pattern="grid">
      <header data-webild-section="Header">
        <NavbarDrift
          brand="Jarvis"
          navItems={[
            {
              name: "Overview",
              href: "#home"
            },
            {
              name: "Intelligence",
              href: "#stars"
            },
            {
              name: "Engine",
              href: "#services"
            },
            {
              name: "Performance",
              href: "#galaxy"
            }
          ]}
          primaryButton={{
            text: "Contact Us",
            href: "#contact"
          }}
        />
      </header>
      <main className="flex-grow" data-button="default" data-card="filled" data-pattern="grid">
        <Outlet />
      </main>
      <footer data-webild-section="Footer" data-section="footer">
        <FooterDrift
          brand="Jarvis"
          note="Autonomous AI trading agent engineered for high-precision market execution and institutional-grade analytics."
          columns={[
            {
              title: "Platform",
              links: [
                {
                  text: "Capabilities",
                  href: "#stars"
                },
                {
                  text: "Analysis Engine",
                  href: "#services"
                },
                {
                  text: "Performance Metrics",
                  href: "#galaxy"
                }
              ]
            },
            {
              title: "Support",
              links: [
                {
                  text: "Client Proof",
                  href: "#testimonial"
                },
                {
                  text: "FAQ",
                  href: "#faq"
                },
                {
                  text: "Contact Us",
                  href: "#contact"
                }
              ]
            },
            {
              title: "Legal",
              links: [
                {
                  text: "Privacy Policy",
                  href: "#"
                },
                {
                  text: "Terms of Service",
                  href: "#"
                },
                {
                  text: "Risk Disclosure",
                  href: "#"
                }
              ]
            }
          ]}
          copyright="© 2026 Jarvis AI Inc. All rights reserved."
        />
      </footer>
    </div>
  );
}
