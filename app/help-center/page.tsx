'use client';

import Link from 'next/link';

export default function HelpCenterPage() {
  return (
    <div className="max-w-4xl mx-auto py-8 px-4 pb-24">
      <div className="mb-6">
        <Link href="/" className="text-blue-600 hover:text-blue-700 text-sm mb-4 inline-block">
          ← Back to Dashboard
        </Link>
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Help Center</h1>
        <p className="text-sm text-gray-600">Find answers to common questions and get support</p>
      </div>

      <div className="prose prose-gray max-w-none space-y-6">
        <section className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Frequently Asked Questions</h2>
          <div className="space-y-4">
            <div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">How do I reset my password?</h3>
              <p className="text-gray-700 leading-relaxed">
                Click on your profile picture in the header, then select "Change Password" from the dropdown menu. Enter your current password and your new password. Make sure your new password is at least 6 characters long.
              </p>
            </div>
            <div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">How do I create a new enquiry?</h3>
              <p className="text-gray-700 leading-relaxed">
                Navigate to "Enquiry" → "Add Enquiry" from the sidebar. Fill in the customer details, product requirements, and other relevant information. Click "Save" to create the enquiry.
              </p>
            </div>
            <div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">How do I approve an order?</h3>
              <p className="text-gray-700 leading-relaxed">
                If you have approval permissions, you'll receive a notification when an order needs approval. Click on the notification and select "Approve", or navigate to "Customer Order" → "Approvals" to see all pending approvals.
              </p>
            </div>
            <div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">How do I search for a customer?</h3>
              <p className="text-gray-700 leading-relaxed">
                Use the search bar in the header at the top of the page. Type at least 2 characters of the customer name, and you'll see matching results. Click on a result to navigate to that customer's page.
              </p>
            </div>
            <div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">How do I export data to Excel?</h3>
              <p className="text-gray-700 leading-relaxed">
                Most list pages have an export option. Look for an "Export" or "Download" button on the page. For FSNs, you can export to both Excel and PDF formats from the FSN list page.
              </p>
            </div>
            <div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">What should I do if I can't access a feature?</h3>
              <p className="text-gray-700 leading-relaxed">
                Access to features is based on your role and permissions. If you believe you should have access to a feature, contact your system administrator or department head to request the appropriate permissions.
              </p>
            </div>
          </div>
        </section>

        <section className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Common Issues & Solutions</h2>
          <div className="space-y-4">
            <div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">Issue: Cannot log in</h3>
              <p className="text-gray-700 leading-relaxed mb-2">Possible solutions:</p>
              <ul className="list-disc list-inside text-gray-700 space-y-1 mt-2 ml-4">
                <li>Verify you're using the correct employee number and password</li>
                <li>Check if Caps Lock is enabled</li>
                <li>Clear your browser cache and cookies</li>
                <li>Try using a different browser</li>
                <li>Contact your administrator if the issue persists</li>
              </ul>
            </div>
            <div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">Issue: Images not uploading</h3>
              <p className="text-gray-700 leading-relaxed mb-2">Possible solutions:</p>
              <ul className="list-disc list-inside text-gray-700 space-y-1 mt-2 ml-4">
                <li>Ensure the image file size is not too large (recommended: under 5MB)</li>
                <li>Check that the file format is supported (JPG, PNG, GIF)</li>
                <li>Try compressing the image before uploading</li>
                <li>Refresh the page and try again</li>
              </ul>
            </div>
            <div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">Issue: Notifications not showing</h3>
              <p className="text-gray-700 leading-relaxed mb-2">Possible solutions:</p>
              <ul className="list-disc list-inside text-gray-700 space-y-1 mt-2 ml-4">
                <li>Refresh the page to check for new notifications</li>
                <li>Check if notifications are enabled in your browser settings</li>
                <li>Clear your browser cache</li>
                <li>Check the notifications page directly from the sidebar</li>
              </ul>
            </div>
            <div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">Issue: Page loading slowly</h3>
              <p className="text-gray-700 leading-relaxed mb-2">Possible solutions:</p>
              <ul className="list-disc list-inside text-gray-700 space-y-1 mt-2 ml-4">
                <li>Check your internet connection</li>
                <li>Close unnecessary browser tabs</li>
                <li>Clear browser cache and cookies</li>
                <li>Try using a different browser</li>
                <li>Contact IT support if the issue persists</li>
              </ul>
            </div>
          </div>
        </section>

        <section className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">System Requirements</h2>
          <div className="space-y-3">
            <div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">Browser Compatibility</h3>
              <p className="text-gray-700 leading-relaxed mb-2">
                Techfluent CRM works best with the following browsers:
              </p>
              <ul className="list-disc list-inside text-gray-700 space-y-1 mt-2 ml-4">
                <li>Google Chrome (latest version recommended)</li>
                <li>Mozilla Firefox (latest version)</li>
                <li>Microsoft Edge (latest version)</li>
                <li>Safari (latest version for Mac users)</li>
              </ul>
            </div>
            <div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">Screen Resolution</h3>
              <p className="text-gray-700 leading-relaxed">
                For the best experience, use a screen resolution of at least 1280x720 pixels. The system is responsive and works on tablets, but desktop computers are recommended for full functionality.
              </p>
            </div>
            <div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">Internet Connection</h3>
              <p className="text-gray-700 leading-relaxed">
                A stable internet connection is required. The system works best with broadband or high-speed internet connections. Some features may be limited on slower connections.
              </p>
            </div>
          </div>
        </section>

        <section className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Contact Support</h2>
          <p className="text-gray-700 leading-relaxed mb-3">
            If you need additional help or encounter issues not covered here, please contact our support team:
          </p>
          <div className="bg-gray-50 rounded-lg p-4 space-y-2">
            <div className="flex items-start gap-3">
              <svg className="w-5 h-5 text-blue-600 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
              <div>
                <p className="font-medium text-gray-900">Email Support</p>
                <a href="mailto:support@techfluent.in" className="text-blue-600 hover:text-blue-700">support@techfluent.in</a>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <svg className="w-5 h-5 text-blue-600 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
              </svg>
              <div>
                <p className="font-medium text-gray-900">Website</p>
                <a href="https://www.techfluent.in" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-700">www.techfluent.in</a>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <svg className="w-5 h-5 text-blue-600 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div>
                <p className="font-medium text-gray-900">Response Time</p>
                <p className="text-gray-700">We typically respond within 24-48 hours during business days.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Additional Resources</h2>
          <div className="space-y-2">
            <p className="text-gray-700">
              • Check out the <Link href="/guide" className="text-blue-600 hover:text-blue-700">User Guide</Link> for detailed instructions on using the system
            </p>
            <p className="text-gray-700">
              • Review the <Link href="/privacy-policy" className="text-blue-600 hover:text-blue-700">Privacy Policy</Link> to understand how your data is handled
            </p>
            <p className="text-gray-700">
              • Read the <Link href="/terms-and-conditions" className="text-blue-600 hover:text-blue-700">Terms and Conditions</Link> for system usage guidelines
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}

