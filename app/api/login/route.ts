// app/api/login/route.ts
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import pool from "../../lib/db";
import bcrypt from 'bcryptjs';

interface Employee {
  employee_id: number;
  employee_number: string;
  employee_short_name: string;
  employee_email: string;
  employee_first_name: string;
  employee_last_name: string;
  employee_photo: string | null;
  employee_designation: string | null;
  employee_dob: string | null;
  employee_password: string;
  department_id: number | null;
}

export async function POST(req: Request) {
  try {
    const { employee_short_name, employee_password } = await req.json();

    if (!employee_short_name || !employee_password) {
      return NextResponse.json({ message: "Employee short name and password are required" }, { status: 400 });
    }

    // Fetch employee by employee_short_name including password
    const result = await pool.query<Employee>(
      `SELECT employee_id, employee_number, employee_short_name, employee_email, employee_first_name, employee_last_name, employee_photo, employee_designation, employee_dob, employee_password, department_id
       FROM crm_employee
       WHERE employee_short_name = $1`,
      [employee_short_name]
    );

    if (result.rows.length === 0) {
      return NextResponse.json({ message: "Invalid short name" }, { status: 401 });
    }

    const employee = result.rows[0];

    // Verify password
    if (!employee.employee_password) {
      return NextResponse.json({ message: "Password not set. Please contact administrator." }, { status: 401 });
    }

    const isPasswordValid = await bcrypt.compare(employee_password, employee.employee_password);

    if (!isPasswordValid) {
      return NextResponse.json({ message: "Invalid password" }, { status: 401 });
    }

    const cookieStore = await cookies();

    // Set HTTP-only cookie for authentication
    cookieStore.set("loggedIn", "true", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24, // 24 hours
    });

    // Set employee_id cookie for server-side API routes
    cookieStore.set("employee_id", String(employee.employee_id), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24, // 24 hours
    });

    // Return employee data to be stored in sessionStorage on client side (excluding password)
    return NextResponse.json({
      message: "Login successful",
      employee: {
        employee_id: employee.employee_id,
        employee_number: employee.employee_number,
        employee_short_name: employee.employee_short_name,
        employee_email: employee.employee_email,
        employee_first_name: employee.employee_first_name,
        employee_last_name: employee.employee_last_name,
        employee_photo: employee.employee_photo,
        employee_designation: employee.employee_designation || null,
        employee_dob: employee.employee_dob || null,
        department_id: employee.department_id || null,
      }
    });
  } catch (error: any) {
    console.error("Login error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    const errorStack = error instanceof Error ? error.stack : undefined;
    console.error("Error details:", { message: errorMessage, stack: errorStack, code: error?.code });
    
    // Check for database connection errors
    if (error?.code === 'ECONNREFUSED' || error?.code === '28P01' || error?.code === '3D000') {
      return NextResponse.json(
        { 
          message: "Database connection failed. Please check your database configuration.",
          error: process.env.NODE_ENV === 'development' ? errorMessage : undefined,
          hint: "Make sure PostgreSQL is running and your .env file has correct credentials."
        },
        { status: 500 }
      );
    }
    
    return NextResponse.json(
      { 
        message: "Internal Server Error",
        error: process.env.NODE_ENV === 'development' ? errorMessage : undefined,
        stack: process.env.NODE_ENV === 'development' ? errorStack : undefined
      },
      { status: 500 }
    );
  }
}