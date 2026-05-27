import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from "@nestjs/common";
import { Response } from "express";

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const status = exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const exceptionResponse = exception instanceof HttpException ? exception.getResponse() : undefined;

    response.status(status).json({
      statusCode: status,
      message:
        typeof exceptionResponse === "object" && exceptionResponse && "message" in exceptionResponse
          ? (exceptionResponse as { message: unknown }).message
          : exception instanceof Error
            ? exception.message
            : "Internal server error",
      timestamp: new Date().toISOString()
    });
  }
}
