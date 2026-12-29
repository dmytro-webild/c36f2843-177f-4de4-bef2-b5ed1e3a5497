import { useCallback, useRef } from "react";
import ScreenWellHero from "@/components/showcase/ScreenWellHero";
import StatementStarPassage from "@/components/sections/statement/StatementStarPassage";
import ServicesTiltCards from "@/components/sections/features/ServicesTiltCards";
import MetricsLiveReadout from "@/components/sections/metrics/MetricsLiveReadout";
import TestimonialPaperCarousel from "@/components/sections/testimonial/TestimonialPaperCarousel";
import FaqPaperAccordion from "@/components/sections/faq/FaqPaperAccordion";
import GlobeLocation from "@/components/showcase/GlobeLocation";
import ContactInlineField from "@/components/sections/contact/ContactInlineField";
import ParticleDriftStage from "@/components/kit/ParticleDriftStage";
import PixelLoader from "@/components/showcase/PixelLoader";

const GLOBAL_HUBS = [
  {
    lat: 40.7128,
    lng: -74.006,
    label: "Americas",
    title: "New York",
    rows: [
      { label: "Session", value: "EST (UTC-5)" },
      { label: "Coords", value: "40.71° N, 74.01° W" },
    ],
  },
  {
    lat: 51.5074,
    lng: -0.1278,
    label: "Europe",
    title: "London",
    rows: [
      { label: "Session", value: "GMT (UTC+0)" },
      { label: "Coords", value: "51.51° N, 0.13° W" },
    ],
  },
  {
    lat: 1.3521,
    lng: 103.8198,
    label: "Asia-Pacific",
    title: "Singapore",
    rows: [
      { label: "Session", value: "SGT (UTC+8)" },
      { label: "Coords", value: "1.35° N, 103.82° E" },
    ],
  },
];

const HERO_SCREENS = [
  "https://img.b2bpic.net/free-photo/business-graphs-figures-laptop-left-open-desk-empty-office_482257-84546.jpg",
  "https://img.b2bpic.net/free-photo/close-up-laptop-running-data-insights-empty-dark-office-late-night_482257-130090.jpg",
  "https://img.b2bpic.net/free-photo/four-displays-presenting-financial-data-stock-market-broker-home_482257-29617.jpg",
];

export default function HomePage() {
  const loaderDoneRef = useRef(false);
  const handleLoaderComplete = useCallback(() => {
    loaderDoneRef.current = true;
  }, []);
  const canStartTitle = useCallback(() => loaderDoneRef.current, []);

  return (
    <>
      <ParticleDriftStage
        variant="orbit"
      />

      <PixelLoader onComplete={handleLoaderComplete} />

      <div id="home" data-webild-section="ScreenWellHero" data-webild-section-id="ScreenWellHero-1" data-section="home">
        <ScreenWellHero
          screens={HERO_SCREENS}
          title="Autonomous AI Trading Agent"
          description="The next generation of autonomous trading agents. Leverage AI-driven insights to optimize your market performance with speed, precision, and zero hesitation."
          tags={[
            "84% Win Rate",
            "12ms Execution",
            "Autonomous Agent"
          ]}
          primaryButton={{
            text: "Get Started",
            href: "#contact"
          }}
          introDelay={1.4}
          canStart={canStartTitle}
        />
      </div>

      <div id="stars" data-webild-section="StatementStarPassage" data-webild-section-id="StatementStarPassage-1" data-section="stars">
        <StatementStarPassage
          label="Agent Capabilities"
          title="Intelligence at the speed of light"
        />
      </div>

      <div id="services" data-webild-section="ServicesTiltCards" data-webild-section-id="ServicesTiltCards-1" data-section="services">
        <ServicesTiltCards
          tag="Market Insight"
          title="Predictive Analysis Engine"
          items={[
            {
              title: "Market Bar Chart",
              description: "Visualize trends over short and long term intervals with adaptive granularity.",
              imageSrc: "https://img.b2bpic.net/free-photo/business-graphs-figures-laptop-left-open-desk-empty-office_482257-84546.jpg",
              imageAlt: "Business graphs and figures on laptop left open on desk in empty office",
              href: "#galaxy",
              linkText: "Explore feature"
            },
            {
              title: "Global Market Orbit",
              description: "Track asset correlation across multiple currencies and crypto assets in real-time.",
              imageSrc: "https://img.b2bpic.net/free-photo/close-up-laptop-running-data-insights-empty-dark-office-late-night_482257-130090.jpg",
              imageAlt: "Close up of laptop running data insights in empty dark office late at night",
              href: "#galaxy",
              linkText: "Explore feature"
            },
            {
              title: "Agent Communication",
              description: "Stay updated on automated trade execution logic and real-time market decisions.",
              imageSrc: "https://img.b2bpic.net/free-photo/four-displays-presenting-financial-data-stock-market-broker-home_482257-29617.jpg",
              imageAlt: "Four displays presenting financial data of stock market in broker home",
              href: "#galaxy",
              linkText: "Explore feature"
            }
          ]}
          linkText="Learn more"
        />
      </div>

      <div id="galaxy" data-webild-section="MetricsLiveReadout" data-webild-section-id="MetricsLiveReadout-1" data-section="galaxy">
        <MetricsLiveReadout
          title="Proven Edge"
          description="Quantifiable metrics that demonstrate Jarvis's capability in volatile market conditions."
          items={[
            {
              value: "84%",
              label: "Avg Win Rate"
            },
            {
              value: "12ms",
              label: "Avg Latency"
            },
            {
              value: "99.9%",
              label: "Risk Mitigation"
            },
            {
              value: "24/7",
              label: "Autonomous Scan"
            }
          ]}
        />
      </div>

      <div id="testimonial" data-webild-section="TestimonialPaperCarousel" data-webild-section-id="TestimonialPaperCarousel-1" data-section="testimonial">
        <TestimonialPaperCarousel
          tag="Trusted Traders"
          title="Client Success Stories"
          items={[
            {
              quote: "Jarvis reduced our evaluation latency to 12ms and caught subtle market trends before major shifts occurred.",
              name: "Daniel Barnes",
              role: "Portfolio Manager, GlobalEdge",
              imageSrc: "https://img.b2bpic.net/free-photo/closeup-smiling-middle-aged-business-leader_1262-4845.jpg",
              imageAlt: "Closeup of Smiling Middle-aged Business Leader"
            },
            {
              quote: "The automated risk mitigation protocols maintain a 99.9% uptime and keep our portfolio protected during high volatility.",
              name: "Grace Sullivan",
              role: "Lead Analyst, QuantFinance",
              imageSrc: "https://img.b2bpic.net/free-photo/thoughtful-business-woman-standing-with-crossed-arms_23-2148095675.jpg",
              imageAlt: "Thoughtful business woman standing with crossed arms"
            },
            {
              quote: "Jarvis delivers an 84% win rate signal consistency, allowing our team to automate strategy execution with total confidence.",
              name: "Andre Price",
              role: "Day Trader, ProTrade",
              imageSrc: "https://img.b2bpic.net/free-photo/portrait-handsome-smiling-stylish-businessman-dark-background_613910-15034.jpg",
              imageAlt: "A portrait of handsome, smiling stylish businessman over a dark background."
            },
            {
              quote: "Autonomous market analysis and instant execution alerts transformed how we manage fast-moving digital assets.",
              name: "Priya Murphy",
              role: "Independent Trader",
              imageSrc: "https://img.b2bpic.net/free-photo/portrait-beautiful-young-brunette-woman-holding-digital-tablet-reading-with-glasses-smiling_1258-202567.jpg",
              imageAlt: "Portrait of beautiful young brunette woman holding digital tablet reading with glasses smiling"
            }
          ]}
        />
      </div>

      <div id="faq" data-webild-section="FaqPaperAccordion" data-webild-section-id="FaqPaperAccordion-1" data-section="faq">
        <FaqPaperAccordion
          title="Frequently Asked Questions"
          items={[
            {
              title: "Is Jarvis a manual trading tool?",
              description: "No, Jarvis is a fully autonomous agent designed to handle execution based on your parameters."
            },
            {
              title: "How do I secure my funds?",
              description: "We integrate only via secure, read-only or limited API keys, and your keys are encrypted locally."
            },
            {
              title: "Is there a trial period?",
              description: "Yes, we offer a 14-day trial for all new users to stress-test the agent in their environment."
            },
            {
              title: "What execution latency can I expect?",
              description: "Jarvis operates with an average latency of 12ms, ensuring high-speed market analysis and parameter execution."
            },
            {
              title: "How does risk mitigation work?",
              description: "Jarvis enforces a 99.9% risk mitigation target by adhering to strict user-defined parameters and asset allocation limits."
            }
          ]}
        />
      </div>

      <div id="locations" data-webild-section="GlobeLocation" data-webild-section-id="GlobeLocation-1" data-section="locations">
        <GlobeLocation
          tag="Global Coverage"
          title="Market Hubs"
          locations={GLOBAL_HUBS}
          linkLabel="Open in Maps"
          ariaLabel="Global market hubs"
        />
      </div>

      <div id="contact" data-webild-section="ContactInlineField" data-webild-section-id="ContactInlineField-1" data-section="contact">
        <ContactInlineField
          title="Apply for Access"
          namePlaceholder="Your name"
          emailPlaceholder="Work email"
          buttonText="Request Access"
          successText="Access requested. Our team will review your application shortly."
          errorText="Please provide a valid work email to continue."
          sendingText="Submitting..."
          sendErrorText="Request failed. Please try again."
        />
      </div>
    </>
  );
}
