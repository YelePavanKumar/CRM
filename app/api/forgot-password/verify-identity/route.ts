import { NextResponse } from "next/server";
import pool from "../../../lib/db";

import nodemailer from 'nodemailer';
import crypto from 'crypto';

interface Employee {
  employee_id: number;
  employee_number: string;
  employee_short_name: string;
  employee_email: string;
}

export async function POST(req: Request) {
  try {
    const { identifier } = await req.json();

    if (!identifier) {
      return NextResponse.json({ message: "Employee short name or email is required" }, { status: 400 });
    }

    // Search by either employee_short_name or employee_email
    const result = await pool.query<Employee>(
      `SELECT employee_id, employee_number, employee_short_name, employee_email
       FROM crm_employee
       WHERE employee_short_name = $1 OR employee_email = $2
       LIMIT 1`,
      [identifier, identifier]
    );
    const rows = result.rows;

    if (rows.length === 0) {
      return NextResponse.json({ message: "Employee not found with the provided short name or email" }, { status: 404 });
    }

    const employee = rows[0];

    // Check if employee has an email
    if (!employee.employee_email) {
      return NextResponse.json({ 
        message: "Email address not found for this employee. Please contact administrator." 
      }, { status: 400 });
    }

    // Generate 6-digit verification code
    const verificationCode = crypto.randomInt(100000, 999999).toString();
    
    // Store verification code in database with expiration (15 minutes)
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + 15);

    // Create or update password reset verification table if it doesn't exist
    await pool.query(`
      CREATE TABLE IF NOT EXISTS crm_password_reset_codes (
        id SERIAL PRIMARY KEY,
        employee_id INTEGER NOT NULL,
        verification_code VARCHAR(6) NOT NULL,
        expires_at TIMESTAMP NOT NULL,
        used BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create unique constraint if it doesn't exist
    await pool.query(`
      DO $$ 
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'crm_password_reset_codes_employee_code_unique'
        ) THEN
          ALTER TABLE crm_password_reset_codes 
          ADD CONSTRAINT crm_password_reset_codes_employee_code_unique 
          UNIQUE (employee_id, verification_code);
        END IF;
      END $$;
    `);

    // Create index if it doesn't exist
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_expires ON crm_password_reset_codes (expires_at)
    `);

    // Delete old codes for this employee
    await pool.query(
      `DELETE FROM crm_password_reset_codes WHERE employee_id = $1 OR expires_at < CURRENT_TIMESTAMP`,
      [employee.employee_id]
    );

    // Insert new verification code
    await pool.query(
      `INSERT INTO crm_password_reset_codes (employee_id, verification_code, expires_at)
       VALUES ($1, $2, $3)`,
      [employee.employee_id, verificationCode, expiresAt]
    );

    // Configure email transport
    const transportConfig = {
      host: process.env.SMTP_HOST || 'mx-s3.vivawebhost.com',
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASSWORD,
      },
      tls: {
        rejectUnauthorized: false
      }
    };

    const transporter = nodemailer.createTransport(transportConfig);

    // Send verification email
    const mailOptions = {
      from: `"Techfluent CRM" <${process.env.SMTP_USER}>`,
      to: employee.employee_email,
      subject: 'Password Reset Verification Code',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #1e40af;">Password Reset Request</h2>
          <p>Hello ${employee.employee_short_name || employee.employee_email},</p>
          <p>You have requested to reset your password for Techfluent CRM.</p>
          <p>Your verification code is:</p>
          <div style="background-color: #eff6ff; border: 2px solid #3b82f6; border-radius: 8px; padding: 20px; text-align: center; margin: 20px 0;">
            <h1 style="color: #1e40af; font-size: 32px; letter-spacing: 8px; margin: 0;">${verificationCode}</h1>
          </div>
          <p>This code will expire in 15 minutes.</p>
          <p>If you did not request this password reset, please ignore this email.</p>
          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;">
          <p style="color: #6b7280; font-size: 12px;">This is an automated message from Techfluent CRM. Please do not reply to this email.</p>
        </div>
      `
    };

    try {
      await transporter.sendMail(mailOptions);
    } catch (emailError) {
      console.error("Failed to send verification email:", emailError);
      // Delete the code if email fails
      await pool.query(
        `DELETE FROM crm_password_reset_codes WHERE employee_id = $1 AND verification_code = $2`,
        [employee.employee_id, verificationCode]
      );
      return NextResponse.json({ 
        message: "Failed to send verification email. Please try again later." 
      }, { status: 500 });
    }

    // Return employee info (without revealing the code)
    return NextResponse.json({
      employee_id: employee.employee_id,
      employee_number: employee.employee_number,
      employee_short_name: employee.employee_short_name,
      message: "Verification code sent to your email address"
    });
  } catch (error) {
    console.error("Verify identity error:", error);
    return NextResponse.json({ message: "Internal Server Error" }, { status: 500 });
  }
}
