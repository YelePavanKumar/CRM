import { NextResponse } from "next/server";

export async function POST() {
  const response = NextResponse.json({ message: "Logged out" });
  response.cookies.set({
    name: "loggedIn",
    value: "",
    path: "/",
    maxAge: 0, // expires immediately
  });
  response.cookies.set({
    name: "employee_id",
    value: "",
    path: "/",
    maxAge: 0, // expires immediately
  });
  return response;
}
