import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import pool from '../../../lib/db';

export async function GET(req: NextRequest) {
  try {
    // Get logged-in employee ID
    const cookieStore = await cookies();
    const employeeId = cookieStore.get('employee_id')?.value;

    if (!employeeId) {
      return NextResponse.json(
        {
          totalEnquiries: 0,
          activeEnquiries: 0,
          totalProposals: 0,
          pendingApprovalProposals: 0,
          totalOrders: 0,
          pendingOrders: 0,
          totalRevenue: 0,
          monthlyRevenue: 0,
          fsnPending: 0,
          fsnCompleted: 0
        },
        { status: 401 }
      );
    }

    

    try {
      const empId = parseInt(employeeId);

      // Check if employee is Top Management (department_id = 5 or 6), Business Head, HR with specific designations, or Marketing Branch Head
      const employeeResult = await pool.query<{
        department_id: number | null;
        employee_designation: string | null;
      }>(
        `SELECT department_id, employee_designation FROM crm_employee WHERE employee_id = $1`,
        [empId]
      );
      const departmentId = employeeResult.rows[0]?.department_id ? Number(employeeResult.rows[0].department_id) : null;
      const designation = (employeeResult.rows[0]?.employee_designation || '').toLowerCase().trim();
      const isTopManagement = departmentId === 5 || departmentId === 6;
      const isBusinessHead = designation === 'business head' || designation.includes('business head');
      const isHR = departmentId === 2;
      const isSeniorISR = isHR && (designation === 'senior - isr' || designation.includes('senior') && designation.includes('isr'));
      const isSeniorManagerBD = isHR && (designation.includes('senior manager') && designation.includes('bd'));
      const isMarketing = departmentId === 3;
      const isBranchHead = isMarketing && (designation === 'branch head' || designation.includes('branch head'));
      const canViewAll = isTopManagement || isBusinessHead || isSeniorISR || isSeniorManagerBD || isBranchHead;

      // Build WHERE clause based on whether user can view all (top management or business head)
      const whereClause = canViewAll ? '' : 'WHERE enquiry_created_by = $1';
      const queryParams = canViewAll ? [] : [empId];

      // Total Enquiries (all employees if top management, otherwise created by this employee)
      const enquiryResult = await pool.query<{ total: string }>(
        `SELECT COUNT(*) as total FROM crm_enquiry ${whereClause}`,
        queryParams
      );
      const totalEnquiries = Number(enquiryResult.rows[0]?.total) || 0;

      // Active Enquiries (non-closed statuses)
      const activeWhereClause = canViewAll ? `WHERE (enquiry_sales_stage NOT IN ('Closed Won', 'Closed Lost') OR enquiry_sales_stage IS NULL)`
         : `WHERE enquiry_created_by = $1 AND (enquiry_sales_stage NOT IN ('Closed Won', 'Closed Lost') OR enquiry_sales_stage IS NULL)`;
      const activeEnquiryResult = await pool.query<{ total: string }>(
        `SELECT COUNT(*) as total FROM crm_enquiry ${activeWhereClause}`,
        canViewAll ? [] : [empId]
      );
      const activeEnquiries = Number(activeEnquiryResult.rows[0]?.total) || 0;

      // Total Proposals
      const proposalWhereClause = canViewAll ? '' : 'WHERE proposal_created_by = $1';
      const proposalResult = await pool.query<{ total: string }>(
        `SELECT COUNT(*) as total FROM crm_proposals ${proposalWhereClause}`,
        canViewAll ? [] : [empId]
      );
      const totalProposals = Number(proposalResult.rows[0]?.total) || 0;

      // Pending: legacy drafts + proposals awaiting CEO approval
      const pendingProposalWhereClause = canViewAll
        ? `WHERE proposal_status IN ('draft', 'pending_ceo_approval')`
        : `WHERE proposal_status IN ('draft', 'pending_ceo_approval') AND proposal_created_by = $1`;
      const pendingProposalResult = await pool.query<{ total: string }>(
        `SELECT COUNT(*) as total FROM crm_proposals ${pendingProposalWhereClause}`,
        canViewAll ? [] : [empId]
      );
      const pendingApprovalProposals = Number(pendingProposalResult.rows[0]?.total) || 0;

      // Total Customer Orders
      const orderWhereClause = canViewAll ? '' : 'WHERE customerorder_created_by = $1';
      const orderResult = await pool.query<{ total: string }>(
        `SELECT COUNT(*) as total FROM crm_customerorder ${orderWhereClause}`,
        canViewAll ? [] : [empId]
      );
      const totalOrders = Number(orderResult.rows[0]?.total) || 0;

      // Pending Orders (status enum: 'pending', 'closed')
      const pendingOrderWhereClause = canViewAll ? `WHERE customerorder_status = 'pending'`
         : `WHERE customerorder_status = 'pending' AND customerorder_created_by = $1`;
      const pendingOrderResult = await pool.query<{ total: string }>(
        `SELECT COUNT(*) as total FROM crm_customerorder ${pendingOrderWhereClause}`,
        canViewAll ? [] : [empId]
      );
      const pendingOrders = Number(pendingOrderResult.rows[0]?.total) || 0;

      // Total Revenue (sum of all customer order grand totals, excluding closed orders)
      const revenueWhereClause = canViewAll ? `WHERE customerorder_status = 'pending'`
         : `WHERE customerorder_status = 'pending' AND customerorder_created_by = $1`;
      const revenueResult = await pool.query<{ total: string }>(
        `SELECT COALESCE(SUM(customerorder_grand_total), 0) as total 
         FROM crm_customerorder ${revenueWhereClause}`,
        canViewAll ? [] : [empId]
      );
      const totalRevenue = parseFloat(revenueResult.rows[0]?.total || '0');

      // Monthly Revenue (current month, pending orders only)
      const monthlyRevenueWhereClause = canViewAll ? `WHERE customerorder_status = 'pending'
           AND EXTRACT(YEAR FROM customerorder_date) = EXTRACT(YEAR FROM CURRENT_DATE)
           AND EXTRACT(MONTH FROM customerorder_date) = EXTRACT(MONTH FROM CURRENT_DATE)`
         : `WHERE customerorder_status = 'pending'
           AND customerorder_created_by = $1
           AND EXTRACT(YEAR FROM customerorder_date) = EXTRACT(YEAR FROM CURRENT_DATE)
           AND EXTRACT(MONTH FROM customerorder_date) = EXTRACT(MONTH FROM CURRENT_DATE)`;
      const monthlyRevenueResult = await pool.query<{ total: string }>(
        `SELECT COALESCE(SUM(customerorder_grand_total), 0) as total 
         FROM crm_customerorder ${monthlyRevenueWhereClause}`,
        canViewAll ? [] : [empId]
      );
      const monthlyRevenue = parseFloat(monthlyRevenueResult.rows[0]?.total || '0');

      // FSN Pending (waiting for approval or in feasibility analysis)
      const fsnPendingWhereClause = canViewAll ? `WHERE (f.fsn_flag_status IN (1, 2) OR fp.fsn_status IN ('feasibility analysis', 'waiting for approval', 'waiting for Tech Approval', 'assign employee'))`
         : `WHERE f.fsn_created_by = $1 AND (f.fsn_flag_status IN (1, 2) OR fp.fsn_status IN ('feasibility analysis', 'waiting for approval', 'waiting for Tech Approval', 'assign employee'))`;
      const fsnPendingResult = await pool.query<{ total: string }>(
        `SELECT COUNT(DISTINCT f.fsn_id) as total 
         FROM crm_fsn f
         LEFT JOIN crm_fsn_product fp ON f.fsn_id = fp.fsn_id
         ${fsnPendingWhereClause}`,
        canViewAll ? [] : [empId]
      );
      const fsnPending = Number(fsnPendingResult.rows[0]?.total) || 0;

      // FSN Completed (approved)
      const fsnCompletedWhereClause = canViewAll ? `WHERE f.fsn_flag_status = 3`
         : `WHERE f.fsn_flag_status = 3 AND f.fsn_created_by = $1`;
      const fsnCompletedResult = await pool.query<{ total: string }>(
        `SELECT COUNT(DISTINCT f.fsn_id) as total 
         FROM crm_fsn f
         ${fsnCompletedWhereClause}`,
        canViewAll ? [] : [empId]
      );
      const fsnCompleted = Number(fsnCompletedResult.rows[0]?.total) || 0;

      // Total FSN (all FSNs)
      const fsnTotalWhereClause = canViewAll ? '' : 'WHERE f.fsn_created_by = $1';
      const fsnTotalResult = await pool.query<{ total: string }>(
        `SELECT COUNT(DISTINCT f.fsn_id) as total 
         FROM crm_fsn f
         ${fsnTotalWhereClause}`,
        canViewAll ? [] : [empId]
      );
      const totalFSN = Number(fsnTotalResult.rows[0]?.total) || 0;

      return NextResponse.json({
        totalEnquiries,
        activeEnquiries,
        totalProposals,
        pendingApprovalProposals,
        totalOrders,
        pendingOrders,
        totalRevenue,
        monthlyRevenue,
        fsnPending,
        fsnCompleted,
        totalFSN
      });
    } finally {
      
    }
  } catch (error) {
    console.error('Error fetching dashboard metrics:', error);
    return NextResponse.json(
      {
        totalEnquiries: 0,
        activeEnquiries: 0,
        totalProposals: 0,
        pendingApprovalProposals: 0,
        totalOrders: 0,
        pendingOrders: 0,
        totalRevenue: 0,
        monthlyRevenue: 0,
        fsnPending: 0,
        fsnCompleted: 0
      },
      { status: 500 }
    );
  }
}

