import type { FastifyInstance } from "fastify";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { ApplicationError } from "./application-error.js";

export function registerErrorHandler(app: FastifyInstance): void {
  app.setErrorHandler((error, request, reply) => {
    if (error instanceof ZodError) {
      return reply.status(400).send({
        error: { code: "VALIDATION_ERROR", message: "The request contains invalid data.", details: error.issues },
      });
    }

    if (error instanceof ApplicationError) {
      return reply.status(error.statusCode).send({
        error: { code: error.code, message: error.message, details: error.details },
      });
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        return reply.status(409).send({
          error: { code: "DUPLICATE_RECORD", message: "A record with the same unique information already exists." },
        });
      }
      if (error.code === "P2025") {
        return reply.status(404).send({
          error: { code: "NOT_FOUND", message: "The requested record was not found." },
        });
      }
    }

    request.log.error({ err: error }, "Unhandled request error");
    return reply.status(500).send({
      error: { code: "INTERNAL_ERROR", message: "An unexpected error occurred." },
    });
  });
}
