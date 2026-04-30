'use client';

import Link from 'next/link';

export default function TermsAndConditionsPage() {
  return (
    <div className="max-w-4xl mx-auto py-8 px-4 pb-24">
      <div className="mb-6">
        <Link href="/" className="text-blue-600 hover:text-blue-700 text-sm mb-4 inline-block">
          ← Back to Dashboard
        </Link>
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Terms and Conditions</h1>
        <p className="text-sm text-gray-600">Last updated: {new Date().getFullYear()}</p>
      </div>

      <div className="prose prose-gray max-w-none space-y-6">
        <section className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">1. Agreement to Terms</h2>
          <p className="text-gray-700 leading-relaxed">
            By accessing or using the Techfluent Solutions Customer Relationship Management (CRM) system, you agree to be bound by these Terms and Conditions ("Terms"). If you do not agree to these Terms, you may not access or use the system.
          </p>
        </section>

        <section className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">2. Definitions</h2>
          <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
            <li><strong>"System"</strong> refers to the CRM software and services provided by Techfluent Solutions</li>
            <li><strong>"User"</strong> refers to any individual who accesses or uses the System</li>
            <li><strong>"Organization"</strong> refers to the company or entity that has licensed the System</li>
            <li><strong>"Content"</strong> refers to all data, information, files, and materials uploaded to or stored in the System</li>
          </ul>
        </section>

        <section className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">3. User Accounts and Access</h2>
          <div className="space-y-3">
            <div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">3.1 Account Registration</h3>
              <p className="text-gray-700 leading-relaxed">
                Users must register for an account to access the System. You agree to provide accurate, current, and complete information during registration and to update such information to keep it accurate, current, and complete.
              </p>
            </div>
            <div className="mt-4">
              <h3 className="text-lg font-medium text-gray-800 mb-2">3.2 Account Security</h3>
              <p className="text-gray-700 leading-relaxed">
                You are responsible for maintaining the confidentiality of your account credentials and for all activities that occur under your account. You agree to immediately notify us of any unauthorized use of your account.
              </p>
            </div>
            <div className="mt-4">
              <h3 className="text-lg font-medium text-gray-800 mb-2">3.3 Access Restrictions</h3>
              <p className="text-gray-700 leading-relaxed">
                Access to the System is granted based on your role and permissions within your Organization. You may not attempt to access areas of the System for which you do not have authorization.
              </p>
            </div>
          </div>
        </section>

        <section className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">4. Acceptable Use</h2>
          <p className="text-gray-700 leading-relaxed mb-3">
            You agree to use the System only for lawful purposes and in accordance with these Terms. You agree not to:
          </p>
          <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
            <li>Violate any applicable laws or regulations</li>
            <li>Upload or transmit any malicious code, viruses, or harmful software</li>
            <li>Interfere with or disrupt the System's operation or servers</li>
            <li>Attempt to gain unauthorized access to any part of the System</li>
            <li>Use the System to send spam, phishing, or other unsolicited communications</li>
            <li>Impersonate any person or entity or misrepresent your affiliation with any entity</li>
            <li>Violate the intellectual property rights of others</li>
            <li>Collect or harvest information about other users without their consent</li>
          </ul>
        </section>

        <section className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">5. User Content and Data</h2>
          <div className="space-y-3">
            <div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">5.1 Ownership of Content</h3>
              <p className="text-gray-700 leading-relaxed">
                You retain ownership of all Content you upload to the System. By uploading Content, you grant Techfluent Solutions a limited, non-exclusive license to use, store, and process such Content solely for the purpose of providing and improving the System.
              </p>
            </div>
            <div className="mt-4">
              <h3 className="text-lg font-medium text-gray-800 mb-2">5.2 Content Responsibility</h3>
              <p className="text-gray-700 leading-relaxed">
                You are solely responsible for all Content you upload, post, or transmit through the System. You represent and warrant that you have all necessary rights and permissions to upload such Content and that it does not violate any third-party rights.
              </p>
            </div>
            <div className="mt-4">
              <h3 className="text-lg font-medium text-gray-800 mb-2">5.3 Data Backup</h3>
              <p className="text-gray-700 leading-relaxed">
                While we implement regular backup procedures, you are responsible for maintaining your own backups of important data stored in the System.
              </p>
            </div>
          </div>
        </section>

        <section className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">6. Intellectual Property</h2>
          <p className="text-gray-700 leading-relaxed">
            The System, including its design, functionality, and underlying software, is the exclusive property of Techfluent Solutions and is protected by copyright, trademark, and other intellectual property laws. You may not copy, modify, distribute, or create derivative works based on the System without our express written permission.
          </p>
        </section>

        <section className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">7. Service Availability</h2>
          <p className="text-gray-700 leading-relaxed mb-3">
            We strive to ensure the System is available at all times, but we do not guarantee uninterrupted, secure, or error-free operation. The System may be temporarily unavailable due to:
          </p>
          <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
            <li>Scheduled maintenance and updates</li>
            <li>Technical failures or malfunctions</li>
            <li>Force majeure events beyond our control</li>
            <li>Security threats or attacks</li>
          </ul>
        </section>

        <section className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">8. Limitation of Liability</h2>
          <p className="text-gray-700 leading-relaxed">
            To the maximum extent permitted by law, Techfluent Solutions shall not be liable for any indirect, incidental, special, consequential, or punitive damages, or any loss of profits or revenues, whether incurred directly or indirectly, or any loss of data, use, goodwill, or other intangible losses, resulting from your use or inability to use the System.
          </p>
        </section>

        <section className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">9. Indemnification</h2>
          <p className="text-gray-700 leading-relaxed">
            You agree to indemnify, defend, and hold harmless Techfluent Solutions and its officers, directors, employees, and agents from and against any claims, liabilities, damages, losses, and expenses (including reasonable attorneys' fees) arising out of or relating to your use of the System, your violation of these Terms, or your violation of any rights of another party.
          </p>
        </section>

        <section className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">10. Termination</h2>
          <p className="text-gray-700 leading-relaxed mb-3">
            We reserve the right to suspend or terminate your access to the System at any time, with or without cause or notice, for any reason, including:
          </p>
          <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
            <li>Violation of these Terms</li>
            <li>Non-payment of fees (if applicable)</li>
            <li>Request by your Organization</li>
            <li>Security concerns or suspected fraudulent activity</li>
          </ul>
          <p className="text-gray-700 leading-relaxed mt-3">
            Upon termination, your right to access and use the System will immediately cease.
          </p>
        </section>

        <section className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">11. Modifications to Terms</h2>
          <p className="text-gray-700 leading-relaxed">
            We reserve the right to modify these Terms at any time. We will notify you of any material changes by posting the updated Terms on this page and updating the "Last updated" date. Your continued use of the System after such modifications constitutes your acceptance of the updated Terms.
          </p>
        </section>

        <section className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">12. Governing Law</h2>
          <p className="text-gray-700 leading-relaxed">
            These Terms shall be governed by and construed in accordance with the laws of India, without regard to its conflict of law provisions. Any disputes arising under these Terms shall be subject to the exclusive jurisdiction of the courts located in India.
          </p>
        </section>

        <section className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">13. Contact Information</h2>
          <p className="text-gray-700 leading-relaxed mb-3">
            If you have any questions about these Terms and Conditions, please contact us:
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

