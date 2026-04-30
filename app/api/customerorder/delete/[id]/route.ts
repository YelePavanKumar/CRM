//app/api/customerorder/delete/route.ts: 

import { NextRequest, NextResponse } from "next/server";
import pool from "../../../../lib/db"; // Using default import

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const orderId = parseInt(id);

    // Validate the ID
    if (isNaN(orderId)) {
      return NextResponse.json(
        { success: false, message: "Invalid order ID" },
        { status: 400 }
      );
    }

    // Check if order exists
    const existingOrderResult = await pool.query(
      "SELECT customerorder_id FROM crm_customerorder WHERE customerorder_id = $1",
      [orderId]
    );

    if (!existingOrderResult.rows || existingOrderResult.rows.length === 0) {
      return NextResponse.json(
        { success: false, message: "Order not found" },
        { status: 404 }
      );
    }

    // Delete related records first (if you have foreign key constraints)
   

    // Delete the main order
    await pool.query(
      "DELETE FROM crm_customerorder WHERE customerorder_id = $1",
      [orderId]
    );

    return NextResponse.json({
      success: true,
      message: "Order deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting customer order:", error);
   
    const errorMessage = error instanceof Error ? error.message : "Unknown error occurred";
   
    return NextResponse.json(
      {
        success: false,
        message: "Failed to delete order",
        error: errorMessage,
      },
      { status: 500 }
    );
  }
}