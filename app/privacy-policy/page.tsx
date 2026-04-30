'use client';

import Link from 'next/link';

export default function PrivacyPolicyPage() {
  return (
    <div className="max-w-4xl mx-auto py-8 px-4 pb-24">
      <div className="mb-6">
        <Link href="/" className="text-blue-600 hover:text-blue-700 text-sm mb-4 inline-block">
          ← Back to Dashboard
        </Link>
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Privacy Policy</h1>
        <p className="text-sm text-gray-600">Last updated: {new Date().getFullYear()}</p>
      </div>

      <div className="prose prose-gray max-w-none space-y-6">
        <section className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">1. Introduction</h2>
          <p className="text-gray-700 leading-relaxed">
            Techfluent Solutions ("we," "our," or "us") is committed to protecting your privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our Customer Relationship Management (CRM) system.
          </p>
        </section>

        <section className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">2. Information We Collect</h2>
          <div className="space-y-3">
            <div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">2.1 Personal Information</h3>
              <p className="text-gray-700 leading-relaxed">
                We may collect personal information that you provide directly to us, including:
              </p>
              <ul className="list-disc list-inside text-gray-700 space-y-1 mt-2 ml-4">
                <li>Name, email address, phone number, and contact details</li>
                <li>Employee identification numbers and job titles</li>
                <li>Company and organization information</li>
                <li>Customer and client data</li>
                <li>Profile photographs and digital signatures</li>
              </ul>
            </div>
            <div className="mt-4">
              <h3 className="text-lg font-medium text-gray-800 mb-2">2.2 Usage Data</h3>
              <p className="text-gray-700 leading-relaxed">
                We automatically collect information about how you interact with our CRM system, including:
              </p>
              <ul className="list-disc list-inside text-gray-700 space-y-1 mt-2 ml-4">
                <li>Log files and access times</li>
                <li>Device information and browser type</li>
                <li>IP addresses and location data</li>
                <li>Usage patterns and feature interactions</li>
              </ul>
            </div>
          </div>
        </section>

        <section className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">3. How We Use Your Information</h2>
          <p className="text-gray-700 leading-relaxed mb-3">
            We use the information we collect for various purposes, including:
          </p>
          <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
            <li>To provide, maintain, and improve our CRM services</li>
            <li>To manage employee accounts and access permissions</li>
            <li>To process and manage customer inquiries, proposals, and orders</li>
            <li>To communicate with you about updates, changes, or important notices</li>
            <li>To generate reports and analytics for business operations</li>
            <li>To ensure system security and prevent unauthorized access</li>
            <li>To comply with legal obligations and enforce our terms</li>
          </ul>
        </section>

        <section className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">4. Data Sharing and Disclosure</h2>
          <p className="text-gray-700 leading-relaxed mb-3">
            We do not sell, trade, or rent your personal information to third parties. We may share your information only in the following circumstances:
          </p>
          <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
            <li>With authorized employees within your organization who need access to perform their duties</li>
            <li>With service providers who assist us in operating our system (under strict confidentiality agreements)</li>
            <li>When required by law, regulation, or legal process</li>
            <li>To protect our rights, privacy, safety, or property</li>
            <li>In connection with a business transfer or merger (with appropriate notice)</li>
          </ul>
        </section>

        <section className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">5. Data Security</h2>
          <p className="text-gray-700 leading-relaxed">
            We implement appropriate technical and organizational security measures to protect your personal information against unauthorized access, alteration, disclosure, or destruction. These measures include:
          </p>
          <ul className="list-disc list-inside text-gray-700 space-y-2 mt-3 ml-4">
            <li>Encryption of data in transit and at rest</li>
            <li>Regular security assessments and updates</li>
            <li>Access controls and authentication mechanisms</li>
            <li>Secure data backup and recovery procedures</li>
            <li>Employee training on data protection practices</li>
          </ul>
        </section>

        <section className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">6. Your Rights</h2>
          <p className="text-gray-700 leading-relaxed mb-3">
            Depending on your location, you may have the following rights regarding your personal information:
          </p>
          <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
            <li>Right to access: Request a copy of the personal information we hold about you</li>
            <li>Right to rectification: Request correction of inaccurate or incomplete information</li>
            <li>Right to erasure: Request deletion of your personal information (subject to legal requirements)</li>
            <li>Right to restrict processing: Request limitation of how we use your information</li>
            <li>Right to data portability: Request transfer of your data to another service</li>
            <li>Right to object: Object to certain types of data processing</li>
          </ul>
        </section>

        <section className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">7. Data Retention</h2>
          <p className="text-gray-700 leading-relaxed">
            We retain your personal information for as long as necessary to fulfill the purposes outlined in this Privacy Policy, unless a longer retention period is required or permitted by law. When data is no longer needed, we will securely delete or anonymize it.
          </p>
        </section>

        <section className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">8. Cookies and Tracking Technologies</h2>
          <p className="text-gray-700 leading-relaxed">
            Our CRM system may use cookies and similar tracking technologies to enhance user experience and analyze system usage. You can control cookie preferences through your browser settings, though this may affect system functionality.
          </p>
        </section>

        <section className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">9. Changes to This Privacy Policy</h2>
          <p className="text-gray-700 leading-relaxed">
            We may update this Privacy Policy from time to time to reflect changes in our practices or for legal, operational, or regulatory reasons. We will notify you of any material changes by posting the new Privacy Policy on this page and updating the "Last updated" date. We encourage you to review this policy periodically.
          </p>
        </section>

        <section className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">10. Contact Us</h2>
          <p className="text-gray-700 leading-relaxed mb-3">
            If you have any questions, concerns, or requests regarding this Privacy Policy or our data practices, please contact us:
          </p>
          <div className="text-gray-700 space-y-1">
            <p><strong>Techfluent Solutions</strong></p>
            <p>Email: <a href="mailto:support@techfluent.in" className="text-blue-600 hover:text-blue-700">support@techfluent.in</a></p>
            <p>Website: <a href="https://www.techfluent.in" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-700">www.techfluent.in</a></p>
          </div>
        </section>
      </div>
    </div>
  );
}

