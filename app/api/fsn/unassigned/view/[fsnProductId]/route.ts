// app/api/fsn/unassigned/view/[fsnProductId]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../../../lib/db';
import { cookies } from 'next/headers';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ fsnProductId: string }> }
) {
  try {
    // Check authorization
    const cookieStore = await cookies();
    const employeeIdCookie = cookieStore.get('employee_id')?.value;

    if (!employeeIdCookie) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized access' },
        { status: 401 }
      );
    }

    // Get employee's department and designation for authorization check
    let departmentId: number | null = null;
    let departmentName: string | null = null;
    let designation: string | null = null;
    
    try {
      const employeeId = parseInt(employeeIdCookie);
      if (!isNaN(employeeId)) {
        const employeeResult = await pool.query(
          `SELECT e.department_id, d.department_name, e.employee_designation
           FROM crm_employee e
           LEFT JOIN crm_department d ON e.department_id = d.department_id
           WHERE e.employee_id = $1
           AND (e.employee_date_of_reliving IS NULL OR e.employee_date_of_reliving > CURRENT_DATE)`,
          [employeeId]
        );
        if (employeeResult.rows.length > 0) {
          if (employeeResult.rows[0].department_id) {
            const deptId = Number(employeeResult.rows[0].department_id);
            if (!isNaN(deptId) && deptId > 0) {
              departmentId = deptId;
            }
          }
          departmentName = employeeResult.rows[0].department_name || null;
          designation = employeeResult.rows[0].employee_designation || null;
        }
      }
    } catch (error) {
      console.error('Error fetching employee department:', error);
    }

    // Check if user has access (HOD, Manager, Director, HR, Top Management, Associate Director in Application)
    const normalizedDesignation = (designation || '').toLowerCase().trim();
    const normalizedDeptName = (departmentName || '').toLowerCase().trim();
    
    const isHOD = normalizedDesignation === 'manager' || 
                  normalizedDesignation.includes('director') ||
                  normalizedDesignation === 'business head' ||
                  normalizedDesignation.includes('head');
    const isHR = departmentId === 2;
    const isTopManagement = departmentId === 5 || departmentId === 6;
    const isAssociateDirector = normalizedDeptName === 'application' && 
                                normalizedDesignation === 'associate director';
    const hasAccess = isHOD || isHR || isTopManagement || isAssociateDirector;

    if (!hasAccess) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized access' },
        { status: 403 }
      );
    }

    const { fsnProductId } = await params;
    const fsnProductIdNum = parseInt(fsnProductId, 10);

    if (isNaN(fsnProductIdNum)) {
      return NextResponse.json(
        { success: false, error: 'Invalid FSN Product ID' },
        { status: 400 }
      );
    }

    // Get unassigned FSN product with full details
    const query = `
      SELECT 
        fp.fsn_product_id,
        fp.fsn_id,
        fp.product_id,
        fp.fsn_product_qty,
        fp.fsn_product_feasibility,
        fp.fsn_product_bom_cost,
        fp.fsn_product_comments,
        fp.fsn_status,
        fp.fsn_product_flag_status,
        fp.fsn_department_id,
        fp.fsn_product_assign_to,
        fp.fsn_proposal_price,
        fp.fsn_proposal_price_comments,
        fp.fsn_technical_comments,
        f.fsn_num,
        f.fsn_date,
        f.fsn_organization_name,
        f.fsn_contact_name,
        f.fsn_target_date,
        f.fsn_required_delivery_schedules,
        f.fsn_test_procedures,
        f.fsn_flag_status,
        f.fsn_created_on,
        f.fsn_modified_on,
        f.enquiry_id,
        p.product_name,
        p.product_code,
        p.product_type,
        p.product_model_number,
        p.product_uom,
        d.department_name,
        ce.enquiry_number,
        ce.enquiry_name,
        ce.enquiry_organization_name,
        ce.enquiry_contact_name,
        ce.enquiry_type,
        ce.enquiry_source,
        ce.enquiry_amount,
        ce.enquiry_expected_close_date,
        ce.enquiry_sales_stage,
        c.customer_mail_id as enquiry_contact_email,
        c.customer_contact_number as enquiry_contact_phone
      FROM crm_fsn_product fp
      INNER JOIN crm_fsn f ON fp.fsn_id = f.fsn_id
      LEFT JOIN crm_product p ON fp.product_id = p.product_id
      LEFT JOIN crm_department d ON fp.fsn_department_id = d.department_id
      LEFT JOIN crm_enquiry ce ON f.enquiry_id = ce.enquiry_id
      LEFT JOIN crm_customer c ON ce.enquiry_customer_id = c.customer_id
      WHERE fp.fsn_product_id = $1
        AND fp.fsn_product_assign_to IS NULL
    `;

    const result = await pool.query(query, [fsnProductIdNum]);

    if (!result.rows || result.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Unassigned FSN product not found' },
        { status: 404 }
      );
    }

    const productData = result.rows[0];

    // Check department access for non-admin users (HODs can only see their department's products)
    // Handle special case: Associate Director in Application department
    let actualDepartmentId = departmentId;
    if (isAssociateDirector) {
      try {
        const appDeptResult = await pool.query(
          `SELECT department_id FROM crm_department WHERE LOWER(department_name) = 'application' LIMIT 1`
        );
        if (appDeptResult.rows.length > 0 && appDeptResult.rows[0].department_id) {
          actualDepartmentId = Number(appDeptResult.rows[0].department_id);
        }
      } catch (error) {
        console.error('Error fetching Application department ID:', error);
      }
    }

    const isAdmin = isHR || isTopManagement || isAssociateDirector;
    
    // For non-admin users (HODs), verify the product belongs to their department
    if (!isAdmin && actualDepartmentId !== null && productData.fsn_department_id !== actualDepartmentId) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized access - This product does not belong to your department' },
        { status: 403 }
      );
    }

    // Get attachments for this product
    const attachmentsQuery = `
      SELECT 
        fsn_attachment_id,
        fsn_id,
        fsn_product_id,
        fsn_attachment_file_name,
        fsn_attachment_file_path,
        fsn_attachment_file_url,
        fsn_attachment_file_size,
        fsn_attachment_file_type,
        fsn_attachment_uploaded_at,
        fsn_attachment_uploaded_by
      FROM crm_fsn_attachment
      WHERE fsn_product_id = $1
      ORDER BY fsn_attachment_uploaded_at DESC
    `;

    const attachmentsResult = await pool.query(attachmentsQuery, [fsnProductIdNum]);
    const attachments = Array.isArray(attachmentsResult.rows) ? attachmentsResult.rows : [];

    return NextResponse.json({
      success: true,
      data: {
        ...productData,
        attachments
      }
    });
  } catch (error) {
    console.error('Error fetching unassigned FSN product:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch unassigned FSN product' },
      { status: 500 }
    );
  }
}

