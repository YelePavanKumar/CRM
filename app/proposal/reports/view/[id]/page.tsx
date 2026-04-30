"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

interface Proposal {
  proposal_id: number;
  proposal_num: string;
  proposal_date: string;
  proposal_validity_date: string;
  proposal_organization_name: string;
  proposal_contact_name: string;
  proposal_delivery_terms: string;
  proposal_payment_terms: string;
  proposal_remarks: string;
  proposal_total_value: number;
  enquiry_number?: string;
  enquiry_name?: string;
  organization_company_name: string;
  organization_address_line1: string;
  organization_city: string;
  organization_state: string;
  organization_country: string;
}

interface Product {
  proposal_product_id: number;
  product_name: string;
  proposal_product_qty: number;
  proposal_unit_price: number;
  proposal_total_price: number;
  proposal_gst_rate: number;
}

interface Attachment {
  proposal_attachment_id: number;
  proposal_file_name: string;
  proposal_file_path: string;
}

export default function ViewProposal() {
  const { id } = useParams();
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchProposal() {
      try {
        setLoading(true);
        const res = await fetch(`/api/proposal/reports/view/${id}`);
        
        // Check if response is ok before parsing JSON
        if (!res.ok) {
          const errorText = await res.text();
          let errorData;
          try {
            errorData = JSON.parse(errorText);
          } catch {
            errorData = { error: errorText || `HTTP error! Status: ${res.status}` };
          }
          console.error("API Error:", errorData);
          setLoading(false);
          return;
        }
        
        // Check content type to ensure it's JSON
        const contentType = res.headers.get("content-type");
        if (!contentType || !contentType.includes("application/json")) {
          const text = await res.text();
          console.error("Non-JSON response:", text);
          setLoading(false);
          return;
        }
        
        const data = await res.json();
        
        if (data.proposal) {
          setProposal(data.proposal);
          setProducts(Array.isArray(data.products) ? data.products : []);
          setAttachments(Array.isArray(data.attachments) ? data.attachments : []);
        }
      } catch (error) {
        console.error("Error fetching proposal:", error);
      } finally {
        setLoading(false);
      }
    }
    fetchProposal();
  }, [id]);

  if (loading) return <p>Loading...</p>;
  if (!proposal) return <p>No proposal found.</p>;

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">
        Proposal #{proposal.proposal_num}
      </h1>

      <div className="bg-gray-100 p-4 rounded">
        <h2 className="text-lg font-semibold">Proposal Details</h2>
        {proposal.enquiry_number && (
          <p>Enquiry Number: {proposal.enquiry_number}</p>
        )}
        {proposal.enquiry_name && (
          <p>Enquiry Name: {proposal.enquiry_name}</p>
        )}
        <p>Date: {proposal.proposal_date}</p>
        <p>Validity: {proposal.proposal_validity_date}</p>
        <p>Contact: {proposal.proposal_contact_name}</p>
        <p>Delivery Terms: {proposal.proposal_delivery_terms}</p>
        <p>Payment Terms: {proposal.proposal_payment_terms}</p>
        <p>Remarks: {proposal.proposal_remarks}</p>
      </div>

      <div>
        <h2 className="text-lg font-semibold">Products</h2>
        <table className="w-full border mt-2">
          <thead>
            <tr className="bg-gray-200">
              <th className="border px-2 py-1">Product</th>
              <th className="border px-2 py-1">Qty</th>
              <th className="border px-2 py-1">Unit Price</th>
              <th className="border px-2 py-1">GST %</th>
              <th className="border px-2 py-1">Total</th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.proposal_product_id}>
                <td className="border px-2 py-1">{p.product_name}</td>
                <td className="border px-2 py-1">{p.proposal_product_qty}</td>
                <td className="border px-2 py-1">{p.proposal_unit_price}</td>
                <td className="border px-2 py-1">{p.proposal_gst_rate}%</td>
                <td className="border px-2 py-1">{p.proposal_total_price}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div>
        <h2 className="text-lg font-semibold">Attachments</h2>
        <ul className="list-disc pl-6">
          {attachments.map((a) => (
            <li key={a.proposal_attachment_id}>
              <a
                href={a.proposal_file_path}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 underline"
              >
                {a.proposal_file_name}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
