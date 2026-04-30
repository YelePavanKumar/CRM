//app/api/enquiry/[enquiryId]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';

import { unlink } from 'fs/promises';
import path from 'path';
import { ensureEnquiryAccess } from '../_utils/access';

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ enquiryId: string }> }
) {
  const access = await ensureEnquiryAccess();
  if (!access.allowed) {
    return access.response;
  }

  // Get a client from the pool for transactions
  const client = await pool.connect();

  try {
    const { enquiryId: id } = await params;
    const enquiryId = parseInt(id);
   
    if (isNaN(enquiryId) || enquiryId <= 0) {
      return NextResponse.json({ error: 'Invalid enquiry ID' }, { status: 400 });
    }

    await client.query('BEGIN');

    // Check if the enquiry exists
    const existingLeadResult = await client.query(
      'SELECT enquiry_id FROM crm_enquiry WHERE enquiry_id = $1',
      [enquiryId]
    );
    const existingLead = existingLeadResult.rows;

    if (existingLead.length === 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ error: 'Enquiry not found' }, { status: 404 });
    }

    // Delete enquiry attachments and their physical files
    const attachmentResult = await client.query(
      'SELECT enquiry_attachment_file_path FROM crm_enquiry_attachment WHERE enquiry_id = $1',
      [enquiryId]
    );
    const attachmentRows = attachmentResult.rows;

    // Delete physical files
    for (const attachment of attachmentRows) {
      if (attachment.enquiry_attachment_file_path) {
        try {
          const fullFilePath = path.join(process.cwd(), 'public', attachment.enquiry_attachment_file_path);
          await unlink(fullFilePath);
          console.log('✅ Physical file deleted:', fullFilePath);
        } catch (fileError) {
          console.warn('⚠️ Could not delete physical file (may not exist):', fileError);
          // Continue even if file deletion fails
        }
      }
    }

    // Delete enquiry comments
    await client.query(
      'DELETE FROM crm_enquiry_comment WHERE enquiry_id = $1',
      [enquiryId]
    );

    // Delete enquiry attachments
    await client.query(
      'DELETE FROM crm_enquiry_attachment WHERE enquiry_id = $1',
      [enquiryId]
    );

    // Delete enquiry products
    await client.query(
      'DELETE FROM crm_enquiry_product WHERE enquiry_id = $1',
      [enquiryId]
    );

    // Delete FSN-related records
    // First, get all FSN IDs for this enquiry
    const fsnResult = await client.query(
      'SELECT fsn_id FROM crm_fsn WHERE enquiry_id = $1',
      [enquiryId]
    );
    const fsnRows = fsnResult.rows;

    // For each FSN, delete related records
    for (const fsnRow of fsnRows) {
      const fsnId = fsnRow.fsn_id;

      // Get FSN attachments and delete physical files
      const fsnAttachmentResult = await client.query(
        'SELECT fsn_attachment_file_path, fsn_attachment_file_url FROM crm_fsn_attachment WHERE fsn_id = $1',
        [fsnId]
      );
      const fsnAttachmentRows = fsnAttachmentResult.rows;

      // Delete physical files for FSN attachments
      for (const attachment of fsnAttachmentRows) {
        const filePath = attachment.fsn_attachment_file_path || attachment.fsn_attachment_file_url;
        if (filePath) {
          try {
            // Handle paths - remove leading slash if present, then join with public folder
            const cleanPath = filePath.startsWith('/') ? filePath.slice(1) : filePath;
            const fullFilePath = path.join(process.cwd(), 'public', cleanPath);
            await unlink(fullFilePath);
            console.log('✅ FSN physical file deleted:', fullFilePath);
          } catch (fileError) {
            console.warn('⚠️ Could not delete FSN physical file (may not exist):', fileError);
            // Continue even if file deletion fails
          }
        }
      }

      // Delete FSN attachments (both at product level and FSN level)
      await client.query(
        'DELETE FROM crm_fsn_attachment WHERE fsn_id = $1',
        [fsnId]
      );

      // Delete FSN products
      await client.query(
        'DELETE FROM crm_fsn_product WHERE fsn_id = $1',
        [fsnId]
      );

      // Delete FSN record
      await client.query(
        'DELETE FROM crm_fsn WHERE fsn_id = $1',
        [fsnId]
      );
    }

    // Check for proposals - if they exist, we might want to prevent deletion or handle them
    const proposalResult = await client.query(
      'SELECT proposal_id FROM crm_proposals WHERE enquiry_id = $1',
      [enquiryId]
    );
    const proposalRows = proposalResult.rows;

    if (proposalRows.length > 0) {
      // Option 1: Prevent deletion if proposals exist
      // await client.query('ROLLBACK');
      // 
      // return NextResponse.json({
      //   success: false,
      //   error: 'Cannot delete enquiry: Related proposals exist. Please delete proposals first.',
      //   proposalCount: proposalRows.length
      // }, { status: 400 });

      // Option 2: Delete proposals and their related data
      for (const proposalRow of proposalRows) {
        const proposalId = proposalRow.proposal_id;

        // Delete proposal products
        await client.query(
          'DELETE FROM crm_proposal_products WHERE proposal_id = $1',
          [proposalId]
        );

        // Delete proposal attachments
        await client.query(
          'DELETE FROM crm_proposal_attachments WHERE proposal_id = $1',
          [proposalId]
        );

        // Delete proposal record
        await client.query(
          'DELETE FROM crm_proposals WHERE proposal_id = $1',
          [proposalId]
        );
      }
    }

    // Finally, delete the main enquiry record
    await client.query(
      'DELETE FROM crm_enquiry WHERE enquiry_id = $1',
      [enquiryId]
    );

    await client.query('COMMIT');

    return NextResponse.json({
      success: true,
      message: 'Enquiry deleted successfully',
      deletedId: enquiryId
    });

  } catch (error) {
    await client.query('ROLLBACK');
    
    console.error('Error deleting enquiry:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to delete enquiry',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}


