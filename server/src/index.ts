import { WebSocket, WebSocketServer } from "ws";
import { randomUUID } from "node:crypto";
import { getRoom } from "./room.js";
import { app } from "./http.js";
import { createServer } from "node:http";
import { addMessage } from "./room.js";
import { redis } from "./redis.js";

const server = createServer(app);

const wss = new WebSocketServer({ server });

await redis.connect();

console.log(await redis.ping());

server.listen(8080, () => {
  console.log("server running on port 8080");
});

const users = new Map<WebSocket, string>();

wss.on("connection", function (socket) {
  socket.on("message", (rawMsg) => {
    let data;

    try {
      data = JSON.parse(rawMsg.toString());
    } catch {
      socket.send(
        JSON.stringify({
          type: "error",
          payload: { message: "Invalid JSON" },
        }),
      );
      return;
    }

    if (!data || typeof data !== "object" || Array.isArray(data)) {
      socket.send(
        JSON.stringify({
          type: "error",
          payload: { message: "Invalid message format" },
        }),
      );
      return;
    }

    if (data.type == "join") {
      const room = data.payload?.room;

      if (typeof room !== "string" || !/^\d{6}$/.test(room) || !getRoom(room)) {
        socket.send(
          JSON.stringify({
            type: "error",
            payload: { message: "Room does not exist or has expired" },
          }),
        );
        return;
      }

      users.set(socket, room);

      socket.send(
        JSON.stringify({
          type: "joined",
          payload: { room },
        }),
      );

      const roomData = getRoom(room);
      if (!roomData) return;

      socket.send(
        JSON.stringify({
          type: "history",
          payload: {
            messages: roomData.messages,
          },
        }),
      );
    }

    if (data.type == "message") {
      const room = users.get(socket);

      if (!room || !getRoom(room)) {
        return;
      }

      const username = data.payload?.username;
      const text = data.payload?.text;

      if (
        typeof username !== "string" ||
        typeof text !== "string" ||
        !username.trim() ||
        !text.trim() ||
        username.trim().length > 30 ||
        text.trim().length > 2000
      ) {
        return;
      }

      const message = {
        id: randomUUID(),
        username: username.trim(),
        text: text.trim(),
        timestamp: new Date().toISOString(),
      };

      const outgoingMessage = JSON.stringify({
        type: "message",
        payload: message,
      });

      if (!addMessage(room, message)) {
        return;
      }

      for (const [client, clientRoom] of users) {
        if (clientRoom === room && client.readyState == WebSocket.OPEN) {
          client.send(outgoingMessage);
        }
      }
    }
  });

  socket.on("close", () => {
    users.delete(socket);
  });
});
