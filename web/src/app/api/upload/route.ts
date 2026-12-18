import { NextResponse, type NextRequest } from "next/server";
import { saveUpload, UPLOAD_MAX_BYTES, UPLOAD_TYPES } from "@/lib/files";
import { getSessionUser } from "@/lib/session";

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ detail: "Please sign in." }, { status: 401 });
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ detail: "No file." }, { status: 400 });
  if (!UPLOAD_TYPES[file.type]) return NextResponse.json({ detail: "Upload a PNG, JPG or WebP image." }, { status: 400 });
  if (file.size > UPLOAD_MAX_BYTES) return NextResponse.json({ detail: "Images can be up to 10 MB." }, { status: 400 });
  const url = await saveUpload(user.id, Buffer.from(await file.arrayBuffer()), file.type);
  return NextResponse.json({ url });
}
