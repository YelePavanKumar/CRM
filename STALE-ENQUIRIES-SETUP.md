# Stale Enquiries Notification System

## Overview
This system automatically checks for enquiries where the sales stage hasn't been updated by the assigned employee within 1 week (7 days) and sends email notifications to the department HOD (Head of Department).

## HOD Mapping
- **Marketing Department (department_id = 3)**: Business Head
- **HR Department (department_id = 2)**: Senior Manager - BD

## How It Works

1. **Check Process**: The system checks all enquiries assigned to employees in Marketing or HR departments
2. **Staleness Detection**: An enquiry is considered stale if:
   - The sales stage hasn't been updated in the last 7 days (based on `crm_status` table)
   - OR if no sales stage update record exists and the enquiry was created more than 7 days ago
3. **HOD Notification**: For each stale enquiry, the system:
   - Identifies the appropriate HOD based on the assigned employee's department
   - Sends an email notification with details of all stale enquiries in that department

## API Endpoint

### Endpoint
```
GET /api/enquiry/check-stale-enquiries
POST /api/enquiry/check-stale-enquiries
```

### Response Format
```json
{
  "success": true,
  "message": "Processed X stale enquiries",
  "total_stale_enquiries": 5,
  "email_results": [
    {
      "department": "Marketing",
      "hod_email": "business.head@company.com",
      "hod_name": "John Doe",
      "enquiries_count": 3,
      "success": true
    },
    {
      "department": "HR",
      "hod_email": "senior.manager@company.com",
      "hod_name": "Jane Smith",
      "enquiries_count": 2,
      "success": true
    }
  ]
}
```

## Setting Up Scheduled Execution

### Option 1: Using External Cron Service (Recommended)

You can use services like:
- **cron-job.org** (free)
- **EasyCron** (free tier available)
- **UptimeRobot** (free tier available)
- **GitHub Actions** (if using GitHub)

#### Example: cron-job.org Setup
1. Sign up at https://cron-job.org
2. Create a new cron job
3. Set the URL to: `https://your-domain.com/api/enquiry/check-stale-enquiries`
4. Set schedule to run daily (e.g., every day at 9:00 AM)
5. Method: GET
6. Save and activate

### Option 2: Server Cron Job (Linux/Unix)

Add to your server's crontab:

```bash
# Edit crontab
crontab -e

# Add this line to run daily at 9:00 AM
0 9 * * * curl -X GET https://your-domain.com/api/enquiry/check-stale-enquiries
```

### Option 3: Windows Task Scheduler

1. Open Task Scheduler
2. Create Basic Task
3. Set trigger: Daily at 9:00 AM
4. Action: Start a program
5. Program: `curl.exe`
6. Arguments: `-X GET https://your-domain.com/api/enquiry/check-stale-enquiries`

### Option 4: Manual Trigger

You can manually trigger the check by:
- Visiting: `https://your-domain.com/api/enquiry/check-stale-enquiries` in a browser
- Using curl: `curl -X GET https://your-domain.com/api/enquiry/check-stale-enquiries`
- Using Postman or any API client

## Email Notification Details

### Email Content
The email sent to HODs includes:
- List of all stale enquiries in their department
- Enquiry number, name, and assigned employee
- Current sales stage
- Number of days since last update
- Action items and next steps

### Email Configuration
Ensure the following environment variables are set:
- `SMTP_HOST` - SMTP server hostname
- `SMTP_PORT` - SMTP server port (usually 587)
- `SMTP_USER` - SMTP username/email
- `SMTP_PASSWORD` - SMTP password
- `SMTP_SECURE` - Set to 'true' for SSL/TLS (optional)

## Database Requirements

The system uses the following tables:
- `crm_enquiry` - Main enquiry table
- `crm_employee` - Employee information
- `crm_department` - Department information
- `crm_status` - Sales stage update history

## Testing

To test the system:

1. **Manual Test**: Call the API endpoint directly
   ```bash
   curl -X GET http://localhost:3000/api/enquiry/check-stale-enquiries
   ```

2. **Check Logs**: Review server logs for:
   - Number of stale enquiries found
   - HOD identification results
   - Email sending status

3. **Verify Emails**: Check HOD email inboxes for notifications

## Troubleshooting

### No HOD Found
- Ensure employees with designation "Business Head" exist in Marketing department
- Ensure employees with designation "Senior Manager - BD" exist in HR department
- Check that HOD employees have valid email addresses
- Verify HOD employees are active (no `employee_date_of_reliving` set)

### Emails Not Sending
- Verify SMTP credentials in environment variables
- Check SMTP server connectivity
- Review server logs for email errors
- Ensure HOD email addresses are valid

### No Stale Enquiries Found
- Verify enquiries exist with assigned employees in Marketing/HR
- Check that enquiries are older than 7 days
- Verify sales stage update records in `crm_status` table

## Notes

- The system only checks enquiries assigned to Marketing (dept_id = 3) and HR (dept_id = 2) departments
- Only active employees (no reliving date) are considered
- The check is based on the last sales stage update date from `crm_status` table, or falls back to `enquiry_modified_on`
- Multiple stale enquiries are grouped by department and sent in a single email to the HOD

