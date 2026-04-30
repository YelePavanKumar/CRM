// app/api/weekly-tasks/send-reminders/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';
import nodemailer from 'nodemailer';

interface UpcomingTask {
  task_id: number;
  employee_id: number;
  task_date: string;
  task_title: string;
  task_description: string | null;
  task_location: string | null;
  task_customer_name: string | null;
  task_status: string;
  employee_email: string;
  employee_name: string;
}

/**
 * GET /api/weekly-tasks/send-reminders
 * POST /api/weekly-tasks/send-reminders
 * 
 * Checks for tasks scheduled for tomorrow and sends reminder notifications
 * - Email reminder to employee's email
 * - In-app notification to employee's account
 * 
 * Should be called daily via cron job (e.g., at 9:00 AM)
 */
export async function GET(request: NextRequest) {
  return await sendTaskReminders();
}

export async function POST(request: NextRequest) {
  return await sendTaskReminders();
}

async function sendTaskReminders() {
  const client = await pool.connect();
  
  try {
    console.log('🔔 Starting visit reminder check...');
    console.log('📅 Current server time:', new Date().toISOString());

    // Calculate tomorrow's date
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];
    
    console.log(`📅 Checking for tasks scheduled on: ${tomorrowStr}`);

    // Find all scheduled tasks for tomorrow that haven't been sent a reminder yet
    // Note: Actual DB columns: scheduled_date, task_description, task_location, customer_name
    // Status values: 'pending' (scheduled), 'visited', 'not_visited', 'rescheduled'
    const upcomingTasksResult = await client.query(`
      SELECT 
        t.task_id,
        t.employee_id,
        t.scheduled_date as task_date,
        t.task_description as task_title,
        t.task_description,
        t.task_location,
        t.customer_name as task_customer_name,
        t.task_status,
        e.employee_email,
        e.employee_first_name || ' ' || e.employee_last_name as employee_name
      FROM crm_weekly_tasks t
      INNER JOIN crm_employee e ON t.employee_id = e.employee_id
      WHERE t.scheduled_date = $1
        AND t.task_status = 'pending'
        AND e.employee_date_of_reliving IS NULL
        AND e.employee_email IS NOT NULL
        AND (t.task_reminder_sent IS NULL OR t.task_reminder_sent = false)
      ORDER BY t.employee_id, t.scheduled_date
    `, [tomorrowStr]);

    const upcomingTasks: UpcomingTask[] = upcomingTasksResult.rows;

    console.log(`📊 Found ${upcomingTasks.length} tasks scheduled for tomorrow that need reminders`);

    if (upcomingTasks.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'No tasks scheduled for tomorrow that need reminders',
        count: 0,
      });
    }

    // Group tasks by employee
    const tasksByEmployee = new Map<number, UpcomingTask[]>();
    
    for (const task of upcomingTasks) {
      const empId = task.employee_id;
      if (!tasksByEmployee.has(empId)) {
        tasksByEmployee.set(empId, []);
      }
      tasksByEmployee.get(empId)!.push(task);
    }

    console.log(`👥 Tasks distributed across ${tasksByEmployee.size} employee(s)`);

    // Process each employee's reminders
    const reminderResults: Array<{
      employee_name: string;
      employee_email: string;
      tasks_count: number;
      email_sent: boolean;
      notification_created: boolean;
      error?: string;
    }> = [];

    for (const [employeeId, tasks] of tasksByEmployee.entries()) {
      const employeeName = tasks[0].employee_name;
      const employeeEmail = tasks[0].employee_email;

      try {
        console.log(`\n📧 Processing reminders for: ${employeeName} (${employeeEmail})`);
        console.log(`   📋 Number of tasks: ${tasks.length}`);

        // Send email reminder
        const emailSent = await sendReminderEmail(employeeName, employeeEmail, tasks);

        // Create in-app notification
        const notificationCreated = await createReminderNotification(client, employeeId, tasks);

        // Mark tasks as reminder sent
        if (emailSent || notificationCreated) {
          const taskIds = tasks.map(t => t.task_id);
          await client.query(`
            UPDATE crm_weekly_tasks 
            SET task_reminder_sent = true,
                task_reminder_sent_on = CURRENT_TIMESTAMP
            WHERE task_id = ANY($1)
          `, [taskIds]);
          console.log(`   ✅ Marked ${taskIds.length} tasks as reminder sent`);
        }

        reminderResults.push({
          employee_name: employeeName,
          employee_email: employeeEmail,
          tasks_count: tasks.length,
          email_sent: emailSent,
          notification_created: notificationCreated,
        });

      } catch (error: any) {
        console.error(`❌ Error processing reminders for ${employeeName}:`, error);
        reminderResults.push({
          employee_name: employeeName,
          employee_email: employeeEmail,
          tasks_count: tasks.length,
          email_sent: false,
          notification_created: false,
          error: error.message,
        });
      }
    }

    const successCount = reminderResults.filter(r => r.email_sent || r.notification_created).length;

    return NextResponse.json({
      success: true,
      message: `Processed reminders for ${upcomingTasks.length} task(s) across ${tasksByEmployee.size} employee(s)`,
      date_checked: tomorrowStr,
      total_tasks: upcomingTasks.length,
      employees_notified: successCount,
      reminder_results: reminderResults,
    });

  } catch (error: any) {
    console.error('❌ Error sending task reminders:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to send task reminders',
        message: error.message,
      },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}

/**
 * Send email reminder to employee
 */
async function sendReminderEmail(
  employeeName: string,
  employeeEmail: string,
  tasks: UpcomingTask[]
): Promise<boolean> {
  try {
    console.log(`   📧 Sending email reminder to: ${employeeEmail}`);

    // Configure email transport
    const smtpHost = process.env.SMTP_HOST || 'mx-s3.vivawebhost.com';
    const smtpPort = parseInt(process.env.SMTP_PORT || '587');
    const smtpUser = process.env.SMTP_USER;
    const smtpPassword = process.env.SMTP_PASSWORD;

    if (!smtpUser || !smtpPassword) {
      console.error('   ❌ SMTP credentials not configured');
      return false;
    }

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
      console.log('   ✅ SMTP connection verified');
    } catch (verifyError: any) {
      console.error('   ❌ SMTP verification failed:', verifyError.message);
      return false;
    }

    // Generate email content
    const emailHTML = generateReminderEmailHTML(employeeName, tasks);
    const emailText = generateReminderEmailText(employeeName, tasks);

    const taskDate = new Date(tasks[0].task_date);
    const formattedDate = taskDate.toLocaleDateString('en-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });

    const mailOptions = {
      from: `"CRM System" <${smtpUser}>`,
      to: employeeEmail,
      subject: `📅 Reminder: ${tasks.length} Visit${tasks.length > 1 ? 's' : ''} Scheduled for Tomorrow (${formattedDate})`,
      html: emailHTML,
      text: emailText,
    };

    await transporter.sendMail(mailOptions);
    console.log(`   ✅ Email sent successfully to ${employeeEmail}`);
    return true;

  } catch (error: any) {
    console.error('   ❌ Error sending email reminder:', error);
    return false;
  }
}

/**
 * Create in-app notification for employee
 */
async function createReminderNotification(
  client: any,
  employeeId: number,
  tasks: UpcomingTask[]
): Promise<boolean> {
  try {
    console.log(`   🔔 Creating in-app notification for employee ID: ${employeeId}`);

    const taskDate = new Date(tasks[0].task_date);
    const formattedDate = taskDate.toLocaleDateString('en-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'short'
    });

    // Create a summary message
    let notificationMessage = '';
    if (tasks.length === 1) {
      const task = tasks[0];
      notificationMessage = `You have a visit scheduled for tomorrow (${formattedDate}): "${task.task_title}"`;
      if (task.task_customer_name) {
        notificationMessage += ` at ${task.task_customer_name}`;
      }
      if (task.task_location) {
        notificationMessage += ` - ${task.task_location}`;
      }
    } else {
      notificationMessage = `You have ${tasks.length} visits scheduled for tomorrow (${formattedDate}). `;
      const customerNames = tasks
        .filter(t => t.task_customer_name)
        .map(t => t.task_customer_name)
        .slice(0, 3);
      if (customerNames.length > 0) {
        notificationMessage += `Visits include: ${customerNames.join(', ')}`;
        if (tasks.length > 3) {
          notificationMessage += ` and ${tasks.length - 3} more.`;
        }
      }
    }

    await client.query(
      `INSERT INTO crm_notifications (
        employee_id,
        notification_type,
        notification_title,
        notification_message,
        notification_link_url
      ) VALUES ($1, $2, $3, $4, $5)`,
      [
        employeeId,
        'visit_reminder',
        `📅 Visit Reminder for Tomorrow`,
        notificationMessage,
        '/weekly-calendar'
      ]
    );

    console.log('   ✅ In-app notification created successfully');
    return true;

  } catch (error: any) {
    console.error('   ❌ Error creating notification:', error);
    return false;
  }
}

/**
 * Generate HTML email content for reminder
 */
function generateReminderEmailHTML(employeeName: string, tasks: UpcomingTask[]): string {
  const taskDate = new Date(tasks[0].task_date);
  const formattedDate = taskDate.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const taskRows = tasks
    .map(
      (task, index) => `
      <tr style="border-bottom: 1px solid #e5e7eb; ${index % 2 === 0 ? 'background-color: #f9fafb;' : ''}">
        <td style="padding: 14px; text-align: left;">
          <strong style="color: #1f2937;">${task.task_title}</strong>
          ${task.task_description ? `<br><span style="color: #6b7280; font-size: 13px;">${task.task_description}</span>` : ''}
        </td>
        <td style="padding: 14px; text-align: left;">
          ${task.task_customer_name 
            ? `<span style="color: #2563eb; font-weight: 500;">🏢 ${task.task_customer_name}</span>` 
            : '<span style="color: #9ca3af;">-</span>'}
        </td>
        <td style="padding: 14px; text-align: left;">
          ${task.task_location 
            ? `<span style="color: #059669;">📍 ${task.task_location}</span>` 
            : '<span style="color: #9ca3af;">-</span>'}
        </td>
      </tr>
    `
    )
    .join('');

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <style>
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; }
        .container { max-width: 700px; margin: 0 auto; padding: 20px; }
        .email-wrapper { background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1); }
        .header { background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%); color: white; padding: 30px; text-align: center; }
        .header h2 { margin: 0; font-size: 24px; font-weight: 600; }
        .header p { margin: 10px 0 0 0; opacity: 0.9; font-size: 16px; }
        .content { padding: 30px; }
        .greeting { font-size: 18px; color: #1f2937; margin-bottom: 20px; }
        .reminder-box { background: linear-gradient(135deg, #fef3c7 0%, #fde68a 100%); border-left: 4px solid #f59e0b; padding: 20px; border-radius: 8px; margin: 20px 0; }
        .reminder-box p { margin: 0; color: #92400e; font-weight: 500; }
        .date-badge { display: inline-block; background-color: #2563eb; color: white; padding: 8px 16px; border-radius: 20px; font-weight: 600; margin: 10px 0; }
        .table-container { overflow-x: auto; margin: 20px 0; border-radius: 8px; border: 1px solid #e5e7eb; }
        table { width: 100%; border-collapse: collapse; background-color: white; }
        th { background-color: #1f2937; color: white; padding: 14px; text-align: left; font-weight: 600; font-size: 14px; }
        .tips-section { background-color: #f0fdf4; border: 1px solid #bbf7d0; padding: 20px; border-radius: 8px; margin-top: 25px; }
        .tips-section h4 { margin: 0 0 15px 0; color: #166534; }
        .tips-section ul { margin: 0; padding-left: 20px; color: #166534; }
        .tips-section li { margin-bottom: 8px; }
        .footer { text-align: center; padding: 25px; background-color: #f9fafb; border-top: 1px solid #e5e7eb; }
        .footer p { margin: 5px 0; color: #6b7280; font-size: 13px; }
        .cta-button { display: inline-block; background-color: #2563eb; color: white; padding: 12px 30px; border-radius: 8px; text-decoration: none; font-weight: 600; margin-top: 20px; }
        .cta-button:hover { background-color: #1d4ed8; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="email-wrapper">
          <div class="header">
            <h2>📅 Visit Reminder</h2>
            <p>Your scheduled visits for tomorrow</p>
          </div>
          <div class="content">
            <p class="greeting">Dear ${employeeName},</p>
            
            <div class="reminder-box">
              <p>⏰ This is a friendly reminder that you have <strong>${tasks.length} visit${tasks.length > 1 ? 's' : ''}</strong> scheduled for tomorrow.</p>
            </div>

            <p style="text-align: center;">
              <span class="date-badge">📆 ${formattedDate}</span>
            </p>

            <div class="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Visit / Task</th>
                    <th>Customer</th>
                    <th>Location</th>
                  </tr>
                </thead>
                <tbody>
                  ${taskRows}
                </tbody>
              </table>
            </div>

            <div class="tips-section">
              <h4>✅ Preparation Checklist</h4>
              <ul>
                <li>Review customer details and history before the visit</li>
                <li>Prepare any necessary documents or presentations</li>
                <li>Confirm the meeting time and location</li>
                <li>Plan your travel route in advance</li>
                <li>Update the task status after each visit</li>
              </ul>
            </div>

            <p style="text-align: center;">
              <a href="#" class="cta-button">View in Weekly Calendar</a>
            </p>
          </div>
          <div class="footer">
            <p>This is an automated reminder from the CRM System.</p>
            <p>Please do not reply to this email.</p>
            <p style="margin-top: 15px; color: #9ca3af;">© ${new Date().getFullYear()} CRM System. All rights reserved.</p>
          </div>
        </div>
      </div>
    </body>
    </html>
  `;
}

/**
 * Generate plain text email content for reminder
 */
function generateReminderEmailText(employeeName: string, tasks: UpcomingTask[]): string {
  const taskDate = new Date(tasks[0].task_date);
  const formattedDate = taskDate.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const taskList = tasks
    .map(
      (task, index) => `
  ${index + 1}. ${task.task_title}
     ${task.task_customer_name ? `Customer: ${task.task_customer_name}` : ''}
     ${task.task_location ? `Location: ${task.task_location}` : ''}
     ${task.task_description ? `Details: ${task.task_description}` : ''}
`
    )
    .join('');

  return `
VISIT REMINDER

Dear ${employeeName},

This is a friendly reminder that you have ${tasks.length} visit${tasks.length > 1 ? 's' : ''} scheduled for tomorrow.

DATE: ${formattedDate}

SCHEDULED VISITS:
${taskList}

PREPARATION CHECKLIST:
- Review customer details and history before the visit
- Prepare any necessary documents or presentations
- Confirm the meeting time and location
- Plan your travel route in advance
- Update the task status after each visit

You can view your complete schedule in the Weekly Calendar section of the CRM system.

---
This is an automated reminder from the CRM System.
Please do not reply to this email.
  `.trim();
}

