import { NextResponse } from "next/server";
import pool from "../../../lib/db";


interface VerificationCode {
  id: number;
  employee_id: number;
  verification_code: string;
  expires_at: Date;
  used: number;
}

export async function POST(req: Request) {
  try {
    const { employee_id, verification_code } = await req.json();

    if (!employee_id || !verification_code) {
      return NextResponse.json({ message: "Employee ID and verification code are required" }, { status: 400 });
    }

    // Verify the code from database
    const result = await pool.query<VerificationCode>(
      `SELECT id, employee_id, verification_code, expires_at, used
       FROM crm_password_reset_codes
       WHERE employee_id = $1 AND verification_code = $2 AND used = FALSE
       LIMIT 1`,
      [employee_id, verification_code]
    );
    const rows = result.rows;

    if (rows.length === 0) {
      return NextResponse.json({ 
        message: "Invalid or expired verification code. Please request a new code." 
      }, { status: 401 });
    }

    const codeRecord = rows[0];

    // Check if code has expired
    const now = new Date();
    const expiresAt = new Date(codeRecord.expires_at);
    
    if (now > expiresAt) {
      // Delete expired code
      await pool.query(
        `DELETE FROM crm_password_reset_codes WHERE id = $1`,
        [codeRecord.id]
      );
      return NextResponse.json({ 
        message: "Verification code has expired. Please request a new code." 
      }, { status: 401 });
    }

    // Mark code as used
    await pool.query(
      `UPDATE crm_password_reset_codes SET used = TRUE WHERE id = $1`,
      [codeRecord.id]
    );

    return NextResponse.json({
      message: "Verification successful",
      verified: true
    });
  } catch (error) {
    console.error("Verify details error:", error);
    return NextResponse.json({ message: "Internal Server Error" }, { status: 500 });
  }
}