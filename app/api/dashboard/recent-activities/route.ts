import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';

export async function GET(req: NextRequest) {
  try {
    // Get recent activities from multiple sources
    const activities: any[] = [];

    // Recent Enquiries
    const enquiriesResult = await pool.query(
      `SELECT 
        enquiry_id as id,
        'enquiry' as type,
        ('New enquiry: ' || COALESCE(enquiry_name, enquiry_organization_name, 'Untitled')) as title,
        enquiry_created_on as timestamp,
        COALESCE(enquiry_sales_stage, 'draft') as status
       FROM crm_enquiry
       ORDER BY enquiry_created_on DESC
       LIMIT 5`
    );

    // Recent Proposals
    const proposalsResult = await pool.query(
      `SELECT 
        proposal_id as id,
        'proposal' as type,
        ('Proposal: ' || proposal_num) as title,
        proposal_created_on as timestamp,
        COALESCE(proposal_status, 'draft') as status
       FROM crm_proposals
       ORDER BY proposal_created_on DESC
       LIMIT 5`
    );

    // Recent Customer Orders
    const ordersResult = await pool.query(
      `SELECT 
        customerorder_id as id,
        'order' as type,
        ('Order: ' || customerorder_num) as title,
        customerorder_created_on as timestamp,
        COALESCE(customerorder_status, 'pending') as status
       FROM crm_customerorder
       ORDER BY customerorder_created_on DESC
       LIMIT 5`
    );

    // Recent FSNs
    const fsnsResult = await pool.query(
      `SELECT 
        fsn_id as id,
        'fsn' as type,
        ('FSN: ' || fsn_num) as title,
        fsn_created_on as timestamp,
        CASE
          WHEN fsn_flag_status = 3 THEN 'approved'
          WHEN fsn_flag_status = 2 THEN 'waiting for approval'
          WHEN fsn_flag_status = 1 THEN 'submitted to technical'
          ELSE 'draft'
        END as status
       FROM crm_fsn
       ORDER BY fsn_created_on DESC
       LIMIT 5`
    );

    // Combine all activities
    activities.push(...enquiriesResult.rows, ...proposalsResult.rows, ...ordersResult.rows, ...fsnsResult.rows);

      // Sort by timestamp (most recent first) and limit to 10
      activities.sort((a, b) => {
        const dateA = new Date(a.timestamp).getTime();
        const dateB = new Date(b.timestamp).getTime();
        return dateB - dateA;
      });

    return NextResponse.json({
      activities: activities.slice(0, 10).map(activity => ({
        id: activity.id,
        type: activity.type,
        title: activity.title,
        timestamp: activity.timestamp,
        status: activity.status
      }))
    });
  } catch (error) {
    console.error('Error fetching recent activities:', error);
    return NextResponse.json(
      { activities: [] },
      { status: 500 }
    );
  }
}

