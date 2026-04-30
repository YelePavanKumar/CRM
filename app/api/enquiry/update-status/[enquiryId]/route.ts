//app/api/enquiry/update-status/[enquiryId]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../../lib/db';
import { cookies } from 'next/headers';


export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ enquiryId: string }> }
) {
  try {
    const { enquiryId } = await params;
    const cookieStore = await cookies();
    const employeeId = cookieStore.get('employee_id')?.value;

    if (!employeeId) {
      return NextResponse.json(
        { error: 'Unauthorized. Please login.' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { salesStage, comment } = body;

    // Verify that the enquiry is assigned to the logged-in employee and get current sales stage
    const enquiryResult = await pool.query(
      `SELECT enquiry_id, enquiry_assigned_to, enquiry_sales_stage FROM crm_enquiry WHERE enquiry_id = $1`,
      [enquiryId]
    );

    if (!enquiryResult.rows || enquiryResult.rows.length === 0) {
      return NextResponse.json(
        { error: 'Enquiry not found' },
        { status: 404 }
      );
    }

    const enquiry = enquiryResult.rows[0];
    const assignedToId = Number(enquiry.enquiry_assigned_to);
    const currentEmployeeId = Number(employeeId);
    
    if (assignedToId !== currentEmployeeId) {
      return NextResponse.json(
        { error: 'You are not authorized to update this enquiry' },
        { status: 403 }
      );
    }

    // Store the original sales stage for transaction logging
    const originalSalesStage = enquiry.enquiry_sales_stage;

    // Update the sales stage and related fields
    const updateFields: string[] = [];
    const updateValues: any[] = [];
    let paramIndex = 1;

    if (salesStage !== undefined) {
      updateFields.push(`enquiry_sales_stage = $${paramIndex}`);
      updateValues.push(salesStage);
      paramIndex++;
    }

    if (updateFields.length === 0) {
      return NextResponse.json(
        { error: 'No fields to update' },
        { status: 400 }
      );
    }

    // Add modified_by and update timestamp
    updateFields.push(`enquiry_modified_by = $${paramIndex}`);
    updateValues.push(employeeId);
    paramIndex++;
    updateFields.push('enquiry_modified_on = CURRENT_TIMESTAMP');
    
    const whereClause = ` WHERE enquiry_id = $${paramIndex}`;
    updateValues.push(enquiryId);

    await pool.query(
      `UPDATE crm_enquiry SET ${updateFields.join(', ')}${whereClause}`,
      updateValues
    );

    // Record transaction in crm_status if sales stage changed
    if (salesStage !== undefined && salesStage !== originalSalesStage) {
      try {
        const statusInsertQuery = `
          INSERT INTO crm_status (
            status_enquiry_id,
            status_remarks,
            status_updated_date,
            status_updated_time,
            status_user_id
          ) VALUES ($1, $2, CURRENT_DATE, CURRENT_TIME, $3)
        `;

        await pool.query(statusInsertQuery, [
          enquiryId,
          `Sales stage updated to: ${salesStage}`,
          employeeId
        ]);

        console.log('✅ Status change recorded in crm_status table');
      } catch (statusError) {
        console.error('❌ Error inserting status transaction:', statusError);
        // Don't throw - just log the error so the main update still succeeds
      }
    }

    // Handle comment if provided
    if (comment && comment.trim()) {
      try {
        console.log('💬 Adding comment:', comment.trim());

        await pool.query(
          `INSERT INTO crm_enquiry_comment 
           (enquiry_id, enquiry_comment_text, enquiry_comment_commented_by) 
           VALUES ($1, $2, $3)`,
          [enquiryId, comment.trim(), employeeId]
        );

        // Update the enquiry_comments field
        await pool.query(
          `UPDATE crm_enquiry 
           SET enquiry_comments = $1 
           WHERE enquiry_id = $2`,
          [comment.trim(), enquiryId]
        );

        console.log('✅ Comment added successfully');
      } catch (commentError) {
        console.error('❌ Error inserting comment:', commentError);
        // Don't throw - just log the error so the main update still succeeds
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Sales stage updated successfully',
    });
  } catch (error) {
    console.error('Error updating sales stage:', error);
    return NextResponse.json(
      { error: 'Error updating sales stage' },
      { status: 500 }
    );
  }
}
