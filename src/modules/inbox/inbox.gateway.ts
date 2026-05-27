import { Logger } from "@nestjs/common";
import { WebSocketGateway, WebSocketServer } from "@nestjs/websockets";
import { Server } from "socket.io";

@WebSocketGateway({
  namespace: "inbox",
  cors: { origin: "*" }
})
export class InboxGateway {
  @WebSocketServer()
  private server!: Server;

  private readonly logger = new Logger(InboxGateway.name);

  emitMessage(workspaceId: string, payload: unknown) {
    this.logger.debug(`Emitting inbox message for workspace ${workspaceId}`);
    this.server?.to(workspaceId).emit("message.created", payload);
  }

  emitConversation(workspaceId: string, payload: unknown) {
    this.server?.to(workspaceId).emit("conversation.updated", payload);
  }
}
