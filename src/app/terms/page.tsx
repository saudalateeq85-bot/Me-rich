import type { Metadata } from "next";
import { LegalPage } from "@/components/Legal";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "The terms that apply when you use the NEXORA website.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service" updated="December 2026">
      <div>
        <h2>About these terms</h2>
        <p>
          These terms apply to your use of the NEXORA website. By using the website, you agree to them. Work we do for
          clients is covered by a separate written agreement for each project.
        </p>
      </div>
      <div>
        <h2>Information on this website</h2>
        <p>
          We work to keep the information on this website accurate, but it is provided for general information only.
          Service descriptions and packages do not form an offer; every project is confirmed in a written quote.
        </p>
      </div>
      <div>
        <h2>Demonstration projects</h2>
        <p>
          The projects shown in our portfolio are demonstration concepts created by NEXORA. The businesses named in
          them are fictional and are not our clients.
        </p>
      </div>
      <div>
        <h2>Intellectual property</h2>
        <p>
          The NEXORA name, logo, design and content of this website belong to NEXORA. You may not copy or reuse them
          without our written permission.
        </p>
      </div>
      <div>
        <h2>Acceptable use</h2>
        <ul>
          <li>Do not use the contact form to send spam, harmful content or false information.</li>
          <li>Do not attempt to disrupt, overload or gain unauthorized access to the website.</li>
        </ul>
      </div>
      <div>
        <h2>Links to other websites</h2>
        <p>Links to third-party websites, such as WhatsApp, are provided for convenience. We are not responsible for their content.</p>
      </div>
      <div>
        <h2>Limitation of liability</h2>
        <p>
          The website is provided “as is”. To the extent permitted by law, NEXORA is not liable for any loss arising
          from your use of the website.
        </p>
      </div>
      <div>
        <h2>Contact</h2>
        <p>
          Questions about these terms? Email <a href={`mailto:${site.email}`}>{site.email}</a>.
        </p>
      </div>
    </LegalPage>
  );
}
