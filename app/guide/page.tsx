'use client';

import Link from 'next/link';

export default function GuidePage() {
  return (
    <div className="max-w-4xl mx-auto py-8 px-4 pb-24">
      <div className="mb-6">
        <Link href="/" className="text-blue-600 hover:text-blue-700 text-sm mb-4 inline-block">
          ← Back to Dashboard
        </Link>
        <h1 className="text-3xl font-bold text-gray-900 mb-2">User Guide</h1>
        <p className="text-sm text-gray-600">Learn how to use Techfluent CRM effectively</p>
      </div>

      <div className="prose prose-gray max-w-none space-y-6">
        <section className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Getting Started</h2>
          <p className="text-gray-700 leading-relaxed mb-3">
            Welcome to Techfluent CRM! This guide will help you navigate and use the system efficiently.
          </p>
          <div className="space-y-3">
            <div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">1. Dashboard Overview</h3>
              <p className="text-gray-700 leading-relaxed">
                The dashboard provides a comprehensive overview of your CRM activities, including recent orders, enquiries, proposals, and key metrics. Use the sidebar to navigate to different sections.
              </p>
            </div>
            <div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">2. Navigation</h3>
              <p className="text-gray-700 leading-relaxed">
                Use the collapsible sidebar on the left to access different modules. The header contains search functionality, notifications, theme toggle, and your profile menu.
              </p>
            </div>
            <div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">3. Profile Management</h3>
              <p className="text-gray-700 leading-relaxed">
                Click on your profile picture in the header to access your profile menu. From here, you can edit your profile, change your password, access guides, and logout.
              </p>
            </div>
          </div>
        </section>

        <section className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Core Features</h2>
          <div className="space-y-4">
            <div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">Customer Management</h3>
              <p className="text-gray-700 leading-relaxed mb-2">
                Manage your customer database efficiently:
              </p>
              <ul className="list-disc list-inside text-gray-700 space-y-1 mt-2 ml-4">
                <li>Add new customers with complete contact and company information</li>
                <li>Edit existing customer details</li>
                <li>View customer history and related orders</li>
                <li>Search customers using the global search bar</li>
              </ul>
            </div>
            <div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">Enquiry Management</h3>
              <p className="text-gray-700 leading-relaxed mb-2">
                Track and manage customer enquiries:
              </p>
              <ul className="list-disc list-inside text-gray-700 space-y-1 mt-2 ml-4">
                <li>Create new enquiries with product requirements</li>
                <li>Assign enquiries to team members</li>
                <li>Update enquiry status and track progress</li>
                <li>View enquiry pipeline and sales stages</li>
                <li>Generate enquiry reports</li>
              </ul>
            </div>
            <div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">FSN (Field Service Note)</h3>
              <p className="text-gray-700 leading-relaxed mb-2">
                Handle field service documentation:
              </p>
              <ul className="list-disc list-inside text-gray-700 space-y-1 mt-2 ml-4">
                <li>Create FSNs for customer visits</li>
                <li>Add technical details and product information</li>
                <li>Submit for approval workflow</li>
                <li>Track FSN status and assignments</li>
                <li>Export FSNs to PDF or Excel</li>
              </ul>
            </div>
            <div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">Proposal Management</h3>
              <p className="text-gray-700 leading-relaxed mb-2">
                Create and manage customer proposals:
              </p>
              <ul className="list-disc list-inside text-gray-700 space-y-1 mt-2 ml-4">
                <li>Generate proposals from enquiries</li>
                <li>Add products and pricing information</li>
                <li>Generate PDF proposals</li>
                <li>Send proposals via email</li>
                <li>Track proposal status and conversions</li>
              </ul>
            </div>
            <div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">Order Management</h3>
              <p className="text-gray-700 leading-relaxed mb-2">
                Process and manage customer orders:
              </p>
              <ul className="list-disc list-inside text-gray-700 space-y-1 mt-2 ml-4">
                <li>Create orders from approved proposals</li>
                <li>Submit orders for approval</li>
                <li>Review and approve orders (for authorized users)</li>
                <li>Track order status and delivery</li>
                <li>Compare order versions</li>
              </ul>
            </div>
          </div>
        </section>

        <section className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Search & Navigation</h2>
          <div className="space-y-3">
            <div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">Global Search</h3>
              <p className="text-gray-700 leading-relaxed">
                Use the search bar in the header to quickly find customers, employees, products, enquiries, FSNs, and proposals. Type at least 2 characters to see search results.
              </p>
            </div>
            <div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">Notifications</h3>
              <p className="text-gray-700 leading-relaxed">
                Click the bell icon in the header to view notifications. You'll receive notifications for order approvals, enquiry updates, and other important activities. Notifications are automatically marked as read when you open the dropdown.
              </p>
            </div>
            <div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">Keyboard Shortcuts</h3>
              <ul className="list-disc list-inside text-gray-700 space-y-1 mt-2 ml-4">
                <li><strong>Escape:</strong> Close search results or dropdowns</li>
                <li><strong>Enter:</strong> Navigate to first search result</li>
                <li><strong>Click outside:</strong> Close any open dropdown or modal</li>
              </ul>
            </div>
          </div>
        </section>

        <section className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Best Practices</h2>
          <div className="space-y-3">
            <div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">Data Entry</h3>
              <ul className="list-disc list-inside text-gray-700 space-y-1 mt-2 ml-4">
                <li>Always fill in required fields marked with asterisks (*)</li>
                <li>Keep customer information up-to-date</li>
                <li>Add detailed notes and comments where applicable</li>
                <li>Upload relevant documents and attachments</li>
              </ul>
            </div>
            <div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">Workflow Management</h3>
              <ul className="list-disc list-inside text-gray-700 space-y-1 mt-2 ml-4">
                <li>Update enquiry status regularly to reflect current progress</li>
                <li>Submit FSNs and orders for approval in a timely manner</li>
                <li>Respond to approval requests promptly</li>
                <li>Use the notification system to stay informed</li>
              </ul>
            </div>
            <div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">Security</h3>
              <ul className="list-disc list-inside text-gray-700 space-y-1 mt-2 ml-4">
                <li>Change your password regularly from the profile menu</li>
                <li>Never share your login credentials</li>
                <li>Log out when using shared computers</li>
                <li>Report any suspicious activity immediately</li>
              </ul>
            </div>
          </div>
        </section>

        <section className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Tips & Tricks</h2>
          <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
            <li>Use the sidebar collapse button to maximize screen space</li>
            <li>Toggle between light and dark themes using the theme icon in the header</li>
            <li>Use fullscreen mode for focused work sessions</li>
            <li>Export data to Excel or PDF for offline analysis</li>
            <li>Use filters and search to quickly find specific records</li>
            <li>Bookmark frequently used pages in your browser</li>
          </ul>
        </section>

        <section className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Need More Help?</h2>
          <p className="text-gray-700 leading-relaxed mb-3">
            If you need additional assistance or have questions not covered in this guide:
          </p>
          <div className="text-gray-700 space-y-2">
            <p>• Visit the <Link href="/help-center" className="text-blue-600 hover:text-blue-700">Help Center</Link> for detailed documentation</p>
            <p>• Contact your system administrator</p>
            <p>• Reach out to Techfluent Solutions support team</p>
          </div>
        </section>
      </div>
    </div>
  );
}

