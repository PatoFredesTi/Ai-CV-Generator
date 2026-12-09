import { runReviewLoopStep } from "@/lib/ai/review-loop";
import { reviewLoopRequestSchema } from "@/lib/review/schema";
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

  const parsed = reviewLoopRequestSchema.safeParse(body);

  if (!parsed.success) {
    return Response.json(
      {
        message: "Los datos enviados no permiten ejecutar la revision.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  const limited = await rateLimitRequest(request, "review-loop");
  if (limited) {
    return limited;
  }

  try {
    const result = await runReviewLoopStep(parsed.data);
    return Response.json(result);
  } catch (error) {
    console.error(error);

    return Response.json(
      { message: "No se pudo ejecutar el ciclo de revision." },
      { status: 500 },
    );
  }
}
