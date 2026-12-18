import type { Metadata } from "next";
import { LegalPage } from "@/components/Legal";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How NEXORA collects, uses and protects the information you share with us.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="December 2026">
      <div>
        <h2>Who we are</h2>
        <p>
          NEXORA is a digital agency that designs and builds websites and digital products. This policy explains what
          information we collect through this website and how we use it. You can reach us at{" "}
          <a href={`mailto:${site.email}`}>{site.email}</a>.
        </p>
      </div>
      <div>
        <h2>Information we collect</h2>
        <p>When you send us an inquiry through our contact form, we collect the details you enter:</p>
        <ul>
          <li>Your full name and business name</li>
          <li>Your email address and, if you choose to share it, your phone number</li>
          <li>The service you are interested in, your budget range and your project description</li>
        </ul>
        <p className="mt-3">
          Our hosting provider may also record standard technical information, such as your IP address and browser
          type, to keep the website secure and working.
        </p>
      </div>
      <div>
        <h2>How we use your information</h2>
        <ul>
          <li>To reply to your inquiry and prepare a quote</li>
          <li>To communicate with you about your project</li>
          <li>To protect the website from spam and abuse</li>
        </ul>
        <p className="mt-3">We do not sell your information, and we do not use it for unrelated marketing.</p>
      </div>
      <div>
        <h2>Who we share it with</h2>
        <p>
          We use trusted service providers to run this website and deliver form messages to our inbox, such as our
          hosting and email delivery providers. They process your information only to provide those services.
        </p>
      </div>
      <div>
        <h2>How long we keep it</h2>
        <p>
          We keep inquiry details for as long as needed to respond and to manage any project that follows, and then
          delete them unless we must keep them for legal or accounting reasons.
        </p>
      </div>
      <div>
        <h2>Your choices</h2>
        <p>
          You can ask us to access, correct or delete the information you sent us at any time by emailing{" "}
          <a href={`mailto:${site.email}`}>{site.email}</a>.
        </p>
      </div>
      <div>
        <h2>Changes to this policy</h2>
        <p>If we update this policy, we will change the date at the top of this page.</p>
      </div>
    </LegalPage>
  );
}
