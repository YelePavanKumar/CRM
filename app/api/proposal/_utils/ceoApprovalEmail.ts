import nodemailer from 'nodemailer';
import type { PoolClient } from 'pg';
import { getCeoNotificationRecipient } from '../../_utils/resolveCeoRecipient';

export type ProposalCeoEmailResult =
  | { ok: true }
  | { ok: false; reason: 'smtp_not_configured' | 'no_ceo_recipient' | 'send_failed'; detail?: string };

/**
 * Notify CEO that a new or revised proposal needs approval.
 * Uses SMTP authenticated user as From (deliverability); creator in Reply-To.
 */
export async function sendProposalCeoApprovalRequestEmail(
  client: PoolClient,
  proposalId: number,
  baseUrl: string,
  options?: { revised?: boolean }
): Promise<ProposalCeoEmailResult> {
  const revised = options?.revised === true;
  try {
    const proposalResult = await client.query(
      `SELECT 
        p.proposal_id,
        p.proposal_num,
        p.proposal_organization_name,
        p.proposal_grand_total,
        p.proposal_created_by,
        e.employee_first_name || ' ' || e.employee_last_name AS creator_name,
        e.employee_email AS creator_email
      FROM crm_proposals p
      LEFT JOIN crm_employee e ON p.proposal_created_by = e.employee_id
      WHERE p.proposal_id = $1`,
      [proposalId]
    );

    if (proposalResult.rows.length === 0) {
      return { ok: false, reason: 'send_failed', detail: 'proposal_not_found' };
    }

    const proposal = proposalResult.rows[0];

    const ceo = await getCeoNotificationRecipient(client);

    const smtpHost = process.env.SMTP_HOST || 'mx-s3.vivawebhost.com';
    const smtpPort = parseInt(process.env.SMTP_PORT || '587', 10);
    const smtpUser = process.env.SMTP_USER;
    const smtpPassword = process.env.SMTP_PASSWORD;

    if (!smtpUser || !smtpPassword) {
      console.error('SMTP not configured; skipping CEO proposal notification');
      return { ok: false, reason: 'smtp_not_configured' };
    }

    if (!ceo) {
      console.warn('CEO recipient not found (check employee_designation or CEO_NOTIFICATION_EMAIL); proposal approval email skipped');
      return { ok: false, reason: 'no_ceo_recipient' };
    }

    const fromName = process.env.SMTP_FROM_NAME?.trim() || 'CRM';
    const fromEmail = smtpUser;

    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: process.env.SMTP_SECURE === 'true',
      auth: { user: smtpUser, pass: smtpPassword },
      tls: { rejectUnauthorized: false },
    });

    const viewUrl = `${baseUrl.replace(/\/$/, '')}/proposal/view/${proposalId}`;
    const approvalUrl = `${baseUrl.replace(/\/$/, '')}/proposal/approval`;

    const total = Number(proposal.proposal_grand_total || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

    const creatorLabel = escapeHtml(String(proposal.creator_name || '—'));
    const html = `
      <p>Dear ${escapeHtml(ceo.name)},</p>
      <p>${revised ? 'A <strong>revised</strong> proposal (previously CEO-approved) has been saved and is waiting for your approval.' : 'A new proposal is waiting for your approval.'}</p>
      <ul>
        <li><strong>Proposal:</strong> ${escapeHtml(String(proposal.proposal_num || ''))}</li>
        <li><strong>Organization:</strong> ${escapeHtml(String(proposal.proposal_organization_name || '—'))}</li>
        <li><strong>Grand total:</strong> ₹${total}</li>
        <li><strong>Created by:</strong> ${creatorLabel}</li>
      </ul>
      <p>
        <a href="${approvalUrl}">Open proposal approvals</a> ·
        <a href="${viewUrl}">View proposal</a>
      </p>
      <p>Thank you.</p>
    `;

    const replyTo = proposal.creator_email?.trim() || undefined;

    await transporter.sendMail({
      from: `"${fromName}" <${fromEmail}>`,
      to: ceo.email,
      subject: `${revised ? 'Revised proposal' : 'Proposal'} approval required: ${proposal.proposal_num}`,
      html,
      replyTo: replyTo || fromEmail,
    });

    console.log(`CEO proposal notification sent to ${ceo.email}`);
    return { ok: true };
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e);
    console.error('sendProposalCeoApprovalRequestEmail:', e);
    return { ok: false, reason: 'send_failed', detail };
  }
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
