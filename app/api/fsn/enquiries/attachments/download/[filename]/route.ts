//app/api/fsn/enquiries/attachments/download/[filename]/route.ts
import { NextResponse } from "next/server";
import path from "path";
import fs from "fs";

export async function GET(
  req: Request,
  { params }: { params: { enquiryId: string; filename: string } }
) {
  try {
    const { enquiryId, filename } = params;

    if (!enquiryId || !filename) {
      return NextResponse.json(
        { error: "Enquiry ID and filename are required" },
        { status: 400 }
      );
    }

    // Construct absolute file path
    const filePath = path.join(
      process.cwd(),
      "uploads",
      "enquiry",
      enquiryId,
      filename
    );

    if (!fs.existsSync(filePath)) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    const stats = fs.statSync(filePath);

    // Determine MIME type
    const ext = path.extname(filename).toLowerCase();
    const contentTypes: { [key: string]: string } = {
      ".pdf": "application/pdf",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".png": "image/png",
      ".gif": "image/gif",
      ".txt": "text/plain",
      ".doc": "application/msword",
      ".docx":
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ".xls": "application/vnd.ms-excel",
      ".xlsx":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    };
    const contentType = contentTypes[ext] || "application/octet-stream";

    // Stream the file
    const readStream = fs.createReadStream(filePath);

    const webStream = new ReadableStream({
      start(controller) {
        readStream.on("data", (chunk) => {
          // Convert string or Buffer to Uint8Array
          const data =
            typeof chunk === "string"
              ? new TextEncoder().encode(chunk)
              : new Uint8Array(chunk);
          controller.enqueue(data);
        });

        readStream.on("end", () => controller.close());
        readStream.on("error", (err) => controller.error(err));
      },
    });

    return new NextResponse(webStream, {
      headers: {
        "Content-Type": contentType,
        "Content-Length": stats.size.toString(),
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-cache",
      },
    });
  } catch (error) {
    console.error("Error downloading file:", error);
    return NextResponse.json(
      { error: "Failed to download file" },
      { status: 500 }
    );
  }
}
