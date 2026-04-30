import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';
import nodemailer from 'nodemailer';
import { checkProposalCeoApprovalAuthorization } from '../_utils/auth';
export async function GET() {
  const auth = await checkProposalCeoApprovalAuthorization();
  if (!auth.authorized) {
    return NextResponse.json({ success: false, error: auth.error || 'Unauthorized' }, { status: 403 });
  }

  try {
    const result = await pool.query(
      `SELECT 
        p.proposal_id,
        p.proposal_num,
        p.proposal_date,
        p.proposal_organization_name,
        p.proposal_contact_name,
        p.proposal_grand_total,
        p.proposal_status,
        p.proposal_created_on,
        e.enquiry_number AS enquiry_number,
        c.customer_name,
        cr.employee_first_name || ' ' || cr.employee_last_name AS creator_name
      FROM crm_proposals p
      LEFT JOIN crm_enquiry e ON p.enquiry_id = e.enquiry_id
      LEFT JOIN crm_customer c ON p.proposal_customer_id = c.customer_id
      LEFT JOIN crm_employee cr ON p.proposal_created_by = cr.employee_id
      WHERE p.proposal_status = 'pending_ceo_approval'
      ORDER BY p.proposal_created_on DESC`
    );

    return NextResponse.json({ success: true, data: result.rows });
  } catch (error) {
    console.error('GET /api/proposal/approval:', error);
    return NextResponse.json({ success: false, error: 'Failed to load proposals' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await checkProposalCeoApprovalAuthorization();
  if (!auth.authorized || !auth.employee_id) {
    return NextResponse.json({ success: false, error: auth.error || 'Unauthorized' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const proposalId = Number(body.proposal_id);
    const action = body.action as string;
    const comments = typeof body.comments === 'string' ? body.comments.trim() : '';

    if (!proposalId || (action !== 'approve' && action !== 'reject')) {
      return NextResponse.json(
        { success: false, error: 'proposal_id and action (approve | reject) are required' },
        { status: 400 }
      );
    }

    if (action === 'reject' && !comments) {
      return NextResponse.json({ success: false, error: 'Comments are required to reject' }, { status: 400 });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const propResult = await client.query(
        `SELECT proposal_id, proposal_status, proposal_num, proposal_created_by
         FROM crm_proposals WHERE proposal_id = $1 FOR UPDATE`,
        [proposalId]
      );

      if (propResult.rows.length === 0) {
        await client.query('ROLLBACK');
        return NextResponse.json({ success: false, error: 'Proposal not found' }, { status: 404 });
      }

      const row = propResult.rows[0];
      if (row.proposal_status !== 'pending_ceo_approval') {
        await client.query('ROLLBACK');
        return NextResponse.json(
          { success: false, error: 'Proposal is not pending CEO approval' },
          { status: 400 }
        );
      }

      const newStatus = action === 'approve' ? 'ceo_approved' : 'rejected';

      await client.query(
        `UPDATE crm_proposals SET
          proposal_status = $1,
          proposal_modified_by = $2,
          proposal_modified_on = CURRENT_TIMESTAMP
        WHERE proposal_id = $3`,
        [newStatus, auth.employee_id, proposalId]
      );

      await client.query('COMMIT');

      await notifyProposalCreator(row, action, comments).catch((e) =>
        console.error('notifyProposalCreator:', e)
      );

      return NextResponse.json({
        success: true,
        message:
          action === 'approve'
            ? 'Proposal approved. It can now be sent to the customer when ready.'
            : 'Proposal rejected. The team can revise and resubmit.',
      });
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('POST /api/proposal/approval:', error);
    return NextResponse.json({ success: false, error: 'Failed to update proposal' }, { status: 500 });
  }
}

async function notifyProposalCreator(
  proposalRow: { proposal_num: string; proposal_created_by: number | null },
  action: 'approve' | 'reject',
  comments: string
) {
  const smtpUser = process.env.SMTP_USER;
  const smtpPassword = process.env.SMTP_PASSWORD;
  if (!smtpUser || !smtpPassword) return;

  if (!proposalRow.proposal_created_by) return;

  const empResult = await pool.query(
    `SELECT employee_email, employee_first_name || ' ' || employee_last_name AS full_name
     FROM crm_employee WHERE employee_id = $1`,
    [proposalRow.proposal_created_by]
  );
  if (empResult.rows.length === 0 || !empResult.rows[0].employee_email) return;

  const to = empResult.rows[0].employee_email;
  const name = empResult.rows[0].full_name || 'there';

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'mx-s3.vivawebhost.com',
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    secure: process.env.SMTP_SECURE === 'true',
    auth: { user: smtpUser, pass: smtpPassword },
    tls: { rejectUnauthorized: false },
  });

  const subject =
    action === 'approve'
      ? `Proposal approved: ${proposalRow.proposal_num}`
      : `Proposal rejected: ${proposalRow.proposal_num}`;

  const bodyHtml =
    action === 'approve'
      ? `<p>Dear ${escapeHtml(name)},</p><p>Your proposal <strong>${escapeHtml(proposalRow.proposal_num)}</strong> has been approved by the CEO. You can send it to the customer from the proposal screen when ready.</p>`
      : `<p>Dear ${escapeHtml(name)},</p><p>Your proposal <strong>${escapeHtml(proposalRow.proposal_num)}</strong> was rejected.</p><p><strong>Comments:</strong> ${escapeHtml(comments)}</p>`;

  await transporter.sendMail({
    from: `"CRM" <${smtpUser}>`,
    to,
    subject,
    html: bodyHtml,
  });
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
