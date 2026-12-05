import { randomInt } from "node:crypto";
import { redis } from "./redis.js";

interface Message {
  id: string;
  username: string;
  text: string;
  timestamp: string;
}

interface Room {
  id: string;
  createdAt: number;
  expiresAt: number;
  messages: Message[];
}

const ROOM_LIFETIME = 72 * 60 * 60 * 1000;

export const rooms = new Map<string, Room>();

export async function createRoom(): Promise<Room> {
  let roomId: string;
  let retries = 25;

  do {
    roomId = randomInt(0, 1_000_000).toString().padStart(6, "0");

    const now = Date.now();

    const room: Room = {
      id: roomId,
      createdAt: now,
      expiresAt: now + ROOM_LIFETIME,
      messages: [],
    };

    const result = await redis.set(`room:${roomId}`, JSON.stringify(room), {
      NX: true,
      EX: 72 * 60 * 60,
    });

    if (result == "OK") {
      return room;
    }

    retries--;
  } while (retries);

  throw new Error("Unable to generate a unique room ID");
}

export async function getRoom(roomId: string): Promise<Room | null> {
  const room = await redis.get(`room:${roomId}`);
  if (!room) return null;

  const roomParsed: Room = JSON.parse(room);

  if (Date.now() >= roomParsed.expiresAt) {
    await redis.del(`room:${roomId}`);
    return null;
  }

  return roomParsed;
}

export async function addMessage(
  roomId: string,
  message: Message,
): Promise<boolean> {
  const room = await getRoom(roomId);
  if (!room) {
    return false;
  }

  const ttlSeconds = Math.ceil((room.expiresAt - Date.now()) / 1000);
  if (ttlSeconds > 0) {
    await redis.expire(`room:${roomId}:messages`, ttlSeconds);
  }

  try {
    await redis.rPush(`room:${roomId}:messages`, JSON.stringify(message));
    await redis.lTrim(`room:${roomId}:messages`, -150, -1);
    return true;
  } catch {
    console.log("Error: " )
    return false;
  }
}
