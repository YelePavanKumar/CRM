import { NextResponse } from "next/server";
import pool from "../../../lib/db";
import bcrypt from 'bcryptjs';

export async function POST(req: Request) {
  try {
    const { employee_id, new_password } = await req.json();

    if (!employee_id || !new_password) {
      return NextResponse.json({ message: "Employee ID and new password are required" }, { status: 400 });
    }

    // Validate password length
    if (new_password.trim().length < 6) {
      return NextResponse.json({ message: "Password must be at least 6 characters long" }, { status: 400 });
    }

    // Hash the new password
    const hashedPassword = await bcrypt.hash(new_password.trim(), 10);

    // Update password in database
    await pool.query(
      `UPDATE crm_employee 
       SET employee_password = $1 
       WHERE employee_id = $2`,
      [hashedPassword, employee_id]
    );

    return NextResponse.json({
      message: "Password reset successfully"
    });
  } catch (error) {
    console.error("Reset password error:", error);
    return NextResponse.json({ message: "Internal Server Error" }, { status: 500 });
  }
}
