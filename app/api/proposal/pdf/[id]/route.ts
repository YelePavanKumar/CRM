import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../../lib/db';
import { checkProposalAuthorization } from '../../_utils/auth';
import { fetchProposalPdfContext } from '../../_utils/fetchProposalPdfContext';
import { generateProposalPDF } from '../../generate-pdf/route';

/**
 * GET: same quotation PDF as POST /api/proposal/generate-pdf, for embedding in the proposal view (iframe).
 */
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authCheck = await checkProposalAuthorization();
  if (!authCheck.authorized) {
    return NextResponse.json(
      { error: authCheck.error || 'Unauthorized access' },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const proposalId = parseInt(id, 10);
  if (Number.isNaN(proposalId) || proposalId < 1) {
    return NextResponse.json({ error: 'Invalid proposal id' }, { status: 400 });
  }

  const client = await pool.connect();
  try {
    const ctx = await fetchProposalPdfContext(client, proposalId);
    if (!ctx) {
      return NextResponse.json({ error: 'Proposal not found' }, { status: 404 });
    }
    const { proposal, products, companyInfo, creatorInfo } = ctx;
    const pdfBuffer = await generateProposalPDF(proposal, products, companyInfo, creatorInfo);
    const pdfData = new Uint8Array(pdfBuffer);
    return new NextResponse(pdfData, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="Quotation_${String((proposal as { proposal_num?: string }).proposal_num ?? '').replace(/\//g, '_')}.pdf"`,
        'Cache-Control': 'private, max-age=0',
      },
    });
  } catch (error) {
    console.error('Proposal PDF GET:', error);
    return NextResponse.json({ error: 'Failed to generate PDF' }, { status: 500 });
  } finally {
    client.release();
  }
}
