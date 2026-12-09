import { analyzeJobOffer } from "@/lib/ai/analyze-job";
import { jobOfferInputSchema } from "@/lib/job/schema";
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

  const parsed = jobOfferInputSchema.safeParse(body);

  if (!parsed.success) {
    return Response.json(
      {
        message: "La oferta laboral no tiene el formato esperado.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  const limited = await rateLimitRequest(request, "analyze-job");
  if (limited) {
    return limited;
  }

  try {
    const analysis = await analyzeJobOffer(parsed.data);
    return Response.json(analysis);
  } catch (error) {
    console.error(error);

    return Response.json(
      { message: "No se pudo analizar la oferta laboral." },
      { status: 500 },
    );
  }
}
