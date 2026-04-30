@echo off
REM CRM Visit Reminder Script
REM Run this script daily (e.g., via Windows Task Scheduler at 9:00 AM)
REM to send visit reminders to employees

echo ============================================
echo CRM Visit Reminder - %date% %time%
echo ============================================

REM Call the reminder API
curl -s http://localhost:3000/api/weekly-tasks/send-reminders

echo.
echo ============================================
echo Reminder check completed.
echo ============================================







