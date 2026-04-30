import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';
import { checkEmployeeAuthorization } from '../_utils/auth';

export async function DELETE(request: NextRequest) {
  // Check authorization
  const authCheck = await checkEmployeeAuthorization();
  if (!authCheck.authorized) {
    return NextResponse.json(
      { message: authCheck.error || "Unauthorized access", success: false },
      { status: authCheck.error === 'Not authenticated' ? 401 : 403 }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const employee_number = searchParams.get('employee_number');

    if (!employee_number) {
      return NextResponse.json(
        { message: 'Employee number is required', success: false },
        { status: 400 }
      );
    }

    // First check if employee exists
    const checkResult = await pool.query(
      'SELECT employee_id FROM crm_employee WHERE employee_number = $1',
      [employee_number]
    );

    if (checkResult.rows.length === 0) {
      return NextResponse.json(
        { message: 'Employee not found', success: false },
        { status: 404 }
      );
    }

    const employeeId = checkResult.rows[0].employee_id;

    // Check for foreign key references before attempting deletion
    const references: string[] = [];
    
    // Check customer orders (created_by or modified_by)
    const customerOrderCheck = await pool.query(
      'SELECT COUNT(*)::int as count FROM crm_customerorder WHERE customerorder_created_by = $1 OR customerorder_modified_by = $1',
      [employeeId]
    );
    if (customerOrderCheck.rows[0].count > 0) {
      references.push(`customer orders (${customerOrderCheck.rows[0].count})`);
    }

    // Check invoices (created_by or modified_by)
    const invoiceCheck = await pool.query(
      'SELECT COUNT(*)::int as count FROM crm_invoice WHERE invoice_created_by = $1 OR invoice_modified_by = $1',
      [employeeId]
    );
    if (invoiceCheck.rows[0].count > 0) {
      references.push(`invoices (${invoiceCheck.rows[0].count})`);
    }

    // Check enquiries (assigned_to, created_by, or modified_by)
    const enquiryCheck = await pool.query(
      'SELECT COUNT(*)::int as count FROM crm_enquiry WHERE enquiry_assigned_to = $1 OR enquiry_created_by = $1 OR enquiry_modified_by = $1',
      [employeeId]
    );
    if (enquiryCheck.rows[0].count > 0) {
      references.push(`enquiries (${enquiryCheck.rows[0].count})`);
    }

    // Check proposals (created_by or modified_by)
    const proposalCheck = await pool.query(
      'SELECT COUNT(*)::int as count FROM crm_proposals WHERE proposal_created_by = $1 OR proposal_modified_by = $1',
      [employeeId]
    );
    if (proposalCheck.rows[0].count > 0) {
      references.push(`proposals (${proposalCheck.rows[0].count})`);
    }

    // Check FSN (created_by or modified_by)
    const fsnCheck = await pool.query(
      'SELECT COUNT(*)::int as count FROM crm_fsn WHERE fsn_created_by = $1 OR fsn_modified_by = $1',
      [employeeId]
    );
    if (fsnCheck.rows[0].count > 0) {
      references.push(`FSN records (${fsnCheck.rows[0].count})`);
    }

    // Check FSN products (assigned_to or modified_by)
    const fsnProductCheck = await pool.query(
      'SELECT COUNT(*)::int as count FROM crm_fsn_product WHERE fsn_product_assign_to = $1 OR fsn_product_modified_by = $1',
      [employeeId]
    );
    if (fsnProductCheck.rows[0].count > 0) {
      references.push(`FSN products (${fsnProductCheck.rows[0].count})`);
    }

    // Check BBC payments (created_by or modified_by)
    const bbcCheck = await pool.query(
      'SELECT COUNT(*)::int as count FROM crm_bbc WHERE bbc_payment_created_by = $1 OR bbc_payment_modified_by = $1',
      [employeeId]
    );
    if (bbcCheck.rows[0].count > 0) {
      references.push(`BBC payments (${bbcCheck.rows[0].count})`);
    }

    // Check branches (created_by or modified_by)
    const branchCheck = await pool.query(
      'SELECT COUNT(*)::int as count FROM crm_branch WHERE branch_created_by = $1 OR branch_modified_by = $1',
      [employeeId]
    );
    if (branchCheck.rows[0].count > 0) {
      references.push(`branches (${branchCheck.rows[0].count})`);
    }

    // Check organizations (created_by or modified_by)
    const orgCheck = await pool.query(
      'SELECT COUNT(*)::int as count FROM crm_organization_info WHERE organization_created_by = $1 OR organization_modified_by = $1',
      [employeeId]
    );
    if (orgCheck.rows[0].count > 0) {
      references.push(`organizations (${orgCheck.rows[0].count})`);
    }

    // If there are references, we'll set them to NULL before deletion
    // This allows deletion while preserving data integrity
    if (references.length > 0) {
      // Set all employee references to NULL before deletion
      // This is safe because foreign key constraints will be updated to ON DELETE SET NULL
      
      // Set customer order references to NULL
      await pool.query(
        'UPDATE crm_customerorder SET customerorder_created_by = NULL WHERE customerorder_created_by = $1',
        [employeeId]
      );
      await pool.query(
        'UPDATE crm_customerorder SET customerorder_modified_by = NULL WHERE customerorder_modified_by = $1',
        [employeeId]
      );

      // Set invoice references to NULL
      await pool.query(
        'UPDATE crm_invoice SET invoice_created_by = NULL WHERE invoice_created_by = $1',
        [employeeId]
      );
      await pool.query(
        'UPDATE crm_invoice SET invoice_modified_by = NULL WHERE invoice_modified_by = $1',
        [employeeId]
      );

      // Set enquiry references to NULL
      await pool.query(
        'UPDATE crm_enquiry SET enquiry_assigned_to = NULL WHERE enquiry_assigned_to = $1',
        [employeeId]
      );
      await pool.query(
        'UPDATE crm_enquiry SET enquiry_created_by = NULL WHERE enquiry_created_by = $1',
        [employeeId]
      );
      await pool.query(
        'UPDATE crm_enquiry SET enquiry_modified_by = NULL WHERE enquiry_modified_by = $1',
        [employeeId]
      );

      // Set proposal references to NULL
      await pool.query(
        'UPDATE crm_proposals SET proposal_created_by = NULL WHERE proposal_created_by = $1',
        [employeeId]
      );
      await pool.query(
        'UPDATE crm_proposals SET proposal_modified_by = NULL WHERE proposal_modified_by = $1',
        [employeeId]
      );

      // Set FSN references to NULL
      await pool.query(
        'UPDATE crm_fsn SET fsn_created_by = NULL WHERE fsn_created_by = $1',
        [employeeId]
      );
      await pool.query(
        'UPDATE crm_fsn SET fsn_modified_by = NULL WHERE fsn_modified_by = $1',
        [employeeId]
      );

      // Set FSN product references to NULL
      await pool.query(
        'UPDATE crm_fsn_product SET fsn_product_assign_to = NULL WHERE fsn_product_assign_to = $1',
        [employeeId]
      );
      await pool.query(
        'UPDATE crm_fsn_product SET fsn_product_modified_by = NULL WHERE fsn_product_modified_by = $1',
        [employeeId]
      );

      // Set BBC payment references to NULL
      await pool.query(
        'UPDATE crm_bbc SET bbc_payment_created_by = NULL WHERE bbc_payment_created_by = $1',
        [employeeId]
      );
      await pool.query(
        'UPDATE crm_bbc SET bbc_payment_modified_by = NULL WHERE bbc_payment_modified_by = $1',
        [employeeId]
      );

      // Set branch references to NULL
      await pool.query(
        'UPDATE crm_branch SET branch_created_by = NULL WHERE branch_created_by = $1',
        [employeeId]
      );
      await pool.query(
        'UPDATE crm_branch SET branch_modified_by = NULL WHERE branch_modified_by = $1',
        [employeeId]
      );

      // Set organization references to NULL
      await pool.query(
        'UPDATE crm_organization_info SET organization_created_by = NULL WHERE organization_created_by = $1',
        [employeeId]
      );
      await pool.query(
        'UPDATE crm_organization_info SET organization_modified_by = NULL WHERE organization_modified_by = $1',
        [employeeId]
      );
    }

    // Delete the employee
    const deleteResult = await pool.query(
      'DELETE FROM crm_employee WHERE employee_number = $1',
      [employee_number]
    );

    if (deleteResult.rowCount === 0) {
      return NextResponse.json(
        { message: 'No employee deleted', success: false },
        { status: 404 }
      );
    }

    const message = references.length > 0
      ? `Employee deleted successfully. ${references.length} reference type(s) were cleared (set to NULL).`
      : 'Employee deleted successfully';

    return NextResponse.json({
      message,
      success: true,
      referencesCleared: references.length > 0 ? references : undefined
    });
  } catch (error: unknown) {
    console.error('Error deleting employee:', error);
    
    // Check for foreign key constraint violations
    if (error instanceof Error && error.message.includes('foreign key constraint')) {
      return NextResponse.json(
        {
          message: 'Cannot delete employee: This employee is referenced by other records. Please remove or reassign these records first.',
          success: false
        },
        { status: 409 }
      );
    }

    let message = 'Internal Server Error';
    if (error instanceof Error) {
      message = error.message;
    }
    return NextResponse.json(
      { message, success: false },
      { status: 500 }
    );
  }
}
