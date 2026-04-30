// app/api/fsn/approval/action/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../../lib/db';
import nodemailer from 'nodemailer';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { fsn_id, action, comments, hod_employee_id, send_to_creator, products } = body;

    if (!fsn_id || !action || !hod_employee_id) {
      return NextResponse.json(
        { success: false, error: 'FSN ID, action, and HOD employee ID are required' },
        { status: 400 }
      );
    }

    if (action !== 'approve' && action !== 'send_back') {
      return NextResponse.json(
        { success: false, error: 'Invalid action. Must be "approve" or "send_back"' },
        { status: 400 }
      );
    }

    if (action === 'send_back' && !comments) {
      return NextResponse.json(
        { success: false, error: 'Comments are required when sending back FSN' },
        { status: 400 }
      );
    }

    // Verify employee authorization - allow HR (department_id = 2), Top Management (department_id = 5 or 6), Managers (HODs), Software Development Manager/Director, R&D Manager/Director, Branch Head in Marketing, and Business Head
    const employeeResult = await pool.query(
      `SELECT e.employee_id, e.department_id, e.employee_designation, d.department_name 
       FROM crm_employee e
       LEFT JOIN crm_department d ON e.department_id = d.department_id
       WHERE e.employee_id = $1
       AND (e.employee_date_of_reliving IS NULL OR e.employee_date_of_reliving > CURRENT_DATE)`,
      [hod_employee_id]
    );
    const employeeRows = employeeResult.rows;

    if (employeeRows.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Employee not found or inactive' },
        { status: 404 }
      );
    }

    const { department_id, employee_designation, department_name } = employeeRows[0];
    const departmentId = Number(department_id);
    const designation = (employee_designation || '').toLowerCase().trim();
    const deptName = (department_name || '').toLowerCase().trim();
    
    // Get approver's full name and email for email
    const approverResult = await pool.query(
      `SELECT employee_first_name || ' ' || employee_last_name as approver_full_name,
              employee_email as approver_email
       FROM crm_employee
       WHERE employee_id = $1
       AND employee_date_of_reliving IS NULL`,
      [hod_employee_id]
    );
    const approverRows = approverResult.rows;
    const approverFullName = approverRows.length > 0 ? approverRows[0].approver_full_name  : employee_designation || 'Technical Approver';
    const approverEmail = approverRows.length > 0 ? approverRows[0].approver_email  : null;
    
    const isHR = departmentId === 2;
    const isTopManagement = departmentId === 5 || departmentId === 6;
    const isManager = designation === 'manager';
    const isSoftwareDevManager = departmentId === 1 && designation === 'manager';
    const isSoftwareDevDirector = departmentId === 1 && designation === 'director';
    const isRDManager = departmentId === 4 && designation === 'manager';
    const isRDDirector = departmentId === 4 && designation === 'director';
    const isBranchHeadInMarketing = (departmentId === 3 || deptName.includes('marketing')) && 
                                   (designation.includes('branch head') || designation === 'branch head');
    const isBusinessHead = designation === 'business head' || designation.includes('business head');

    if (!isHR && !isTopManagement && !isManager && !isSoftwareDevManager && !isSoftwareDevDirector && !isRDManager && !isRDDirector && !isBranchHeadInMarketing && !isBusinessHead) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Only HR, Top Management, Managers (HODs), Software Development Manager/Director, R&D Manager/Director, Branch Head in Marketing, and Business Head can approve FSNs' },
        { status: 403 }
      );
    }

    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      if (action === 'approve') {
        // Get creator information and FSN details if send_to_creator is true (before committing)
        let creatorName = '';
        let creatorEmail = '';
        let creatorId: number | null = null;
        let fsnNum = '';
        let fsnEnquiryNumber = '';
        let fsnOrganizationName = '';
        
        if (send_to_creator) {
          try {
            const fsnResult = await client.query(
              `SELECT f.fsn_created_by, 
                      f.fsn_num,
                      f.enquiry_id,
                      f.fsn_organization_name,
                      e.employee_first_name || ' ' || e.employee_last_name as creator_name,
                      e.employee_email
               FROM crm_fsn f
               LEFT JOIN crm_employee e ON f.fsn_created_by = e.employee_id
               WHERE f.fsn_id = $1`,
              [fsn_id]
            );
            const fsnRows = fsnResult.rows;
            if (fsnRows.length > 0) {
              creatorName = fsnRows[0].creator_name || '';
              creatorEmail = fsnRows[0].employee_email || '';
              creatorId = fsnRows[0].fsn_created_by;
              fsnNum = fsnRows[0].fsn_num || '';
              fsnOrganizationName = fsnRows[0].fsn_organization_name || '';
              
              // If email is missing, try to fetch it separately
              if (!creatorEmail && creatorId) {
                console.log('⚠️ Creator email not found in initial query, fetching separately...');
                const emailResult = await client.query(
                  `SELECT employee_email, 
                          employee_first_name || ' ' || employee_last_name as full_name
                   FROM crm_employee
                   WHERE employee_id = $1
                   AND employee_date_of_reliving IS NULL`,
                  [creatorId]
                );
                const emailRows = emailResult.rows;
                if (emailRows.length > 0) {
                  creatorEmail = emailRows[0].employee_email || '';
                  if (!creatorName && emailRows[0].full_name) {
                    creatorName = emailRows[0].full_name;
                  }
                  console.log('📧 Fetched creator email separately:', creatorEmail ? `${creatorEmail.substring(0, 3)}***`  : 'STILL NOT SET');
                }
              }
              
              console.log('📧 Fetched creator information:', {
                creatorId,
                creatorName,
                creatorEmail: creatorEmail ? `${creatorEmail.substring(0, 3)}***`  : 'NOT SET',
                fsnNum,
                fsnOrganizationName
              });
              
              // Get enquiry number if available
              if (fsnRows[0].enquiry_id) {
                const enquiryResult = await client.query(
                  `SELECT enquiry_number FROM crm_enquiry WHERE enquiry_id = $1`,
                  [fsnRows[0].enquiry_id]
                );
                const enquiryRows = enquiryResult.rows;
                if (enquiryRows.length > 0) {
                  fsnEnquiryNumber = enquiryRows[0].enquiry_number || '';
                }
              }
            } else {
              console.warn('⚠️ No FSN found with ID:', fsn_id);
            }
          } catch (error) {
            console.error('❌ Error fetching creator information:', error);
          }
        }

        // For technical approval (send_to_creator = true), set flag_status to 4
        // This will make the FSN status show as 'technical approved' in the list
        if (send_to_creator) {
          // Update FSN flag status to 4 - this makes the status 'technical approved'
          await client.query(
            `UPDATE crm_fsn 
             SET fsn_flag_status = 4, fsn_modified_on = CURRENT_TIMESTAMP
             WHERE fsn_id = $1`,
            [fsn_id]
          );

          // Update product status from 'waiting for Tech Approval' to 'technical approved'
          await client.query(
            `UPDATE crm_fsn_product 
             SET fsn_status = 'technical approved'
             WHERE fsn_id = $1 AND fsn_status = 'waiting for Tech Approval'`,
            [fsn_id]
          );

          await client.query('COMMIT');

          // Send email notification to creator after transaction is committed
          console.log('📧 Checking email conditions:', {
            hasCreatorEmail: !!creatorEmail,
            hasCreatorId: !!creatorId,
            hasApproverEmail: !!approverEmail,
            creatorEmail: creatorEmail || 'NOT SET',
            creatorId: creatorId || 'NOT SET',
            approverEmail: approverEmail || 'NOT SET'
          });
          
          // Validate email format
          const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
          const isValidCreatorEmail = creatorEmail && emailRegex.test(creatorEmail.trim());
          const isValidApproverEmail = approverEmail && emailRegex.test(approverEmail.trim());
          
          // Require both creator and approver emails to be valid
          if (creatorEmail && creatorId && isValidCreatorEmail && approverEmail && isValidApproverEmail) {
            console.log('📧 Email conditions met, sending notification from approver email...');
            try {
              await sendFSNApprovalEmailToCreator({
                creatorEmail: creatorEmail.trim(),
                creatorName,
                fsnId: fsn_id,
                fsnNum,
                fsnEnquiryNumber,
                fsnOrganizationName,
                approverName: approverFullName,
                approverEmail: approverEmail.trim()
              });
            } catch (emailError) {
              console.error('❌ Error sending approval email to creator:', emailError);
              console.error('❌ Error stack:', emailError instanceof Error ? emailError.stack  : 'No stack trace');
              // Don't fail the request if email fails
            }
          } else {
            console.warn('⚠️ Email not sent - validation failed:', {
              creatorEmail: creatorEmail || 'MISSING',
              creatorId: creatorId || 'MISSING',
              approverEmail: approverEmail || 'MISSING',
              isValidCreatorEmail: isValidCreatorEmail ? 'VALID'  : 'INVALID FORMAT',
              isValidApproverEmail: isValidApproverEmail ? 'VALID'  : 'INVALID FORMAT'
            });
          }

          const message = creatorName ? `FSN approved successfully and sent to ${creatorName}. It is now ready for proposal creation.`
             : 'FSN technical approval completed. It is now waiting for business head/CEO approval.';

          return NextResponse.json({
            success: true,
            message
          });
        }

        // Get current FSN info and check product statuses
        const fsnInfoResult = await client.query(
          `SELECT f.fsn_other_info,
                  e.employee_first_name || ' ' || e.employee_last_name as approver_name
           FROM crm_fsn f
           LEFT JOIN crm_employee e ON e.employee_id = $1
           WHERE f.fsn_id = $2`,
          [hod_employee_id, fsn_id]
        );
        const fsnInfoRows = fsnInfoResult.rows;

        if (fsnInfoRows.length === 0) {
          await client.query('ROLLBACK');
          return NextResponse.json(
            { success: false, error: 'FSN not found' },
            { status: 404 }
          );
        }

        // Check product statuses to determine if we're dealing with 'technical approved' or 'waiting for approval'
        const productStatusResult = await client.query(
          `SELECT DISTINCT fsn_status 
           FROM crm_fsn_product 
           WHERE fsn_id = $1 
           AND fsn_status IN ('waiting for approval', 'technical approved')`,
          [fsn_id]
        );
        const productStatusRows = productStatusResult.rows;

        const hasTechnicalApproved = productStatusRows.some((row: any) => row.fsn_status === 'technical approved');
        const hasWaitingForApproval = productStatusRows.some((row: any) => row.fsn_status === 'waiting for approval');

        const currentOtherInfo = fsnInfoRows[0].fsn_other_info || '';
        const approverName = fsnInfoRows[0].approver_name || 'Unknown';
        const currentDate = new Date().toISOString().split('T')[0];

        // Get approver's first name to identify Nishanth and Sham
        const approverNameResult = await client.query(
          `SELECT employee_first_name, employee_last_name
           FROM crm_employee
           WHERE employee_id = $1`,
          [hod_employee_id]
        );
        const approverNameRows = approverNameResult.rows;
        const approverFirstName = approverNameRows.length > 0 ? (approverNameRows[0].employee_first_name || '').toLowerCase().trim() 
           : '';
        const isNishanth = approverFirstName.includes('nishanth');
        const isSham = approverFirstName.includes('sham');

        // Handle technical approved status - requires both Nishanth and Sham to approve
        if (hasTechnicalApproved) {
          // Only Nishanth and Sham can approve technical approved FSNs
          if (!isNishanth && !isSham) {
            await client.query('ROLLBACK');
            return NextResponse.json(
              { success: false, error: 'Only Nishanth and Sham can approve technical approved FSNs' },
              { status: 403 }
            );
          }

          // Parse existing approval info from fsn_other_info
          let nishanthApproved = false;
          let shamApproved = false;
          let nishanthApprovalInfo = '';
          let shamApprovalInfo = '';

          // Check for existing approvals in fsn_other_info - one time approval only
          if (currentOtherInfo.includes('[Nishanth Approved:')) {
            nishanthApproved = true;
            const match = currentOtherInfo.match(/\[Nishanth Approved:([^\]]+)\]/);
            if (match) {
              nishanthApprovalInfo = match[1];
              // Block if user has already approved - one time approval only
              if (isNishanth && nishanthApprovalInfo.includes(`(ID: ${hod_employee_id})`)) {
                await client.query('ROLLBACK');
                return NextResponse.json(
                  { success: false, error: 'You have already approved this FSN. Each person can only approve once.' },
                  { status: 400 }
                );
              }
            }
          }

          if (currentOtherInfo.includes('[Sham Approved:')) {
            shamApproved = true;
            const match = currentOtherInfo.match(/\[Sham Approved:([^\]]+)\]/);
            if (match) {
              shamApprovalInfo = match[1];
              // Block if user has already approved - one time approval only
              if (isSham && shamApprovalInfo.includes(`(ID: ${hod_employee_id})`)) {
                await client.query('ROLLBACK');
                return NextResponse.json(
                  { success: false, error: 'You have already approved this FSN. Each person can only approve once.' },
                  { status: 400 }
                );
              }
            }
          }

          // Update approval tracking
          let updatedOtherInfo = currentOtherInfo;
          const approvalMarker = `[${isNishanth ? 'Nishanth' : 'Sham'} Approved: ${approverName} (ID: ${hod_employee_id}) on ${currentDate}]`;

          // Remove old approval markers if they exist and add new one
          if (isNishanth) {
            updatedOtherInfo = updatedOtherInfo.replace(/\[Nishanth Approved:[^\]]+\]/g, '');
            updatedOtherInfo = updatedOtherInfo.trim();
            if (updatedOtherInfo && !updatedOtherInfo.endsWith('\n')) {
              updatedOtherInfo += '\n';
            }
            updatedOtherInfo += approvalMarker;
            nishanthApproved = true;
          } else if (isSham) {
            updatedOtherInfo = updatedOtherInfo.replace(/\[Sham Approved:[^\]]+\]/g, '');
            updatedOtherInfo = updatedOtherInfo.trim();
            if (updatedOtherInfo && !updatedOtherInfo.endsWith('\n')) {
              updatedOtherInfo += '\n';
            }
            updatedOtherInfo += approvalMarker;
            shamApproved = true;
          }

          // Update proposal prices and comments if provided
          if (products && Array.isArray(products) && products.length > 0) {
            for (const product of products) {
              if (product.fsn_product_id) {
                let parsedPrice: number | null = null;
                if (product.proposal_price !== undefined && product.proposal_price !== null && product.proposal_price !== '') {
                  parsedPrice = parseFloat(product.proposal_price.toString());
                  if (isNaN(parsedPrice)) {
                    parsedPrice = null;
                  }
                }

                await client.query(
                  `UPDATE crm_fsn_product 
                   SET fsn_proposal_price = $1,
                       fsn_proposal_price_comments = $2,
                       fsn_product_modified_on = CURRENT_TIMESTAMP,
                       fsn_product_modified_by = $3
                   WHERE fsn_product_id = $4`,
                  [
                    parsedPrice,
                    product.proposal_comments && product.proposal_comments.trim() ? product.proposal_comments.trim() : null,
                    hod_employee_id,
                    product.fsn_product_id
                  ]
                );
              }
            }
          }

          // Update FSN other_info with approval tracking
          await client.query(
            `UPDATE crm_fsn 
             SET fsn_other_info = $1,
                 fsn_modified_on = CURRENT_TIMESTAMP
             WHERE fsn_id = $2`,
            [updatedOtherInfo, fsn_id]
          );

          // Determine final product status: only set to approved if both have approved
          if (nishanthApproved && shamApproved) {
            // Both have approved - change from 'technical approved' to 'approved'
            await client.query(
              `UPDATE crm_fsn_product 
               SET fsn_status = 'approved'
               WHERE fsn_id = $1 AND fsn_status = 'technical approved'`,
              [fsn_id]
            );
          }
          // If only one has approved, keep status as 'technical approved' (no update needed)

          await client.query('COMMIT');

          // Generate appropriate message
          let message = '';
          if (nishanthApproved && shamApproved) {
            message = 'FSN approved successfully by both Nishanth and Sham.';
          } else if (isNishanth) {
            message = 'FSN approved by Nishanth. Waiting for Sham approval.';
          } else if (isSham) {
            message = 'FSN approved by Sham. Waiting for Nishanth approval.';
          } else {
            message = 'FSN approval recorded.';
          }

          return NextResponse.json({
            success: true,
            message
          });
        }

        // Handle waiting for approval status — CEO (Sham) approval only before proposal
        if (hasWaitingForApproval) {
          if (!isSham) {
            await client.query('ROLLBACK');
            return NextResponse.json(
              { success: false, error: 'Only Sham (CEO) can approve FSNs at this stage' },
              { status: 403 }
            );
          }

          // Prevent Sham from approving again if already approved
          if (isSham && currentOtherInfo.includes('[Sham Approved Products:')) {
            await client.query('ROLLBACK');
            return NextResponse.json(
              { success: false, error: 'You have already approved this FSN.' },
              { status: 400 }
            );
          }

          // Get list of product IDs being approved
          const productIdsToApprove: number[] = [];
          if (products && Array.isArray(products) && products.length > 0) {
            products.forEach((product: any) => {
              if (product.fsn_product_id) {
                productIdsToApprove.push(product.fsn_product_id);
              }
            });
          }

          // Verify that the products being approved are actually in "waiting for approval" status
          if (productIdsToApprove.length > 0) {
            const productStatusResult = await client.query(
              `SELECT fsn_product_id, fsn_status 
               FROM crm_fsn_product 
               WHERE fsn_product_id IN (${productIdsToApprove.map((_, i) => `$${i + 1}`).join(',')})`,
              productIdsToApprove
            );
            const productStatusRows = productStatusResult.rows;

            // Check if any products are not in waiting for approval status
            const invalidProducts = productStatusRows.filter((p: any) => p.fsn_status !== 'waiting for approval');
            if (invalidProducts.length > 0) {
              await client.query('ROLLBACK');
              return NextResponse.json(
                { success: false, error: 'Some products are not in "waiting for approval" status and cannot be approved.' },
                { status: 400 }
              );
            }
          }

          // Update approval tracking
          let updatedOtherInfo = currentOtherInfo;
          const approvalMarker = `[Sham Approved Products: ${productIdsToApprove.join(', ')} by ${approverName} (ID: ${hod_employee_id}) on ${currentDate}]`;

          // Add approval marker (append, don't replace - allows multiple product approvals)
          if (updatedOtherInfo && !updatedOtherInfo.endsWith('\n')) {
            updatedOtherInfo += '\n';
          }
          updatedOtherInfo += approvalMarker;

          // Update proposal prices, comments, and status for products being approved (final CEO approval)
          if (products && Array.isArray(products) && products.length > 0) {
            for (const product of products) {
              if (product.fsn_product_id) {
                let parsedPrice: number | null = null;
                if (product.proposal_price !== undefined && product.proposal_price !== null && product.proposal_price !== '') {
                  parsedPrice = parseFloat(product.proposal_price.toString());
                  if (isNaN(parsedPrice)) {
                    parsedPrice = null;
                  }
                }

                await client.query(
                  `UPDATE crm_fsn_product 
                   SET fsn_proposal_price = $1,
                       fsn_proposal_price_comments = $2,
                       fsn_status = 'approved',
                       fsn_product_modified_on = CURRENT_TIMESTAMP,
                       fsn_product_modified_by = $3
                   WHERE fsn_product_id = $4 AND fsn_status = 'waiting for approval'`,
                  [
                    parsedPrice,
                    product.proposal_comments && product.proposal_comments.trim() ? product.proposal_comments.trim() : null,
                    hod_employee_id,
                    product.fsn_product_id
                  ]
                );
              }
            }
          }

          // Update FSN other_info with approval tracking
          await client.query(
            `UPDATE crm_fsn 
             SET fsn_other_info = $1,
                 fsn_modified_on = CURRENT_TIMESTAMP
             WHERE fsn_id = $2`,
            [updatedOtherInfo, fsn_id]
          );

          // Check if all products in this FSN are now approved (only after Sham approves)
          const remainingProductsResult = await client.query(
            `SELECT COUNT(*) as count 
             FROM crm_fsn_product 
             WHERE fsn_id = $1 AND fsn_status = 'waiting for approval'`,
            [fsn_id]
          );
          const remainingProducts = remainingProductsResult.rows;

          const remainingCount = parseInt(remainingProducts[0]?.count || '0');

          // If all products are approved (after Sham's approval), update FSN flag status to 3 (approved)
          if (isSham && remainingCount === 0) {
            await client.query(
              `UPDATE crm_fsn 
               SET fsn_flag_status = 3, fsn_modified_on = CURRENT_TIMESTAMP
               WHERE fsn_id = $1`,
              [fsn_id]
            );
          }

          await client.query('COMMIT');

          // Generate appropriate message
          const approvedCount = productIdsToApprove.length;
          let message = '';
          if (remainingCount === 0) {
            message = `FSN approved successfully by Sham. All ${approvedCount} product(s) have been approved.`;
          } else {
            message = `FSN approved successfully by Sham. ${approvedCount} product(s) approved. ${remainingCount} product(s) still waiting for approval.`;
          }

          return NextResponse.json({
            success: true,
            message
          });
        }

        // If neither status is found, return error
        await client.query('ROLLBACK');
        return NextResponse.json(
          { success: false, error: 'FSN products are not in a state that can be approved' },
          { status: 400 }
        );

      } else if (action === 'send_back') {
        // Send back: revert product status from 'waiting for tech approval' to 'feasibility analysis'
        // and send back to assigned employee
        // Store HOD comments in separate fsn_hod_comment field

        // Get FSN details and assigned employees before committing (for email notifications)
        let fsnNum = '';
        let fsnEnquiryNumber = '';
        let fsnOrganizationName = '';
        const assignedEmployees: Array<{
          employee_id: number;
          employee_email: string;
          employee_name: string;
        }> = [];

        try {
          // Get FSN details
          const fsnResult = await client.query(
            `SELECT f.fsn_num, f.fsn_organization_name, ce.enquiry_number
             FROM crm_fsn f
             LEFT JOIN crm_enquiry ce ON f.enquiry_id = ce.enquiry_id
             WHERE f.fsn_id = $1`,
            [fsn_id]
          );
          const fsnRows = fsnResult.rows;
          if (fsnRows.length > 0) {
            fsnNum = fsnRows[0].fsn_num || '';
            fsnEnquiryNumber = fsnRows[0].enquiry_number || '';
            fsnOrganizationName = fsnRows[0].fsn_organization_name || '';
          }

          // Get assigned employees for products being sent back
          const assignedResult = await client.query(
            `SELECT DISTINCT 
               e.employee_id,
               e.employee_email,
               e.employee_first_name || ' ' || e.employee_last_name as employee_name
             FROM crm_fsn_product fp
             INNER JOIN crm_employee e ON fp.fsn_product_assign_to = e.employee_id
             WHERE fp.fsn_id = $1 
               AND fp.fsn_product_assign_to IS NOT NULL
               AND fp.fsn_status::text IN ('waiting for Tech Approval', 'waiting for tech approval', 'waiting for approval', 'technical approved')
               AND e.employee_email IS NOT NULL
               AND (e.employee_date_of_reliving IS NULL OR e.employee_date_of_reliving > CURRENT_DATE)`,
            [fsn_id]
          );
          const assignedRows = assignedResult.rows;

          assignedEmployees.push(...assignedRows);
        } catch (error) {
          console.error('❌ Error fetching FSN details for email:', error);
          // Continue with the update even if email data fetch fails
        }

        // Update FSN flag status to 1 and modified timestamp
        // This ensures the status shows as 'feasibility analysis' when products have that status
        await client.query(
          `UPDATE crm_fsn 
           SET fsn_flag_status = 1, fsn_modified_on = CURRENT_TIMESTAMP
           WHERE fsn_id = $1`,
          [fsn_id]
        );

        // Update product status from 'waiting for tech approval' to 'feasibility analysis'
        // and set HOD comments in separate field. The assigned employee (fsn_product_assign_to) is preserved
        // Handle both 'waiting for Tech Approval' and 'waiting for tech approval' (case variations)
        // Cast enum to text for comparison to avoid enum value mismatch errors
        await client.query(
          `UPDATE crm_fsn_product 
           SET fsn_status = 'feasibility analysis',
               fsn_hod_comment = $1
           WHERE fsn_id = $2 AND fsn_status::text IN ('waiting for Tech Approval', 'waiting for tech approval', 'waiting for approval', 'technical approved')`,
          [comments, fsn_id]
        );

        await client.query('COMMIT');

        // Send email notifications to assigned employees after committing
        // Do this after releasing the connection to avoid holding it too long
        if (assignedEmployees.length > 0 && approverEmail) {
          sendFSNSendBackEmails({
            fsnId: fsn_id,
            fsnNum,
            fsnEnquiryNumber,
            fsnOrganizationName,
            assignedEmployees,
            hodComments: comments,
            approverName: approverFullName,
            approverEmail: approverEmail
          }).catch((emailError) => {
            console.error('❌ Error sending send back email notifications:', emailError);
            // Don't fail the request if email fails
          });
        }

        return NextResponse.json({
          success: true,
          message: 'FSN sent back for additional feasibility analysis. The assigned employee will see your comments and can resubmit.'
        });
      }

    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

  } catch (error: any) {
    console.error('Error processing FSN approval action:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to process FSN approval action' },
      { status: 500 }
    );
  }
}

/**
 * Send email notification to FSN creator when FSN is approved
 */
async function sendFSNApprovalEmailToCreator(data: {
  creatorEmail: string;
  creatorName: string;
  fsnId: number;
  fsnNum: string;
  fsnEnquiryNumber: string;
  fsnOrganizationName: string;
  approverName: string;
  approverEmail: string | null;
}) {
  try {
    console.log('📧 Starting FSN approval email notification to creator...');
    console.log('📧 Creator Email:', data.creatorEmail);
    console.log('📧 Creator Name:', data.creatorName);
    console.log('📧 FSN Number:', data.fsnNum);
    console.log('📧 FSN ID:', data.fsnId);

    // Configure email transport
    const smtpHost = process.env.SMTP_HOST || 'mx-s3.vivawebhost.com';
    const smtpPort = parseInt(process.env.SMTP_PORT || '587');
    const smtpUser = process.env.SMTP_USER;
    const smtpPassword = process.env.SMTP_PASSWORD;

    console.log('📧 SMTP Config:', {
      host: smtpHost,
      port: smtpPort,
      user: smtpUser ? `${smtpUser.substring(0, 3)}***`  : 'NOT SET',
      hasPassword: !!smtpPassword,
      secure: process.env.SMTP_SECURE === 'true'
    });

    if (!smtpUser || !smtpPassword) {
      console.error('❌ SMTP credentials not configured. Skipping email notification.');
      console.error('❌ SMTP_USER:', smtpUser ? 'SET'  : 'NOT SET');
      console.error('❌ SMTP_PASSWORD:', smtpPassword ? 'SET'  : 'NOT SET');
      return;
    }

    // Use approver's email as from address - REQUIRED
    if (!data.approverEmail) {
      console.error('❌ Approver email is required but not provided. Cannot send email.');
      return;
    }
    
    const fromEmail = data.approverEmail;
    const fromName = data.approverName || 'CRM System';
    
    console.log('📧 Email will be sent from approver:', fromName, '<' + fromEmail + '>');

    const transportConfig = {
      host: smtpHost,
      port: smtpPort,
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: smtpUser,
        pass: smtpPassword,
      },
      tls: {
        rejectUnauthorized: false,
      },
    };

    const transporter = nodemailer.createTransport(transportConfig);

    // Verify SMTP connection
    try {
      await transporter.verify();
      console.log('✅ SMTP connection verified');
    } catch (verifyError: any) {
      console.error('❌ SMTP verification failed:', verifyError.message);
      return;
    }

    // Generate email content
    const emailHTML = generateFSNApprovalEmailHTML(data);
    const emailText = generateFSNApprovalEmailText(data);

    const mailOptions = {
      from: `"${fromName}" <${fromEmail}>`,
      to: data.creatorEmail,
      subject: `FSN Approved: ${data.fsnNum} - Ready for Proposal Creation`,
      html: emailHTML,
      text: emailText,
      replyTo: data.approverEmail || fromEmail,
    };

    console.log(`📧 Attempting to send email to creator: ${data.creatorEmail}`);
    console.log(`📧 Email from: ${mailOptions.from}`);
    console.log(`📧 Email to: ${mailOptions.to}`);
    console.log(`📧 Email subject: ${mailOptions.subject}`);
    
    const emailResult = await transporter.sendMail(mailOptions);
    console.log(`✅ Email sent successfully to creator: ${data.creatorEmail}`);
    console.log(`📧 Email message ID: ${emailResult.messageId}`);
    console.log(`📧 Email response:`, {
      messageId: emailResult.messageId,
      accepted: emailResult.accepted,
      rejected: emailResult.rejected,
      pending: emailResult.pending,
      response: emailResult.response
    });

  } catch (error: any) {
    console.error('❌ Error in FSN approval email notification:', error);
    console.error('❌ Error details:', error.message);
    console.error('❌ Error code:', error.code);
    console.error('❌ Error command:', error.command);
    if (error.response) {
      console.error('❌ SMTP Response:', error.response);
    }
    // Don't throw - email failures shouldn't break approval
  }
}

/**
 * Generate HTML email content for FSN approval notification
 */
function generateFSNApprovalEmailHTML(data: {
  creatorName: string;
  fsnNum: string;
  fsnEnquiryNumber: string;
  fsnOrganizationName: string;
  approverName: string;
}): string {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>FSN Approved</title>
    </head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background-color: #f8f9fa; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
        <h2 style="color: #28a745; margin-top: 0;">✅ FSN Approved</h2>
        <p style="margin: 0; font-size: 16px;">Dear ${data.creatorName},</p>
      </div>
      
      <div style="background-color: #ffffff; padding: 20px; border: 1px solid #dee2e6; border-radius: 8px; margin-bottom: 20px;">
        <p>Your FSN has been <strong style="color: #28a745;">approved</strong> by the Technical Approver and is now ready for proposal creation.</p>
        
        <div style="background-color: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <h3 style="margin-top: 0; color: #495057;">FSN Details:</h3>
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 8px 0; font-weight: bold; width: 40%;">FSN Number:</td>
              <td style="padding: 8px 0;">${data.fsnNum || 'N/A'}</td>
            </tr>
            ${data.fsnEnquiryNumber ? `
            <tr>
              <td style="padding: 8px 0; font-weight: bold;">Enquiry Number:</td>
              <td style="padding: 8px 0;">${data.fsnEnquiryNumber}</td>
            </tr>
            ` : ''}
            ${data.fsnOrganizationName ? `
            <tr>
              <td style="padding: 8px 0; font-weight: bold;">Organization:</td>
              <td style="padding: 8px 0;">${data.fsnOrganizationName}</td>
            </tr>
            ` : ''}
            <tr>
              <td style="padding: 8px 0; font-weight: bold;">Approved By:</td>
              <td style="padding: 8px 0;">${data.approverName}</td>
            </tr>
          </table>
        </div>
        
        <p style="margin-top: 20px;">You can now proceed with creating a proposal for this FSN.</p>
        
        <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #dee2e6;">
          <p style="color: #6c757d; font-size: 14px; margin: 0;">This is an automated notification from the CRM System.</p>
        </div>
      </div>
    </body>
    </html>
  `.trim();
}

/**
 * Generate plain text email content for FSN approval notification
 */
function generateFSNApprovalEmailText(data: {
  creatorName: string;
  fsnNum: string;
  fsnEnquiryNumber: string;
  fsnOrganizationName: string;
  approverName: string;
}): string {
  return `
FSN Approved

Dear ${data.creatorName},

Your FSN has been approved by the Technical Approver and is now ready for proposal creation.

FSN Details:
- FSN Number: ${data.fsnNum || 'N/A'}
${data.fsnEnquiryNumber ? `- Enquiry Number: ${data.fsnEnquiryNumber}\n` : ''}${data.fsnOrganizationName ? `- Organization: ${data.fsnOrganizationName}\n` : ''}- Approved By: ${data.approverName}

You can now proceed with creating a proposal for this FSN.

This is an automated notification from the CRM System.
  `.trim();
}

/**
 * Send email notifications to assigned employees when FSN is sent back
 */
async function sendFSNSendBackEmails(data: {
  fsnId: number;
  fsnNum: string;
  fsnEnquiryNumber: string;
  fsnOrganizationName: string;
  assignedEmployees: Array<{
    employee_id: number;
    employee_email: string;
    employee_name: string;
  }>;
  hodComments: string;
  approverName: string;
  approverEmail: string;
}) {
  try {
    console.log('📧 Starting FSN send back email notification...');
    console.log('📧 FSN ID:', data.fsnId);
    console.log('📧 FSN Number:', data.fsnNum);
    console.log('📧 Assigned Employees:', data.assignedEmployees.length);

    // Configure email transport
    const smtpHost = process.env.SMTP_HOST || 'mx-s3.vivawebhost.com';
    const smtpPort = parseInt(process.env.SMTP_PORT || '587');
    const smtpUser = process.env.SMTP_USER;
    const smtpPassword = process.env.SMTP_PASSWORD;

    if (!smtpUser || !smtpPassword) {
      console.error('❌ SMTP credentials not configured. Skipping email notification.');
      return;
    }

    // Use approver's email as from address
    if (!data.approverEmail) {
      console.error('❌ Approver email is required but not provided. Cannot send email.');
      return;
    }

    const fromEmail = data.approverEmail;
    const fromName = data.approverName || 'CRM System';

    const transportConfig = {
      host: smtpHost,
      port: smtpPort,
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: smtpUser,
        pass: smtpPassword,
      },
      tls: {
        rejectUnauthorized: false,
      },
    };

    const transporter = nodemailer.createTransport(transportConfig);

    // Verify SMTP connection
    try {
      await transporter.verify();
      console.log('✅ SMTP connection verified');
    } catch (verifyError: any) {
      console.error('❌ SMTP verification failed:', verifyError.message);
      return;
    }

    // Send email to each assigned employee
    for (const employee of data.assignedEmployees) {
      try {
        // Validate email format
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!employee.employee_email || !emailRegex.test(employee.employee_email.trim())) {
          console.warn(`⚠️ Invalid email for employee ${employee.employee_id}: ${employee.employee_email}`);
          continue;
        }

        // Generate email content
        const emailHTML = generateFSNSendBackEmailHTML({
          employeeName: employee.employee_name,
          fsnNum: data.fsnNum,
          fsnEnquiryNumber: data.fsnEnquiryNumber,
          fsnOrganizationName: data.fsnOrganizationName,
          hodComments: data.hodComments,
          approverName: data.approverName,
          fsnId: data.fsnId
        });
        const emailText = generateFSNSendBackEmailText({
          employeeName: employee.employee_name,
          fsnNum: data.fsnNum,
          fsnEnquiryNumber: data.fsnEnquiryNumber,
          fsnOrganizationName: data.fsnOrganizationName,
          hodComments: data.hodComments,
          approverName: data.approverName,
          fsnId: data.fsnId
        });

        const mailOptions = {
          from: `"${fromName}" <${fromEmail}>`,
          to: employee.employee_email.trim(),
          subject: `FSN Sent Back for Review: ${data.fsnNum} - Additional Feasibility Analysis Required`,
          html: emailHTML,
          text: emailText,
          replyTo: data.approverEmail || fromEmail,
        };

        console.log(`📧 Attempting to send email to employee: ${employee.employee_email}`);
        console.log(`📧 Email from: ${mailOptions.from}`);
        console.log(`📧 Email subject: ${mailOptions.subject}`);

        const emailResult = await transporter.sendMail(mailOptions);
        console.log(`✅ Email sent successfully to employee: ${employee.employee_email}`);
        console.log(`📧 Email message ID: ${emailResult.messageId}`);
      } catch (emailError: any) {
        console.error(`❌ Error sending email to employee ${employee.employee_id}:`, emailError);
        // Continue with other employees even if one fails
      }
    }

  } catch (error: any) {
    console.error('❌ Error in FSN send back email notification:', error);
    console.error('❌ Error details:', error.message);
    // Don't throw - email failures shouldn't break the send back action
  }
}

/**
 * Generate HTML email content for FSN send back notification
 */
function generateFSNSendBackEmailHTML(data: {
  employeeName: string;
  fsnNum: string;
  fsnEnquiryNumber: string;
  fsnOrganizationName: string;
  hodComments: string;
  approverName: string;
  fsnId: number;
}): string {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>FSN Sent Back for Review</title>
    </head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background-color: #fff3cd; padding: 20px; border-radius: 8px; margin-bottom: 20px; border-left: 4px solid #ffc107;">
        <h2 style="color: #856404; margin-top: 0;">⚠️ FSN Sent Back for Review</h2>
        <p style="margin: 0; font-size: 16px;">Dear ${data.employeeName},</p>
      </div>
      
      <div style="background-color: #ffffff; padding: 20px; border: 1px solid #dee2e6; border-radius: 8px; margin-bottom: 20px;">
        <p>The FSN assigned to you has been <strong style="color: #856404;">sent back</strong> by the Technical Approver for additional feasibility analysis.</p>
        
        <div style="background-color: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <h3 style="margin-top: 0; color: #495057;">FSN Details:</h3>
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 8px 0; font-weight: bold; width: 40%;">FSN Number:</td>
              <td style="padding: 8px 0;">${data.fsnNum || 'N/A'}</td>
            </tr>
            ${data.fsnEnquiryNumber ? `
            <tr>
              <td style="padding: 8px 0; font-weight: bold;">Enquiry Number:</td>
              <td style="padding: 8px 0;">${data.fsnEnquiryNumber}</td>
            </tr>
            ` : ''}
            ${data.fsnOrganizationName ? `
            <tr>
              <td style="padding: 8px 0; font-weight: bold;">Organization:</td>
              <td style="padding: 8px 0;">${data.fsnOrganizationName}</td>
            </tr>
            ` : ''}
            <tr>
              <td style="padding: 8px 0; font-weight: bold;">Sent Back By:</td>
              <td style="padding: 8px 0;">${data.approverName}</td>
            </tr>
          </table>
        </div>
        
        <div style="background-color: #fff3cd; padding: 15px; border-radius: 5px; margin: 20px 0; border-left: 4px solid #ffc107;">
          <h3 style="margin-top: 0; color: #856404;">HOD Feedback/Comments:</h3>
          <p style="margin: 0; white-space: pre-wrap; color: #333;">${data.hodComments.replace(/\n/g, '<br>')}</p>
        </div>
        
        <p style="margin-top: 20px;">Please review the feedback above and update the feasibility analysis accordingly. You can then resubmit the FSN for technical approval.</p>
        
        <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #dee2e6;">
          <p style="color: #6c757d; font-size: 14px; margin: 0;">This is an automated notification from the CRM System.</p>
        </div>
      </div>
    </body>
    </html>
  `.trim();
}

/**
 * Generate plain text email content for FSN send back notification
 */
function generateFSNSendBackEmailText(data: {
  employeeName: string;
  fsnNum: string;
  fsnEnquiryNumber: string;
  fsnOrganizationName: string;
  hodComments: string;
  approverName: string;
  fsnId: number;
}): string {
  return `
FSN Sent Back for Review

Dear ${data.employeeName},

The FSN assigned to you has been sent back by the Technical Approver for additional feasibility analysis.

FSN Details:
- FSN Number: ${data.fsnNum || 'N/A'}
${data.fsnEnquiryNumber ? `- Enquiry Number: ${data.fsnEnquiryNumber}\n` : ''}${data.fsnOrganizationName ? `- Organization: ${data.fsnOrganizationName}\n` : ''}- Sent Back By: ${data.approverName}

HOD Feedback/Comments:
${data.hodComments}

Please review the feedback above and update the feasibility analysis accordingly. You can then resubmit the FSN for technical approval.

This is an automated notification from the CRM System.
  `.trim();
}

