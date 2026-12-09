import {
  improveExperienceInputSchema,
  improveExperienceWriting,
} from "@/lib/ai/improve-experience";
import { rateLimitRequest } from "@/lib/rate-limit";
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

  const parsed = improveExperienceInputSchema.safeParse(body);

  if (!parsed.success) {
    return Response.json(
      {
        message: "Agrega una nota breve para mejorar la experiencia.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  const limited = await rateLimitRequest(request, "improve-experience");
  if (limited) {
    return limited;
  }

  try {
    const result = await improveExperienceWriting(parsed.data);
    return Response.json(result);
  } catch (error) {
    console.error(error);

    return Response.json(
      { message: "No se pudo mejorar la experiencia." },
      { status: 500 },
    );
  }
}
