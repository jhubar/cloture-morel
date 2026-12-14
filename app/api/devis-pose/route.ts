import { NextResponse } from "next/server";
import { createElement } from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { installationQuoteSchema } from "@/lib/validation";
import { sendInstallationEmail } from "@/lib/email";
import { PoseQuotePdf } from "@/lib/pdf/PoseQuotePdf";
import { isHoneypotTriggered } from "@/lib/spam";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }

  if (isHoneypotTriggered(body as Record<string, unknown>)) {
    return NextResponse.json({ ok: true });
  }

  const parsed = installationQuoteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Données invalides.", issues: parsed.error.flatten() },
      { status: 422 },
    );
  }

  let pdf: Buffer | undefined;
  try {
    const element = createElement(PoseQuotePdf, { data: parsed.data }) as Parameters<typeof renderToBuffer>[0];
    pdf = await renderToBuffer(element);
  } catch (error) {
    console.error("[devis-pose] PDF generation failed", error);
  }

  const { warning } = await sendInstallationEmail(parsed.data, pdf);
  return NextResponse.json({ ok: true, emailWarning: warning });
}
