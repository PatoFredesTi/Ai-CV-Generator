import { adaptedCvSchema } from "@/lib/cv/adapted-schema";
import { renderLatex } from "@/lib/latex/render-latex";
import { latexTemplateIdSchema } from "@/lib/latex/schema";
import {
  type JsonBody,
  payloadTooLargeResponse,
  readJsonBody,
} from "@/lib/api/read-json-body";

export async function POST(request: Request) {
  let body: JsonBody;
  try {
    body = await readJsonBody(request);
  } catch {
    return payloadTooLargeResponse();
  }

  const parsedCv = adaptedCvSchema.safeParse(body?.cv);
  const parsedTemplate = latexTemplateIdSchema.safeParse(
    body?.templateId ?? "ats-modern",
  );

  if (!parsedCv.success || !parsedTemplate.success) {
    return Response.json(
      { message: "Los datos enviados no permiten generar LaTeX." },
      { status: 400 },
    );
  }

  const output = renderLatex({
    cv: parsedCv.data,
    templateId: parsedTemplate.data,
  });

  return Response.json(output);
}
